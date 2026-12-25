import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import type { Session, User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { TextInput } from 'react-native';

import RootLayout from '@/app/_layout';
import { useAuth } from '@/modules/auth/auth-context';

const mockGetSession = jest.fn();
const mockGetUser = jest.fn();
const mockSignIn = jest.fn();
const mockSignOut = jest.fn();
const mockSubscribe = jest.fn();
const mockAccountStatus = jest.fn();
const mockOwnProfile = jest.fn();
const mockSavePrefs = jest.fn();
const mockStackMounted = jest.fn();
const mockStates: string[] = [];
let mockAuth: ReturnType<typeof useAuth>;

jest.mock('@/lib/supabase', () => ({
  supabase: { auth: {
    getSession: () => mockGetSession(),
    getUser: () => mockGetUser(),
    signInWithPassword: (input: unknown) => mockSignIn(input),
    signOut: (options: unknown) => mockSignOut(options),
    onAuthStateChange: (handler: unknown) => { mockSubscribe(handler); return { data: { subscription: { unsubscribe: jest.fn() } } }; },
  } },
}));
jest.mock('@/modules/profile/profile-service', () => ({
  getOwnAccountStatus: () => mockAccountStatus(),
  getOwnProfile: (id: string) => mockOwnProfile(id),
}));
jest.mock('@/lib/auth-storage', () => ({ authStorage: { setPersistence: jest.fn(async () => undefined) } }));
jest.mock('@/modules/auth/device-security', () => ({
  getDeviceSecurityPreferences: jest.fn(async () => ({
    rememberedEmail: null, rememberAccess: false, biometricEnabled: false, biometricAvailable: false,
    biometricLabel: 'Biometría', biometricChanged: false, resetAfterReinstall: false,
  })),
  saveDeviceSecurityPreferences: (input: unknown) => mockSavePrefs(input),
  disableBiometricAccess: jest.fn(async () => undefined),
  forgetDeviceAccess: jest.fn(async () => undefined),
  authenticateWithBiometrics: jest.fn(async () => true),
  authenticateWithBiometricsDetailed: jest.fn(async () => 'success'),
}));
jest.mock('@/modules/notification/push-notification-service', () => ({ revokeSavedPushToken: jest.fn(async () => undefined) }));
jest.mock('@/modules/auth/SensitiveScreenGuard', () => ({ SensitiveScreenGuard: () => null }));
jest.mock('@/components/ui/LoadingState', () => {
  const { Text } = jest.requireActual('react-native');
  return { LoadingState: () => <Text>Cargando global</Text> };
});
jest.mock('@/components/brand/AuthGlassScreen', () => {
  const { View } = jest.requireActual('react-native');
  return { AuthGlassScreen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});
jest.mock('expo-linking', () => ({
  addEventListener: jest.fn(() => ({ remove: jest.fn() })), getInitialURL: jest.fn(async () => null), createURL: (path: string) => path,
}));
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(async () => undefined), hideAsync: jest.fn(async () => undefined) }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
// The Stack stands for every mounted screen: signed out it shows sign-in; active, an open form.
jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');
  return {
    Link: ({ children }: { children?: unknown }) => <Text>{children as never}</Text>,
    Stack: function MockStack() {
      React.useEffect(() => { mockStackMounted(); }, []);
      return React.createElement(MockScreen);
    },
  };
});

function MockForm() {
  const [value, setValue] = useState('');
  return <TextInput accessibilityLabel="Formulario abierto" onChangeText={setValue} value={value} />;
}

function MockScreen() {
  const auth = useAuth();
  useEffect(() => { mockAuth = auth; }, [auth]);
  mockStates.push(auth.state);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const SignInScreen = require('@/app/(auth)/sign-in').default;
  return auth.state === 'active' ? <MockForm /> : <SignInScreen />;
}

const user = { id: '10000000-0000-4000-8000-000000000001', email: 'a@example.invalid', email_confirmed_at: '2026-10-26T10:00:00.000Z' } as User;
const other = { ...user, id: '10000000-0000-4000-8000-000000000002', email: 'b@example.invalid' } as User;
const session = { user } as Session;
const profile = {
  id: user.id, first_name: 'Ana', last_name: 'Prueba', phone: null, avatar_path: null, account_status: 'active',
  created_at: '2026-10-26T10:00:00.000Z', updated_at: '2026-10-26T10:00:00.000Z',
};
const invalid = { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' };

const emit = (event: string, next: Session | null) => act(async () => {
  (mockSubscribe.mock.calls[0][0] as (event: string, session: Session | null) => void)(event, next);
});

jest.setTimeout(30000);
beforeEach(() => {
  jest.clearAllMocks();
  mockStates.length = 0;
  mockGetSession.mockResolvedValue({ data: { session } });
  mockGetUser.mockResolvedValue({ data: { user }, error: null });
  mockSignOut.mockResolvedValue({ error: null });
  mockAccountStatus.mockResolvedValue('active');
  mockOwnProfile.mockResolvedValue(profile);
  mockSavePrefs.mockResolvedValue(undefined);
});

async function openSignIn() {
  mockGetSession.mockResolvedValue({ data: { session: null } });
  const screen = await render(<RootLayout />);
  await waitFor(() => expect(screen.getByLabelText('Correo electrónico')).toBeTruthy());
  await fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'equivocada1');
  return screen;
}

