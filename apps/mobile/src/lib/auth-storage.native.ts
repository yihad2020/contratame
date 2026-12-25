import AsyncStorage from '@react-native-async-storage/async-storage';
import * as aesjs from 'aes-js';
import * as SecureStore from 'expo-secure-store';
import 'react-native-get-random-values';

import type { AuthStorage } from '@/lib/auth-storage.types';
import { REMEMBER_ACCESS_KEY } from '@/lib/remember-access-flag';

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED,
};

const HEX = /^(?:[0-9a-f]{2})+$/i;

/**
 * Official Supabase LargeSecureStore pattern: encrypted payloads remain in
 * AsyncStorage while only their AES-256 keys are kept in native SecureStore.
 */
export class LargeSecureStore {
  private async encrypt(key: string, value: string) {
    const encryptionKey = crypto.getRandomValues(new Uint8Array(256 / 8));
    const cipher = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(1));
    const encryptedBytes = cipher.encrypt(aesjs.utils.utf8.toBytes(value));

    await SecureStore.setItemAsync(
      key,
      aesjs.utils.hex.fromBytes(encryptionKey),
      SECURE_STORE_OPTIONS,
    );

    return aesjs.utils.hex.fromBytes(encryptedBytes);
  }

  /**
   * IMP-031: a missing key (reinstall or restored backup) or corrupt payload
   * is treated as "no session" and cleaned up instead of crashing startup.
   */
  private async decrypt(key: string, value: string) {
    try {
      const encryptionKeyHex = await SecureStore.getItemAsync(key, SECURE_STORE_OPTIONS);
      if (!encryptionKeyHex || encryptionKeyHex.length !== 64 || !HEX.test(encryptionKeyHex) || !HEX.test(value)) {
        await this.removeItem(key);
        return null;
      }
      const cipher = new aesjs.ModeOfOperation.ctr(
        aesjs.utils.hex.toBytes(encryptionKeyHex),
        new aesjs.Counter(1),
      );
      const decryptedBytes = cipher.decrypt(aesjs.utils.hex.toBytes(value));
      return aesjs.utils.utf8.fromBytes(decryptedBytes);
    } catch {
      await this.removeItem(key).catch(() => undefined);
      return null;
    }
  }

  async getItem(key: string) {
    const encrypted = await AsyncStorage.getItem(key);
    if (!encrypted) return encrypted;
    return this.decrypt(key, encrypted);
  }

  async setItem(key: string, value: string) {
    const encrypted = await this.encrypt(key, value);
    await AsyncStorage.setItem(key, encrypted);
  }

  async removeItem(key: string) {
    await AsyncStorage.removeItem(key);
    await SecureStore.deleteItemAsync(key, SECURE_STORE_OPTIONS);
  }
}

/**
 * IMP-073: the PKCE verifier of a pending email link is not a session. It is always
 * kept (encrypted), because Android may close the app while the user reads the email.
 */
const isCodeVerifier = (key: string) => key.endsWith('-code-verifier');

/**
 * IMP-031 / RF-171: the session is persisted only while "Recordar acceso" is on.
 * Otherwise it lives in memory for the current process and any persisted copy
 * is deleted, so closing the app requires signing in again.
 */
export class RememberAwareAuthStorage implements AuthStorage {
  private readonly memory = new Map<string, string>();
  private readonly knownKeys = new Set<string>();
  private persist: boolean | null = null;

  constructor(private readonly persistent: LargeSecureStore = new LargeSecureStore()) {}

  private async shouldPersist() {
    if (this.persist === null) {
      try {
        this.persist = (await SecureStore.getItemAsync(REMEMBER_ACCESS_KEY)) === 'true';
      } catch {
        this.persist = false;
      }
    }
    return this.persist;
  }

  async getItem(key: string) {
    if (isCodeVerifier(key)) return this.persistent.getItem(key);
    this.knownKeys.add(key);
    if (this.memory.has(key)) return this.memory.get(key) ?? null;
    if (await this.shouldPersist()) return this.persistent.getItem(key);
    // Not remembered: purge any copy written by an older version of the app.
    await this.persistent.removeItem(key).catch(() => undefined);
    return null;
  }

  async setItem(key: string, value: string) {
    if (isCodeVerifier(key)) return this.persistent.setItem(key, value);
    this.knownKeys.add(key);
    if (await this.shouldPersist()) {
      this.memory.delete(key);
      await this.persistent.setItem(key, value);
      return;
    }
    this.memory.set(key, value);
  }

  async removeItem(key: string) {
    if (isCodeVerifier(key)) return this.persistent.removeItem(key);
    this.knownKeys.add(key);
    this.memory.delete(key);
    await this.persistent.removeItem(key);
  }

  async setPersistence(enabled: boolean) {
    const previous = await this.shouldPersist();
    this.persist = enabled;
    if (enabled === previous) return;
    if (enabled) {
      for (const [key, value] of this.memory) await this.persistent.setItem(key, value);
      this.memory.clear();
      return;
    }
    for (const key of this.knownKeys) {
      const value = await this.persistent.getItem(key);
      if (value !== null) this.memory.set(key, value);
      await this.persistent.removeItem(key);
    }
  }
}

export const authStorage = new RememberAwareAuthStorage();
