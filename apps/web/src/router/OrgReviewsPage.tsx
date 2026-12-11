import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  orgReviewsRepository,
  reviewQueueGroups,
  type ReviewQueueGroup,
} from '@/services/orgReviewsRepository';
import { useAuthStore } from '@/store/authStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  SegmentedTabs,
  Skeleton,
} from '@/ui';
import { OrgPageBanner } from './OrgPageBanner';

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
        <OrgPageBanner
          kicker="Работа с учениками · Проверка заданий"
          title="Проверка работ"
          description="Очередь сданных практических заданий школьников и разбор апелляций"
        />
        <Card>
          <EmptyState
            title="Очередь недоступна в демо-режиме"
            description="Войдите под аккаунтом организации, чтобы увидеть отправленные работы."
          />
        </Card>
      </section>
    );
  }
  if (!orgId) {
    return (
      <section className="org-reviews-page">
        <OrgPageBanner
          kicker="Работа с учениками · Проверка заданий"
          title="Проверка работ"
          description="Очередь сданных практических заданий школьников и разбор апелляций"
        />
        <Card>
          <ErrorState
            title="Не выбрана организация"
            description="Обратитесь к администратору организации."
          />
        </Card>
      </section>
    );
  }

  const stats = query.data?.stats;

  return (
    <section className="org-reviews-page" aria-label="Проверка практических работ">
      <OrgPageBanner
        kicker="Работа с учениками · Проверка заданий"
        title="Проверка практических работ"
        description="Очередь сданных работ школьников, предварительная оценка AI и разбор апелляций"
      />

      <div className="org-reviews-kpi-strip" aria-label="Сводка очереди">
        {query.isLoading ? (
          <>
            {[1, 2, 3].map((item) => (
              <Skeleton key={item} variant="block" />
            ))}
          </>
        ) : (
          <>
            <article className="org-kpi-card">
              <div className="org-kpi-top">
                <span className="org-kpi-icon">
                  <Clock size={18} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="org-kpi-tag">Очередь</span>
              </div>
              <dl className="org-kpi-dl">
                <dd className="org-kpi-value">{stats?.manualPending ?? 0}</dd>
                <dt className="org-kpi-label">Ожидают проверки</dt>
                <dd className="org-kpi-detail">Требуют оценки преподавателя</dd>
              </dl>
            </article>

            <article
              className={
                (stats?.appeals ?? 0) > 0
                  ? 'org-kpi-card org-kpi-card--appeal'
                  : 'org-kpi-card'
              }
            >
              <div className="org-kpi-top">
                <span className="org-kpi-icon">
                  <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="org-kpi-tag">Приоритет</span>
              </div>
              <dl className="org-kpi-dl">
                <dd className="org-kpi-value">{stats?.appeals ?? 0}</dd>
                <dt className="org-kpi-label">Апелляции</dt>
                <dd className="org-kpi-detail">Приоритетная проверка</dd>
              </dl>
            </article>

            <article className="org-kpi-card">
              <div className="org-kpi-top">
                <span className="org-kpi-icon">
                  <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="org-kpi-tag">Сегодня</span>
              </div>
              <dl className="org-kpi-dl">
                <dd className="org-kpi-value">{stats?.checkedToday ?? 0}</dd>
                <dt className="org-kpi-label">Проверено сегодня</dt>
                <dd className="org-kpi-detail">Завершённые проверки за день</dd>
              </dl>
            </article>
          </>
        )}
      </div>

      <div className="org-reviews-controls">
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

        <div className="org-reviews-searchbar">
          <div className="org-reviews-search-field">
            <Input
              label="Поиск ученика"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Имя или электронная почта"
            />
          </div>
          <div className="org-reviews-course-field">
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
      </div>

      {query.isLoading ? (
        <div className="org-reviews-list" aria-label="Загрузка очереди" aria-busy="true">
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} variant="block" />
          ))}
        </div>
      ) : query.isError ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить очередь"
            description="Проверьте соединение и попробуйте ещё раз."
            onRetry={() => void query.refetch()}
          />
        </Card>
      ) : !query.data?.items.length ? (
        <Card>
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
        </Card>
      ) : (
        <>
          <Card className="org-reviews-table-card">
            <ul className="org-reviews-rows">
              {query.data.items.map((item) => {
                const appeal = item.isAppeal;
                const state = statusDetails[item.status] ?? {
                  label: item.status,
                  tone: 'neutral' as const,
                };
                const name = item.student.user.fullName?.trim() || item.student.user.email;
                return (
                  <li
                    key={item.id}
                    className={
                      appeal
                        ? 'org-review-item org-review-item--appeal'
                        : 'org-review-item'
                    }
                  >
                    <div className="org-review-student">
                      <Avatar name={name} size="sm" />
                      <div className="org-review-student-copy">
                        <strong>{name}</strong>
                        {item.student.user.fullName && <span>{item.student.user.email}</span>}
                      </div>
                    </div>

                    <div className="org-review-work">
                      <strong>{item.assignment.title}</strong>
                      <span>{item.assignment.course.title}</span>
                    </div>

                    <div className="org-review-status">
                      {appeal ? (
                        <Badge tone="raspberry">Апелляция · приоритет</Badge>
                      ) : (
                        <Badge tone={state.tone}>{state.label}</Badge>
                      )}
                      <span className="org-review-date">{safeDate(item.submittedAt)}</span>
                    </div>

                    <div className="org-review-score">
                      <span className="org-review-score-label">AI-оценка</span>
                      <strong>{scoreLabel(item.preliminaryAiScore)}</strong>
                    </div>

                    <Link
                      className="org-review-action"
                      to={`/org/reviews/${encodeURIComponent(item.id)}`}
                      aria-label={`Открыть работу: ${name}`}
                    >
                      <span>Открыть работу</span>
                      <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>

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
