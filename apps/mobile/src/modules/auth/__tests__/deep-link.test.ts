import { establishSessionFromUrl, isPasswordRecoveryUrl, isSupportedAuthCallbackUrl, PASSWORD_RESET_REDIRECT_URL } from '@/modules/auth/deep-link';

jest.mock('@/lib/supabase', () => ({ supabase: { auth: {} } }));

describe('enlaces de recuperación MOD-01', () => {
  it('reconoce la ruta nativa y el tipo recovery de Supabase', () => {
    expect(PASSWORD_RESET_REDIRECT_URL).toBe('contratame://reset-password');
    expect(isPasswordRecoveryUrl('contratame://reset-password?code=abc')).toBe(true);
    expect(isPasswordRecoveryUrl('contratame://verify-email#type=recovery&access_token=a&refresh_token=b')).toBe(true);
  });

  it('no confunde la confirmación de correo con recuperación', () => {
    expect(isPasswordRecoveryUrl('contratame://verify-email?code=abc')).toBe(false);
  });

  it('acepta únicamente callbacks nativos registrados, sin credenciales en la URL', () => {
    expect(isSupportedAuthCallbackUrl('contratame://verify-email?code=abc')).toBe(true);
    expect(isSupportedAuthCallbackUrl('contratame://reset-password?code=abc')).toBe(true);
    expect(isSupportedAuthCallbackUrl('https://example.com/reset-password?code=abc')).toBe(false);
    expect(isSupportedAuthCallbackUrl('contratame://profile?type=recovery&access_token=a&refresh_token=b')).toBe(false);
    expect(isSupportedAuthCallbackUrl('contratame://user:secret@reset-password?code=abc')).toBe(false);
  });

  it('rechaza un origen no autorizado antes de establecer una sesión', async () => {
    await expect(establishSessionFromUrl('https://attacker.invalid/reset-password?code=abc'))
      .rejects.toThrow('no es válido');
  });
});