async function openForm() {
  const screen = await render(<RootLayout />);
  await waitFor(() => expect(screen.getByLabelText('Formulario abierto')).toBeTruthy());
  await fireEvent.changeText(screen.getByLabelText('Formulario abierto'), 'borrador');
  mockStates.length = 0;
  return screen;
}

describe('IMP-072 failed sign-in', () => {
  test('keeps the screen and the email, and explains the error in Spanish', async () => {
    let answer!: (value: unknown) => void;
    mockSignIn.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    const screen = await openSignIn();
    await fireEvent.press(screen.getByText('Iniciar sesión'));
    expect(screen.queryByText('Cargando global')).toBeNull();
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe('ana@example.com');

    await act(async () => { answer({ data: { session: null }, error: invalid }); });
    expect(screen.getByText('El correo o la contraseña no son correctos. Revísalos e inténtalo de nuevo.')).toBeTruthy();
    expect(screen.queryByText(/invalid login/i)).toBeNull();
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe('ana@example.com');
    expect(mockStackMounted).toHaveBeenCalledTimes(1);
  });

  test('a second attempt with the right password enters the app', async () => {
    mockSignIn.mockResolvedValueOnce({ data: { session: null }, error: invalid });
    mockSignIn.mockImplementationOnce(async () => {
      (mockSubscribe.mock.calls[0][0] as (event: string, session: Session) => void)('SIGNED_IN', session);
      return { data: { session }, error: null };
    });
    const screen = await openSignIn();
    await fireEvent.press(screen.getByText('Iniciar sesión'));
    await waitFor(() => expect(screen.getByText(/no son correctos/)).toBeTruthy());
    await fireEvent.press(screen.getByText('Iniciar sesión'));
    await waitFor(() => expect(screen.getByLabelText('Formulario abierto')).toBeTruthy());
  });

  test('a device storage failure after SIGNED_IN is still explained on the same screen', async () => {
    mockSavePrefs.mockRejectedValue(new Error('SecureStore unavailable'));
    mockSignIn.mockImplementation(async () => {
      (mockSubscribe.mock.calls[0][0] as (event: string, session: Session) => void)('SIGNED_IN', session);
      return { data: { session }, error: null };
    });
    const screen = await openSignIn();
    await fireEvent.press(screen.getByText('Iniciar sesión'));
    await waitFor(() => expect(screen.getByText(/No se pudo guardar el acceso seguro/)).toBeTruthy());
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe('ana@example.com');
    expect(mockStackMounted).toHaveBeenCalledTimes(1);
  });
});

describe('IMP-072 session refresh while active', () => {
  test.each(['TOKEN_REFRESHED', 'USER_UPDATED', 'SIGNED_IN'])('%s keeps the open form and never shows the loader', async (event) => {
    const screen = await openForm();
    mockOwnProfile.mockResolvedValue({ ...profile, first_name: 'Anita' });
    await emit(event, session);
    await waitFor(() => expect(mockAuth.profile?.first_name).toBe('Anita'));
    expect(new Set(mockStates)).toEqual(new Set(['active']));
    expect(screen.getByLabelText('Formulario abierto').props.value).toBe('borrador');
    expect(mockStackMounted).toHaveBeenCalledTimes(1);
  });

  test('reloadProfile updates the photo in place', async () => {
    await openForm();
    mockOwnProfile.mockResolvedValue({ ...profile, avatar_path: 'nueva.jpg' });
    await act(async () => { await mockAuth.reloadProfile(); });
    expect(mockAuth.profile?.avatar_path).toBe('nueva.jpg');
    expect(new Set(mockStates)).toEqual(new Set(['active']));
    expect(mockStackMounted).toHaveBeenCalledTimes(1);
  });

  test('losing the connection during a refresh keeps the session', async () => {
    await openForm();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new Error('Network request failed') });
    await emit('TOKEN_REFRESHED', session);
    expect(mockAuth.state).toBe('active');
    expect(mockAuth.profile?.id).toBe(user.id);
    expect(mockStackMounted).toHaveBeenCalledTimes(1);
  });

  test('a suspension found during a refresh leaves the app', async () => {
    await openForm();
    mockAccountStatus.mockResolvedValue('suspended');
    await emit('TOKEN_REFRESHED', session);
    expect(mockAuth.state).toBe('suspended');
    expect(mockAuth.profile).toBeNull();
  });

  test('a sign-out still closes the session', async () => {
    await openForm();
    await emit('SIGNED_OUT', null);
    expect(mockAuth.state).toBe('signedOut');
    expect(mockAuth.user).toBeNull();
    expect(mockAuth.profile).toBeNull();
  });

  test('a different account reloads everything', async () => {
    const screen = await openForm();
    let answer!: (value: unknown) => void;
    mockGetUser.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    mockOwnProfile.mockResolvedValue({ ...profile, id: other.id });
    await emit('SIGNED_IN', { user: other } as Session);
    expect(screen.getByText('Cargando global')).toBeTruthy();
    await act(async () => { answer({ data: { user: other }, error: null }); });
    await waitFor(() => expect(mockAuth.profile?.id).toBe(other.id));
    expect(mockStackMounted).toHaveBeenCalledTimes(2);
  });
});
