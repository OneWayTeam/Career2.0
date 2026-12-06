import { ApiError } from '@career-nav/api-contracts';
import { BookOpen, CheckCheck, GraduationCap, Info, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  notificationsRepository,
  type WebNotificationCategory,
  type WebNotificationItem,
} from '@/services/notificationsRepository';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { Button, Card, EmptyState, ErrorState, Skeleton, useToast } from '@/ui';
import './notifications.css';

type FilterKind = 'all' | 'unread';
type CategoryFilter = 'ALL' | WebNotificationCategory;

const CATEGORY_LABELS: Record<WebNotificationCategory, string> = {
  LEARNING: 'Обучение',
  ADMISSION: 'Поступление',
  PARENT_CONSENT: 'Родители',
  SYSTEM: 'Система',
};

const CATEGORY_FILTERS: ReadonlyArray<{ value: CategoryFilter; label: string }> = [
  { value: 'ALL', label: 'Все разделы' },
  { value: 'LEARNING', label: 'Обучение' },
  { value: 'ADMISSION', label: 'Поступление' },
  { value: 'PARENT_CONSENT', label: 'Родители' },
  { value: 'SYSTEM', label: 'Система' },
];

function CategoryIcon({ category }: { category: WebNotificationCategory }) {
  if (category === 'LEARNING') return <BookOpen size={17} strokeWidth={1.75} />;
  if (category === 'ADMISSION') return <GraduationCap size={17} strokeWidth={1.75} />;
  if (category === 'PARENT_CONSENT') return <Users size={17} strokeWidth={1.75} />;
  return <Info size={17} strokeWidth={1.75} />;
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

const PAGE_SIZE = 20;

export function NotificationsPage() {
  const session = useAuthStore((state) => state.session);
  const { showToast } = useToast();
  const [items, setItems] = useState<WebNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filter, setFilter] = useState<FilterKind>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const syncUnread = useCallback(
    (count: number) => {
      const normalized = Math.max(0, count);
      setUnreadCount(normalized);
      useAppStore.getState().setUnreadCount(normalized);
      if (session) {
        queryClient.setQueryData(
          ['notifications', 'unread', session.user.id, session.source],
          normalized,
        );
      }
    },
    [session],
  );

  const load = useCallback(async () => {
    setStatus('loading');
    setErrorMessage('');
    try {
      const response = await notificationsRepository.listNotifications({
        page: 1,
        limit: PAGE_SIZE,
      });
      setItems(response.items);
      setPage(response.pagination?.page ?? 1);
      setTotalPages(response.pagination?.totalPages ?? 1);
      setTotalCount(response.pagination?.total ?? response.items.length);
      syncUnread(response.unreadCount);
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

  const hasMore = page < totalPages;
  const visibleItems = items.filter((item) => {
    if (filter === 'unread' && item.status === 'READ') return false;
    if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
    return true;
  });

  async function handleLoadMore() {
    if (!hasMore || loadingMore || busy) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const response = await notificationsRepository.listNotifications({
        page: nextPage,
        limit: PAGE_SIZE,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((entry) => entry.id));
        const appended = response.items.filter((entry) => !seen.has(entry.id));
        return [...prev, ...appended];
      });
      setPage(response.pagination?.page ?? nextPage);
      setTotalPages(response.pagination?.totalPages ?? nextPage);
      setTotalCount(response.pagination?.total ?? items.length + response.items.length);
      syncUnread(response.unreadCount);
    } catch {
      showToast({ tone: 'error', message: 'Не удалось загрузить следующие уведомления' });
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleMarkAsRead(item: WebNotificationItem) {
    if (item.status === 'READ' || busy) return;
    setBusy(true);
    try {
      const updated = await notificationsRepository.markAsRead(item.id);
      setItems((prev) => prev.map((current) => (current.id === updated.id ? updated : current)));
      syncUnread(unreadCount - 1);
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
      setItems((prev) => prev.map((item) => ({ ...item, status: 'READ' as const, readAt: now })));
      syncUnread(0);
      showToast({ tone: 'success', message: 'Все уведомления прочитаны' });
    } catch {
      showToast({ tone: 'error', message: 'Не удалось обновить уведомления' });
    } finally {
      setBusy(false);
    }
  }

  const hasActiveFilter = filter !== 'all' || categoryFilter !== 'ALL';

  return (
    <div className="notifications-shell">
      <header className="notifications-header">
        <div>
          <h1>Уведомления</h1>
          <p>{unreadCount > 0 ? `Непрочитанных: ${unreadCount}` : 'Все прочитано'}</p>
        </div>

        {status === 'ready' && (
          <Button
            variant="secondary"
            className="notifications-read-all-btn"
            disabled={unreadCount === 0 || busy}
            onClick={() => void handleReadAll()}
          >
            <CheckCheck size={16} strokeWidth={1.85} aria-hidden="true" />
            <span>Прочитать все</span>
          </Button>
        )}
      </header>

      {status === 'loading' && (
        <Card>
          <div className="notifications-skeleton-stack">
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
            <div role="group" aria-label="Фильтр уведомлений" className="notifications-status-tabs">
              <button
                type="button"
                aria-pressed={filter === 'all'}
                onClick={() => setFilter('all')}
              >
                Все ({totalCount})
              </button>
              <button
                type="button"
                aria-pressed={filter === 'unread'}
                onClick={() => setFilter('unread')}
              >
                Непрочитанные ({unreadCount})
              </button>
            </div>

            <div
              role="group"
              aria-label="Категории уведомлений"
              className="notifications-category-bar"
            >
              {CATEGORY_FILTERS.map((entry) => (
                <button
                  key={entry.value}
                  type="button"
                  aria-pressed={categoryFilter === entry.value}
                  onClick={() => setCategoryFilter(entry.value)}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <Card>
              <EmptyState
                title={
                  filter === 'unread' && hasMore
                    ? 'На загруженных страницах непрочитанных нет'
                    : filter === 'unread'
                      ? 'Непрочитанных нет'
                      : 'Уведомлений пока нет'
                }
                description={
                  hasMore
                    ? 'Загрузите более ранние уведомления, чтобы увидеть оставшиеся записи'
                    : 'Новые сообщения о проверках, поступлении и обучении появятся здесь'
                }
                action={
                  hasMore ? (
                    <Button
                      variant="secondary"
                      disabled={loadingMore || busy}
                      onClick={() => void handleLoadMore()}
                    >
                      {loadingMore ? 'Загружаем…' : 'Показать ещё'}
                    </Button>
                  ) : hasActiveFilter ? (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setFilter('all');
                        setCategoryFilter('ALL');
                      }}
                    >
                      Сбросить фильтры
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <div className="notifications-feed">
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
                          <span className="notifications-meta-top">
                            <span className="notifications-category-tag">
                              {CATEGORY_LABELS[item.category]}
                            </span>
                            <time className="notifications-time">{formatDate(item.createdAt)}</time>
                          </span>
                          <span className="notifications-title-row">
                            <strong>{item.title}</strong>
                            {unread && <span className="notifications-dot" aria-hidden="true" />}
                          </span>
                          <span className="notifications-body">{item.body}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {hasMore && (
                <div className="notifications-pagination-footer">
                  <Button
                    variant="secondary"
                    disabled={loadingMore || busy}
                    onClick={() => void handleLoadMore()}
                  >
                    {loadingMore ? 'Загружаем…' : 'Показать ещё'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
