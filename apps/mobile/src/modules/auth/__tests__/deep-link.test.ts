import { isPasswordRecoveryUrl, PASSWORD_RESET_REDIRECT_URL } from '@/modules/auth/deep-link';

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
});
