import { loadMarketplaceMapPoints } from '@/modules/marketplace/marketplace-service';

const mockRpc = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: { rpc: (...args: unknown[]) => mockRpc(...args) },
}));

describe('marketplace map service', () => {
  beforeEach(() => mockRpc.mockReset());

  test('requests unique worker ids and normalizes valid approximate points', async () => {
    mockRpc.mockResolvedValue({
      data: [
        { worker_id: 'worker-a', latitude: '-17.77', longitude: '-63.17' },
        { worker_id: 'worker-b', latitude: null, longitude: '-63.19' },
      ],
      error: null,
    });

    await expect(loadMarketplaceMapPoints(['worker-a', 'worker-a', 'worker-b'])).resolves.toEqual([
      { worker_id: 'worker-a', latitude: -17.77, longitude: -63.17 },
    ]);
    expect(mockRpc).toHaveBeenCalledWith('get_marketplace_worker_map_points', {
      p_worker_ids: ['worker-a', 'worker-b'],
    });
  });

  test('splits long result lists into the 20 ids the RPC accepts', async () => {
    mockRpc.mockImplementation(async (_name: string, { p_worker_ids: ids }: { p_worker_ids: string[] }) => ({
      data: ids.map((id) => ({ worker_id: id, latitude: -17.77, longitude: -63.17 })), error: null,
    }));
    const ids = Array.from({ length: 24 }, (_, index) => `worker-${index}`);
    expect((await loadMarketplaceMapPoints(ids)).map((point) => point.worker_id)).toEqual(ids);
    expect(mockRpc.mock.calls.map(([, params]) => params.p_worker_ids.length)).toEqual([20, 4]);
  });

  test('does not call the backend for an empty result page', async () => {
    await expect(loadMarketplaceMapPoints([])).resolves.toEqual([]);
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
