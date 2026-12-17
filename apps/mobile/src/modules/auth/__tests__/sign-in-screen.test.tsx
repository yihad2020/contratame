import { fireEvent, render } from '@testing-library/react-native';

import SignInScreen from '@/app/(auth)/sign-in';

const mockSignIn = jest.fn().mockResolvedValue(undefined);
const mockConfirm = jest.fn().mockResolvedValue(true);
jest.mock('@/modules/auth/auth-context', () => ({
  useAuth: () => ({
    biometricAvailable: true,
    biometricEnabled: false,
    biometricLabel: 'Huella digital',
    clearSessionNotice: jest.fn(),
    confirmBiometricSetup: mockConfirm,
    rememberedEmail: null,
    rememberAccess: false,
    sessionNotice: null,
    signIn: mockSignIn,
  }),
}));
jest.mock('@/components/brand/AuthGlassScreen', () => {
  const { View } = jest.requireActual('react-native');
  return {
    AuthGlassScreen: ({ children, showLogo }: { children?: unknown; showLogo?: boolean }) => (
      <View testID={showLogo === false ? 'auth-without-logo' : 'auth-with-logo'}>{children as never}</View>
    ),
  };
});
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return { Link: ({ children }: { children?: unknown }) => <Text>{children as never}</Text> };
});

beforeEach(() => jest.clearAllMocks());

describe('IMP-033 SignInScreen header', () => {
  test('the bear greets inside the card, without the logo pill or the eyebrow', async () => {
    const screen = await render(<SignInScreen />);
    expect(screen.getByTestId('auth-without-logo')).toBeTruthy();
    expect(screen.getByTestId('welcome-bear')).toBeTruthy();
    expect(screen.getByText('¡Bienvenido\nde nuevo!')).toBeTruthy();
    expect(screen.getByText('Inicia sesión para continuar.')).toBeTruthy();
    expect(screen.getByText('¿Olvidaste tu contraseña?')).toBeTruthy();
    expect(screen.queryByText('TALENTO CERCA DE TI')).toBeNull();
  });

  test('remember-access and biometric preferences still work', async () => {
    const screen = await render(<SignInScreen />);
    await fireEvent.press(screen.getByText('Ingresar con huella digital'));
    const [remember] = screen.getAllByRole('checkbox');
    expect(remember.props.accessibilityState).toEqual({ checked: true });
    await fireEvent.press(remember);
    const [, biometric] = screen.getAllByRole('checkbox');
    expect(biometric.props.accessibilityState).toEqual({ checked: false });
  });

  test('IMP-035: fingerprint + remember access are confirmed and passed to sign-in', async () => {
    const screen = await render(<SignInScreen />);
    await fireEvent.changeText(screen.getByLabelText('Correo electrónico'), ' ana@example.com ');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreta123');
    await fireEvent.press(screen.getByText('Ingresar con huella digital'));
    await fireEvent.press(screen.getByText('Iniciar sesión'));
    expect(mockConfirm).toHaveBeenCalledTimes(1);
    expect(mockSignIn).toHaveBeenCalledWith(' ana@example.com ', 'secreta123', { rememberAccess: true, enableBiometrics: true });
  });

  test('IMP-035: without remember access the session is not remembered and no prompt is shown', async () => {
    const screen = await render(<SignInScreen />);
    await fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreta123');
    await fireEvent.press(screen.getByText('Iniciar sesión'));
    expect(mockConfirm).not.toHaveBeenCalled();
    expect(mockSignIn).toHaveBeenCalledWith('ana@example.com', 'secreta123', { rememberAccess: false, enableBiometrics: false });
  });
});
