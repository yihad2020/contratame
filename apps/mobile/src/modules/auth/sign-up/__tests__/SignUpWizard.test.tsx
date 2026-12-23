import { act, fireEvent, render } from '@testing-library/react-native';

import { SignUpWizard } from '@/modules/auth/sign-up/SignUpWizard';

const mockSignUp = jest.fn();
const mockFinish = jest.fn();
const mockSavePendingAvatar = jest.fn();
jest.mock('@/modules/auth/auth-context', () => ({ useAuth: () => ({ signUp: mockSignUp, finishSignUp: mockFinish }) }));
jest.mock('@/modules/avatar/pending-avatar', () => ({ savePendingAvatar: (...args: unknown[]) => mockSavePendingAvatar(...args) }));
jest.mock('@/modules/avatar/components/SignUpAvatarPicker', () => ({ SignUpAvatarPicker: () => null }));
jest.mock('@/modules/legal/components/LegalLinks', () => {
  const { Text } = jest.requireActual('react-native');
  return { LegalLinks: () => <Text>Términos y condiciones · Política de privacidad</Text> };
});
jest.mock('expo-router', () => ({
  Link: ({ children }: { children?: unknown }) => children,
  useFocusEffect: () => undefined,
}));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});

jest.setTimeout(30000);
beforeEach(() => jest.clearAllMocks());

type Screen = Awaited<ReturnType<typeof render>>;

async function fillToConsent(screen: Screen) {
  await fireEvent.press(screen.getByText('Comenzar'));
  await fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'segura123');
  await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'segura123');
  await fireEvent.press(screen.getByText('Continuar'));
  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Ana');
  await fireEvent.changeText(screen.getByLabelText('Apellido'), 'Prueba');
  await fireEvent.press(screen.getByText('Continuar'));
  await fireEvent.press(screen.getByText('Omitir por ahora'));
}

