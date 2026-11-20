import { act, renderHook, waitFor } from '@testing-library/react-native';

import type { AppNotification } from '@/modules/notification/types';
import { useHomeAttention } from '@/modules/notification/use-home-attention';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
  useFocusEffect: (effect: () => void) => { const React = jest.requireActual('react'); React.useEffect(effect, [effect]); },
}));

const mockListMyNotifications = jest.fn();
const mockGetUnreadCount = jest.fn();
const mockMarkRead = jest.fn();
jest.mock('@/modules/notification/notification-service', () => ({
  listMyNotifications: (...args: unknown[]) => mockListMyNotifications(...args),
  getMyNotificationUnreadCount: () => mockGetUnreadCount(),
  markMyNotificationRead: (id: string) => mockMarkRead(id),
}));

let mockRealtimeChange: (() => void) | null = null;
const mockUnsubscribe = jest.fn();
jest.mock('@/modules/notification/notification-realtime', () => ({
  subscribeToOwnNotifications: (_id: string, onChange: () => void) => { mockRealtimeChange = onChange; return mockUnsubscribe; },
}));


const profileId = 'c0000000-0000-4000-8000-000000000001';
function row(overrides: Partial<AppNotification>): AppNotification {
  return {
    notification_id: 'a0000000-0000-4000-8000-000000000001',
    notification_type: 'booking_completion_requested',
    title: 't', body: 'b',
    related_entity_type: 'booking', related_entity_id: 'b0000000-0000-4000-8000-000000000001',
    navigation_target_type: 'booking', navigation_target_id: 'b0000000-0000-4000-8000-000000000001',
    read_at: null, created_at: '2026-11-20T12:00:00Z',
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRealtimeChange = null;
  mockGetUnreadCount.mockResolvedValue(1);
  mockMarkRead.mockResolvedValue({ notificationId: 'a0000000-0000-4000-8000-000000000001', readAt: '2026-11-20T13:00:00Z' });
});

describe('useHomeAttention', () => {
  test('loads the owner inbox, marks the item read and opens the authorized target', async () => {
    mockListMyNotifications.mockResolvedValue([row({})]);
    const { result } = await renderHook(() => useHomeAttention(profileId));
    await waitFor(() => expect(result.current.attention).not.toBeNull());
    expect(mockListMyNotifications).toHaveBeenCalledWith(null, 50);
    await act(async () => { await result.current.open(); });
    expect(mockMarkRead).toHaveBeenCalledWith('a0000000-0000-4000-8000-000000000001');
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/(app)/booking/[bookingId]', params: { bookingId: 'b0000000-0000-4000-8000-000000000001' } });
  });

  test('falls back to the notification center when the target is unavailable', async () => {
    mockListMyNotifications.mockResolvedValue([row({ notification_type: 'review_received', navigation_target_type: null, navigation_target_id: null })]);
    const { result } = await renderHook(() => useHomeAttention(profileId));
    await waitFor(() => expect(result.current.attention).not.toBeNull());
    await act(async () => { await result.current.open(); });
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/(app)/notifications', params: { unavailable: '1' } });
  });

  test('refreshes from the canonical inbox on realtime changes', async () => {
    mockListMyNotifications.mockResolvedValueOnce([]).mockResolvedValue([row({ notification_type: 'quote_sent' })]);
    const { result } = await renderHook(() => useHomeAttention(profileId));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.attention).toBeNull();
    await act(async () => { mockRealtimeChange?.(); });
    await waitFor(() => expect(result.current.attention?.copy.title).toBe('Tienes una cotización pendiente'));
  });

  test('reports a failure without throwing', async () => {
    mockListMyNotifications.mockRejectedValue(Object.assign(new Error('network request failed'), {}));
    const { result } = await renderHook(() => useHomeAttention(profileId));
    await waitFor(() => expect(result.current.failure).not.toBeNull());
    expect(result.current.attention).toBeNull();
  });

  test('does nothing without a signed-in profile', async () => {
    const { result } = await renderHook(() => useHomeAttention(null));
    expect(mockListMyNotifications).not.toHaveBeenCalled();
    expect(result.current.attention).toBeNull();
  });
});
