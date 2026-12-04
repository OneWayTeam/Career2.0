import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { Session } from '@career-nav/shared-types';

const SESSION_STORAGE_KEY = 'career_nav_session_v1';

/**
 * Safe in-memory fallback used on web or if native Keychain/Keystore is unavailable.
 */
const memoryFallbackStore = new Map<string, string>();

function canUseNativeSecureStore(): boolean {
  return (
    Platform.OS !== 'web' &&
    typeof SecureStore.getItemAsync === 'function' &&
    typeof SecureStore.setItemAsync === 'function' &&
    typeof SecureStore.deleteItemAsync === 'function'
  );
}

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    if (canUseNativeSecureStore()) {
      try {
        return await SecureStore.getItemAsync(key);
      } catch {
        return memoryFallbackStore.get(key) ?? null;
      }
    }
    return memoryFallbackStore.get(key) ?? null;
  },

  async setItem(key: string, value: string): Promise<void> {
    memoryFallbackStore.set(key, value);
    if (canUseNativeSecureStore()) {
      try {
        await SecureStore.setItemAsync(key, value);
      } catch {
        // Fallback already stored in memoryFallbackStore
      }
    }
  },

  async removeItem(key: string): Promise<void> {
    memoryFallbackStore.delete(key);
    if (canUseNativeSecureStore()) {
      try {
        await SecureStore.deleteItemAsync(key);
      } catch {
        // Ignore native deletion failure when fallback is cleared
      }
    }
  },

  async saveSession(session: Session): Promise<void> {
    await this.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  },

  async loadSession(): Promise<Session | null> {
    const raw = await this.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<Session>;
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        typeof parsed.accessToken === 'string' &&
        typeof parsed.refreshToken === 'string' &&
        typeof parsed.expiresAt === 'string' &&
        typeof parsed.user === 'object' &&
        parsed.user !== null
      ) {
        return parsed as Session;
      }
      return null;
    } catch {
      await this.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
  },

  async clearSession(): Promise<void> {
    await this.removeItem(SESSION_STORAGE_KEY);
  },

  /**
   * Clears in-memory fallback cache (useful in unit tests).
   */
  clearMemoryFallback(): void {
    memoryFallbackStore.clear();
  },
};
