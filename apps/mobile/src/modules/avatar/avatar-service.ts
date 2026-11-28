import 'react-native-get-random-values';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';
import {
  AVATAR_BUCKET,
  AVATAR_MAX_OUTPUT_BYTES,
  AVATAR_OUTPUT_SIZE,
  AVATAR_SIGNED_URL_TTL_SECONDS,
  buildAvatarPath,
  isAvatarPath,
  isOwnAvatarPath,
  squareCropRect,
  validateAvatarAsset,
} from '@/modules/avatar/avatar-model';

export class AvatarUserError extends Error {}

export type PreparedAvatar = { uri: string; width: number; height: number };
export type AvatarUploadStage = 'uploading' | 'saving' | 'cleaning';

/** Picks, validates, square-crops and compresses a photo (RF-151). Returns null on cancel. */
export async function pickAvatarImage(): Promise<PreparedAvatar | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new AvatarUserError('Permite el acceso a tus fotos para elegir una foto de perfil.');
  const selection = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    allowsMultipleSelection: false,
    quality: 1,
  });
  if (selection.canceled || !selection.assets?.[0]) return null;
  const asset = selection.assets[0];
  const invalid = validateAvatarAsset(asset);
  if (invalid) throw new AvatarUserError(invalid);
  const actions: ImageManipulator.Action[] = [];
  if (asset.width !== asset.height) actions.push({ crop: squareCropRect(asset.width, asset.height) });
  actions.push({ resize: { width: AVATAR_OUTPUT_SIZE, height: AVATAR_OUTPUT_SIZE } });
  const result = await ImageManipulator.manipulateAsync(asset.uri, actions, {
    compress: 0.8,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return { uri: result.uri, width: result.width, height: result.height };
}

/**
 * Uploads a new immutable object, points the profile at it via RPC and then
 * removes the replaced object (RF-152). If the RPC fails, the new object is
 * removed so no orphan stays behind.
 */
export async function uploadAvatar(
  profileId: string,
  prepared: PreparedAvatar,
  onStage?: (stage: AvatarUploadStage) => void,
): Promise<string> {
  const response = await fetch(prepared.uri);
  const body = await response.arrayBuffer();
  if (body.byteLength === 0) throw new AvatarUserError('No pudimos leer la foto. Elige otra.');
  if (body.byteLength > AVATAR_MAX_OUTPUT_BYTES) throw new AvatarUserError('La foto optimizada supera 2 MB. Elige otra.');

  const path = buildAvatarPath(profileId, randomUuid());
  onStage?.('uploading');
  const upload = await supabase.storage.from(AVATAR_BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (upload.error) throw upload.error;

  onStage?.('saving');
  const { data, error } = await supabase.rpc('set_my_avatar', { p_avatar_path: path });
  if (error) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]).catch(() => undefined);
    throw error;
  }
  const row = (Array.isArray(data) ? data[0] : data) as { previous_avatar_path?: unknown } | null;
  const previous = row?.previous_avatar_path;
  forgetSignedAvatar(previous);
  if (isOwnAvatarPath(profileId, typeof previous === 'string' ? previous : null) && previous !== path) {
    onStage?.('cleaning');
    await removeObjectQuietly(previous as string);
  }
  return path;
}

export async function removeMyAvatar(profileId: string) {
  const { data, error } = await supabase.rpc('clear_my_avatar');
  if (error) throw error;
  const previous = typeof data === 'string' ? data : null;
  forgetSignedAvatar(previous);
  if (isOwnAvatarPath(profileId, previous)) await removeObjectQuietly(previous);
}

async function removeObjectQuietly(path: string) {
  try {
    const result = await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    if (result.error) throw result.error;
  } catch (cause) {
    if (__DEV__) console.warn('[IMP-029] previous avatar cleanup failed', cause);
  }
}

export async function getWorkerAvatarPaths(workerIds: string[]): Promise<Record<string, string>> {
  const ids = [...new Set(workerIds)].slice(0, 50);
  if (ids.length === 0) return {};
  const { data, error } = await supabase.rpc('get_worker_avatar_paths', { p_worker_ids: ids });
  if (error) throw error;
  const map: Record<string, string> = {};
  for (const row of (Array.isArray(data) ? data : []) as { worker_id?: unknown; avatar_path?: unknown }[]) {
    if (typeof row.worker_id === 'string' && isAvatarPath(row.avatar_path)) map[row.worker_id] = row.avatar_path;
  }
  return map;
}

export type AvatarContextType = 'request' | 'booking' | 'conversation' | 'report';

export async function getContextAvatarPaths(
  contextType: AvatarContextType,
  contextIds: string[],
): Promise<Record<string, string>> {
  const ids = [...new Set(contextIds)].slice(0, 50);
  if (ids.length === 0) return {};
  const { data, error } = await supabase.rpc('get_context_avatar_paths', {
    p_context_type: contextType,
    p_context_ids: ids,
  });
  if (error) throw error;
  const map: Record<string, string> = {};
  for (const row of (Array.isArray(data) ? data : []) as { context_id?: unknown; avatar_path?: unknown }[]) {
    if (typeof row.context_id === 'string' && isAvatarPath(row.avatar_path)) map[row.context_id] = row.avatar_path;
  }
  return map;
}

type CachedUrl = { url: string; expiresAt: number };
const signedCache = new Map<string, CachedUrl>();
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

export function forgetSignedAvatar(path: unknown) {
  if (typeof path === 'string') signedCache.delete(path);
}

export function clearAvatarUrlCache() {
  signedCache.clear();
}

/** Signed URLs for avatar paths; Storage RLS decides what the caller may read. */
export async function getAvatarSignedUrl(path: string): Promise<string | null> {
  if (!isAvatarPath(path)) return null;
  const cached = signedCache.get(path);
  if (cached && cached.expiresAt - Date.now() > REFRESH_MARGIN_MS) return cached.url;
  const { data, error } = await supabase.storage.from(AVATAR_BUCKET).createSignedUrl(path, AVATAR_SIGNED_URL_TTL_SECONDS);
  if (error || !data?.signedUrl) return null;
  signedCache.set(path, { url: data.signedUrl, expiresAt: Date.now() + AVATAR_SIGNED_URL_TTL_SECONDS * 1000 });
  return data.signedUrl;
}

function randomUuid() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
