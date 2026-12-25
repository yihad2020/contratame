import { LargeSecureStore, RememberAwareAuthStorage } from '@/lib/auth-storage.native';

const mockEncryptedValues = new Map<string, string>();
const mockSecureKeys = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockEncryptedValues.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => { mockEncryptedValues.set(key, value); }),
    removeItem: jest.fn(async (key: string) => { mockEncryptedValues.delete(key); }),
  },
}));

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED: 'WHEN_UNLOCKED',
  getItemAsync: jest.fn(async (key: string) => mockSecureKeys.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => { mockSecureKeys.set(key, value); }),
  deleteItemAsync: jest.fn(async (key: string) => { mockSecureKeys.delete(key); }),
}));

describe('almacenamiento seguro nativo de sesión', () => {
  beforeEach(() => {
    mockEncryptedValues.clear();
    mockSecureKeys.clear();
  });

  it('cifra y recupera una sesión mayor al tamaño directo práctico de SecureStore', async () => {
    const storage = new LargeSecureStore();
    const largeSession = JSON.stringify({ access_token: 'a'.repeat(5000), refresh_token: 'r'.repeat(5000) });

    await storage.setItem('supabase-session', largeSession);

    expect(mockEncryptedValues.get('supabase-session')).not.toBe(largeSession);
    expect(mockSecureKeys.get('supabase-session')).toHaveLength(64);
    await expect(storage.getItem('supabase-session')).resolves.toBe(largeSession);
  });

  it('elimina tanto el valor cifrado como su clave segura', async () => {
    const storage = new LargeSecureStore();
    await storage.setItem('supabase-session', 'session-value');

    await storage.removeItem('supabase-session');

    expect(mockEncryptedValues.has('supabase-session')).toBe(false);
    expect(mockSecureKeys.has('supabase-session')).toBe(false);
  });

  it('IMP-031: un valor corrupto o sin clave se elimina y se trata como sin sesión', async () => {
    const storage = new LargeSecureStore();
    mockEncryptedValues.set('supabase-session', 'zz-not-hex');
    mockSecureKeys.set('supabase-session', 'a'.repeat(64));
    await expect(storage.getItem('supabase-session')).resolves.toBeNull();
    expect(mockEncryptedValues.has('supabase-session')).toBe(false);

    mockEncryptedValues.set('orphan', 'abcd');
    await expect(storage.getItem('orphan')).resolves.toBeNull();
    expect(mockEncryptedValues.has('orphan')).toBe(false);
  });
});

describe('IMP-031 sesión según «Recordar acceso»', () => {
  beforeEach(() => {
    mockEncryptedValues.clear();
    mockSecureKeys.clear();
  });

  it('sin recordar acceso, la sesión vive solo en memoria y se purga la copia anterior', async () => {
    const legacy = new LargeSecureStore();
    await legacy.setItem('sb-auth-token', 'sesion-antigua');
    const storage = new RememberAwareAuthStorage();

    await expect(storage.getItem('sb-auth-token')).resolves.toBeNull();
    expect(mockEncryptedValues.has('sb-auth-token')).toBe(false);
    await storage.setItem('sb-auth-token', 'sesion-nueva');
    expect(mockEncryptedValues.has('sb-auth-token')).toBe(false);
    await expect(storage.getItem('sb-auth-token')).resolves.toBe('sesion-nueva');
  });

  it('IMP-073: el verificador del enlace de correo sobrevive al cierre de la app sin recordar acceso', async () => {
    const storage = new RememberAwareAuthStorage();
    await storage.setItem('sb-auth-token', 'sesion');
    await storage.setItem('sb-auth-token-code-verifier', 'verificador');
    await storage.setPersistence(false);
    expect(mockEncryptedValues.get('sb-auth-token-code-verifier')).not.toBe('verificador');

    const reopened = new RememberAwareAuthStorage();
    await expect(reopened.getItem('sb-auth-token')).resolves.toBeNull();
    await expect(reopened.getItem('sb-auth-token-code-verifier')).resolves.toBe('verificador');
    await reopened.removeItem('sb-auth-token-code-verifier');
    expect(mockEncryptedValues.has('sb-auth-token-code-verifier')).toBe(false);
  });

  it('con recordar acceso, persiste cifrada', async () => {
    mockSecureKeys.set('contratame.auth.remember-access', 'true');
    const storage = new RememberAwareAuthStorage();
    await storage.setItem('sb-auth-token', 'sesion');
    expect(mockEncryptedValues.has('sb-auth-token')).toBe(true);
    await expect(new RememberAwareAuthStorage().getItem('sb-auth-token')).resolves.toBe('sesion');
  });

  it('desactivar la persistencia borra la copia en disco y mantiene la sesión actual', async () => {
    mockSecureKeys.set('contratame.auth.remember-access', 'true');
    const storage = new RememberAwareAuthStorage();
    await storage.setItem('sb-auth-token', 'sesion');

    await storage.setPersistence(false);

    expect(mockEncryptedValues.has('sb-auth-token')).toBe(false);
    await expect(storage.getItem('sb-auth-token')).resolves.toBe('sesion');
  });

  it('activar la persistencia escribe la sesión en memoria al disco', async () => {
    const storage = new RememberAwareAuthStorage();
    await storage.setItem('sb-auth-token', 'sesion');
    await storage.setPersistence(true);
    expect(mockEncryptedValues.has('sb-auth-token')).toBe(true);
  });
});
