import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { WhatsappContactButton } from '@/modules/public-worker/components/WhatsappContactButton';
import { openWhatsappChat, WHATSAPP_OPEN_FAILED_MESSAGE } from '@/modules/public-worker/whatsapp-contact';

jest.mock('@/modules/public-worker/whatsapp-contact', () => {
  const actual = jest.requireActual('@/modules/public-worker/whatsapp-contact');
  return {
    ...actual,
    openWhatsappChat: jest.fn(),
  };
});

const mockOpen = openWhatsappChat as jest.MockedFunction<typeof openWhatsappChat>;

describe('WhatsappContactButton', () => {
  beforeEach(() => {
    mockOpen.mockReset();
  });

  test('renders nothing when phone is missing or invalid', async () => {
    const empty = await render(<WhatsappContactButton phone={null} workerName="Ana P." />);
    expect(empty.queryByRole('button')).toBeNull();

    const short = await render(<WhatsappContactButton phone="123" workerName="Ana P." />);
    expect(short.queryByRole('button')).toBeNull();
  });

  test('renders an accessible clickable image button and opens WhatsApp with sanitized digits', async () => {
    mockOpen.mockResolvedValue(true);
    const screen = await render(<WhatsappContactButton phone="+591 700-12345" workerName="Ana P." />);
    const button = screen.getByRole('button', { name: 'Contactar a Ana P. por WhatsApp' });
    expect(button).toBeTruthy();

    await fireEvent.press(button);
    await waitFor(() => expect(mockOpen).toHaveBeenCalledWith('59170012345'));
  });

  test('shows error message when WhatsApp cannot be opened', async () => {
    mockOpen.mockResolvedValue(false);
    const screen = await render(<WhatsappContactButton phone="+59170012345" workerName="Ana P." />);
    await fireEvent.press(screen.getByRole('button', { name: 'Contactar a Ana P. por WhatsApp' }));
    await waitFor(() => expect(screen.getByText(WHATSAPP_OPEN_FAILED_MESSAGE)).toBeTruthy());
  });
});
