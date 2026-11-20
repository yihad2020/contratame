import AsyncStorage from '@react-native-async-storage/async-storage';

import type { PreparedAvatar } from '@/modules/avatar/avatar-service';

const PENDING_KEY = 'contratame.pendingAvatar';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type PendingAvatar = { email: string; uri: string; width: number; height: number; savedAt: number };

/**
 * RF-154. Sign-up never has a session while email confirmation is pending, so
 * the prepared photo (a local file URI, never uploaded) is kept until the first
 * active session of the same email.
 */
export async function savePendingAvatar(email: string, prepared: PreparedAvatar) {
  const value: PendingAvatar = {
    email: email.trim().toLowerCase(),
    uri: prepared.uri,
    width: prepared.width,
    height: prepared.height,
    savedAt: Date.now(),
  };
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(value));
}

export async function takePendingAvatar(email: string | null | undefined): Promise<PreparedAvatar | null> {
  const raw = await AsyncStorage.getItem(PENDING_KEY);
  if (!raw) return null;
  let parsed: Partial<PendingAvatar> | null = null;
  try { parsed = JSON.parse(raw) as Partial<PendingAvatar>; } catch { parsed = null; }
  const valid = parsed && typeof parsed.email === 'string' && typeof parsed.uri === 'string'
    && typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt < MAX_AGE_MS;
  if (!valid) {
    await AsyncStorage.removeItem(PENDING_KEY);
    return null;
  }
  if (!email || parsed!.email !== email.trim().toLowerCase()) return null;
  await AsyncStorage.removeItem(PENDING_KEY);
  return { uri: parsed!.uri!, width: parsed!.width ?? 0, height: parsed!.height ?? 0 };
}

export async function clearPendingAvatar() {
  await AsyncStorage.removeItem(PENDING_KEY);
}
