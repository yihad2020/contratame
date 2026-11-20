import type { BiometricOutcome } from '@/modules/auth/access-lock';
import type { DeviceSecurityPreferences } from '@/modules/auth/device-security.types';

const unsupportedPreferences: DeviceSecurityPreferences = {
  rememberedEmail: null,
  rememberAccess: false,
  biometricEnabled: false,
  biometricAvailable: false,
  biometricLabel: 'Biometría',
  biometricChanged: false,
  resetAfterReinstall: false,
};

export async function getDeviceSecurityPreferences() {
  return unsupportedPreferences;
}

export async function saveDeviceSecurityPreferences(_input: {
  email: string;
  rememberAccess: boolean;
  biometricEnabled: boolean;
}) {}

export async function disableBiometricAccess() {}

export async function forgetDeviceAccess() {}

export async function authenticateWithBiometricsDetailed(_promptMessage: string): Promise<BiometricOutcome> {
  return 'unavailable';
}

export async function authenticateWithBiometrics(_promptMessage: string) {
  return false;
}
