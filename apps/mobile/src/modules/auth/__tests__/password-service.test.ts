import { passwordChangeFailureMessage } from '@/modules/auth/auth-feedback';
import { changePassword, CurrentPasswordError, requestPasswordRecovery, updateCurrentPassword } from '@/modules/auth/password-service';

const mockReset = jest.fn();
const mockUpdate = jest.fn();
const mockCheckSignIn = jest.fn();
const mockCheckSignOut = jest.fn();

jest.mock('@/lib/supabase', () => ({
  createCredentialCheckClient: () => ({ auth: {
    signInWithPassword: (input: unknown) => mockCheckSignIn(input),
    signOut: (input: unknown) => mockCheckSignOut(input),
  } }),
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
    mockCheckSignIn.mockResolvedValue({ error: null });
    mockCheckSignOut.mockResolvedValue({ error: null });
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

  const change = { email: 'ana@example.com', currentPassword: 'clave-actual', newPassword: 'clave-nueva' };

  it('IMP-073: confirma la contraseña actual antes de cambiarla', async () => {
    await changePassword(change);
    expect(mockCheckSignIn).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'clave-actual' });
    expect(mockCheckSignOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(mockUpdate).toHaveBeenCalledWith({ password: 'clave-nueva', current_password: 'clave-actual' });
  });

  it('IMP-073: con la contraseña actual incorrecta no cambia nada', async () => {
    mockCheckSignIn.mockResolvedValue({ error: { code: 'invalid_credentials', message: 'Invalid login credentials' } });
    await expect(changePassword(change)).rejects.toBeInstanceOf(CurrentPasswordError);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('IMP-073: un fallo de conexión no se confunde con una contraseña incorrecta', async () => {
    mockCheckSignIn.mockResolvedValue({ error: new Error('Network request failed') });
    await expect(changePassword(change)).rejects.not.toBeInstanceOf(CurrentPasswordError);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('IMP-073: explica en español por qué no se guardó la contraseña nueva', () => {
    expect(passwordChangeFailureMessage({ code: 'same_password', message: 'New password should be different' })).toMatch(/diferente de la actual/);
    expect(passwordChangeFailureMessage({ code: 'weak_password', message: 'weak' })).toMatch(/fácil de adivinar/);
    expect(passwordChangeFailureMessage(new Error('Network request failed'))).toMatch(/conexión/);
    expect(passwordChangeFailureMessage(new Error('unexpected'))).toBe('No pudimos cambiar tu contraseña. Inténtalo de nuevo.');
  });
});
