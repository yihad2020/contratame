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
