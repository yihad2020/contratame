import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { REMEMBER_ACCESS_KEY } from '@/lib/remember-access-flag';
import { classifyBiometricResult, type BiometricOutcome } from '@/modules/auth/access-lock';
import type { DeviceSecurityPreferences } from '@/modules/auth/device-security.types';

const REMEMBERED_EMAIL_KEY = 'contratame.auth.remembered-email';
const BIOMETRIC_ACCESS_KEY = 'contratame.auth.biometric-access';
const BIOMETRIC_SIGNATURE_KEY = 'contratame.auth.biometric-signature';
/** AsyncStorage is wiped on uninstall; the iOS keychain is not. */
const INSTALL_MARKER_KEY = 'contratame.install-marker';

const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const ALL_KEYS = [REMEMBER_ACCESS_KEY, REMEMBERED_EMAIL_KEY, BIOMETRIC_ACCESS_KEY, BIOMETRIC_SIGNATURE_KEY];

async function deleteAll() {
  await Promise.all(ALL_KEYS.map((key) => SecureStore.deleteItemAsync(key)));
}

/**
 * Best-effort enrollment fingerprint: authentication types and enrolled level.
 * expo-local-authentication cannot detect a new fingerprint of the same type;
 * that limitation is documented in IMP-031.
 */
async function currentBiometricSignature() {
  let types: number[] = [];
  let level = -1;
  try { types = await LocalAuthentication.supportedAuthenticationTypesAsync(); } catch { types = []; }
  try { level = await LocalAuthentication.getEnrolledLevelAsync(); } catch { level = -1; }
  return `${[...types].sort().join(',')}|${level}`;
}

async function detectReinstall() {
  const marker = await AsyncStorage.getItem(INSTALL_MARKER_KEY).catch(() => 'unknown');
  if (marker) return false;
  const leftovers = await Promise.all(ALL_KEYS.map((key) => SecureStore.getItemAsync(key)));
  await AsyncStorage.setItem(INSTALL_MARKER_KEY, '1').catch(() => undefined);
  if (leftovers.every((value) => value === null)) return false;
  await deleteAll();
  return true;
}

export async function getDeviceSecurityPreferences(): Promise<DeviceSecurityPreferences> {
  const resetAfterReinstall = await detectReinstall();
  const [rememberAccessValue, rememberedEmail, biometricAccessValue, storedSignature, hasHardware, isEnrolled, authenticationTypes] = await Promise.all([
    SecureStore.getItemAsync(REMEMBER_ACCESS_KEY),
    SecureStore.getItemAsync(REMEMBERED_EMAIL_KEY),
    SecureStore.getItemAsync(BIOMETRIC_ACCESS_KEY),
    SecureStore.getItemAsync(BIOMETRIC_SIGNATURE_KEY),
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ]);
  const biometricAvailable = hasHardware && isEnrolled;
  const supportsFingerprint = authenticationTypes.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
  const rememberAccess = rememberAccessValue === 'true';
  const biometricRequested = rememberAccess && biometricAccessValue === 'true';

  let biometricChanged = false;
  if (biometricRequested) {
    if (!biometricAvailable) biometricChanged = true;
    else if (storedSignature && storedSignature !== await currentBiometricSignature()) biometricChanged = true;
  }
  if (biometricChanged) {
    await Promise.all([SecureStore.deleteItemAsync(BIOMETRIC_ACCESS_KEY), SecureStore.deleteItemAsync(BIOMETRIC_SIGNATURE_KEY)]);
  }

  return {
    rememberedEmail: rememberAccess ? rememberedEmail : null,
    rememberAccess,
    biometricEnabled: biometricRequested && biometricAvailable && !biometricChanged,
    biometricAvailable,
    biometricLabel: supportsFingerprint ? 'Huella digital' : 'Biometría',
    biometricChanged,
    resetAfterReinstall,
  };
}

export async function saveDeviceSecurityPreferences(input: {
  email: string;
  rememberAccess: boolean;
  biometricEnabled: boolean;
}) {
  if (!input.rememberAccess) {
    await deleteAll();
    return;
  }

  await Promise.all([
    SecureStore.setItemAsync(REMEMBER_ACCESS_KEY, 'true', secureStoreOptions),
    SecureStore.setItemAsync(REMEMBERED_EMAIL_KEY, input.email.trim(), secureStoreOptions),
    input.biometricEnabled
      ? SecureStore.setItemAsync(BIOMETRIC_ACCESS_KEY, 'true', secureStoreOptions)
      : SecureStore.deleteItemAsync(BIOMETRIC_ACCESS_KEY),
    input.biometricEnabled
      ? currentBiometricSignature().then((signature) => SecureStore.setItemAsync(BIOMETRIC_SIGNATURE_KEY, signature, secureStoreOptions))
      : SecureStore.deleteItemAsync(BIOMETRIC_SIGNATURE_KEY),
  ]);
}

export async function disableBiometricAccess() {
  await Promise.all([SecureStore.deleteItemAsync(BIOMETRIC_ACCESS_KEY), SecureStore.deleteItemAsync(BIOMETRIC_SIGNATURE_KEY)]);
}

/** IMP-031: "Dejar de recordar este dispositivo" removes every remembered value. */
export async function forgetDeviceAccess() {
  await deleteAll();
}

export async function authenticateWithBiometricsDetailed(promptMessage: string): Promise<BiometricOutcome> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancelar',
      fallbackLabel: 'Usar contraseña',
      disableDeviceFallback: false,
    });
    return classifyBiometricResult(result as { success: boolean; error?: string });
  } catch {
    return 'unavailable';
  }
}

export async function authenticateWithBiometrics(promptMessage: string) {
  return (await authenticateWithBiometricsDetailed(promptMessage)) === 'success';
}
