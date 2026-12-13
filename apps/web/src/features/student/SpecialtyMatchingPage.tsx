import { calculateSpecialtyMatches } from '@career-nav/domain';
import type { SkillProfile } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { diagnosticsRepository } from '@/services/diagnosticsRepository';
import { Badge, Button, Card, ErrorState, Skeleton } from '@/ui';
import { formatSpecialtySkill, getSkillMeta, type SkillDisplayMeta } from './careerSpecialtyData';
import { SpecialtyQuota } from './SpecialtyQuota';

const PRIORITIES = [
  { value: 35, label: 'Не важно' },
  { value: 65, label: 'Интересно' },
  { value: 90, label: 'Приоритет' },
] as const;

interface InterestGroup extends SkillDisplayMeta {
  rawKeys: string[];
}

export function SpecialtyMatchingPage() {
  const specialties = useQuery({
    queryKey: ['student', 'career', 'specialties'],
    queryFn: ({ signal }) => diagnosticsRepository.listSpecialties(signal),
  });
  const spo = useMemo(
    () => (specialties.data ?? []).filter((item) => item.level === 'SPO'),
    [specialties.data],
  );

  // Deduplicate raw backend codes (e.g. PROG, ALGO, ANALYTICAL) and Russian labels into clean Russian interest cards
  const interestGroups = useMemo<InterestGroup[]>(() => {
    const map = new Map<string, InterestGroup>();
    for (const item of spo) {
      for (const rawSkill of item.keySkills) {
        const meta = getSkillMeta(rawSkill);
        const existing = map.get(meta.canonicalId);
        if (existing) {
          if (!existing.rawKeys.includes(rawSkill)) existing.rawKeys.push(rawSkill);
        } else {
          map.set(meta.canonicalId, { ...meta, rawKeys: [rawSkill] });
        }
      }
    }
    return [...map.values()];
  }, [spo]);

  const [priorities, setPriorities] = useState<Record<string, number>>({});
  const selectedCount = useMemo(
    () => Object.values(priorities).filter((value) => value > 35).length,
    [priorities],
  );

  const profile: SkillProfile = useMemo(() => {
    const hardSkills: SkillProfile['hardSkills'] = [];
    const dominantTracks: string[] = [];

    for (const group of interestGroups) {
      const score = priorities[group.canonicalId] ?? 35;
      for (const rawKey of group.rawKeys) {
        hardSkills.push({
          id: rawKey,
          name: rawKey,
          category: 'Интересы',
          score,
        });
        if (score >= 90) {
          dominantTracks.push(rawKey);
        }
      }
    }

    return {
      studentId: 'interest-simulator',
      updatedAt: new Date(0).toISOString(),
      hardSkills,
      softSkills: [],
      dominantTracks,
    };
  }, [interestGroups, priorities]);

  const matches = useMemo(() => calculateSpecialtyMatches(profile, spo), [profile, spo]);

  if (specialties.isLoading) {
    return (
      <div className="career-loading" aria-label="Загрузка подбора специальностей">
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
    );
  }
  if (specialties.isError) {
    return (
      <ErrorState
        title="Не удалось загрузить специальности"
        description="Проверьте соединение и попробуйте ещё раз."
        onRetry={() => void specialties.refetch()}
      />
    );
  }

  return (
    <div className="matching-page">
      <div className="matching-layout">
        <Card className="matching-intro">
          <div className="matching-intro__head">
            <div>
              <p className="career-kicker">Симулятор интересов</p>
              <h2>Что вам ближе?</h2>
              <p>
                Отметьте интересные направления — рейтинг программ СПО пересчитается автоматически.
              </p>
            </div>
            {selectedCount > 0 && (
              <Button variant="quiet" onClick={() => setPriorities({})}>
                <RotateCcw size={15} strokeWidth={1.85} aria-hidden="true" />
                <span>Сбросить</span>
              </Button>
            )}
          </div>

          <div className="interest-list">
            {interestGroups.map((group) => {
              const currentValue = priorities[group.canonicalId] ?? 35;
              return (
                <fieldset
                  key={group.canonicalId}
                  className="interest-row"
                  data-selected={currentValue > 35 ? 'true' : undefined}
                >
                  <div className="interest-row__copy">
                    <legend>{group.label}</legend>
                    <span className="interest-row__desc">{group.description}</span>
                  </div>
                  <div className="interest-row__options">
                    {PRIORITIES.map((option) => (
                      <label key={option.value}>
                        <input
                          type="radio"
                          name={group.canonicalId}
                          checked={currentValue === option.value}
                          onChange={() =>
                            setPriorities((current) => ({
                              ...current,
                              [group.canonicalId]: option.value,
                            }))
                          }
                        />
                        <span>{option.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </Card>

        <section className="matching-results">
          <div className="matching-results__head">
            <div>
              <h2>Подходящие специальности</h2>
              <p>
                {selectedCount > 0
                  ? `Отсортировано по вашим приоритетам (${selectedCount})`
                  : 'Отметьте хотя бы 1–2 направления слева для персонального рейтинга'}
              </p>
            </div>
          </div>

          <div className="matching-grid">
            {matches.map((match, index) => {
              const matchedLabels = [
                ...new Set(match.matchingSkills.map((raw) => formatSpecialtySkill(raw))),
              ];
              return (
                <Card key={match.specialty.id} className="matching-card">
                  <div className="matching-card__score">
                    <div className="matching-card__title-meta">
                      <span className="matching-card__rank">#{index + 1}</span>
                      <span className="matching-card__code">{match.specialty.code}</span>
                    </div>
                    <Badge tone={index === 0 ? 'success' : 'brand'}>
                      {match.matchPercent}% совпадения
                    </Badge>
                  </div>

                  <div className="matching-card__bar" aria-hidden="true">
                    <div
                      className="matching-card__bar-fill"
                      data-top={index === 0 ? 'true' : undefined}
                      style={{ width: `${Math.min(100, Math.max(8, match.matchPercent))}%` }}
                    />
                  </div>

                  <h3>{match.specialty.title}</h3>
                  <SpecialtyQuota specialty={match.specialty} />

                  <div className="matching-card__skills">
                    <span className="matching-card__skills-label">Совпавшие интересы:</span>
                    {matchedLabels.length > 0 ? (
                      <div className="matching-card__tags">
                        {matchedLabels.map((label) => (
                          <span key={label} className="matching-card__tag">
                            {label}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="matching-card__skills-empty">
                        Отметьте приоритеты слева, чтобы увидеть совпадения
                      </span>
                    )}
                  </div>

                  <Link
                    className="career-card-action"
                    to={`/student/specialties/${encodeURIComponent(match.specialty.code)}`}
                  >
                    <span>Подробнее</span>
                    <ArrowUpRight size={16} strokeWidth={1.85} aria-hidden="true" />
                  </Link>
                </Card>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
