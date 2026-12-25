/**
 * IMP-046: presentation-only classification of Supabase Auth failures so the
 * screens can say what happened and what to do next. It does not change any
 * auth behaviour; it only reads the error code/message that Supabase returns.
 */
export type AuthFailureKind = 'network' | 'rateLimit' | 'expiredLink' | 'unknown';

export type AuthFailureFeedback = {
  kind: AuthFailureKind;
  title: string;
  message: string;
  /** True when trying the same action again can help right away. */
  retryable: boolean;
  /** Original server message, shown as a secondary detail when nothing more specific applies. */
  detail?: string;
};

/** An error whose message is already written for the user. */
export class AuthUserError extends Error {}

/** IMP-072: Spanish explanation for a failed sign-in; the raw server text is never shown. */
export function signInFailureMessage(error: unknown): string {
  if (error instanceof AuthUserError) return error.message;
  const detail = error && typeof error === 'object' ? error as { name?: unknown; code?: unknown; message?: unknown; status?: unknown } : {};
  const code = typeof detail.code === 'string' ? detail.code : '';
  const message = typeof detail.message === 'string' ? detail.message : '';
  const status = typeof detail.status === 'number' ? detail.status : null;

  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return 'El correo o la contraseña no son correctos. Revísalos e inténtalo de nuevo.';
  }
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
    return 'Tu correo todavía no está confirmado. Abre el enlace que te enviamos y vuelve a ingresar.';
  }
  if (code === 'over_request_rate_limit' || status === 429 || /rate limit|too many/i.test(message)) {
    return 'Hiciste demasiados intentos. Espera unos minutos antes de volver a ingresar.';
  }
  if (code === 'user_banned') return 'Esta cuenta no puede ingresar en este momento. Contacta a soporte.';
  if (code === 'validation_failed') return 'Revisa que el correo esté bien escrito y que hayas ingresado tu contraseña.';
  if (status !== null && status >= 500) {
    return 'El servicio no está disponible en este momento. Inténtalo de nuevo en unos minutos.';
  }
  if (detail.name === 'AuthRetryableFetchError' || /network|fetch|timeout|timed out/i.test(message)) {
    return 'No pudimos conectar. Revisa tu conexión a internet e inténtalo de nuevo.';
  }
  return 'No pudimos iniciar sesión. Inténtalo de nuevo.';
}

/** IMP-073: explanation on the sign-in screen when an email link could not open a session. */
export function authLinkFailureMessage(error: unknown, recovery: boolean): string {
  if (classifyAuthFailure(error).kind === 'network') {
    return 'No pudimos conectar. Revisa tu conexión y vuelve a abrir el enlace del correo.';
  }
  return recovery
    ? 'El enlace para cambiar tu contraseña venció o no corresponde a este teléfono. Solicita uno nuevo y ábrelo aquí.'
    : 'No pudimos ingresar desde el enlace. Si ya confirmaste tu correo, inicia sesión con tu contraseña.';
}

/** IMP-073: failure while saving a new password from the account settings. */
export function passwordChangeFailureMessage(error: unknown): string {
  if (error instanceof AuthUserError) return error.message;
  const code = error && typeof error === 'object' ? (error as { code?: unknown }).code : null;
  if (code === 'same_password') return 'La contraseña nueva debe ser diferente de la actual.';
  if (code === 'weak_password') return 'La contraseña nueva es muy fácil de adivinar. Elige otra.';
  const { kind } = classifyAuthFailure(error);
  if (kind === 'rateLimit') return 'Hiciste demasiados intentos. Espera unos minutos antes de volver a intentarlo.';
  if (kind === 'network') return 'No pudimos conectar. Revisa tu conexión a internet e inténtalo de nuevo.';
  return 'No pudimos cambiar tu contraseña. Inténtalo de nuevo.';
}

export function classifyAuthFailure(error: unknown): AuthFailureFeedback {
  const detail = error && typeof error === 'object' ? error as { code?: unknown; message?: unknown; status?: unknown } : {};
  const code = typeof detail.code === 'string' ? detail.code : '';
  const message = typeof detail.message === 'string' ? detail.message : typeof error === 'string' ? error : '';

  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || detail.status === 429 || /rate limit|too many/i.test(message)) {
    return {
      kind: 'rateLimit',
      title: 'Demasiados intentos',
      message: 'Por seguridad hay un límite de envíos. Espera unos minutos antes de intentarlo otra vez.',
      retryable: false,
    };
  }
  if (/network|fetch|timeout|timed out|conectar/i.test(message)) {
    return {
      kind: 'network',
      title: 'No pudimos conectar',
      message: 'Revisa tu conexión a internet e inténtalo de nuevo. No perdiste ningún dato.',
      retryable: true,
    };
  }
  if (code === 'otp_expired' || /expired|invalid.*(link|token)|(link|token).*invalid/i.test(message)) {
    return {
      kind: 'expiredLink',
      title: 'El enlace ya no es válido',
      message: 'El enlace de confirmación venció o ya se usó. Pide un correo nuevo e intenta otra vez.',
      retryable: false,
    };
  }
  return {
    kind: 'unknown',
    title: 'No se pudo completar la acción',
    message: 'Inténtalo de nuevo. Si el problema continúa, cierra sesión y vuelve a ingresar.',
    retryable: true,
    detail: message || undefined,
  };
}
