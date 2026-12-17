import { requestPasswordRecovery, updateCurrentPassword } from '@/modules/auth/password-service';

const mockReset = jest.fn();
const mockUpdate = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: { auth: {
    resetPasswordForEmail: (...args: unknown[]) => mockReset(...args),
    updateUser: (...args: unknown[]) => mockUpdate(...args),
  } },
}));

describe('servicio de contraseñas MOD-01', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockReset.mockResolvedValue({ error: null });
    mockUpdate.mockResolvedValue({ error: null });
  });

  it('normaliza el correo y usa el enlace profundo autorizado', async () => {
    await requestPasswordRecovery(' ana@example.com ');
    expect(mockReset).toHaveBeenCalledWith('ana@example.com', { redirectTo: 'contratame://reset-password' });
  });

  it('actualiza la contraseña mediante Supabase Auth', async () => {
    await updateCurrentPassword('nueva-clave');
    expect(mockUpdate).toHaveBeenCalledWith({ password: 'nueva-clave' });
  });

  it('propaga errores del proveedor de autenticación', async () => {
    mockReset.mockResolvedValue({ error: new Error('rate limit') });
    await expect(requestPasswordRecovery('ana@example.com')).rejects.toThrow('rate limit');
  });
});
