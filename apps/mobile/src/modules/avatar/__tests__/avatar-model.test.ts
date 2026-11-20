import {
  avatarInitials,
  buildAvatarPath,
  isAvatarPath,
  isOwnAvatarPath,
  squareCropRect,
  validateAvatarAsset,
} from '@/modules/avatar/avatar-model';

const OWNER = 'e9000000-0000-4000-8000-000000000001';
const OTHER = 'e9000000-0000-4000-8000-000000000002';
const OBJECT = 'a1000000-0000-4000-8000-000000000003';

describe('avatar model (RF-151)', () => {
  test('accepts only JPEG, PNG or WebP within size and dimension limits', () => {
    expect(validateAvatarAsset({ mimeType: 'image/jpeg', fileSize: 1000, width: 800, height: 600 })).toBeNull();
    expect(validateAvatarAsset({ mimeType: 'image/webp', width: 128, height: 128 })).toBeNull();
    expect(validateAvatarAsset({ mimeType: 'image/gif', width: 800, height: 800 })).toMatch(/JPEG, PNG o WebP/);
    expect(validateAvatarAsset({ mimeType: null, width: 800, height: 800 })).toMatch(/JPEG, PNG o WebP/);
    expect(validateAvatarAsset({ mimeType: 'image/png', fileSize: 11 * 1024 * 1024, width: 800, height: 800 })).toMatch(/10 MB/);
    expect(validateAvatarAsset({ mimeType: 'image/png', width: 127, height: 800 })).toMatch(/128/);
  });

  test('computes a centered square crop', () => {
    expect(squareCropRect(1200, 800)).toEqual({ originX: 200, originY: 0, width: 800, height: 800 });
    expect(squareCropRect(600, 1000)).toEqual({ originX: 0, originY: 200, width: 600, height: 600 });
  });

  test('builds owner-scoped paths and rejects foreign or malformed paths', () => {
    const path = buildAvatarPath(OWNER, OBJECT);
    expect(path).toBe(`${OWNER}/${OBJECT}.jpg`);
    expect(isOwnAvatarPath(OWNER, path)).toBe(true);
    expect(isOwnAvatarPath(OTHER, path)).toBe(false);
    expect(isAvatarPath('https://example.invalid/a.jpg')).toBe(false);
    expect(isAvatarPath(`${OWNER}/../${OBJECT}.jpg`)).toBe(false);
    expect(isAvatarPath(`${OWNER}/${OBJECT}.gif`)).toBe(false);
  });

  test('initials fallback', () => {
    expect(avatarInitials('Carla Vargas')).toBe('CV');
    expect(avatarInitials('  miguel ')).toBe('M');
    expect(avatarInitials('')).toBe('?');
  });
});
