import type { TrialEnrollmentStatus } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FilterX,
  GraduationCap,
  MapPin,
  Monitor,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { formatSkillTagLabel } from '@/services/diagnosticsRepository';
import {
  formatLearningError,
  learningQueryKeys,
  learningRepository,
  type TrialCatalogItem,
} from '@/services/learningRepository';
import { Badge, Button, Card, EmptyState, ErrorState, ProgressBar, Skeleton } from '@/ui';
import './student.css';
import './diagnostics.css';
import './learning.css';
import './education-hub.css';

export type TrialFormatFilter = 'ALL' | 'ONLINE' | 'OFFLINE';
export type TrialDirectionFilter = 'ALL' | 'PROG' | 'CYBERSEC' | 'EMBEDDED' | 'UX_PRODUCT';

const FORMAT_OPTIONS: ReadonlyArray<{ value: TrialFormatFilter; label: string }> = [
  { value: 'ALL', label: 'Все' },
  { value: 'ONLINE', label: 'Онлайн' },
  { value: 'OFFLINE', label: 'Офлайн' },
];

const DIRECTION_OPTIONS: ReadonlyArray<{
  value: TrialDirectionFilter;
  label: string;
  codes: readonly string[];
}> = [
  { value: 'ALL', label: 'Все направления', codes: [] },
  { value: 'PROG', label: 'Разработка ПО', codes: ['PROG', 'ALGO', 'DATA_AI'] },
  { value: 'CYBERSEC', label: 'Кибербезопасность', codes: ['CYBERSEC'] },
  { value: 'EMBEDDED', label: 'Робототехника и электроника', codes: ['EMBEDDED', 'AERO_NAV'] },
  { value: 'UX_PRODUCT', label: 'Качество и аналитика', codes: ['UX_PRODUCT', 'ANALYTICAL'] },
];

export function getTrialStatusDisplay(status: TrialEnrollmentStatus): {
  label: string;
  tone: 'neutral' | 'info' | 'success' | 'warning';
} {
  switch (status) {
    case 'COMPLETED':
      return { label: 'Завершена', tone: 'success' };
    case 'IN_PROGRESS':
      return { label: 'В процессе', tone: 'info' };
    case 'LOCKED':
      return { label: 'Скоро', tone: 'warning' };
    default:
      return { label: 'Не начата', tone: 'neutral' };
  }
}

export function filterTrialsCatalog(
  trials: readonly TrialCatalogItem[],
  filters: {
    searchQuery: string;
    format: TrialFormatFilter;
    direction: TrialDirectionFilter;
  },
): TrialCatalogItem[] {
  const query = filters.searchQuery.trim().toLowerCase();
  const dirConfig = DIRECTION_OPTIONS.find((opt) => opt.value === filters.direction);

  return trials.filter((trial) => {
    if (filters.format !== 'ALL' && trial.format !== filters.format) {
      return false;
    }

    if (dirConfig && dirConfig.codes.length > 0) {
      const hasCode = trial.skillCodes.some((code) => dirConfig.codes.includes(code));
      if (!hasCode) return false;
    }

    if (!query) return true;

    return (
      trial.title.toLowerCase().includes(query) ||
      trial.shortDescription.toLowerCase().includes(query) ||
      trial.organizationName.toLowerCase().includes(query) ||
      trial.skillTags.some((tag) => tag.toLowerCase().includes(query)) ||
      trial.specialtyCodes.some((code) => code.toLowerCase().includes(query))
    );
  });
}

