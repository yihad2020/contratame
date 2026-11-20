const mockSecureValues = new Map<string, string>();
const mockAuthenticate = jest.fn();
const mockHasHardware = jest.fn();
const mockIsEnrolled = jest.fn();
const mockSupportedTypes = jest.fn();
const mockEnrolledLevel = jest.fn();
const mockAsyncValues = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockAsyncValues.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => { mockAsyncValues.set(key, value); }),
    removeItem: jest.fn(async (key: string) => { mockAsyncValues.delete(key); }),
  },
}));

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: jest.fn(async (key: string) => mockSecureValues.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => { mockSecureValues.set(key, value); }),
  deleteItemAsync: jest.fn(async (key: string) => { mockSecureValues.delete(key); }),
}));

jest.mock('expo-local-authentication', () => ({
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  hasHardwareAsync: () => mockHasHardware(),
  isEnrolledAsync: () => mockIsEnrolled(),
  supportedAuthenticationTypesAsync: () => mockSupportedTypes(),
  getEnrolledLevelAsync: () => mockEnrolledLevel(),
  authenticateAsync: (options: unknown) => mockAuthenticate(options),
}));

import {
  authenticateWithBiometrics,
  authenticateWithBiometricsDetailed,
  disableBiometricAccess,
  forgetDeviceAccess,
  getDeviceSecurityPreferences,
  saveDeviceSecurityPreferences,
} from '@/modules/auth/device-security.native';

describe('device security preferences', () => {
  beforeEach(() => {
    mockSecureValues.clear();
    mockAsyncValues.clear();
    mockAsyncValues.set('contratame.install-marker', '1');
    jest.clearAllMocks();
    mockEnrolledLevel.mockResolvedValue(3);
    mockHasHardware.mockResolvedValue(true);
    mockIsEnrolled.mockResolvedValue(true);
    mockSupportedTypes.mockResolvedValue([1]);
    mockAuthenticate.mockResolvedValue({ success: true });
  });

  it('stores only the remembered email and access flags', async () => {
    await saveDeviceSecurityPreferences({
      email: 'persona@example.com ',
      rememberAccess: true,
      biometricEnabled: true,
    });

    expect([...mockSecureValues.values()]).toEqual(expect.arrayContaining(['true', 'persona@example.com']));
    expect([...mockSecureValues.keys()].some((key) => key.toLowerCase().includes('password'))).toBe(false);
    await expect(getDeviceSecurityPreferences()).resolves.toMatchObject({
      rememberedEmail: 'persona@example.com',
      rememberAccess: true,
      biometricEnabled: true,
      biometricAvailable: true,
      biometricLabel: 'Huella digital',
    });
  });

  it('does not enable biometrics when the device has no enrolled credential', async () => {
    mockSecureValues.set('contratame.auth.biometric-access', 'true');
    mockIsEnrolled.mockResolvedValue(false);

    await expect(getDeviceSecurityPreferences()).resolves.toMatchObject({
      biometricEnabled: false,
      biometricAvailable: false,
    });
  });

  it('removes the biometric shortcut without deleting the remembered email', async () => {
    await saveDeviceSecurityPreferences({ email: 'persona@example.com', rememberAccess: true, biometricEnabled: true });
    await disableBiometricAccess();

    expect(mockSecureValues.get('contratame.auth.remembered-email')).toBe('persona@example.com');
    expect(mockSecureValues.has('contratame.auth.biometric-access')).toBe(false);
  });

  it('returns the native authentication result', async () => {
    await expect(authenticateWithBiometrics('Desbloquea Contrátame!')).resolves.toBe(true);
    expect(mockAuthenticate).toHaveBeenCalledWith(expect.objectContaining({ promptMessage: 'Desbloquea Contrátame!' }));
  });

  it('IMP-031: clears biometrics when the enrolled biometric set changes', async () => {
    await saveDeviceSecurityPreferences({ email: 'persona@example.com', rememberAccess: true, biometricEnabled: true });
    mockSupportedTypes.mockResolvedValue([2]);

    await expect(getDeviceSecurityPreferences()).resolves.toMatchObject({ biometricEnabled: false, biometricChanged: true, rememberAccess: true });
    expect(mockSecureValues.has('contratame.auth.biometric-access')).toBe(false);
  });

  it('IMP-031: reports a change when biometrics was enabled but is no longer enrolled', async () => {
    await saveDeviceSecurityPreferences({ email: 'persona@example.com', rememberAccess: true, biometricEnabled: true });
    mockIsEnrolled.mockResolvedValue(false);

    await expect(getDeviceSecurityPreferences()).resolves.toMatchObject({ biometricEnabled: false, biometricChanged: true });
  });

  it('IMP-031: wipes keychain leftovers after a reinstall', async () => {
    await saveDeviceSecurityPreferences({ email: 'persona@example.com', rememberAccess: true, biometricEnabled: true });
    mockAsyncValues.clear();

    await expect(getDeviceSecurityPreferences()).resolves.toMatchObject({ resetAfterReinstall: true, rememberAccess: false, rememberedEmail: null, biometricEnabled: false });
    expect(mockSecureValues.size).toBe(0);
    expect(mockAsyncValues.get('contratame.install-marker')).toBe('1');
  });

  it('IMP-031: a fresh install without leftovers is not treated as a reinstall', async () => {
    mockAsyncValues.clear();
    await expect(getDeviceSecurityPreferences()).resolves.toMatchObject({ resetAfterReinstall: false });
  });

  it('IMP-031: turning remember access off or forgetting the device removes every value', async () => {
    await saveDeviceSecurityPreferences({ email: 'persona@example.com', rememberAccess: true, biometricEnabled: true });
    await saveDeviceSecurityPreferences({ email: 'persona@example.com', rememberAccess: false, biometricEnabled: false });
    expect(mockSecureValues.size).toBe(0);
    await saveDeviceSecurityPreferences({ email: 'persona@example.com', rememberAccess: true, biometricEnabled: true });
    await forgetDeviceAccess();
    expect(mockSecureValues.size).toBe(0);
  });

  it.each([
    [{ success: false, error: 'user_cancel' }, 'cancelled'],
    [{ success: false, error: 'lockout' }, 'lockout'],
    [{ success: false, error: 'not_enrolled' }, 'unavailable'],
    [{ success: false, error: 'user_fallback' }, 'fallback'],
    [{ success: false, error: 'authentication_failed' }, 'failed'],
  ])('IMP-031: maps %o to %s', async (result, outcome) => {
    mockAuthenticate.mockResolvedValue(result);
    await expect(authenticateWithBiometricsDetailed('x')).resolves.toBe(outcome);
  });

  it('IMP-031: a native error becomes "unavailable" instead of throwing', async () => {
    mockAuthenticate.mockRejectedValue(new Error('native crash'));
    await expect(authenticateWithBiometricsDetailed('x')).resolves.toBe('unavailable');
  });
});
