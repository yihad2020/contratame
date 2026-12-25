import { act, render, waitFor } from '@testing-library/react-native';
import type { Session, User } from '@supabase/supabase-js';
import { useEffect, type ReactElement } from 'react';
import { AppState } from 'react-native';

import { RELOCK_AFTER_MS, sessionNotices } from '@/modules/auth/access-lock';
import { AuthProvider, useAuth } from '@/modules/auth/auth-context';

const mockGetSession = jest.fn();
const mockGetUser = jest.fn();
const mockSignOut = jest.fn();
const mockSignIn = jest.fn();
const mockSignUp = jest.fn();
const mockGetOwnAccountStatus = jest.fn();
const mockGetOwnProfile = jest.fn();
const mockPrefs = jest.fn();
const mockSavePrefs = jest.fn();
const mockDisableBiometric = jest.fn();
const mockForget = jest.fn();
const mockAuthDetailed = jest.fn();
const mockSetPersistence = jest.fn();
const mockAuthStateChange = jest.fn();
const mockEstablish = jest.fn();
const mockLinking = jest.fn();
const mockCallOrder: string[] = [];

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
      getUser: () => mockGetUser(),
      signOut: (options?: unknown) => mockSignOut(options),
      onAuthStateChange: (handler: unknown) => {
        mockAuthStateChange(handler);
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      },
      signInWithPassword: (input: unknown) => { mockCallOrder.push('signIn'); return mockSignIn(input); },
      signUp: (input: unknown) => mockSignUp(input),
      resend: jest.fn(),
    },
  },
}));
jest.mock('@/lib/auth-storage', () => ({
  authStorage: { setPersistence: (enabled: boolean) => { mockCallOrder.push(`persist:${enabled}`); return mockSetPersistence(enabled); } },
}));
jest.mock('@/modules/auth/device-security', () => ({
  getDeviceSecurityPreferences: () => mockPrefs(),
  saveDeviceSecurityPreferences: (input: unknown) => mockSavePrefs(input),
  disableBiometricAccess: () => mockDisableBiometric(),
  forgetDeviceAccess: () => mockForget(),
  authenticateWithBiometrics: jest.fn(async () => true),
  authenticateWithBiometricsDetailed: (message: string) => mockAuthDetailed(message),
}));
jest.mock('@/modules/profile/profile-service', () => ({
  getOwnAccountStatus: () => mockGetOwnAccountStatus(),
  getOwnProfile: (userId: string) => mockGetOwnProfile(userId),
}));
jest.mock('@/modules/auth/deep-link', () => ({
  EMAIL_REDIRECT_URL: 'contratame://verify-email',
  establishSessionFromUrl: (url: string) => mockEstablish(url),
  isPasswordRecoveryUrl: (url: string) => url.includes('reset-password'),
  isSupportedAuthCallbackUrl: jest.fn(() => true),
}));
jest.mock('expo-linking', () => ({ addEventListener: (_type: string, handler: unknown) => { mockLinking(handler); return { remove: jest.fn() }; }, getInitialURL: jest.fn(async () => null) }));
jest.mock('@/modules/notification/push-notification-service', () => ({
  revokeSavedPushToken: jest.fn(async () => undefined),
}));

const user = { id: '10000000-0000-4000-8000-000000000001', email: 'a@example.invalid', email_confirmed_at: '2026-10-26T10:00:00.000Z' } as User;
const session = { user } as Session;
const profile = { id: user.id, first_name: 'Ana', last_name: 'Prueba', phone: null, avatar_path: null, account_status: 'active', created_at: '2026-10-26T10:00:00.000Z', updated_at: '2026-10-26T10:00:00.000Z' } as const;
const prefs = (overrides: Record<string, unknown> = {}) => ({
  rememberedEmail: 'a@example.invalid', rememberAccess: true, biometricEnabled: true, biometricAvailable: true,
  biometricLabel: 'Huella digital', biometricChanged: false, resetAfterReinstall: false, ...overrides,
});

let observed: ReturnType<typeof useAuth> | null = null;
function Probe(): ReactElement | null {
  const auth = useAuth();
  useEffect(() => { observed = auth; }, [auth]);
  return null;
}

