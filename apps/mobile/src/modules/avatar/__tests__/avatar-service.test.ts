import { forgetSignedAvatar, getAvatarSignedUrl, getContextAvatarPaths, removeMyAvatar, uploadAvatar } from '@/modules/avatar/avatar-service';

const mockUpload = jest.fn();
const mockRemove = jest.fn();
const mockSign = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    storage: { from: () => ({ upload: (...args: unknown[]) => mockUpload(...args), remove: (...args: unknown[]) => mockRemove(...args), createSignedUrl: (...args: unknown[]) => mockSign(...args) }) },
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-image-picker', () => ({}));

const OWNER = 'e9000000-0000-4000-8000-000000000001';
const OLD = `${OWNER}/a1000000-0000-4000-8000-000000000001.jpg`;
const prepared = { uri: 'file:///cache/avatar.jpg', width: 512, height: 512 };

beforeEach(() => {
  jest.clearAllMocks();
  globalThis.fetch = jest.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(2048) })) as unknown as typeof fetch;
  mockUpload.mockResolvedValue({ data: {}, error: null });
  mockRemove.mockResolvedValue({ data: [], error: null });
});

describe('avatar service (RF-152..RF-153)', () => {
  test('uploads into the owner folder, saves the path and removes the replaced object', async () => {
    mockRpc.mockResolvedValue({ data: [{ avatar_path: 'x', previous_avatar_path: OLD }], error: null });
    const stages: string[] = [];
    const path = await uploadAvatar(OWNER, prepared, (stage) => stages.push(stage));
    expect(path).toMatch(new RegExp(`^${OWNER}/[0-9a-f-]{36}\\.jpg$`));
    expect(mockUpload).toHaveBeenCalledWith(path, expect.any(ArrayBuffer), { contentType: 'image/jpeg', upsert: false });
    expect(mockRpc).toHaveBeenCalledWith('set_my_avatar', { p_avatar_path: path });
    expect(mockRemove).toHaveBeenCalledWith([OLD]);
    expect(stages).toEqual(['uploading', 'saving', 'cleaning']);
  });

  test('removes the new object when saving the path fails', async () => {
    mockRpc.mockResolvedValue({ data: null, error: new Error('denied') });
    await expect(uploadAvatar(OWNER, prepared)).rejects.toThrow('denied');
    const uploadedPath = mockUpload.mock.calls[0][0];
    expect(mockRemove).toHaveBeenCalledWith([uploadedPath]);
  });

  test('never deletes a previous path outside the owner folder', async () => {
    mockRpc.mockResolvedValue({ data: [{ previous_avatar_path: 'e9000000-0000-4000-8000-000000000099/a1000000-0000-4000-8000-000000000001.jpg' }], error: null });
    await uploadAvatar(OWNER, prepared);
    expect(mockRemove).not.toHaveBeenCalled();
  });

  test('rejects oversized optimized files before uploading', async () => {
    globalThis.fetch = jest.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(3 * 1024 * 1024) })) as unknown as typeof fetch;
    await expect(uploadAvatar(OWNER, prepared)).rejects.toThrow(/2 MB/);
    expect(mockUpload).not.toHaveBeenCalled();
  });

  test('clearing the avatar removes the previous object', async () => {
    mockRpc.mockResolvedValue({ data: OLD, error: null });
    await removeMyAvatar(OWNER);
    expect(mockRpc).toHaveBeenCalledWith('clear_my_avatar');
    expect(mockRemove).toHaveBeenCalledWith([OLD]);
  });

  test('signed URLs are cached and only requested for valid paths', async () => {
    forgetSignedAvatar(OLD);
    mockSign.mockResolvedValue({ data: { signedUrl: 'https://signed.example.invalid/1' }, error: null });
    await expect(getAvatarSignedUrl(OLD)).resolves.toBe('https://signed.example.invalid/1');
    await expect(getAvatarSignedUrl(OLD)).resolves.toBe('https://signed.example.invalid/1');
    expect(mockSign).toHaveBeenCalledTimes(1);
    await expect(getAvatarSignedUrl('https://example.invalid/a.jpg')).resolves.toBeNull();
    mockSign.mockResolvedValue({ data: null, error: new Error('denied') });
    await expect(getAvatarSignedUrl(`${OWNER}/a1000000-0000-4000-8000-000000000009.jpg`)).resolves.toBeNull();
  });

  test('loads only valid avatar paths for authorized contexts', async () => {
    mockRpc.mockResolvedValue({ data: [
      { context_id: 'a1000000-0000-4000-8000-000000000010', avatar_path: OLD },
      { context_id: 'a1000000-0000-4000-8000-000000000011', avatar_path: 'invalid' },
    ], error: null });
    await expect(getContextAvatarPaths('conversation', ['a1000000-0000-4000-8000-000000000010'])).resolves.toEqual({
      'a1000000-0000-4000-8000-000000000010': OLD,
    });
    expect(mockRpc).toHaveBeenCalledWith('get_context_avatar_paths', {
      p_context_type: 'conversation',
      p_context_ids: ['a1000000-0000-4000-8000-000000000010'],
    });
  });
});
