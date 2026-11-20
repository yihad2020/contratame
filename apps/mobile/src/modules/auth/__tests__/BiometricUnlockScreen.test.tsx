import { act, fireEvent, render } from '@testing-library/react-native';

import { BiometricUnlockScreen } from '@/modules/auth/BiometricUnlockScreen';

const mockUnlock = jest.fn();
const mockContinue = jest.fn();
jest.mock('@/modules/auth/auth-context', () => ({
  useAuth: () => ({ biometricLabel: 'Huella digital', unlockWithBiometrics: mockUnlock, continueWithPassword: mockContinue }),
}));
jest.mock('@/components/brand/AuthGlassScreen', () => {
  const { View } = jest.requireActual('react-native');
  return { AuthGlassScreen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});

beforeEach(() => jest.clearAllMocks());

describe('IMP-031 BiometricUnlockScreen', () => {
  test('prompts automatically exactly once and does not re-prompt after a cancel', async () => {
    mockUnlock.mockResolvedValue('cancelled');
    const screen = await render(<BiometricUnlockScreen />);
    await act(async () => undefined);
    expect(mockUnlock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Cancelaste la verificación/)).toBeTruthy();
    await screen.rerender(<BiometricUnlockScreen />);
    await act(async () => undefined);
    expect(mockUnlock).toHaveBeenCalledTimes(1);
  });

  test('after three failures only the password is offered', async () => {
    mockUnlock.mockResolvedValue('failed');
    const screen = await render(<BiometricUnlockScreen />);
    await act(async () => undefined);
    await fireEvent.press(screen.getByText('Usar huella digital'));
    await fireEvent.press(screen.getByText('Usar huella digital'));
    expect(mockUnlock).toHaveBeenCalledTimes(3);
    expect(screen.queryByText('Usar huella digital')).toBeNull();
    expect(screen.getByText(/Demasiados intentos/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Usar correo y contraseña'));
    expect(mockContinue).toHaveBeenCalledTimes(1);
  });

  test('a lockout hides the biometric option immediately', async () => {
    mockUnlock.mockResolvedValue('lockout');
    const screen = await render(<BiometricUnlockScreen />);
    await act(async () => undefined);
    expect(screen.queryByText('Usar huella digital')).toBeNull();
    expect(screen.getByText(/bloqueada temporalmente/)).toBeTruthy();
  });
});
