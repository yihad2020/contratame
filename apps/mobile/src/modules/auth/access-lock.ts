/**
 * IMP-031 — pure rules for remembered access and the biometric lock.
 */

/** Re-lock after the app spent at least this long in the background. */
export const RELOCK_AFTER_MS = 30_000;

/** After this many failed biometric attempts, only the password is offered. */
export const MAX_BIOMETRIC_ATTEMPTS = 3;

export type BiometricOutcome = 'success' | 'cancelled' | 'fallback' | 'failed' | 'lockout' | 'unavailable';

export function shouldRelockOnForeground(input: {
  biometricEnabled: boolean;
  accountActive: boolean;
  alreadyLocked: boolean;
  backgroundedAt: number | null;
  now: number;
}) {
  if (!input.biometricEnabled || !input.accountActive || input.alreadyLocked || input.backgroundedAt === null) return false;
  return input.now - input.backgroundedAt >= RELOCK_AFTER_MS;
}

export function classifyBiometricResult(result: { success: boolean; error?: string } | null | undefined): BiometricOutcome {
  if (!result) return 'failed';
  if (result.success) return 'success';
  switch (result.error) {
    case 'user_cancel':
    case 'system_cancel':
    case 'app_cancel':
      return 'cancelled';
    case 'user_fallback':
      return 'fallback';
    case 'lockout':
      return 'lockout';
    case 'not_enrolled':
    case 'not_available':
    case 'passcode_not_set':
      return 'unavailable';
    default:
      return 'failed';
  }
}

export function biometricOutcomeMessage(outcome: BiometricOutcome, attempts: number) {
  switch (outcome) {
    case 'success':
      return null;
    case 'cancelled':
      return 'Cancelaste la verificación. Puedes intentarlo de nuevo o usar tu contraseña.';
    case 'fallback':
      return 'Ingresa con tu correo y contraseña.';
    case 'lockout':
      return 'La biometría está bloqueada temporalmente en este dispositivo. Usa tu contraseña.';
    case 'unavailable':
      return 'La biometría ya no está disponible en este dispositivo. Usa tu contraseña.';
    default:
      return attempts >= MAX_BIOMETRIC_ATTEMPTS
        ? 'Demasiados intentos. Usa tu contraseña para continuar.'
        : 'No se pudo verificar tu identidad. Inténtalo de nuevo o usa tu contraseña.';
  }
}

/** Biometric entry is offered only while it can still succeed. */
export function canOfferBiometric(outcome: BiometricOutcome | null, attempts: number) {
  if (outcome === 'lockout' || outcome === 'unavailable') return false;
  return attempts < MAX_BIOMETRIC_ATTEMPTS;
}

/** Supabase errors meaning the stored session can no longer be used. */
export function isExpiredSessionError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const detail = error as { name?: unknown; code?: unknown; status?: unknown; message?: unknown };
  if (detail.name === 'AuthSessionMissingError') return true;
  if (typeof detail.code === 'string' && ['session_expired', 'session_not_found', 'refresh_token_not_found', 'refresh_token_already_used', 'user_not_found', 'bad_jwt'].includes(detail.code)) return true;
  if (detail.status === 401 || detail.status === 403) return true;
  return typeof detail.message === 'string' && /invalid refresh token|jwt expired|session.*(expired|missing)/i.test(detail.message);
}

export const sessionNotices = {
  expired: 'Tu sesión expiró. Inicia sesión de nuevo.',
  biometricChanged: 'La biometría de este dispositivo cambió. Ingresa con tu contraseña para volver a activarla.',
  reinstall: 'Por seguridad, vuelve a configurar el acceso recordado en este dispositivo.',
  forgotten: 'Este dispositivo ya no recuerda tu acceso.',
} as const;
