import { establishSessionFromUrl, isPasswordRecoveryUrl, isSupportedAuthCallbackUrl, PASSWORD_RESET_REDIRECT_URL } from '@/modules/auth/deep-link';

const mockExchange = jest.fn();
const mockSetSession = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { exchangeCodeForSession: (code: string) => mockExchange(code), setSession: () => mockSetSession() } },
}));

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

  it('IMP-073: canjea el código PKCE del enlace', async () => {
    const session = { user: { id: 'u1' } };
    mockExchange.mockResolvedValue({ data: { session }, error: null });
    await expect(establishSessionFromUrl('contratame://verify-email?code=abc')).resolves.toBe(session);
    expect(mockExchange).toHaveBeenCalledWith('abc');
  });

  it.each([
    'contratame://verify-email#access_token=a&refresh_token=b',
    'contratame://reset-password?access_token=a&refresh_token=b&type=recovery',
    'contratame://verify-email#error=access_denied&error_code=otp_expired',
  ])('IMP-073: no abre sesión sin código: %s', async (url) => {
    await expect(establishSessionFromUrl(url)).rejects.toThrow('venció o no es válido');
    expect(mockSetSession).not.toHaveBeenCalled();
  });

  it('IMP-073: propaga el rechazo del canje', async () => {
    mockExchange.mockResolvedValue({ data: { session: null }, error: new Error('bad code') });
    await expect(establishSessionFromUrl('contratame://verify-email?code=x')).rejects.toThrow('bad code');
  });
});
