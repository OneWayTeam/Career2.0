import type { SoftSkillLevelLabel } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Compass, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  diagnosticsQueryKeys,
  diagnosticsRepository,
  type StudentSkillItem,
} from '@/services/diagnosticsRepository';
import { formatShortDate } from '@/services/studentRepository';
import { Badge, Button, Card, EmptyState, ErrorState, ProgressBar, Skeleton, StatTile } from '@/ui';
import { EducationHubTabs } from './EducationHubTabs';
import './student.css';
import './diagnostics.css';

export type SkillKindFilter = 'all' | 'hard' | 'soft';

export function filterStudentSkills(
  hardSkills: readonly StudentSkillItem[],
  softSkills: readonly StudentSkillItem[],
  filter: SkillKindFilter,
): StudentSkillItem[] {
  if (filter === 'hard') {
    return [...hardSkills].sort((a, b) => b.score - a.score);
  }
  if (filter === 'soft') {
    return [...softSkills].sort((a, b) => b.score - a.score);
  }
  return [...hardSkills, ...softSkills].sort((a, b) => b.score - a.score);
}

function levelBadgeTone(level: SoftSkillLevelLabel): 'success' | 'brand' | 'neutral' {
  if (level === 'Высокий') return 'success';
  if (level === 'Уверенный') return 'brand';
  return 'neutral';
}

function averageScore(items: readonly StudentSkillItem[]): number {
  if (items.length === 0) return 0;
  return Math.round(items.reduce((sum, item) => sum + item.score, 0) / items.length);
}

function SkillsSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <EducationHubTabs activeTab="skills" />
      <Skeleton variant="block" />
      <Skeleton variant="block" />
    </div>
  );
}

