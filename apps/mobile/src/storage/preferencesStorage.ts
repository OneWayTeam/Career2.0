import AsyncStorage from '@react-native-async-storage/async-storage';
import type { DiagnosticAttempt } from '@career-nav/shared-types';

const KEYS = {
  ONBOARDING_COMPLETED: '@career-nav/onboarding-completed',
  SELECTED_CHILD_ID: '@career-nav/selected-child-id',
  NAVIGATION_STATE: '@career-nav/navigation-state',
  DIAGNOSTIC_DRAFT_PREFIX: '@career-nav/diagnostic-draft:',
} as const;

const memoryPreferences = new Map<string, string>();

async function safeGetItem(key: string): Promise<string | null> {
  try {
    const val = await AsyncStorage.getItem(key);
    return val ?? memoryPreferences.get(key) ?? null;
  } catch {
    return memoryPreferences.get(key) ?? null;
  }
}

async function safeSetItem(key: string, value: string): Promise<void> {
  memoryPreferences.set(key, value);
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    // Fallback preserved in memoryPreferences
  }
}

async function safeRemoveItem(key: string): Promise<void> {
  memoryPreferences.delete(key);
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}

export const preferencesStorage = {
  async getPreference<T>(key: string): Promise<T | null> {
    const raw = await safeGetItem(key);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },

  async setPreference<T>(key: string, value: T): Promise<void> {
    await safeSetItem(key, JSON.stringify(value));
  },

  async removePreference(key: string): Promise<void> {
    await safeRemoveItem(key);
  },

  async getHasCompletedOnboarding(): Promise<boolean> {
    const value = await this.getPreference<boolean>(KEYS.ONBOARDING_COMPLETED);
    return value === true;
  },

  async setHasCompletedOnboarding(completed: boolean): Promise<void> {
    await this.setPreference(KEYS.ONBOARDING_COMPLETED, completed);
  },

  async getSelectedChildId(): Promise<string | null> {
    return this.getPreference<string>(KEYS.SELECTED_CHILD_ID);
  },

  async setSelectedChildId(childId: string | null): Promise<void> {
    if (!childId) {
      await this.removePreference(KEYS.SELECTED_CHILD_ID);
      return;
    }
    await this.setPreference(KEYS.SELECTED_CHILD_ID, childId);
  },

  async getNavigationState<T = Record<string, unknown>>(): Promise<T | null> {
    return this.getPreference<T>(KEYS.NAVIGATION_STATE);
  },

  async setNavigationState<T = Record<string, unknown>>(state: T): Promise<void> {
    await this.setPreference<T>(KEYS.NAVIGATION_STATE, state);
  },

  async clearNavigationState(): Promise<void> {
    await this.removePreference(KEYS.NAVIGATION_STATE);
  },

  async getDiagnosticDraft(attemptId: string): Promise<DiagnosticAttempt | null> {
    return this.getPreference<DiagnosticAttempt>(`${KEYS.DIAGNOSTIC_DRAFT_PREFIX}${attemptId}`);
  },

  async setDiagnosticDraft(attempt: DiagnosticAttempt): Promise<void> {
    await this.setPreference(`${KEYS.DIAGNOSTIC_DRAFT_PREFIX}${attempt.id}`, attempt);
  },

  async clearDiagnosticDraft(attemptId: string): Promise<void> {
    await this.removePreference(`${KEYS.DIAGNOSTIC_DRAFT_PREFIX}${attemptId}`);
  },

  async clearAll(): Promise<void> {
    memoryPreferences.clear();
    await Promise.all([
      safeRemoveItem(KEYS.ONBOARDING_COMPLETED),
      safeRemoveItem(KEYS.SELECTED_CHILD_ID),
      safeRemoveItem(KEYS.NAVIGATION_STATE),
    ]);
  },
};
