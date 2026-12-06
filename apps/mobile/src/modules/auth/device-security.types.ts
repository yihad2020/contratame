import type { BiometricOutcome } from '@/modules/auth/access-lock';

export type DeviceSecurityPreferences = {
  rememberedEmail: string | null;
  rememberAccess: boolean;
  biometricEnabled: boolean;
  biometricAvailable: boolean;
  biometricLabel: 'Huella digital' | 'Biometría';
  /** IMP-031: biometrics was enabled but the enrolled set or availability changed. */
  biometricChanged: boolean;
  /** IMP-031: stale keychain values survived a reinstall and were cleared. */
  resetAfterReinstall: boolean;
};

export type { BiometricOutcome };
