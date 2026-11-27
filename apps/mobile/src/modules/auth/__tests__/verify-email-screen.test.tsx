import { fireEvent, render } from '@testing-library/react-native';

import AccountErrorScreen from '@/app/account-error';
import VerifyEmailScreen from '@/app/verify-email';

const mockAuth = {
  state: 'verificationRequired',
  pendingEmail: 'ana@example.com' as string | null,
  errorMessage: null as string | null,
  resendConfirmation: jest.fn(),
  checkVerification: jest.fn(),
  signOut: jest.fn(),
  reloadProfile: jest.fn(),
};
jest.mock('@/modules/auth/auth-context', () => ({ useAuth: () => mockAuth }));
jest.mock('expo-router', () => ({ Redirect: () => null }));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});

jest.setTimeout(30000);
beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.state = 'verificationRequired';
  mockAuth.pendingEmail = 'ana@example.com';
  mockAuth.errorMessage = null;
});

describe('IMP-046 verify-email', () => {
  test('shows the destination address and the pending state, never an active account', async () => {
    const screen = await render(<VerifyEmailScreen />);
    expect(screen.getByTestId('verify-email-address').props.children).toBe('ana@example.com');
    expect(screen.getByText('Pendiente de confirmación')).toBeTruthy();
    expect(screen.queryByText(/cuenta activa|activada/i)).toBeNull();
  });

  test('resend success is shown inline', async () => {
    mockAuth.resendConfirmation.mockResolvedValue(undefined);
    const screen = await render(<VerifyEmailScreen />);
    await fireEvent.press(screen.getByText('Reenviar correo'));
    expect(await screen.findByText('Correo reenviado')).toBeTruthy();
    expect(screen.getByText('Enviamos un nuevo enlace a ana@example.com.')).toBeTruthy();
  });

  test('not confirmed yet keeps the user waiting with an explanation', async () => {
    mockAuth.checkVerification.mockResolvedValue(false);
    const screen = await render(<VerifyEmailScreen />);
    await fireEvent.press(screen.getByText('Ya lo confirmé'));
    expect(await screen.findByText('Todavía no está confirmado')).toBeTruthy();
  });

  test('network error offers «Reintentar» that repeats the same action', async () => {
    mockAuth.resendConfirmation.mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValueOnce(undefined);
    const screen = await render(<VerifyEmailScreen />);
    await fireEvent.press(screen.getByText('Reenviar correo'));
    expect(await screen.findByText('No pudimos conectar')).toBeTruthy();
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(mockAuth.resendConfirmation).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('Correo reenviado')).toBeTruthy();
  });

  test('rate limit explains the wait and offers no retry', async () => {
    mockAuth.resendConfirmation.mockRejectedValue({ code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' });
    const screen = await render(<VerifyEmailScreen />);
    await fireEvent.press(screen.getByText('Reenviar correo'));
    expect(await screen.findByText('Demasiados intentos')).toBeTruthy();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });

  test('«Usar otro correo» asks first and signs out only after confirming', async () => {
    mockAuth.signOut.mockResolvedValue(undefined);
    const screen = await render(<VerifyEmailScreen />);
    await fireEvent.press(screen.getByText('Usar otro correo'));
    expect(screen.getByText('¿Usar otro correo?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Seguir aquí'));
    expect(mockAuth.signOut).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Usar otro correo'));
    const buttons = screen.getAllByText('Usar otro correo');
    await fireEvent.press(buttons[buttons.length - 1]);
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  });
});

describe('IMP-046 account-error', () => {
  test('explains a missing profile and the next action', async () => {
    mockAuth.state = 'profileMissing';
    const screen = await render(<AccountErrorScreen />);
    expect(screen.getByText('No encontramos el perfil de tu cuenta')).toBeTruthy();
    expect(screen.getByText('QUÉ HACER AHORA')).toBeTruthy();
  });

  test('a network error is named and the technical detail stays visible; retry reloads', async () => {
    mockAuth.state = 'error';
    mockAuth.errorMessage = 'Network request failed';
    mockAuth.reloadProfile.mockResolvedValue(undefined);
    const screen = await render(<AccountErrorScreen />);
    expect(screen.getByText('No pudimos conectar')).toBeTruthy();
    expect(screen.getByText('Detalle: Network request failed')).toBeTruthy();
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(mockAuth.reloadProfile).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Todavía no se pudo cargar')).toBeTruthy();
  });
});
