import { act, render, waitFor } from '@testing-library/react-native';
import type { Session, User } from '@supabase/supabase-js';
import { useEffect, type ReactElement } from 'react';
import { AuthProvider, useAuth } from '@/modules/auth/auth-context';

const mockGetSession = jest.fn();
const mockGetUser = jest.fn();
const mockSignOut = jest.fn();
const mockOnAuthStateChange = jest.fn((_callback: unknown) => ({ data: { subscription: { unsubscribe: jest.fn() } } }));
const mockGetOwnAccountStatus = jest.fn();
const mockGetOwnProfile = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => (mockGetSession as jest.Mock)(),
      getUser: () => (mockGetUser as jest.Mock)(),
      signOut: () => (mockSignOut as jest.Mock)(),
      onAuthStateChange: (callback: unknown) => (mockOnAuthStateChange as jest.Mock)(callback),
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      resend: jest.fn(),
    },
  },
}));
jest.mock('@/modules/profile/profile-service', () => ({
  getOwnAccountStatus: () => (mockGetOwnAccountStatus as jest.Mock)(),
  getOwnProfile: (userId: string) => (mockGetOwnProfile as jest.Mock)(userId),
}));
jest.mock('@/modules/auth/deep-link', () => ({
  EMAIL_REDIRECT_URL: 'contratame://auth/callback',
  establishSessionFromUrl: jest.fn(),
  isPasswordRecoveryUrl: jest.fn(() => false),
  isSupportedAuthCallbackUrl: jest.fn(() => true),
}));
jest.mock('@/lib/auth-storage', () => ({ authStorage: { setPersistence: jest.fn(async () => undefined) } }));
jest.mock('@/modules/auth/device-security', () => ({
  getDeviceSecurityPreferences: jest.fn(async () => ({
    rememberedEmail: null, rememberAccess: false, biometricEnabled: false, biometricAvailable: false,
    biometricLabel: 'Biometría', biometricChanged: false, resetAfterReinstall: false,
  })),
  saveDeviceSecurityPreferences: jest.fn(async () => undefined),
  disableBiometricAccess: jest.fn(async () => undefined),
  forgetDeviceAccess: jest.fn(async () => undefined),
  authenticateWithBiometrics: jest.fn(async () => false),
  authenticateWithBiometricsDetailed: jest.fn(async () => 'unavailable'),
}));
jest.mock('expo-linking', () => ({
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  getInitialURL: jest.fn(async () => null),
}));
jest.mock('@/modules/notification/push-notification-service', () => ({
  revokeSavedPushToken: jest.fn(async () => undefined),
}));

const userA = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'a@example.invalid',
  email_confirmed_at: '2026-10-26T10:00:00.000Z',
} as User;
const sessionA = { user: userA } as Session;
const profileA = {
  id: userA.id,
  first_name: 'Usuario',
  last_name: 'Anterior',
  phone: null,
  avatar_path: null,
  account_status: 'active',
  created_at: '2026-10-26T10:00:00.000Z',
  updated_at: '2026-10-26T10:00:00.000Z',
} as const;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((next) => { resolve = next; });
  return { promise, resolve };
}

let observedAuth: ReturnType<typeof useAuth> | null = null;
let consoleError: jest.SpyInstance;
function Probe(): ReactElement | null {
  const auth = useAuth();
  useEffect(() => { observedAuth = auth; }, [auth]);
  return null;
}

describe('AuthProvider session isolation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    observedAuth = null;
    mockGetSession.mockResolvedValue({ data: { session: sessionA } });
    mockGetUser.mockResolvedValue({ data: { user: userA }, error: null });
    mockSignOut.mockResolvedValue({ error: null });
    mockGetOwnProfile.mockResolvedValue(profileA);
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => consoleError.mockRestore());

  it('does not restore stale profile data when an earlier hydration finishes after logout', async () => {
    const accountStatus = deferred<'active'>();
    mockGetOwnAccountStatus.mockReturnValue(accountStatus.promise);

    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(mockGetOwnAccountStatus).toHaveBeenCalledTimes(1));

    await act(async () => {
      await observedAuth?.signOut();
    });
    expect(observedAuth?.state).toBe('signedOut');
    expect(observedAuth?.user).toBeNull();
    expect(observedAuth?.profile).toBeNull();

    await act(async () => {
      accountStatus.resolve('active');
      await accountStatus.promise;
    });

    expect(mockGetOwnProfile).not.toHaveBeenCalled();
    expect(observedAuth?.state).toBe('signedOut');
    expect(observedAuth?.user).toBeNull();
    expect(observedAuth?.profile).toBeNull();
  });

  it('ignores a profile update callback captured before logout', async () => {
    mockGetOwnAccountStatus.mockResolvedValue('active');

    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observedAuth?.state).toBe('active'));
    const staleProfileMutation = observedAuth?.replaceProfile;

    await act(async () => {
      await observedAuth?.signOut();
      staleProfileMutation?.({ ...profileA, first_name: 'Dato obsoleto' });
    });

    expect(observedAuth?.state).toBe('signedOut');
    expect(observedAuth?.profile).toBeNull();
  });

  it('keeps a recovery session marked until the password flow finishes', async () => {
    mockGetOwnAccountStatus.mockResolvedValue('active');
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(observedAuth?.state).toBe('active'));

    const handler = mockOnAuthStateChange.mock.calls[0]?.[0] as ((event: string, session: Session) => void);
    await act(async () => {
      handler('PASSWORD_RECOVERY', sessionA);
      await Promise.resolve();
    });

    await waitFor(() => expect(observedAuth?.passwordRecovery).toBe(true));
  });
});
