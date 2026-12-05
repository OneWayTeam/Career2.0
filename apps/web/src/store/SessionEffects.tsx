import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { notificationsRepository } from '@/services/notificationsRepository';
import { useAppStore } from './appStore';
import { useAuthStore } from './authStore';

export function SessionEffects() {
  const session = useAuthStore((state) => state.session);
  const isOffline = useAppStore((state) => state.isOffline);
  const { data: unreadCount } = useQuery({
    queryKey: ['notifications', 'unread', session?.user.id, session?.source],
    queryFn: ({ signal }) => notificationsRepository.getUnreadCount(signal),
    enabled: session?.source === 'api' && !isOffline,
    retry: false,
  });

  useEffect(() => {
    const store = useAppStore.getState();
    const update = () => store.setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    if (unreadCount !== undefined && useAuthStore.getState().session === session) {
      useAppStore.getState().setUnreadCount(unreadCount);
    }
  }, [session, unreadCount]);

  return null;
}
