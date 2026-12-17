import { markAllMyNotificationsRead } from '@/modules/notification/notification-service';

const mockSingle = jest.fn();
const mockRpc = jest.fn((_name: string) => ({ single: mockSingle }));

jest.mock('@/lib/supabase', () => ({
  supabase: { rpc: (name: string) => mockRpc(name) },
}));

beforeEach(() => jest.clearAllMocks());

describe('MOD-11 bulk notification read service', () => {
  test('uses the owner-only RPC and normalizes its controlled response', async () => {
    mockSingle.mockResolvedValue({
      data: { notifications_marked: 3, marked_at: '2026-12-15T12:00:00Z' },
      error: null,
    });

    await expect(markAllMyNotificationsRead()).resolves.toEqual({
      marked: 3,
      markedAt: '2026-12-15T12:00:00Z',
    });
    expect(mockRpc).toHaveBeenCalledWith('mark_all_my_notifications_read');
  });

  test('propagates database failures for safe UI mapping', async () => {
    mockSingle.mockResolvedValue({ data: null, error: { code: '42501', message: 'internal' } });
    await expect(markAllMyNotificationsRead()).rejects.toMatchObject({ code: '42501' });
  });

  test('rejects malformed counts and timestamps', async () => {
    mockSingle.mockResolvedValue({ data: { notifications_marked: -1, marked_at: '2026-12-15T12:00:00Z' }, error: null });
    await expect(markAllMyNotificationsRead()).rejects.toThrow('invalid bulk notification read count');

    mockSingle.mockResolvedValue({ data: { notifications_marked: 1, marked_at: null }, error: null });
    await expect(markAllMyNotificationsRead()).rejects.toThrow('invalid bulk notification read response');
  });
});
