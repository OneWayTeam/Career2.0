import { useQuery } from '@tanstack/react-query';
import { Clock, Compass, FilterX, GraduationCap, Monitor, MapPin } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  diagnosticsQueryKeys,
  diagnosticsRepository,
  formatSkillTagLabel,
} from '@/services/diagnosticsRepository';
import { Badge, Button, Card, EmptyState, ErrorState, HeroBanner, Skeleton } from '@/ui';
import { EducationHubTabs } from './EducationHubTabs';
import './student.css';
import './diagnostics.css';

export function TrialsListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawSkillParam = (searchParams.get('skill') ?? '').trim();
  const rawSkillCodeParam = (searchParams.get('skillCode') ?? '').trim();
  const rawDirectionParam = (searchParams.get('direction') ?? '').trim();
  const querySkillFilter = rawSkillCodeParam || rawSkillParam || rawDirectionParam;
  const activeSkillLabel = formatSkillTagLabel(
    rawSkillParam || rawSkillCodeParam || rawDirectionParam,
  );

  const trialsQuery = useQuery({
    queryKey: diagnosticsQueryKeys.trials(querySkillFilter || undefined),
    queryFn: ({ signal }) =>
      diagnosticsRepository.listTrials(querySkillFilter || undefined, signal),
    retry: false,
  });

  function clearFilter() {
    const next = new URLSearchParams(searchParams);
    next.delete('skill');
    next.delete('skillCode');
    next.delete('direction');
    setSearchParams(next, { replace: true });
  }

  return (
    <div className="student-workspace diagnostics-page" data-testid="trials-list-page">
      <header className="student-page-head">
        <div>
          <h1>Профессиональные пробы</h1>
          <p className="student-page-subtitle">
            Практические задания от преподавателей Колледжа (ФПТИ) СПО ГУАП
          </p>
        </div>
      </header>

      <EducationHubTabs activeTab="trials" />

      <HeroBanner
        image="trials"
        heading="h2"
        title="Попробуйте профессию на практике"
        description="Решайте реальные инженерные и IT-кейсы ГУАП в онлайн- и очном формате."
      />

      {activeSkillLabel && (
        <Card variant="subtle" className="trials-filter-banner" data-testid="trials-active-filter">
          <div className="trials-filter-banner-copy">
            <span>Фильтр по навыку:</span>
            <Badge tone="brand">{activeSkillLabel}</Badge>
          </div>
          <Button variant="secondary" onClick={clearFilter} data-testid="trials-clear-filter-btn">
            <FilterX size={16} strokeWidth={1.75} aria-hidden="true" />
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
            description="Проверьте подключение и повторите попытку."
            onRetry={() => void trialsQuery.refetch()}
          />
        </Card>
      ) : trialsQuery.data.length === 0 ? (
        <Card>
          <EmptyState
            title="По выбранному навыку профпроб пока нет"
            description="Сбросьте фильтр, чтобы увидеть все доступные профпробы Колледжа ГУАП."
            action={
              activeSkillLabel ? (
                <Button variant="secondary" onClick={clearFilter}>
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
          {trialsQuery.data.map((trial) => (
            <Card key={trial.id} className="trial-card" data-testid={`trial-card-${trial.id}`}>
              <div className="trial-card-top">
                <Badge tone={trial.format === 'ONLINE' ? 'info' : 'warning'}>
                  {trial.format === 'ONLINE' ? (
                    <>
                      <Monitor size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>Онлайн</span>
                    </>
                  ) : (
                    <>
                      <MapPin size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>Офлайн</span>
                    </>
                  )}
                </Badge>
                <span className="trial-duration">
                  <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>{trial.durationHours} ч</span>
                </span>
              </div>

              <div className="trial-card-body">
                <h3>{trial.title}</h3>
                <p>{trial.shortDescription}</p>
              </div>

              <div className="trial-org-line">
                <GraduationCap size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{trial.organizationName}</span>
              </div>

              {trial.skillTags.length > 0 && (
                <div className="diagnostics-chip-row">
                  {trial.skillTags.map((tag) => (
                    <Badge key={tag} tone="neutral">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}

              <div className="trial-card-actions">
                <Button variant="secondary" onClick={() => navigate('/student/diagnostics')}>
                  <Compass size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Связать с диагностикой</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