export function SkillsProfilePage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<SkillKindFilter>('all');

  const skillsQuery = useQuery({
    queryKey: diagnosticsQueryKeys.skills,
    queryFn: ({ signal }) => diagnosticsRepository.getSkillProfile(signal),
    retry: false,
  });

  const data = skillsQuery.data;

  const hardSkills = useMemo(() => data?.hardSkills ?? [], [data?.hardSkills]);
  const softSkills = useMemo(() => data?.softSkills ?? [], [data?.softSkills]);
  const allSkills = useMemo(() => [...hardSkills, ...softSkills], [hardSkills, softSkills]);

  const visibleSkills = useMemo(
    () => filterStudentSkills(hardSkills, softSkills, filter),
    [filter, hardSkills, softSkills],
  );

  const overallIndex = useMemo(() => averageScore(allSkills), [allSkills]);
  const hardIndex = useMemo(() => averageScore(hardSkills), [hardSkills]);
  const softIndex = useMemo(() => averageScore(softSkills), [softSkills]);

  if (skillsQuery.isPending) {
    return <SkillsSkeleton />;
  }

  if (skillsQuery.isError || !data) {
    return (
      <div className="student-workspace diagnostics-page">
        <EducationHubTabs activeTab="skills" />
        <Card>
          <ErrorState
            title="Не удалось загрузить профиль навыков"
            description="Проверьте подключение и повторите попытку."
            onRetry={() => void skillsQuery.refetch()}
          />
        </Card>
      </div>
    );
  }

  if (!data.hasProfile || allSkills.length === 0) {
    return (
      <div className="student-workspace diagnostics-page" data-testid="skills-profile-empty">
        <header className="student-page-head">
          <div>
            <h1>Профиль навыков</h1>
            <p className="student-page-subtitle">
              Карта технических (Hard) и гибких (Soft) компетенций школьника
            </p>
          </div>
        </header>

        <EducationHubTabs activeTab="skills" />

        <Card>
          <EmptyState
            title="Профиль навыков ещё не заполнен"
            description="Пройдите адаптивную диагностику ГУАП, чтобы рассчитать уровень Hard и Soft компетенций и подобрать профпробы."
            action={
              <Button onClick={() => navigate('/student/diagnostics')}>
                <Compass size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Перейти к диагностике</span>
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const filterOptions: ReadonlyArray<{
    value: SkillKindFilter;
    label: string;
    count: number;
  }> = [
    { value: 'all', label: 'Все', count: allSkills.length },
    { value: 'hard', label: 'Технические (Hard)', count: hardSkills.length },
    { value: 'soft', label: 'Гибкие (Soft)', count: softSkills.length },
  ];

  return (
    <div className="student-workspace diagnostics-page" data-testid="skills-profile-page">
      <header className="student-page-head">
        <div>
          <h1>Профиль навыков</h1>
          <p className="student-page-subtitle">
            Карта инженерных (Hard) и гибких (Soft) компетенций для поступления в Колледж ГУАП
          </p>
        </div>
      </header>

      <EducationHubTabs activeTab="skills" />

      <Card variant="goal" className="skills-index-card" data-testid="skills-index-card">
        <div className="diagnostics-last-result-top">
          <Badge tone="brand">Индекс компетенций</Badge>
          {data.updatedAt && (
            <span className="diagnostics-date-label">
              Обновлено {formatShortDate(data.updatedAt)}
            </span>
          )}
        </div>

        <div className="skills-index-grid">
          <StatTile
            label="Общий индекс навыков"
            value={<span data-testid="skills-overall-index">{overallIndex}%</span>}
            detail={`${allSkills.length} компетенций в профиле`}
          />
          <StatTile
            label="Технические (Hard)"
            value={<span data-testid="skills-hard-index">{hardIndex}%</span>}
            detail={`${hardSkills.length} инженерных направлений`}
          />
          <StatTile
            label="Гибкие (Soft)"
            value={<span data-testid="skills-soft-index">{softIndex}%</span>}
            detail={`${softSkills.length} личных компетенций`}
          />
        </div>

        {data.dominantTracks.length > 0 && (
          <div className="diagnostics-chip-row">
            {data.dominantTracks.map((track) => (
              <Badge key={track} tone="info">
                {track}
              </Badge>
            ))}
          </div>
        )}
      </Card>

      <div className="skills-filter-row">
        <div role="group" aria-label="Фильтр навыков по типу" className="ui-filter-chips">
          {filterOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
            >
              {option.label} ({option.count})
            </button>
          ))}
        </div>

        <Button
          variant="secondary"
          onClick={() => navigate('/student/diagnostics/run')}
          data-testid="skills-retake-btn"
        >
          <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Обновить в диагностике</span>
        </Button>
      </div>

      {visibleSkills.length === 0 ? (
        <Card>
          <EmptyState
            title="В этой категории пока нет навыков"
            description="Переключите фильтр, чтобы увидеть остальные компетенции профиля."
            action={
              <Button variant="secondary" onClick={() => setFilter('all')}>
                Показать все навыки
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="skills-list-grid" data-testid="skills-list">
          {visibleSkills.map((skill) => (
            <Card
              key={`${skill.kind}-${skill.id}`}
              className="skill-card"
              data-testid={`skill-card-${skill.id}`}
              data-skill-kind={skill.kind}
            >
              <div className="skill-card-head">
                <div className="skill-card-title-col">
                  <h3>{skill.name}</h3>
                  <span className="skill-card-category">{skill.category}</span>
                </div>
                <div className="skill-card-badges">
                  <Badge tone={skill.kind === 'HARD' ? 'info' : 'neutral'}>
                    {skill.kind === 'HARD' ? 'Hard' : 'Soft'}
                  </Badge>
                  <Badge tone={levelBadgeTone(skill.levelLabel)}>{skill.levelLabel}</Badge>
                </div>
              </div>

              {skill.description && <p className="skill-card-desc">{skill.description}</p>}

              <div>
                <div className="skill-card-progress-meta">
                  <span>Уровень владения</span>
                  <span className="skill-card-score">{skill.score}%</span>
                </div>
                <ProgressBar
                  label={`${skill.name}: ${skill.score}%`}
                  value={skill.score}
                  max={100}
                />
              </div>

              {skill.specialtyTags.length > 0 && (
                <div className="skill-card-tags" aria-label="Связанные специальности СПО ГУАП">
                  {skill.specialtyTags.map((tag) => (
                    <Badge key={`${skill.id}-${tag.code}`} tone="brand">
                      {tag.code} · {tag.title}
                    </Badge>
                  ))}
                </div>
              )}

              <div className="skill-card-actions">
                <Button
                  variant="secondary"
                  data-testid={`develop-skill-${skill.id}`}
                  onClick={() => {
                    const params = new URLSearchParams({ skill: skill.name });
                    if (skill.code) {
                      params.set('skillCode', skill.code);
                    }
                    navigate(`/student/trials?${params.toString()}`);
                  }}
                >
                  <span>Развить на профпробе</span>
                  <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
