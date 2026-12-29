import { fireEvent, render, waitFor } from '@testing-library/react-native';

import PersonalInfoScreen from '@/app/(app)/personal-info';
import { profileUpdateFailureMessage } from '@/modules/profile/profile-service';

const mockBack = jest.fn();
const mockUpdate = jest.fn();
const mockReplace = jest.fn();
const mockProfile = { id: 'p1', first_name: 'Ana', last_name: 'Prueba', phone: '+59170000000', avatar_path: null };
jest.mock('expo-router', () => ({ router: { back: () => mockBack() } }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});
jest.mock('@/modules/avatar/components/AvatarEditor', () => ({ AvatarEditor: () => null }));
jest.mock('@/modules/auth/auth-context', () => ({ useAuth: () => ({ profile: mockProfile, replaceProfile: mockReplace, reloadProfile: jest.fn() }) }));
jest.mock('@/modules/profile/profile-service', () => ({
  ...jest.requireActual('@/modules/profile/profile-service'), updateOwnProfile: (input: unknown) => mockUpdate(input),
}));

jest.setTimeout(30000);
describe('IMP-073 personal information', () => {
  beforeEach(() => jest.clearAllMocks());

  test('Cancelar discards the edits and goes back', async () => {
    const screen = await render(<PersonalInfoScreen />);
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Otro nombre');
    await fireEvent.press(screen.getByText('Cancelar'));
    expect(screen.getByLabelText('Nombre').props.value).toBe('Ana');
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('saves and confirms', async () => {
    mockUpdate.mockResolvedValue({ ...mockProfile, first_name: 'Anita' });
    const screen = await render(<PersonalInfoScreen />);
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Anita');
    await fireEvent.press(screen.getByText('Guardar cambios'));
    await waitFor(() => expect(screen.getByText('Tus datos se actualizaron correctamente.')).toBeTruthy());
    expect(mockReplace).toHaveBeenCalledWith(expect.objectContaining({ first_name: 'Anita' }));
  });

  test('shows the fixed +591 prefix and saves the international value', async () => {
    mockUpdate.mockResolvedValue({ ...mockProfile, phone: '+59171234567' });
    const screen = await render(<PersonalInfoScreen />);
    const input = screen.getByLabelText('Teléfono (opcional)');
    expect(screen.getByText('+591')).toBeTruthy();
    expect(input.props.value).toBe('70000000');
    await fireEvent.changeText(input, '712');
    await fireEvent.press(screen.getByText('Guardar cambios'));
    expect(screen.getByText(/Ingresa los 8 dígitos/)).toBeTruthy();
    expect(mockUpdate).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Teléfono (opcional)'), '71234567');
    await fireEvent.press(screen.getByText('Guardar cambios'));
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ phone: '+59171234567' })));
  });

  test('a server failure is shown in Spanish and keeps the edits', async () => {
    mockUpdate.mockRejectedValue({ code: '22023', message: 'phone is invalid' });
    const screen = await render(<PersonalInfoScreen />);
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Anita');
    await fireEvent.press(screen.getByText('Guardar cambios'));
    await waitFor(() => expect(screen.getByText(/Revisa el teléfono/)).toBeTruthy());
    expect(screen.getByLabelText('Nombre').props.value).toBe('Anita');
  });

  test('never shows a raw server message', () => {
    expect(profileUpdateFailureMessage({ code: '42501', message: 'authentication required' })).toMatch(/Vuelve a iniciar sesión/);
    expect(profileUpdateFailureMessage(new TypeError('Network request failed'))).toMatch(/conexión/);
    expect(profileUpdateFailureMessage(new Error('duplicate key'))).toBe('No pudimos guardar tus datos. Inténtalo de nuevo.');
  });
});
