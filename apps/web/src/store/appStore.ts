import { create } from 'zustand';

interface AppState {
  selectedChildId: string | null;
  unreadNotificationsCount: number;
  hasSyncedUnreadCount: boolean;
  isOffline: boolean;
  setSelectedChild: (id: string | null) => void;
  setUnreadCount: (count: number) => void;
  setOffline: (offline: boolean) => void;
  resetSessionState: () => void;
}

const sessionState = {
  selectedChildId: null,
  unreadNotificationsCount: 0,
  hasSyncedUnreadCount: false,
};

export const useAppStore = create<AppState>((set) => ({
  ...sessionState,
  isOffline: typeof navigator !== 'undefined' && !navigator.onLine,
  setSelectedChild: (id) => set({ selectedChildId: id }),
  setUnreadCount: (count) =>
    set({
      unreadNotificationsCount: Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0,
      hasSyncedUnreadCount: true,
    }),
  setOffline: (isOffline) => set({ isOffline }),
  resetSessionState: () => set(sessionState),
}));