describe('IMP-032 SignUpWizard', () => {
  test('welcome explains every account starts as cliente, with no role selection, and links legal docs', async () => {
    const screen = await render(<SignUpWizard />);
    expect(screen.getByText('Todas las cuentas comienzan como cliente')).toBeTruthy();
    expect(screen.queryByText(/elige tu rol|soy trabajador/i)).toBeNull();
    expect(screen.getByText(/Términos y condiciones/)).toBeTruthy();
  });

  test('IMP-069: welcome keeps the mascot without the header logo or the city', async () => {
    const screen = await render(<SignUpWizard />);
    expect(screen.getByLabelText('Oso de Contrátame! atendiendo una llamada')).toBeTruthy();
    expect(screen.queryByLabelText('Contrátame!')).toBeNull();
    expect(screen.queryByText(/Santa Cruz de la Sierra/)).toBeNull();
  });

  test('blocks Continue on invalid access data and keeps values when going back', async () => {
    const screen = await render(<SignUpWizard />);
    await fireEvent.press(screen.getByText('Comenzar'));
    await fireEvent.press(screen.getByText('Continuar'));
    expect(screen.getByText('Ingresa un correo válido.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'segura123');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'segura123');
    await fireEvent.press(screen.getByText('Continuar'));
    expect(screen.getByText('Información personal')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Volver al paso anterior'));
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe('ana@example.com');
  });

  test('requires acceptance and submits once with the versioned legal acceptance', async () => {
    let resolve: () => void = () => undefined;
    mockSignUp.mockReturnValue(new Promise<void>((done) => { resolve = done; }));
    const screen = await render(<SignUpWizard />);
    await fillToConsent(screen);
    expect(screen.getByText('Seguridad y aceptación')).toBeTruthy();
    const create = screen.getByText('Crear cuenta');
    await fireEvent.press(create);
    expect(mockSignUp).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByText('Crear cuenta'));
    expect(screen.getByText('Creando tu cuenta')).toBeTruthy();
    expect(mockSignUp).toHaveBeenCalledTimes(1);
    expect(mockSignUp.mock.calls[0][1]).toEqual({ legal: { termsVersion: '2026-12-19', privacyVersion: '2026-12-19' }, deferVerification: true });
    await act(async () => { resolve(); });
    expect(screen.getByText('Cuenta creada')).toBeTruthy();
    await fireEvent.press(screen.getByText('Continuar'));
    expect(mockFinish).toHaveBeenCalledTimes(1);
  });

  test('an already registered email returns to Datos de acceso with a field error', async () => {
    mockSignUp.mockRejectedValue({ code: 'user_already_exists', message: 'Ya existe' });
    const screen = await render(<SignUpWizard />);
    await fillToConsent(screen);
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByText('Crear cuenta'));
    expect(await screen.findByText('Ya existe una cuenta con este correo. Inicia sesión o usa otro correo.')).toBeTruthy();
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe('ana@example.com');
  });

  test('IMP-046: header «Crear tu cuenta» with numbered progress «Paso X de 4»', async () => {
    const screen = await render(<SignUpWizard />);
    expect(screen.getByText('Crear tu cuenta')).toBeTruthy();
    expect(screen.queryByTestId('step-progress')).toBeNull();
    await fireEvent.press(screen.getByText('Comenzar'));
    expect(screen.getByText('Paso 1 de 4')).toBeTruthy();
    expect(screen.getByTestId('step-progress').props.accessibilityValue).toEqual({ min: 1, max: 4, now: 1 });
    expect(screen.queryByText(/%/)).toBeNull();
  });

  test('IMP-046: errors appear under the field and photo is marked optional', async () => {
    const screen = await render(<SignUpWizard />);
    await fireEvent.press(screen.getByText('Comenzar'));
    await fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'segura123');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'otra1234');
    await fireEvent.press(screen.getByText('Continuar'));
    expect(screen.getByText('Las contraseñas no coinciden.')).toBeTruthy();
    expect(screen.queryByText('Ingresa un correo válido.')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'segura123');
    await fireEvent.press(screen.getByText('Continuar'));
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Ana');
    await fireEvent.changeText(screen.getByLabelText('Apellido'), 'Prueba');
    await fireEvent.press(screen.getByText('Continuar'));
    expect(screen.getByText('Opcional')).toBeTruthy();
    expect(screen.getByText('Omitir por ahora')).toBeTruthy();
  });

  test('IMP-046: going back from consent keeps personal data and acceptance', async () => {
    const screen = await render(<SignUpWizard />);
    await fillToConsent(screen);
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByLabelText('Volver al paso anterior'));
    await fireEvent.press(screen.getByLabelText('Volver al paso anterior'));
    expect(screen.getByLabelText('Nombre').props.value).toBe('Ana');
    await fireEvent.press(screen.getByText('Continuar'));
    await fireEvent.press(screen.getByText('Omitir por ahora'));
    expect(screen.getByRole('checkbox').props.accessibilityState.checked).toBe(true);
  });

  test('IMP-046: a connection failure shows an inline banner whose «Reintentar» submits again', async () => {
    mockSignUp.mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValueOnce(undefined);
    const screen = await render(<SignUpWizard />);
    await fillToConsent(screen);
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByText('Crear cuenta'));
    expect(await screen.findByText('No pudimos conectar')).toBeTruthy();
    expect(screen.getByText('No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(await screen.findByText('Cuenta creada')).toBeTruthy();
    expect(mockSignUp).toHaveBeenCalledTimes(2);
    expect(screen.getByText('ana@example.com')).toBeTruthy();
  });

  test('IMP-046: rate limit is explained without a retry button', async () => {
    mockSignUp.mockRejectedValue({ code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' });
    const screen = await render(<SignUpWizard />);
    await fillToConsent(screen);
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByText('Crear cuenta'));
    expect(await screen.findByText('Demasiados intentos')).toBeTruthy();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });

  test('IMP-046: no role selection, Premium or "profesional" wording in the flow', async () => {
    const screen = await render(<SignUpWizard />);
    expect(screen.queryByText(/profesional|premium|suscripci|certificaci/i)).toBeNull();
  });
});