let appStateHandler: ((state: string) => void) | null = null;
let now = 1_000_000;

beforeEach(() => {
  jest.clearAllMocks();
  mockCallOrder.length = 0;
  observed = null;
  appStateHandler = null;
  now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_type: string, handler: (state: string) => void) => {
    appStateHandler = handler;
    return { remove: jest.fn() };
  }) as never);
  mockGetSession.mockResolvedValue({ data: { session } });
  mockGetUser.mockResolvedValue({ data: { user }, error: null });
  mockSignOut.mockResolvedValue({ error: null });
  mockGetOwnAccountStatus.mockResolvedValue('active');
  mockGetOwnProfile.mockResolvedValue(profile);
  mockPrefs.mockResolvedValue(prefs());
  mockSavePrefs.mockResolvedValue(undefined);
  mockSetPersistence.mockResolvedValue(undefined);
  mockAuthDetailed.mockResolvedValue('success');
});

afterEach(() => jest.restoreAllMocks());

async function mountUnlocked() {
  await render(<AuthProvider><Probe /></AuthProvider>);
  await waitFor(() => expect(observed?.state).toBe('active'));
  await waitFor(() => expect(observed?.securityReady).toBe(true));
  expect(observed?.biometricLocked).toBe(true);
  await act(async () => { await observed?.unlockWithBiometrics(); });
  expect(observed?.biometricLocked).toBe(false);
}

