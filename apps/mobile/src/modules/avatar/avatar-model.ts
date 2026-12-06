export const AVATAR_BUCKET = 'avatars';
export const AVATAR_OUTPUT_SIZE = 512;
export const AVATAR_MIN_DIMENSION = 128;
export const AVATAR_MAX_SOURCE_BYTES = 10 * 1024 * 1024;
export const AVATAR_MAX_OUTPUT_BYTES = 2 * 1024 * 1024;
export const AVATAR_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const AVATAR_SIGNED_URL_TTL_SECONDS = 3600;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const AVATAR_PATH_PATTERN = new RegExp(`^(${UUID})/${UUID}\\.(jpg|png|webp)$`, 'i');

export type AvatarAssetInfo = {
  mimeType?: string | null;
  fileSize?: number | null;
  width: number;
  height: number;
};

/** RF-151: validates the picked image before it is cropped and compressed. */
export function validateAvatarAsset(asset: AvatarAssetInfo): string | null {
  const mime = asset.mimeType?.toLowerCase();
  if (!mime || !(AVATAR_ALLOWED_MIME_TYPES as readonly string[]).includes(mime)) {
    return 'Usa una foto JPEG, PNG o WebP.';
  }
  if (typeof asset.fileSize === 'number' && asset.fileSize > AVATAR_MAX_SOURCE_BYTES) {
    return 'La foto original no puede superar aproximadamente 10 MB.';
  }
  if (!Number.isFinite(asset.width) || !Number.isFinite(asset.height)
    || Math.min(asset.width, asset.height) < AVATAR_MIN_DIMENSION) {
    return `La foto debe medir al menos ${AVATAR_MIN_DIMENSION} × ${AVATAR_MIN_DIMENSION} píxeles.`;
  }
  return null;
}

/** Centered square crop used when the system editor did not crop the image. */
export function squareCropRect(width: number, height: number) {
  const side = Math.floor(Math.min(width, height));
  return {
    originX: Math.floor((width - side) / 2),
    originY: Math.floor((height - side) / 2),
    width: side,
    height: side,
  };
}

export function buildAvatarPath(profileId: string, objectId: string) {
  return `${profileId}/${objectId}.jpg`;
}

export function isOwnAvatarPath(profileId: string, path: string | null | undefined): path is string {
  if (!path) return false;
  const match = AVATAR_PATH_PATTERN.exec(path);
  return match !== null && match[1].toLowerCase() === profileId.toLowerCase();
}

export function isAvatarPath(path: unknown): path is string {
  return typeof path === 'string' && AVATAR_PATH_PATTERN.test(path);
}

export function avatarInitials(name: string | null | undefined) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part.charAt(0)).join('');
  return letters.toUpperCase() || '?';
}
