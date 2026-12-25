import { loadOwnWorkerId } from '@/modules/worker/own-worker';

const mockProfile = jest.fn();
jest.mock('@/modules/worker/worker-service', () => ({ getOwnWorkerProfile: () => mockProfile() }));

describe('IMP-072 loadOwnWorkerId', () => {
  test('returns the id, or null without a worker profile', async () => {
    mockProfile.mockResolvedValueOnce({ id: 'w1' }).mockResolvedValueOnce(null);
    await expect(loadOwnWorkerId()).resolves.toBe('w1');
    await expect(loadOwnWorkerId()).resolves.toBeNull();
  });

  test('a failed lookup never blocks the profile', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockProfile.mockRejectedValue(new Error('Network request failed'));
    await expect(loadOwnWorkerId()).resolves.toBeNull();
    warn.mockRestore();
  });
});
