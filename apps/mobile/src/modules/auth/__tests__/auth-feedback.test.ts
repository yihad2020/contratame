import { classifyAuthFailure } from '@/modules/auth/auth-feedback';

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