describe('IMP-031 remembered access lifecycle', () => {
  test('re-locks after the grace period in the background, not before', async () => {
    await mountUnlocked();
    await act(async () => { appStateHandler?.('background'); now += RELOCK_AFTER_MS - 1; appStateHandler?.('active'); });
    expect(observed?.biometricLocked).toBe(false);
    await act(async () => { appStateHandler?.('background'); now += RELOCK_AFTER_MS; appStateHandler?.('active'); });
    expect(observed?.biometricLocked).toBe(true);
  });

  test('the "inactive" state of the OS prompt never re-locks (no prompt loop)', async () => {
    await mountUnlocked();
    await act(async () => { appStateHandler?.('inactive'); now += RELOCK_AFTER_MS * 10; appStateHandler?.('active'); });
    expect(observed?.biometricLocked).toBe(false);
  });

  test('a biometric change detected on foreground requires the password', async () => {
    await mountUnlocked();
    mockPrefs.mockResolvedValue(prefs({ biometricEnabled: false, biometricChanged: true }));
    await act(async () => { appStateHandler?.('background'); now += RELOCK_AFTER_MS; appStateHandler?.('active'); });
    await waitFor(() => expect(observed?.state).toBe('signedOut'));
    expect(observed?.biometricLocked).toBe(false);
    expect(observed?.sessionNotice).toBe(sessionNotices.biometricChanged);
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  test('a biometric change detected at startup signs out locally before showing the app', async () => {
    mockPrefs.mockResolvedValue(prefs({ biometricEnabled: false, biometricChanged: true }));
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.sessionNotice).toBe(sessionNotices.biometricChanged));
    expect(observed?.state).toBe('signedOut');
  });

  test('an expired session goes to sign-in with a notice and no biometric lock', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: { name: 'AuthApiError', status: 401, code: 'session_expired', message: 'expired' } });
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.sessionNotice).toBe(sessionNotices.expired));
    expect(observed?.state).toBe('signedOut');
    expect(observed?.biometricLocked).toBe(false);
  });

  test('a suspended account is never re-locked behind biometrics', async () => {
    mockGetOwnAccountStatus.mockResolvedValue('suspended');
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('suspended'));
    await act(async () => { appStateHandler?.('background'); now += RELOCK_AFTER_MS; appStateHandler?.('active'); });
    expect(observed?.state).toBe('suspended');
  });

  test('re-checks account status on foreground even when biometrics are disabled', async () => {
    mockPrefs.mockResolvedValue(prefs({ rememberAccess: true, biometricEnabled: false }));
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('active'));
    mockGetOwnAccountStatus.mockResolvedValue('suspended');
    await act(async () => { appStateHandler?.('background'); appStateHandler?.('active'); });
    await waitFor(() => expect(observed?.state).toBe('suspended'));
    expect(observed?.profile).toBeNull();
  });

  test('unlocking re-checks the account and reflects a suspension made while locked', async () => {
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('active'));
    await waitFor(() => expect(observed?.securityReady).toBe(true));
    mockGetOwnAccountStatus.mockResolvedValue('suspended');
    await act(async () => { await observed?.unlockWithBiometrics(); });
    expect(observed?.state).toBe('suspended');
  });

  test('a cancelled prompt keeps the lock and reports the outcome', async () => {
    mockAuthDetailed.mockResolvedValue('cancelled');
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.securityReady).toBe(true));
    let outcome: unknown;
    await act(async () => { outcome = await observed?.unlockWithBiometrics(); });
    expect(outcome).toBe('cancelled');
    expect(observed?.biometricLocked).toBe(true);
  });

  test('"Usar correo y contraseña" signs out without disabling biometrics', async () => {
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.securityReady).toBe(true));
    await act(async () => { await observed?.continueWithPassword(); });
    expect(mockDisableBiometric).not.toHaveBeenCalled();
    expect(observed?.state).toBe('signedOut');
    expect(observed?.biometricEnabled).toBe(true);
  });

  test('sign-in without remember access selects memory-only storage before creating the session', async () => {
    mockPrefs.mockResolvedValue(prefs({ rememberAccess: false, biometricEnabled: false, rememberedEmail: null }));
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockSignIn.mockResolvedValue({ data: { session }, error: null });
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('signedOut'));
    await act(async () => { await observed?.signIn('a@example.invalid', 'secret123', { rememberAccess: false, enableBiometrics: false }); });
    expect(mockCallOrder.slice(0, 2)).toEqual(['persist:false', 'signIn']);
    expect(mockSavePrefs).toHaveBeenCalledWith({ email: 'a@example.invalid', rememberAccess: false, biometricEnabled: false });
  });

  test('persists remembered access even when Supabase emits SIGNED_IN before sign-in resolves', async () => {
    mockPrefs.mockResolvedValue(prefs({ rememberAccess: false, biometricEnabled: false, rememberedEmail: null }));
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockSignIn.mockImplementation(async () => {
      const handler = mockAuthStateChange.mock.calls[0]?.[0] as ((event: string, nextSession: Session) => void) | undefined;
      handler?.('SIGNED_IN', session);
      await Promise.resolve();
      return { data: { session }, error: null };
    });

    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('signedOut'));
    await act(async () => {
      await observed?.signIn('a@example.invalid', 'secret123', { rememberAccess: true, enableBiometrics: true });
    });

    expect(mockSavePrefs).toHaveBeenCalledWith({
      email: 'a@example.invalid',
      rememberAccess: true,
      biometricEnabled: true,
    });
  });

  test('forgetting the device clears remembered values and stops persisting the session', async () => {
    await mountUnlocked();
    await act(async () => { await observed?.forgetThisDevice(); });
    expect(mockForget).toHaveBeenCalledTimes(1);
    expect(mockSetPersistence).toHaveBeenCalledWith(false);
    expect(observed?.rememberAccess).toBe(false);
    expect(observed?.rememberedEmail).toBeNull();
    expect(observed?.biometricEnabled).toBe(false);
    expect(observed?.state).toBe('active');
  });

  test('sign out is explicitly local to the current device', async () => {
    await mountUnlocked();
    await act(async () => { await observed?.signOut(); });
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(observed?.state).toBe('signedOut');
  });

  const registration = { firstName: 'Ana', lastName: 'Prueba', email: ' ana@example.com ', phone: '', password: 'segura123', passwordConfirmation: 'segura123' };

  test('IMP-032: sign-up sends the versioned acceptance and can defer the verification screen', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockSignUp.mockResolvedValue({ data: { user: { id: 'u1', identities: [{ id: 'i1' }] } }, error: null });
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('signedOut'));
    await act(async () => { await observed?.signUp(registration, { legal: { termsVersion: 't1', privacyVersion: 'p1' }, deferVerification: true }); });
    expect(mockSignUp.mock.calls[0][0].options.data).toMatchObject({ first_name: 'Ana', legal_acceptance: { terms_version: 't1', privacy_version: 'p1' } });
    expect(observed?.state).toBe('signedOut');
    expect(observed?.pendingEmail).toBe('ana@example.com');
    await act(async () => { observed?.finishSignUp(); });
    expect(observed?.state).toBe('verificationRequired');
  });

  test('IMP-032: an already registered email (no identities) is reported, not treated as success', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockSignUp.mockResolvedValue({ data: { user: { id: 'u1', identities: [] } }, error: null });
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('signedOut'));
    let caught: unknown;
    await act(async () => { await observed?.signUp(registration).catch((error: unknown) => { caught = error; }); });
    expect(caught).toMatchObject({ code: 'user_already_exists' });
    expect(observed?.state).toBe('signedOut');
  });
});