export function TrialsListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<TrialFormatFilter>('ALL');
  const [directionFilter, setDirectionFilter] = useState<TrialDirectionFilter>('ALL');

  const rawSkillParam = (searchParams.get('skill') ?? '').trim();
  const rawSkillCodeParam = (searchParams.get('skillCode') ?? '').trim();
  const rawDirectionParam = (searchParams.get('direction') ?? '').trim();
  const querySkillFilter = rawSkillCodeParam || rawSkillParam || rawDirectionParam;
  const activeSkillLabel = formatSkillTagLabel(
    rawSkillParam || rawSkillCodeParam || rawDirectionParam,
  );

  const trialsQuery = useQuery({
    queryKey: learningQueryKeys.trials(querySkillFilter || undefined),
    queryFn: ({ signal }) => learningRepository.listTrials(querySkillFilter || undefined, signal),
    retry: false,
  });

  const filteredTrials = useMemo(
    () =>
      filterTrialsCatalog(trialsQuery.data ?? [], {
        searchQuery,
        format: formatFilter,
        direction: directionFilter,
      }),
    [directionFilter, formatFilter, searchQuery, trialsQuery.data],
  );

  const hasAnyFilter =
    Boolean(activeSkillLabel) ||
    searchQuery.trim().length > 0 ||
    formatFilter !== 'ALL' ||
    directionFilter !== 'ALL';

  function clearUrlSkillFilter() {
    const next = new URLSearchParams(searchParams);
    next.delete('skill');
    next.delete('skillCode');
    next.delete('direction');
    setSearchParams(next, { replace: true });
  }

  function resetAllFilters() {
    setSearchQuery('');
    setFormatFilter('ALL');
    setDirectionFilter('ALL');
    if (querySkillFilter) {
      clearUrlSkillFilter();
    }
  }

  return (
    <div className="diagnostics-page" data-testid="trials-list-page">
      <section className="edu-toolbar-card" aria-label="Поиск и фильтры профпроб">
        <div className="edu-toolbar-top">
          <form
            className="learning-search-input-wrap"
            role="search"
            onSubmit={(event) => event.preventDefault()}
          >
            <Search
              size={16}
              strokeWidth={1.5}
              className="learning-search-icon"
              aria-hidden="true"
            />
            <input
              type="search"
              className="learning-search-input"
              aria-label="Поиск профпроб"
              data-testid="trials-search-input"
              placeholder="Поиск по названию, навыку или лаборатории"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </form>

          <div role="group" aria-label="Фильтр по формату проведения" className="ui-filter-chips">
            {FORMAT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={formatFilter === option.value}
                data-testid={`trials-format-${option.value.toLowerCase()}`}
                onClick={() => setFormatFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="edu-toolbar-bottom">
          <div role="group" aria-label="Фильтр по направлениям" className="ui-filter-chips">
            {DIRECTION_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={directionFilter === option.value}
                data-testid={`trials-dir-${option.value.toLowerCase()}`}
                onClick={() => setDirectionFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>

          {!trialsQuery.isPending && !trialsQuery.isError && (
            <p className="learning-count-caption" data-testid="trials-count">
              Программ: {filteredTrials.length}
            </p>
          )}
        </div>
      </section>

      {activeSkillLabel && (
        <Card variant="subtle" className="trials-filter-banner" data-testid="trials-active-filter">
          <div className="trials-filter-banner-copy">
            <span>Фильтр по навыку:</span>
            <Badge tone="brand">{activeSkillLabel}</Badge>
          </div>
          <Button
            variant="secondary"
            onClick={clearUrlSkillFilter}
            data-testid="trials-clear-filter-btn"
          >
            <FilterX size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Сбросить фильтр</span>
          </Button>
        </Card>
      )}

      {trialsQuery.isPending ? (
        <div className="student-skeleton-stack" aria-busy="true">
          <Skeleton variant="block" />
          <Skeleton variant="block" />
        </div>
      ) : trialsQuery.isError ? (
        <Card>
          <ErrorState
            title="Не удалось загрузить каталог профпроб"
            description={formatLearningError(
              trialsQuery.error,
              'Проверьте подключение и повторите попытку.',
            )}
            onRetry={() => void trialsQuery.refetch()}
          />
        </Card>
      ) : filteredTrials.length === 0 ? (
        <Card data-testid="trials-empty-state">
          <EmptyState
            title="По выбранным параметрам профпроб пока нет"
            description="Сбросьте фильтры или измените запрос, чтобы увидеть все доступные профпробы Колледжа ГУАП."
            action={
              hasAnyFilter ? (
                <Button variant="secondary" onClick={resetAllFilters}>
                  Показать все профпробы
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => navigate('/student/diagnostics')}>
                  Перейти к диагностике
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="trials-grid" data-testid="trials-grid">
          {filteredTrials.map((trial) => {
            const statusMeta = getTrialStatusDisplay(trial.studentStatus);
            const isStarted =
              trial.studentStatus === 'IN_PROGRESS' || trial.studentStatus === 'COMPLETED';

            return (
              <Card key={trial.id} className="trial-card" data-testid={`trial-card-${trial.id}`}>
                <div className="trial-card-top">
                  <div className="trial-card-badges">
                    <span data-testid={`trial-format-${trial.id}`}>
                      <Badge tone={trial.format === 'ONLINE' ? 'info' : 'warning'}>
                        {trial.format === 'ONLINE' ? (
                          <>
                            <Monitor size={13} strokeWidth={1.5} aria-hidden="true" />
                            <span>Онлайн</span>
                          </>
                        ) : (
                          <>
                            <MapPin size={13} strokeWidth={1.5} aria-hidden="true" />
                            <span>Офлайн · Кампус ГУАП</span>
                          </>
                        )}
                      </Badge>
                    </span>
                    <span data-testid={`trial-status-${trial.id}`}>
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                    </span>
                  </div>
                  <span className="edu-trial-grade">{trial.targetGradesLabel}</span>
                </div>

                <div className="trial-card-body">
                  <h3>{trial.title}</h3>
                  <p>{trial.shortDescription}</p>
                </div>

                <div className="edu-trial-meta">
                  <span className="edu-trial-meta-item">
                    <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>{trial.durationHours} ч</span>
                  </span>
                  <span className="edu-trial-meta-item">
                    <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>{trial.lessonsCount} ур.</span>
                  </span>
                  {trial.hasPractice && (
                    <span className="edu-trial-meta-item edu-trial-meta-item--accent">
                      <CheckCircle2 size={14} strokeWidth={1.5} aria-hidden="true" />
                      <span>Практика</span>
                    </span>
                  )}
                </div>

                {trial.skillTags.length > 0 && (
                  <div className="edu-trial-tags">
                    {trial.skillTags.map((tag) => (
                      <span key={tag} className="edu-trial-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {isStarted && (
                  <div className="trial-progress-block" data-testid={`trial-progress-${trial.id}`}>
                    <div className="trial-progress-head">
                      <span>Прогресс</span>
                      <span>{trial.progressPercent}%</span>
                    </div>
                    <ProgressBar
                      label={`Прогресс пробы: ${trial.progressPercent}%`}
                      value={trial.progressPercent}
                      max={100}
                    />
                  </div>
                )}

                <div className="trial-card-actions">
                  <div className="edu-trial-org-quiet" title={trial.organizationName}>
                    <GraduationCap size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>{trial.organizationName}</span>
                  </div>
                  <Button
                    variant={isStarted ? 'primary' : 'secondary'}
                    data-testid={`open-trial-${trial.id}`}
                    onClick={() => navigate(`/student/trials/${encodeURIComponent(trial.id)}`)}
                  >
                    <span>
                      {trial.studentStatus === 'COMPLETED'
                        ? 'Результаты'
                        : trial.studentStatus === 'IN_PROGRESS'
                          ? 'Продолжить'
                          : 'Открыть'}
                    </span>
                    <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
