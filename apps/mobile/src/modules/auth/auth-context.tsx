import type { Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { authStorage } from '@/lib/auth-storage';
import { supabase } from '@/lib/supabase';
import {
  isExpiredSessionError,
  sessionNotices,
  shouldRelockOnForeground,
  type BiometricOutcome,
} from '@/modules/auth/access-lock';
import { AuthUserError, authLinkFailureMessage } from '@/modules/auth/auth-feedback';
import { deriveAccessState, type AccessState } from '@/modules/auth/access-state';
import { EMAIL_REDIRECT_URL, establishSessionFromUrl, isPasswordRecoveryUrl, isSupportedAuthCallbackUrl } from '@/modules/auth/deep-link';
import {
  authenticateWithBiometrics,
  authenticateWithBiometricsDetailed,
  disableBiometricAccess,
  forgetDeviceAccess,
  getDeviceSecurityPreferences,
  saveDeviceSecurityPreferences,
} from '@/modules/auth/device-security';
import type { RegistrationInput } from '@/modules/auth/validation';
import { validateRegistration } from '@/modules/auth/validation';
import { getFreshVerificationState } from '@/modules/auth/verification';
import { getOwnAccountStatus, getOwnProfile } from '@/modules/profile/profile-service';
import { revokeSavedPushToken } from '@/modules/notification/push-notification-service';
import type { Profile } from '@/types/profile';

type AuthContextValue = {
  state: AccessState; user: User | null; profile: Profile | null; pendingEmail: string | null; errorMessage: string | null;
  securityReady: boolean; biometricAvailable: boolean; biometricLabel: 'Huella digital' | 'Biometría'; biometricLocked: boolean;
  rememberedEmail: string | null; rememberAccess: boolean; biometricEnabled: boolean;
  passwordRecovery: boolean; completePasswordRecovery(): Promise<void>; cancelPasswordRecovery(): Promise<void>;
  /** IMP-031: one-off explanation shown on the sign-in screen (expired session, biometric change…). */
  sessionNotice: string | null; clearSessionNotice(): void;
  signIn(email: string, password: string, options?: { rememberAccess: boolean; enableBiometrics: boolean }): Promise<void>;
  confirmBiometricSetup(): Promise<boolean>; unlockWithBiometrics(): Promise<BiometricOutcome>; continueWithPassword(): Promise<void>;
  forgetThisDevice(): Promise<void>;
  signUp(input: RegistrationInput, options?: SignUpOptions): Promise<void>; finishSignUp(): void; signOut(): Promise<void>;
  resendConfirmation(): Promise<void>; checkVerification(): Promise<boolean>; reloadProfile(): Promise<void>; replaceProfile(profile: Profile): void;
};

/** IMP-032: versioned legal acceptance sent with the sign-up metadata; deferVerification keeps the wizard on "Cuenta creada". */
export type SignUpOptions = { legal?: { termsVersion: string; privacyVersion: string }; deferVerification?: boolean };

/** Supabase hides existing emails behind a user without identities when confirmations are on. */
export class EmailAlreadyRegisteredError extends Error {
  code = 'user_already_exists';
  constructor() { super('Ya existe una cuenta con este correo.'); }
}

const AuthContext = createContext<AuthContextValue | null>(null);
function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AccessState>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [securityReady, setSecurityReady] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState<'Huella digital' | 'Biometría'>('Biometría');
  const [biometricLocked, setBiometricLocked] = useState(false);
  const [rememberedEmail, setRememberedEmail] = useState<string | null>(null);
  const [rememberAccess, setRememberAccess] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const authOperation = useRef(0);
  const stateRef = useRef<AccessState>('loading');
  const biometricEnabledRef = useRef(false);
  const biometricLockedRef = useRef(false);
  const backgroundedAt = useRef<number | null>(null);
  useEffect(() => {
    stateRef.current = state;
    biometricEnabledRef.current = biometricEnabled;
    biometricLockedRef.current = biometricLocked;
  }, [biometricEnabled, biometricLocked, state]);
  const activeProfileOwner = useRef<string | null>(null);
  const signInInProgress = useRef(false);

  const beginAuthOperation = useCallback(() => {
    authOperation.current += 1;
    return authOperation.current;
  }, []);

  const clearLocalAccount = useCallback((nextState: AccessState) => {
    activeProfileOwner.current = null;
    setUser(null);
    setProfile(null);
    setPendingEmail(null);
    setErrorMessage(null);
    setState(nextState);
  }, []);

  const hydrate = useCallback(async (session: Session | null, verifiedUser?: User, operation = beginAuthOperation()) => {
    if (operation !== authOperation.current) return false;
    if (!session) {
      clearLocalAccount('signedOut');
      return true;
    }
    // IMP-072: the account already on screen is refreshed in place. Going through
    // 'loading' would unmount the app and discard open forms and navigation.
    const refreshingInPlace = stateRef.current === 'active' && activeProfileOwner.current === session.user.id;
    if (!refreshingInPlace) {
      activeProfileOwner.current = null;
      setUser(null);
      setProfile(null);
      setErrorMessage(null);
      setState('loading');
    }
    try {
      let currentUser = verifiedUser;
      if (!currentUser) {
        const { data, error } = await supabase.auth.getUser();
        if (error) throw error;
        currentUser = data.user;
      }
      if (operation !== authOperation.current) return false;
      setUser(currentUser);
      if (!currentUser.email_confirmed_at) {
        activeProfileOwner.current = null;
        setProfile(null);
        setPendingEmail(currentUser.email ?? null); setState('verificationRequired'); return true;
      }
      const accountStatus = await getOwnAccountStatus();
      if (operation !== authOperation.current) return false;
      if (accountStatus !== 'active') {
        activeProfileOwner.current = null;
        setProfile(null);
        setPendingEmail(null); setState(accountStatus); return true;
      }
      const ownProfile = await getOwnProfile(currentUser.id);
      if (operation !== authOperation.current) return false;
      activeProfileOwner.current = ownProfile?.id ?? null;
      setProfile(ownProfile);
      setPendingEmail(null);
      if (!refreshingInPlace) setSessionNotice(null);
      setState(deriveAccessState({ hasSession: true, emailConfirmed: true, profile: ownProfile }));
      return true;
    } catch (error) {
      if (operation !== authOperation.current) return false;
      if (isExpiredSessionError(error)) {
        // IMP-031: an expired or revoked session never shows the biometric lock.
        clearLocalAccount('signedOut');
        setBiometricLocked(false);
        setSessionNotice(sessionNotices.expired);
        void supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        return true;
      }
      // A failed background refresh keeps the valid session and the current screen;
      // the backend still enforces every protected operation.
      if (refreshingInPlace) return false;
      setProfile(null);
      setErrorMessage(messageFrom(error));
      setState('error');
      return false;
    }
  }, [beginAuthOperation, clearLocalAccount]);

  useEffect(() => {
    const startupOperation = beginAuthOperation();
    void supabase.auth.getSession().then(({ data }) => hydrate(data.session, undefined, startupOperation));
    const auth = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
      // signIn() hydrates its own session once the device preferences are saved.
      if (event === 'SIGNED_IN' && signInInProgress.current) return;
      void hydrate(session);
    });
    const acceptUrl = async (url: string) => {
      if (!isSupportedAuthCallbackUrl(url)) return;
      const recovery = isPasswordRecoveryUrl(url);
      const operation = beginAuthOperation();
      try {
        const session = await establishSessionFromUrl(url);
        // Only a link that opened a session may skip the current password.
        if (recovery) setPasswordRecovery(true);
        await hydrate(session, undefined, operation);
      } catch (error) {
        // IMP-073: a rejected link never replaces the account already open.
        if (operation === authOperation.current) {
          const { data } = await supabase.auth.getSession();
          await hydrate(data.session, undefined, operation);
        }
        if (!activeProfileOwner.current) setSessionNotice(authLinkFailureMessage(error, recovery));
      }
    };
    const linking = Linking.addEventListener('url', ({ url }) => { void acceptUrl(url); });
    void Linking.getInitialURL().then((url) => { if (url) void acceptUrl(url); });
    return () => { auth.data.subscription.unsubscribe(); linking.remove(); };
  }, [beginAuthOperation, hydrate]);

  const enforceCurrentAccountState = useCallback(async () => {
    if (stateRef.current !== 'active') return;
    try {
      const accountStatus = await getOwnAccountStatus();
      if (stateRef.current !== 'active' || accountStatus === 'active') return;
      beginAuthOperation();
      activeProfileOwner.current = null;
      setProfile(null);
      setBiometricLocked(false);
      setState(accountStatus);
    } catch (error) {
      // Transient connectivity does not discard a valid local session. The
      // backend still enforces every protected operation through RLS/RPCs.
      if (!isExpiredSessionError(error)) return;
      beginAuthOperation();
      clearLocalAccount('signedOut');
      setBiometricLocked(false);
      setSessionNotice(sessionNotices.expired);
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }
  }, [beginAuthOperation, clearLocalAccount]);

  useEffect(() => {
    let active = true;
    void getDeviceSecurityPreferences()
      .then(async (preferences) => {
        if (!active) return;
        setBiometricAvailable(preferences.biometricAvailable);
        setBiometricLabel(preferences.biometricLabel);
        setRememberedEmail(preferences.rememberedEmail);
        setRememberAccess(preferences.rememberAccess);
        setBiometricEnabled(preferences.biometricEnabled);
        setBiometricLocked(preferences.biometricEnabled);
        if (preferences.biometricChanged || preferences.resetAfterReinstall) {
          // IMP-031: the remembered session was protected by biometrics that no
          // longer match (or by values from a previous install): require the password.
          setSessionNotice(preferences.biometricChanged ? sessionNotices.biometricChanged : sessionNotices.reinstall);
          beginAuthOperation();
          clearLocalAccount('signedOut');
          await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        }
      })
      .catch(() => {
        if (!active) return;
        setBiometricAvailable(false);
        setBiometricEnabled(false);
        setBiometricLocked(false);
      })
      .finally(() => { if (active) setSecurityReady(true); });
    return () => { active = false; };
  }, [beginAuthOperation, clearLocalAccount]);

  useEffect(() => {
    // IMP-031 / RF-172: re-lock after the app was in the background. Only the
    // 'background' state counts, so the OS biometric prompt (which makes iOS
    // 'inactive') cannot trigger a prompt loop.
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') {
        backgroundedAt.current = Date.now();
        return;
      }
      if (next !== 'active') return;
      const since = backgroundedAt.current;
      backgroundedAt.current = null;
      void enforceCurrentAccountState();
      if (!shouldRelockOnForeground({
        biometricEnabled: biometricEnabledRef.current,
        accountActive: stateRef.current === 'active',
        alreadyLocked: biometricLockedRef.current,
        backgroundedAt: since,
        now: Date.now(),
      })) return;
      setBiometricLocked(true);
      void getDeviceSecurityPreferences().then(async (preferences) => {
        if (!preferences.biometricChanged && preferences.biometricEnabled) return;
        setBiometricEnabled(false);
        setBiometricLocked(false);
        setSessionNotice(sessionNotices.biometricChanged);
        beginAuthOperation();
        clearLocalAccount('signedOut');
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      }).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [beginAuthOperation, clearLocalAccount, enforceCurrentAccountState]);

  const value = useMemo<AuthContextValue>(() => ({
    state, user, profile, pendingEmail, errorMessage, securityReady, biometricAvailable, biometricLabel, biometricLocked,
    rememberedEmail, rememberAccess, biometricEnabled, sessionNotice, passwordRecovery,
    clearSessionNotice() { setSessionNotice(null); },
    async signIn(email, password, options = { rememberAccess: false, enableBiometrics: false }) {
      setPasswordRecovery(false);
      let operation = beginAuthOperation();
      // IMP-072: stay on the sign-in screen while the credentials are checked, so a
      // failed attempt keeps the typed email and can show its error.
      clearLocalAccount('signedOut');
      setSessionNotice(null);
      signInInProgress.current = true;
      try {
        const normalizedEmail = email.trim();
        // IMP-031 / RF-171: decide where the new session is written before it exists.
        await authStorage.setPersistence(options.rememberAccess);
        const { data, error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (error) {
          if (operation !== authOperation.current) throw error;
          if (error.code === 'email_not_confirmed') { setPendingEmail(normalizedEmail); setState('verificationRequired'); return; }
          clearLocalAccount('signedOut');
          throw error;
        }
        // The accepted credentials supersede any session event that arrived meanwhile.
        operation = beginAuthOperation();
        try {
          await saveDeviceSecurityPreferences({
            email: normalizedEmail,
            rememberAccess: options.rememberAccess,
            biometricEnabled: options.rememberAccess && options.enableBiometrics,
          });
        } catch {
          // Do not leave an untracked persistent session when the device could
          // not store its local security preferences.
          beginAuthOperation();
          await authStorage.setPersistence(false).catch(() => undefined);
          await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
          clearLocalAccount('signedOut');
          throw new AuthUserError('No se pudo guardar el acceso seguro en este dispositivo. Inténtalo de nuevo.');
        }
        // IMP-073: the device already stores these values, so they apply now even
        // when a newer session event finishes loading the account.
        setRememberAccess(options.rememberAccess);
        setRememberedEmail(options.rememberAccess ? normalizedEmail : null);
        setBiometricEnabled(options.rememberAccess && options.enableBiometrics && biometricAvailable);
        setBiometricLocked(false);
        if (operation !== authOperation.current) return;
        await hydrate(data.session, undefined, operation);
      } finally {
        signInInProgress.current = false;
      }
    },
    async confirmBiometricSetup() {
      if (!biometricAvailable) return false;
      return authenticateWithBiometrics('Confirma tu huella para activar el acceso biométrico');
    },
    async unlockWithBiometrics() {
      if (!biometricAvailable) return 'unavailable';
      const outcome = await authenticateWithBiometricsDetailed('Desbloquea Contrátame!');
      if (outcome !== 'success') return outcome;
      setBiometricLocked(false);
      // Re-check the account (suspension or expiry while locked) after unlocking.
      const operation = beginAuthOperation();
      const { data } = await supabase.auth.getSession();
      await hydrate(data.session, undefined, operation);
      return outcome;
    },
    async continueWithPassword() {
      // IMP-031: choosing the password once no longer disables biometrics; the
      // sign-in screen keeps the saved preference preselected.
      setBiometricLocked(false);
      beginAuthOperation();
      clearLocalAccount('signedOut');
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
    async forgetThisDevice() {
      // IMP-031 / RF-171: stop remembering this device without ending the current session.
      const [preferences, storage] = await Promise.allSettled([forgetDeviceAccess(), authStorage.setPersistence(false)]);
      if (preferences.status === 'fulfilled') {
        setRememberAccess(false);
        setRememberedEmail(null);
        setBiometricEnabled(false);
        setBiometricLocked(false);
      }
      if (preferences.status === 'rejected' || storage.status === 'rejected') {
        throw new AuthUserError('No pudimos borrar todo el acceso recordado. Inténtalo de nuevo.');
      }
    },
    async signUp(input, options = {}) {
      const operation = beginAuthOperation();
      const checked = validateRegistration(input);
      if (!checked.ok) throw new Error('Revisa los datos de registro.');
      const metadata: Record<string, unknown> = { first_name: checked.value.firstName, last_name: checked.value.lastName, phone: checked.value.phone || null };
      if (options.legal) metadata.legal_acceptance = { terms_version: options.legal.termsVersion, privacy_version: options.legal.privacyVersion };
      const { data, error } = await supabase.auth.signUp({
        email: checked.value.email, password: checked.value.password,
        options: { emailRedirectTo: EMAIL_REDIRECT_URL, data: metadata },
      });
      if (operation !== authOperation.current) return;
      if (error) throw error;
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new EmailAlreadyRegisteredError();
      setUser(data.user); setPendingEmail(checked.value.email);
      if (!options.deferVerification) setState('verificationRequired');
    },
    finishSignUp() {
      if (pendingEmail) setState('verificationRequired');
    },
    async signOut() {
      setPasswordRecovery(false);
      await revokeSavedPushToken().catch(() => undefined);
      await disableBiometricAccess();
      setBiometricEnabled(false);
      setBiometricLocked(false);
      beginAuthOperation();
      clearLocalAccount('signedOut');
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
    async completePasswordRecovery() {
      // Recovery links create a temporary authenticated session. End it after
      // the password changes so the user explicitly signs in with the new secret.
      await Promise.allSettled([forgetDeviceAccess(), authStorage.setPersistence(false)]);
      setRememberAccess(false);
      setRememberedEmail(null);
      setBiometricEnabled(false);
      setBiometricLocked(false);
      setPasswordRecovery(false);
      beginAuthOperation();
      clearLocalAccount('signedOut');
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    },
    async cancelPasswordRecovery() {
      setPasswordRecovery(false);
      beginAuthOperation();
      clearLocalAccount('signedOut');
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    },
    async resendConfirmation() {
      if (!pendingEmail) throw new Error('No hay un correo pendiente de verificación.');
      const { error } = await supabase.auth.resend({ type: 'signup', email: pendingEmail, options: { emailRedirectTo: EMAIL_REDIRECT_URL } });
      if (error) throw error;
    },
    async checkVerification() {
      const operation = beginAuthOperation();
      const freshState = await getFreshVerificationState(supabase.auth);
      if (operation !== authOperation.current) return false;
      if (!freshState.session || !freshState.user) return false;
      if (!freshState.confirmed) {
        setUser(freshState.user);
        setPendingEmail(freshState.user.email ?? pendingEmail);
        setState('verificationRequired');
        return false;
      }
      return hydrate(freshState.session, freshState.user, operation);
    },
    async reloadProfile() {
      const operation = beginAuthOperation();
      const { data } = await supabase.auth.getSession();
      await hydrate(data.session, undefined, operation);
    },
    replaceProfile(nextProfile) {
      if (activeProfileOwner.current !== nextProfile.id) return;
      setProfile(nextProfile);
      setState(nextProfile.account_status);
    },
  }), [beginAuthOperation, biometricAvailable, biometricEnabled, biometricLabel, biometricLocked, clearLocalAccount, errorMessage, hydrate, passwordRecovery, pendingEmail, profile, rememberAccess, rememberedEmail, securityReady, sessionNotice, state, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider.');
  return context;
}
