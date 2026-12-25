import { fireEvent, render, waitFor } from '@testing-library/react-native';

import ChangePasswordScreen from '@/app/(app)/change-password';
import { CurrentPasswordError } from '@/modules/auth/password-service';

const mockChange = jest.fn();
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: {} }, createCredentialCheckClient: jest.fn() }));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});
jest.mock('@/modules/auth/auth-context', () => ({ useAuth: () => ({ user: { email: 'ana@example.com' } }) }));
jest.mock('@/modules/auth/password-service', () => ({
  ...jest.requireActual('@/modules/auth/password-service'), changePassword: (input: unknown) => mockChange(input),
}));

async function fill(current: string, next: string) {
  const screen = await render(<ChangePasswordScreen />);
  await fireEvent.changeText(screen.getByLabelText('Contraseña actual'), current);
  await fireEvent.changeText(screen.getByLabelText('Nueva contraseña'), next);
  await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), next);
  await fireEvent.press(screen.getByText('Actualizar contraseña'));
  return screen;
}

jest.setTimeout(30000);
describe('IMP-073 change password', () => {
  beforeEach(() => { jest.clearAllMocks(); mockChange.mockResolvedValue(undefined); });

  test('sends the current and the new password', async () => {
    await fill('Actual1234', 'Nueva12345');
    await waitFor(() => expect(mockChange).toHaveBeenCalledWith({ email: 'ana@example.com', currentPassword: 'Actual1234', newPassword: 'Nueva12345' }));
  });

  test('shows a wrong current password next to its field', async () => {
    mockChange.mockRejectedValue(new CurrentPasswordError());
    const screen = await fill('Otra12345', 'Nueva12345');
    await waitFor(() => expect(screen.getByText('La contraseña actual no es correcta.')).toBeTruthy());
  });

  test('does not accept the same password again', async () => {
    const screen = await fill('Actual1234', 'Actual1234');
    expect(screen.getByText(/debe ser diferente de la actual/)).toBeTruthy();
    expect(mockChange).not.toHaveBeenCalled();
  });
});
