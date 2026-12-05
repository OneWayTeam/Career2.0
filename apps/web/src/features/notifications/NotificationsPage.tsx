import { ApiError } from '@career-nav/api-contracts';
import { BookOpen, GraduationCap, Info, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  notificationsRepository,
  type WebNotificationCategory,
  type WebNotificationItem,
} from '@/services/notificationsRepository';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  FilterChips,
  Skeleton,
  useToast,
} from '@/ui';
import './notifications.css';

type FilterKind = 'all' | 'unread';

const CATEGORY_LABELS: Record<WebNotificationCategory, string> = {
  LEARNING: 'Обучение',
  ADMISSION: 'Поступление',
  PARENT_CONSENT: 'Родители',
  SYSTEM: 'Система',
};

function CategoryIcon({ category }: { category: WebNotificationCategory }) {
  if (category === 'LEARNING') return <BookOpen size={18} strokeWidth={1.75} />;
  if (category === 'ADMISSION') return <GraduationCap size={18} strokeWidth={1.75} />;
  if (category === 'PARENT_CONSENT') return <Users size={18} strokeWidth={1.75} />;
  return <Info size={18} strokeWidth={1.75} />;
}

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function NotificationsPage() {
  const session = useAuthStore((state) => state.session);
  const { showToast } = useToast();
  const [items, setItems] = useState<WebNotificationItem[]>([]);
  const [filter, setFilter] = useState<FilterKind>('all');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const syncUnread = useCallback(
    (count: number) => {
      useAppStore.getState().setUnreadCount(count);
      if (session) {
        queryClient.setQueryData(
          ['notifications', 'unread', session.user.id, session.source],
          count,
        );
      }
    },
    [session],
  );

  const load = useCallback(async () => {
    setStatus('loading');
    setErrorMessage('');
    try {
      const response = await notificationsRepository.listNotifications({ page: 1, limit: 100 });
      setItems(response.items);
      syncUnread(response.items.filter((item) => item.status !== 'READ').length);
      setStatus('ready');
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Не удалось загрузить уведомления',
      );
      setStatus('error');
    }
  }, [syncUnread]);

  useEffect(() => {
    void load();
  }, [load]);

  const unreadCount = items.filter((item) => item.status !== 'READ').length;
  const visibleItems =
    filter === 'unread' ? items.filter((item) => item.status !== 'READ') : items;

  async function handleMarkAsRead(item: WebNotificationItem) {
    if (item.status === 'READ' || busy) return;
    setBusy(true);
    try {
      const updated = await notificationsRepository.markAsRead(item.id);
      const next = items.map((current) => (current.id === updated.id ? updated : current));
      setItems(next);
      syncUnread(next.filter((entry) => entry.status !== 'READ').length);
    } catch {
      showToast({ tone: 'error', message: 'Не удалось отметить уведомление' });
    } finally {
      setBusy(false);
    }
  }

  async function handleReadAll() {
    if (unreadCount === 0 || busy) return;
    setBusy(true);
    try {
      await notificationsRepository.markAllAsRead();
      const now = new Date().toISOString();
      const next = items.map((item) => ({ ...item, status: 'READ' as const, readAt: now }));
      setItems(next);
      syncUnread(0);
      showToast({ tone: 'success', message: 'Все уведомления прочитаны' });
    } catch {
      showToast({ tone: 'error', message: 'Не удалось обновить уведомления' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="notifications-shell">
      <div className="notifications-header">
        <div>
          <h1>Уведомления</h1>
          <p>{unreadCount > 0 ? `Непрочитанных: ${unreadCount}` : 'Все прочитано'}</p>
        </div>
      </div>

      {status === 'loading' && (
        <Card>
          <div className="notifications-shell">
            <Skeleton />
            <Skeleton variant="block" />
            <Skeleton />
          </div>
        </Card>
      )}

      {status === 'error' && (
        <Card>
          <ErrorState
            title="Уведомления недоступны"
            description={errorMessage}
            onRetry={() => void load()}
          />
        </Card>
      )}

      {status === 'ready' && (
        <>
          <div className="notifications-toolbar">
            <FilterChips
              label="Фильтр уведомлений"
              options={[
                { value: 'all', label: `Все (${items.length})` },
                { value: 'unread', label: `Непрочитанные (${unreadCount})` },
              ]}
              value={[filter]}
              onChange={(next) => {
                const chosen = next.at(-1);
                if (chosen === 'all' || chosen === 'unread') setFilter(chosen);
              }}
            />

            <Button
              variant="secondary"
              disabled={unreadCount === 0 || busy}
              onClick={() => void handleReadAll()}
            >
              Прочитать все
            </Button>
          </div>

          {visibleItems.length === 0 ? (
            <Card>
              <EmptyState
                title={filter === 'unread' ? 'Непрочитанных нет' : 'Уведомлений пока нет'}
                description="Новые сообщения о проверках, поступлении и обучении появятся здесь"
                action={
                  filter === 'unread' ? (
                    <Button variant="secondary" onClick={() => setFilter('all')}>
                      Показать все
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <Card className="notifications-list-card">
              <ul className="notifications-list">
                {visibleItems.map((item) => {
                  const unread = item.status !== 'READ';
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="notifications-row"
                        data-unread={unread ? 'true' : undefined}
                        aria-label={`${unread ? 'Непрочитано: ' : ''}${item.title}`}
                        disabled={!unread || busy}
                        onClick={() => void handleMarkAsRead(item)}
                      >
                        <span className="notifications-icon" aria-hidden="true">
                          <CategoryIcon category={item.category} />
                        </span>
                        <span className="notifications-content">
                          <span className="notifications-title-row">
                            <strong>{item.title}</strong>
                            {unread && <span className="notifications-dot" aria-hidden="true" />}
                          </span>
                          <span className="notifications-body">{item.body}</span>
                          <span className="notifications-meta">
                            {CATEGORY_LABELS[item.category]} · {formatDate(item.createdAt)}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
