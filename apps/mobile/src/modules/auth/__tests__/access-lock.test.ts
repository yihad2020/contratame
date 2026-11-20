import {
  biometricOutcomeMessage,
  canOfferBiometric,
  classifyBiometricResult,
  isExpiredSessionError,
  MAX_BIOMETRIC_ATTEMPTS,
  RELOCK_AFTER_MS,
  shouldRelockOnForeground,
} from '@/modules/auth/access-lock';

const base = { biometricEnabled: true, accountActive: true, alreadyLocked: false, backgroundedAt: 1_000, now: 1_000 + RELOCK_AFTER_MS };

describe('IMP-031 access lock rules', () => {
  test('re-locks only after the grace period in the background', () => {
    expect(shouldRelockOnForeground(base)).toBe(true);
    expect(shouldRelockOnForeground({ ...base, now: base.now - 1 })).toBe(false);
  });

  test('never re-locks without biometrics, inactive accounts, an existing lock or a background timestamp', () => {
    expect(shouldRelockOnForeground({ ...base, biometricEnabled: false })).toBe(false);
    expect(shouldRelockOnForeground({ ...base, accountActive: false })).toBe(false);
    expect(shouldRelockOnForeground({ ...base, alreadyLocked: true })).toBe(false);
    expect(shouldRelockOnForeground({ ...base, backgroundedAt: null })).toBe(false);
  });

  test('classifies native results', () => {
    expect(classifyBiometricResult({ success: true })).toBe('success');
    expect(classifyBiometricResult({ success: false, error: 'system_cancel' })).toBe('cancelled');
    expect(classifyBiometricResult({ success: false, error: 'passcode_not_set' })).toBe('unavailable');
    expect(classifyBiometricResult({ success: false, error: 'timeout' })).toBe('failed');
    expect(classifyBiometricResult(null)).toBe('failed');
  });

  test('stops offering biometrics after lockout, unavailability or too many failures', () => {
    expect(canOfferBiometric(null, 0)).toBe(true);
    expect(canOfferBiometric('cancelled', 0)).toBe(true);
    expect(canOfferBiometric('failed', MAX_BIOMETRIC_ATTEMPTS)).toBe(false);
    expect(canOfferBiometric('lockout', 0)).toBe(false);
    expect(canOfferBiometric('unavailable', 0)).toBe(false);
  });

  test('messages point to the password fallback', () => {
    expect(biometricOutcomeMessage('success', 0)).toBeNull();
    expect(biometricOutcomeMessage('failed', MAX_BIOMETRIC_ATTEMPTS)).toMatch(/contraseña/);
    expect(biometricOutcomeMessage('lockout', 0)).toMatch(/contraseña/);
  });

  test('detects expired or revoked sessions but not network errors', () => {
    expect(isExpiredSessionError({ name: 'AuthSessionMissingError' })).toBe(true);
    expect(isExpiredSessionError({ code: 'refresh_token_not_found' })).toBe(true);
    expect(isExpiredSessionError({ status: 401, message: 'x' })).toBe(true);
    expect(isExpiredSessionError({ message: 'Invalid Refresh Token: Already Used' })).toBe(true);
    expect(isExpiredSessionError(new Error('Network request failed'))).toBe(false);
    expect(isExpiredSessionError({ code: '42501', message: 'permission denied' })).toBe(false);
  });
});
