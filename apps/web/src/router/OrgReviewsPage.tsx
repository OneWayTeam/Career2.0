import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  orgReviewsRepository,
  reviewQueueGroups,
  type ReviewQueueGroup,
} from '@/services/orgReviewsRepository';
import { useAuthStore } from '@/store/authStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  SegmentedTabs,
  Skeleton,
  StatTile,
} from '@/ui';

const PAGE_SIZE = 20;
const tabs: { value: ReviewQueueGroup; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'reviewing', label: 'На проверке' },
  { value: 'appeals', label: 'Апелляции' },
  { value: 'ai', label: 'AI-оценка' },
  { value: 'accepted', label: 'Принято' },
  { value: 'revision', label: 'На доработке' },
];
const statusDetails: Record<
  string,
  {
    label: string;
    tone: 'info' | 'success' | 'warning' | 'error' | 'neutral' | 'brand' | 'raspberry' | 'revision';
  }
> = {
  SUBMITTED: { label: 'Отправлена', tone: 'warning' },
  MANUAL_PENDING: { label: 'Ожидает проверки', tone: 'warning' },
  AI_PENDING: { label: 'Оценивает AI', tone: 'info' },
  AI_SCORED: { label: 'Оценена AI', tone: 'brand' },
  APPEALED: { label: 'Апелляция', tone: 'raspberry' },
  ACCEPTED: { label: 'Принято', tone: 'success' },
  REVISION_REQUIRED: { label: 'На доработке', tone: 'revision' },
};

function safeDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function scoreLabel(value: number | null) {
  if (value === null || !Number.isFinite(value)) return 'Нет оценки';
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value)} балл.`;
}

export function OrgReviewsPage() {
  const { session } = useAuthStore();
  const orgId = session?.user.organizationId;
  const demo = session?.source === 'mock';
  const [group, setGroup] = useState<ReviewQueueGroup>('all');
  const [courseId, setCourseId] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
    setCourseId('');
  }, [orgId]);

  const query = useQuery({
    queryKey: ['org-reviews', orgId, group, courseId, debouncedSearch, page],
    queryFn: ({ signal }) =>
      orgReviewsRepository.list(
        orgId!,
        {
          group,
          courseId: courseId || undefined,
          search: debouncedSearch || undefined,
          page,
          limit: PAGE_SIZE,
        },
        signal,
      ),
    enabled: !demo && Boolean(orgId),
    retry: false,
  });

  const courses = query.data?.courses ?? [];
  const totalPages = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  if (demo) {
    return (
      <section className="org-reviews-page">
        <h1>Проверка работ</h1>
        <EmptyState
          title="Очередь недоступна в демо-режиме"
          description="Войдите под аккаунтом организации, чтобы увидеть отправленные работы."
        />
      </section>
    );
  }
  if (!orgId) {
    return (
      <section className="org-reviews-page">
        <h1>Проверка работ</h1>
        <ErrorState
          title="Не выбрана организация"
          description="В активной сессии отсутствует организация."
        />
      </section>
    );
  }

  return (
    <section className="org-reviews-page" aria-labelledby="org-reviews-title">
      <header className="org-reviews-heading">
        <div>
          <p className="org-reviews-eyebrow">Работа с учениками</p>
          <h1 id="org-reviews-title">Проверка практических работ</h1>
        </div>
      </header>

      {(query.isLoading || query.data) && (
        <div className="org-reviews-stats" aria-label="Сводка очереди">
          {query.isLoading ? (
            <>
              {[1, 2, 3].map((item) => (
                <Skeleton key={item} variant="block" />
              ))}
            </>
          ) : query.data ? (
            <>
              <div className="org-reviews-stat">
                <StatTile label="Ожидают проверки" value={query.data.stats.manualPending} />
              </div>
              <div
                className={
                  query.data.stats.appeals > 0
                    ? 'org-reviews-stat org-reviews-stat--appeal'
                    : 'org-reviews-stat'
                }
              >
                <StatTile
                  label="Апелляции"
                  value={query.data.stats.appeals}
                  detail="Приоритетная проверка"
                />
              </div>
              <div className="org-reviews-stat">
                <StatTile label="Проверено сегодня" value={query.data.stats.checkedToday} />
              </div>
            </>
          ) : null}
        </div>
      )}

      <Card className="org-reviews-filters">
        <div className="org-reviews-tabs">
          <SegmentedTabs
            label="Фильтр по статусу"
            tabs={tabs}
            value={group}
            onChange={(value) => {
              if (reviewQueueGroups.includes(value as ReviewQueueGroup)) {
                setGroup(value as ReviewQueueGroup);
                setPage(1);
              }
            }}
          />
        </div>
        <div className="org-reviews-filter-fields">
          <Input
            label="Поиск ученика"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            placeholder="Имя или электронная почта"
          />
          <div className="ui-field">
            <label className="org-reviews-course-label" htmlFor="org-reviews-course">
              Профпроба
            </label>
            <select
              id="org-reviews-course"
              className="org-reviews-course-select"
              value={courseId}
              onChange={(event) => {
                setCourseId(event.currentTarget.value);
                setPage(1);
              }}
            >
              <option value="">Все профпробы в очереди</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {query.isLoading ? (
        <div className="org-reviews-list" aria-label="Загрузка очереди" aria-busy="true">
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} variant="block" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState
          title="Не удалось загрузить очередь"
          description="Проверьте соединение и попробуйте ещё раз."
          onRetry={() => void query.refetch()}
        />
      ) : !query.data?.items.length ? (
        <EmptyState
          title={
            group === 'all' && !courseId && !debouncedSearch
              ? 'Очередь пока пуста'
              : 'Работы не найдены'
          }
          description={
            group === 'all' && !courseId && !debouncedSearch
              ? 'Когда ученики отправят практические работы, они появятся здесь.'
              : 'Измените фильтры или поисковый запрос.'
          }
          action={
            group !== 'all' || courseId || debouncedSearch ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setGroup('all');
                  setCourseId('');
                  setSearch('');
                  setDebouncedSearch('');
                  setPage(1);
                }}
              >
                Сбросить фильтры
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="org-reviews-list">
            {query.data.items.map((item) => {
              const appeal = item.isAppeal;
              const state = statusDetails[item.status] ?? {
                label: item.status,
                tone: 'neutral' as const,
              };
              const name = item.student.user.fullName?.trim() || item.student.user.email;
              return (
                <Card
                  key={item.id}
                  className={appeal ? 'org-review-row org-review-row--appeal' : 'org-review-row'}
                >
                  <div className="org-review-primary">
                    <div className="org-review-badges">
                      {appeal ? (
                        <Badge tone="raspberry">Апелляция · приоритет</Badge>
                      ) : (
                        <Badge tone={state.tone}>{state.label}</Badge>
                      )}
                      <span className="org-review-trial">{item.assignment.course.title}</span>
                    </div>
                    <h2>{name}</h2>
                    {item.student.user.fullName && (
                      <p className="org-review-email">{item.student.user.email}</p>
                    )}
                    <p className="org-review-assignment">{item.assignment.title}</p>
                  </div>
                  <dl className="org-review-meta">
                    <div>
                      <dt>Отправлено</dt>
                      <dd>{safeDate(item.submittedAt)}</dd>
                    </div>
                    <div>
                      <dt>Предварительная оценка AI</dt>
                      <dd>{scoreLabel(item.preliminaryAiScore)}</dd>
                    </div>
                  </dl>
                  <Link
                    className="org-review-open"
                    to={`/org/reviews/${encodeURIComponent(item.id)}`}
                    aria-label={`Открыть работу: ${name}`}
                  >
                    Открыть работу
                  </Link>
                </Card>
              );
            })}
          </div>
          {query.data.total > PAGE_SIZE && (
            <nav className="org-reviews-pagination" aria-label="Страницы очереди">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                Назад
              </Button>
              <span>
                Страница {page} из {totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              >
                Далее
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
