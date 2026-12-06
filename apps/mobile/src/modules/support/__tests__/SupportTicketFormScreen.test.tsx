import { act, fireEvent, render } from '@testing-library/react-native';

import { SupportTicketFormScreen } from '@/modules/support/screens/SupportTicketFormScreen';

const mockReplace = jest.fn();
const mockCreate = jest.fn();
jest.mock('expo-router', () => ({ router: { replace: (...args: unknown[]) => mockReplace(...args), back: jest.fn(), push: jest.fn() } }));
jest.mock('@/modules/support/support-service', () => ({ createSupportTicket: (...args: unknown[]) => mockCreate(...args) }));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ header, children }: { header?: unknown; children?: unknown }) => <View>{header as never}{children as never}</View> };
});

// First render can exceed the 5 s default on slow Windows runners under parallel load.
jest.setTimeout(30000);

const ID = 'ea000000-0000-4000-8000-000000000001';

beforeAll(() => { jest.spyOn(console, 'warn').mockImplementation(() => undefined); });
beforeEach(() => jest.clearAllMocks());

async function fill(screen: Awaited<ReturnType<typeof render>>) {
  await fireEvent.changeText(screen.getByLabelText('Asunto'), 'Me pidieron un adelanto');
  await fireEvent.changeText(screen.getByLabelText('Descripción'), 'El trabajador pidió pagar fuera de la app antes de empezar.');
}

describe('SupportTicketFormScreen (RF-160)', () => {
  test('shows validation errors and does not call the RPC', async () => {
    const screen = await render(<SupportTicketFormScreen params={{}} />);
    await fireEvent.press(screen.getByText('Enviar consulta'));
    expect(screen.getByText('Elige una categoría.')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('preselects a category from params and submits once even on double tap', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    mockCreate.mockReturnValue(new Promise((done) => { resolve = done; }));
    const screen = await render(<SupportTicketFormScreen params={{ category: 'security_scam', relatedType: 'booking', relatedId: ID }} />);
    expect(screen.getByRole('radio', { name: 'Seguridad o posible estafa' }).props.accessibilityState.checked).toBe(true);
    await fill(screen);
    const submit = screen.getByText('Enviar consulta');
    await fireEvent.press(submit);
    await fireEvent.press(submit);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ category: 'security_scam', relatedType: 'booking', relatedId: ID });
    await act(async () => { resolve({ ticket_id: ID }); });
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/(app)/support/[ticketId]', params: { ticketId: ID, created: '1' } });
  });

  test('maps the duplicate guard to a friendly message', async () => {
    mockCreate.mockRejectedValue({ code: '23505', message: 'similar open support ticket exists' });
    const screen = await render(<SupportTicketFormScreen params={{ category: 'other' }} />);
    await fill(screen);
    await fireEvent.press(screen.getByText('Enviar consulta'));
    expect(await screen.findByText(/Ya tienes una consulta abierta/)).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
