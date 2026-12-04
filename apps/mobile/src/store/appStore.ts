import { create } from 'zustand';
import { preferencesStorage } from '@/storage/preferencesStorage';

export interface AppState {
  selectedChildId: string | null;
  unreadNotificationsCount: number;
  isOfflineDemo: boolean;
  setSelectedChildId: (childId: string | null) => void;
  setUnreadCount: (count: number) => void;
  setOfflineDemo: (isOffline: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  selectedChildId: null,
  unreadNotificationsCount: 0,
  isOfflineDemo: false,

  setSelectedChildId(childId: string | null): void {
    set({ selectedChildId: childId });
    void preferencesStorage.setSelectedChildId(childId);
  },

  setUnreadCount(count: number): void {
    set({ unreadNotificationsCount: Math.max(0, Math.trunc(count)) });
  },

  setOfflineDemo(isOffline: boolean): void {
    set({ isOfflineDemo: isOffline });
  },
}));
