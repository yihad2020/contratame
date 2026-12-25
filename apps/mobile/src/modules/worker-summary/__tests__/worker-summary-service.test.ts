import { loadWorkerSummaries } from '@/modules/worker-summary/worker-summary-service';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));

beforeEach(() => mockRpc.mockReset());

test('IMP-071 asks once per worker in batches of fifty', async () => {
  mockRpc.mockImplementation(async (_name: string, { p_worker_ids: ids }: { p_worker_ids: string[] }) => ({
    data: ids.map((worker_id) => ({ worker_id, is_available_today: null, availability: [], average_rating: null, review_count: 0, completed_booking_count: 0 })), error: null,
  }));
  const ids = Array.from({ length: 60 }, (_, index) => `worker-${index}`);
  const summaries = await loadWorkerSummaries([...ids, 'worker-0']);
  expect(mockRpc.mock.calls.map(([name, params]) => [name, params.p_worker_ids.length])).toEqual([
    ['get_public_worker_summaries', 50], ['get_public_worker_summaries', 10],
  ]);
  expect(summaries.size).toBe(60);
});

test('IMP-071 reports server errors and makes no request without workers', async () => {
  expect((await loadWorkerSummaries([])).size).toBe(0);
  expect(mockRpc).not.toHaveBeenCalled();
  mockRpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } });
  await expect(loadWorkerSummaries(['a'])).rejects.toEqual({ code: 'PGRST202' });
});
