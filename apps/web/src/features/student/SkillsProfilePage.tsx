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
import { Badge, Button, Card, EmptyState, ErrorState, ProgressBar, Skeleton } from '@/ui';
import './student.css';
import './diagnostics.css';
import './education-hub.css';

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
    <div className="student-skeleton-stack" aria-busy="true">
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
      <div className="diagnostics-page">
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
      <div className="diagnostics-page" data-testid="skills-profile-empty">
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
    <div className="diagnostics-page" data-testid="skills-profile-page">
      <div className="edu-skills-kpi-strip" data-testid="skills-index-card">
        <div className="edu-skills-kpi-card">
          <span className="edu-skills-kpi-label">Общий индекс навыков</span>
          <span
            className="edu-skills-kpi-value edu-skills-kpi-value--accent"
            data-testid="skills-overall-index"
          >
            {overallIndex}%
          </span>
          <span className="edu-skills-kpi-detail">
            {allSkills.length} компетенций
            {data.updatedAt ? ` · ${formatShortDate(data.updatedAt)}` : ''}
          </span>
        </div>
        <div className="edu-skills-kpi-card">
          <span className="edu-skills-kpi-label">Технические (Hard)</span>
          <span className="edu-skills-kpi-value" data-testid="skills-hard-index">
            {hardIndex}%
          </span>
          <span className="edu-skills-kpi-detail">{hardSkills.length} инженерных направлений</span>
        </div>
        <div className="edu-skills-kpi-card">
          <span className="edu-skills-kpi-label">Гибкие (Soft)</span>
          <span className="edu-skills-kpi-value" data-testid="skills-soft-index">
            {softIndex}%
          </span>
          <span className="edu-skills-kpi-detail">{softSkills.length} личных компетенций</span>
        </div>
      </div>

      <div className="edu-skills-meta-bar">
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
          <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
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
                  <span className="skill-card-category">
                    {skill.kind === 'HARD' ? 'Hard' : 'Soft'} · {skill.category}
                  </span>
                </div>
                <Badge tone={levelBadgeTone(skill.levelLabel)}>{skill.levelLabel}</Badge>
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
                <div className="edu-trial-tags" aria-label="Связанные специальности СПО ГУАП">
                  {skill.specialtyTags.map((tag) => (
                    <span key={`${skill.id}-${tag.code}`} className="edu-trial-tag">
                      {tag.code} · {tag.title}
                    </span>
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
                  <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
