import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import { ConversationScreen } from '@/modules/chat/screens/ConversationScreen';
import type { ChatConnectionState, ChatMessage } from '@/modules/chat/types';

const conversationId = '91000000-0000-4000-8000-000000000001';
const mockList = jest.fn();
const mockAfter = jest.fn();
const mockSend = jest.fn();
let mockStatus: (status: ChatConnectionState) => void = () => undefined;
jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn() } }));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ children, footer }: { children?: unknown; footer?: unknown }) => <View>{children as never}{footer as never}</View> };
});
jest.mock('@/modules/auth/auth-context', () => ({ useAuth: () => ({ user: { id: 'me' }, profile: null }) }));
jest.mock('@/modules/avatar/use-context-avatars', () => ({ useContextAvatarPaths: () => ({}) }));
jest.mock('@/modules/avatar/components/UserAvatar', () => ({ UserAvatar: () => null }));
jest.mock('@/modules/chat/chat-realtime', () => ({
  subscribeToConversation: (_id: string, _onMessage: unknown, onStatus: typeof mockStatus) => { mockStatus = onStatus; return jest.fn(); },
}));
jest.mock('@/modules/chat/chat-service', () => ({
  CHAT_HISTORY_PAGE_SIZE: 30, CHAT_SYNC_PAGE_SIZE: 50, createChatMessageId: () => 'sent',
  getMyConversation: jest.fn(async () => ({
    conversation_id: '91000000-0000-4000-8000-000000000001', service_request_id: 'r', conversation_status: 'active', perspective: 'customer',
    customer_display_name: 'Carla C.', worker_display_name: 'Ana P.', service_title: 'Grifería', request_status: 'quoted',
    created_at: '2026-12-25T10:00:00Z', activity_at: '2026-12-25T10:00:00Z',
  })),
  getMyConversationForRequest: jest.fn(),
  listConversationMessages: (...args: unknown[]) => mockList(...args),
  listConversationMessagesAfter: (...args: unknown[]) => mockAfter(...args),
  sendConversationMessage: (...args: unknown[]) => mockSend(...args),
}));

const message = (message_id: string, minute: number, content: string, sender = 'other'): ChatMessage => ({
  message_id, conversation_id: conversationId, sender_profile_id: sender, message_type: 'text', content, created_at: `2026-12-25T10:0${minute}:00Z`,
});
const interrupted = 'La actualización en tiempo real se interrumpió.';
const offline = /No pudimos conectar con el chat/;

let warn: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockList.mockResolvedValue([message('m1', 1, 'Hola')]);
  mockAfter.mockResolvedValue([]);
});
afterEach(() => warn.mockRestore());

/** Opens the chat and lets one reconnection sync fail. */
async function openWithFailedSync() {
  const screen = await render(<ConversationScreen conversationIdParam={conversationId} />);
  await waitFor(() => expect(screen.getByText('Hola')).toBeTruthy());
  mockAfter.mockRejectedValueOnce(new Error('Network request failed'));
  await act(async () => { mockStatus('connected'); });
  await waitFor(() => expect(screen.getByText(offline)).toBeTruthy());
  expect(screen.getByText(interrupted)).toBeTruthy();
  return screen;
}

jest.setTimeout(30000);
describe('IMP-073 chat recovery', () => {
  test('both error banners disappear when the sync works again', async () => {
    const screen = await openWithFailedSync();
    mockAfter.mockResolvedValue([message('m2', 2, 'Mensaje perdido')]);
    await fireEvent.press(screen.getAllByText('Sincronizar')[0]);
    await waitFor(() => expect(screen.getByText('Mensaje perdido')).toBeTruthy());
    expect(screen.queryByText(offline)).toBeNull();
    expect(screen.queryByText(interrupted)).toBeNull();
  });

  test('sending recovers the messages the failed sync left out', async () => {
    const screen = await openWithFailedSync();
    mockSend.mockResolvedValue(message('sent', 5, 'Mi respuesta', 'me'));
    mockAfter.mockResolvedValue([message('m2', 2, 'Mensaje perdido')]);
    await fireEvent.changeText(screen.getByLabelText('Mensaje'), 'Mi respuesta');
    await fireEvent.press(screen.getByRole('button', { name: /enviar/i }));
    await waitFor(() => expect(screen.getByText('Mensaje perdido')).toBeTruthy());
    expect(mockAfter).toHaveBeenLastCalledWith(conversationId, { createdAt: '2026-12-25T10:01:00Z', id: 'm1' });
    expect(screen.queryByText(offline)).toBeNull();
  });

  test('a manual sync does not hide a channel that is still down', async () => {
    const screen = await openWithFailedSync();
    await act(async () => { mockStatus('error'); });
    await fireEvent.press(screen.getAllByText('Sincronizar')[0]);
    await waitFor(() => expect(screen.queryByText(offline)).toBeNull());
    expect(screen.getByText(interrupted)).toBeTruthy();
  });
});
