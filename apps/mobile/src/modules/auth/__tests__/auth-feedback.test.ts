import { AuthUserError, classifyAuthFailure, signInFailureMessage } from '@/modules/auth/auth-feedback';

describe('IMP-046 classifyAuthFailure', () => {
  test('rate limit by code or status', () => {
    expect(classifyAuthFailure({ code: 'over_email_send_rate_limit', message: 'x' }).kind).toBe('rateLimit');
    expect(classifyAuthFailure({ status: 429, message: 'x' }).kind).toBe('rateLimit');
    expect(classifyAuthFailure({ code: 'over_email_send_rate_limit' }).retryable).toBe(false);
  });

  test('network failures are retryable', () => {
    const result = classifyAuthFailure(new TypeError('Network request failed'));
    expect(result).toMatchObject({ kind: 'network', title: 'No pudimos conectar', retryable: true });
  });

  test('expired confirmation links', () => {
    expect(classifyAuthFailure({ code: 'otp_expired', message: 'Email link is invalid or has expired' }).kind).toBe('expiredLink');
  });

  test('unknown errors keep the original detail visible', () => {
    const result = classifyAuthFailure(new Error('Database error saving new user'));
    expect(result.kind).toBe('unknown');
    expect(result.detail).toBe('Database error saving new user');
  });
});

describe('IMP-072 signInFailureMessage', () => {
  test.each([
    [{ code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' }, /no son correctos/],
    [{ message: 'Invalid login credentials' }, /no son correctos/],
    [{ code: 'email_not_confirmed', message: 'Email not confirmed' }, /todavía no está confirmado/],
    [{ code: 'over_request_rate_limit', status: 429, message: 'Request rate limit reached' }, /demasiados intentos/],
    [{ code: 'user_banned', status: 403, message: 'User is banned' }, /Contacta a soporte/],
    [{ code: 'validation_failed', status: 400, message: 'missing email or phone' }, /correo esté bien escrito/],
    [{ name: 'AuthRetryableFetchError', status: 0, message: 'Network request failed' }, /No pudimos conectar/],
    [{ name: 'AuthRetryableFetchError', status: 503, message: '{}' }, /no está disponible/],
    [new Error('Something unexpected'), /^No pudimos iniciar sesión/],
    [undefined, /^No pudimos iniciar sesión/],
  ])('%j is explained in Spanish', (error, expected) => {
    expect(signInFailureMessage(error)).toMatch(expected);
  });

  test('keeps messages already written for the user', () => {
    expect(signInFailureMessage(new AuthUserError('Inténtalo aquí.'))).toBe('Inténtalo aquí.');
  });
});
