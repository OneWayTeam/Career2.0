import { calculateSpecialtyMatches } from '@career-nav/domain';
import type { SkillProfile } from '@career-nav/shared-types';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { diagnosticsRepository } from '@/services/diagnosticsRepository';
import { Badge, Card } from '@/ui';
import { SpecialtyQuota } from './SpecialtyQuota';

const PRIORITIES = [
  { value: 35, label: 'Базовый' },
  { value: 65, label: 'Уверенный' },
  { value: 90, label: 'Приоритет' },
] as const;

export function SpecialtyMatchingPage() {
  const specialties = useQuery({
    queryKey: ['student', 'career', 'specialties'],
    queryFn: ({ signal }) => diagnosticsRepository.listSpecialties(signal),
  });
  const spo = useMemo(
    () => (specialties.data ?? []).filter((item) => item.level === 'SPO'),
    [specialties.data],
  );
  const skills = useMemo(() => [...new Set(spo.flatMap((item) => item.keySkills))], [spo]);
  const [priorities, setPriorities] = useState<Record<string, number>>({});
  const profile: SkillProfile = useMemo(
    () => ({
      studentId: 'interest-simulator',
      updatedAt: new Date(0).toISOString(),
      hardSkills: skills.map((name) => ({
        id: name,
        name,
        category: 'Интересы',
        score: priorities[name] ?? 35,
      })),
      softSkills: [],
      dominantTracks: skills.filter((skill) => (priorities[skill] ?? 35) >= 90),
    }),
    [priorities, skills],
  );
  const matches = useMemo(() => calculateSpecialtyMatches(profile, spo), [profile, spo]);

  return (
    <div className="matching-page">
      <Card className="matching-intro">
        <div className="career-section-heading">
          <div>
            <p className="career-kicker">Симулятор интересов</p>
            <h2>Что вам интересно?</h2>
            <p>
              Укажите приоритеты направлений — совпадение пересчитается сразу. Это ориентир, а не
              тест с правильными ответами.
            </p>
          </div>
          <SlidersHorizontal size={30} />
        </div>
        <div className="interest-list">
          {skills.map((skill) => (
            <fieldset key={skill}>
              <legend>{skill}</legend>
              <div>
                {PRIORITIES.map((option) => (
                  <label key={option.value}>
                    <input
                      type="radio"
                      name={skill}
                      checked={(priorities[skill] ?? 35) === option.value}
                      onChange={() =>
                        setPriorities((current) => ({ ...current, [skill]: option.value }))
                      }
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </Card>
      <section>
        <h2>Подходящие специальности</h2>
        <div className="matching-grid">
          {matches.map((match, index) => (
            <Card key={match.specialty.id} className="matching-card">
              <div className="matching-card__score">
                <Badge tone={index === 0 ? 'success' : 'brand'}>
                  {match.matchPercent}% совпадения
                </Badge>
                <span>#{index + 1}</span>
              </div>
              <h3>{match.specialty.title}</h3>
              <SpecialtyQuota specialty={match.specialty} />
              <p>
                <strong>Совпали:</strong>{' '}
                {match.matchingSkills.length
                  ? match.matchingSkills.join(', ')
                  : 'уточните приоритеты'}
              </p>
              <Link to={`/student/specialties/${encodeURIComponent(match.specialty.code)}`}>
                Подробнее
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