describe('IMP-073 email links', () => {
  const openLink = (url: string) => act(async () => { (mockLinking.mock.calls[0][0] as (event: { url: string }) => void)({ url }); });

  test('a valid recovery link opens the account ready for a new password', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockPrefs.mockResolvedValue(prefs({ rememberAccess: false, biometricEnabled: false }));
    mockEstablish.mockResolvedValue(session);
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('signedOut'));
    await openLink('contratame://reset-password?code=abc');
    await waitFor(() => expect(observed?.state).toBe('active'));
    expect(observed?.passwordRecovery).toBe(true);
  });

  test('a rejected link explains itself on the sign-in screen', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockEstablish.mockRejectedValue(new Error('bad code'));
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('signedOut'));
    await openLink('contratame://verify-email#access_token=a&refresh_token=b');
    await waitFor(() => expect(observed?.sessionNotice).toMatch(/inicia sesión con tu contraseña/));
    expect(observed?.state).toBe('signedOut');
  });

  test('a rejected link never closes or replaces the account already open', async () => {
    mockEstablish.mockRejectedValue(new Error('bad code'));
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('active'));
    await openLink('contratame://reset-password?code=forged');
    await waitFor(() => expect(mockGetSession).toHaveBeenCalledTimes(2));
    expect(observed?.state).toBe('active');
    expect(observed?.user?.id).toBe(user.id);
    expect(observed?.passwordRecovery).toBe(false);
    expect(observed?.sessionNotice).toBeNull();
  });
});

describe('IMP-073 remembered access right after signing in', () => {
  test('applies even when a newer session event finishes loading the account', async () => {
    mockPrefs.mockResolvedValue(prefs({ rememberAccess: false, biometricEnabled: false, rememberedEmail: null }));
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockSignIn.mockResolvedValue({ data: { session }, error: null });
    mockSavePrefs.mockImplementation(async () => {
      (mockAuthStateChange.mock.calls[0][0] as (event: string, next: Session) => void)('TOKEN_REFRESHED', session);
    });
    await render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observed?.state).toBe('signedOut'));
    await act(async () => { await observed?.signIn('a@example.invalid', 'secret123', { rememberAccess: true, enableBiometrics: true }); });
    await waitFor(() => expect(observed?.state).toBe('active'));
    expect(observed?.rememberAccess).toBe(true);
    expect(observed?.biometricEnabled).toBe(true);

    mockPrefs.mockResolvedValue(prefs());
    await act(async () => { appStateHandler?.('background'); now += RELOCK_AFTER_MS; appStateHandler?.('active'); });
    expect(observed?.biometricLocked).toBe(true);
  });

  test('a failure while forgetting the device is reported', async () => {
    await mountUnlocked();
    mockForget.mockRejectedValueOnce(new Error('secure store'));
    await act(async () => { await expect(observed?.forgetThisDevice()).rejects.toThrow('No pudimos borrar'); });
    expect(mockSetPersistence).toHaveBeenLastCalledWith(false);
    expect(observed?.rememberAccess).toBe(true);
  });
});
