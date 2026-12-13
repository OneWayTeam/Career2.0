import { calculateCollegeAdmissionChance } from '@career-nav/domain';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, ListChecks } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { diagnosticsRepository } from '@/services/diagnosticsRepository';
import { Badge, Button, Card, ErrorState, Input, Skeleton } from '@/ui';
import { getSpecialtyPresentation } from './careerSpecialtyData';

const GRADES = [5, 4, 3] as const;
const GRADE_COUNT_PATTERN = /^\d{0,3}$/;
type InputMode = 'average' | 'counts';

function parseGpa(value: string): number | null {
  const parsed = Number(value.trim().replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 3 && parsed <= 5 ? parsed : null;
}

function chanceMeta(level: 'HIGH' | 'MEDIUM' | 'LOW') {
  if (level === 'HIGH') return { label: 'Высокие шансы', tone: 'success' as const };
  if (level === 'MEDIUM') return { label: 'Средние шансы', tone: 'warning' as const };
  return { label: 'Низкие шансы', tone: 'neutral' as const };
}

export function AdmissionCalculatorPage() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<InputMode>('average');
  const [averageInput, setAverageInput] = useState('4,35');
  const [counts, setCounts] = useState({ 5: '', 4: '', 3: '' });
  const specialties = useQuery({
    queryKey: ['student', 'career', 'specialties'],
    queryFn: ({ signal }) => diagnosticsRepository.listSpecialties(signal),
  });
  const validCounts = GRADES.every((grade) => GRADE_COUNT_PATTERN.test(counts[grade]));
  const total = GRADES.reduce((sum, grade) => sum + Number(counts[grade]), 0);
  const gradesAverage =
    validCounts && total > 0
      ? GRADES.reduce((sum, grade) => sum + grade * Number(counts[grade]), 0) / total
      : null;
  const gpa = mode === 'average' ? parseGpa(averageInput) : gradesAverage;
  const requestedCode = params.get('specialty');
  const sorted = useMemo(() => {
    const source = (specialties.data ?? []).filter((item) => item.level === 'SPO');
    if (!requestedCode) return source;
    return [...source].sort(
      (a, b) => Number(b.code === requestedCode) - Number(a.code === requestedCode),
    );
  }, [requestedCode, specialties.data]);

  return (
    <div className="admission-calculator" data-testid="admission-calculator">
      <Card className="calculator-input-card">
        <div className="career-section-heading">
          <div>
            <p className="career-kicker">Средний балл 3.00–5.00</p>
            <h2>Калькулятор аттестата</h2>
            <p>Выберите удобный способ ввода. Десятичная точка и запятая работают одинаково.</p>
          </div>
        </div>
        <div className="calculator-mode" role="group" aria-label="Способ ввода среднего балла">
          <Button
            variant={mode === 'average' ? 'primary' : 'secondary'}
            aria-pressed={mode === 'average'}
            onClick={() => setMode('average')}
          >
            Ввести средний балл
          </Button>
          <Button
            variant={mode === 'counts' ? 'primary' : 'secondary'}
            aria-pressed={mode === 'counts'}
            onClick={() => setMode('counts')}
          >
            Посчитать по оценкам
          </Button>
        </div>
        {mode === 'average' ? (
          <Input
            label="Средний балл аттестата"
            inputMode="decimal"
            value={averageInput}
            onChange={(event) => setAverageInput(event.target.value)}
            error={averageInput && gpa === null ? 'Введите число от 3.00 до 5.00' : undefined}
          />
        ) : (
          <>
            <p>Укажите количество итоговых оценок каждого вида. Пустое поле считается нулём.</p>
            <div className="subject-grades">
              {GRADES.map((grade) => (
                <Input
                  key={grade}
                  label={`Количество оценок «${grade}»`}
                  inputMode="numeric"
                  value={counts[grade]}
                  onChange={(event) =>
                    setCounts((current) => ({ ...current, [grade]: event.target.value }))
                  }
                  error={
                    GRADE_COUNT_PATTERN.test(counts[grade])
                      ? undefined
                      : 'Введите целое число от 0 до 999'
                  }
                />
              ))}
            </div>
            <p className="subject-average" aria-live="polite">
              Средний балл: <strong>{gradesAverage?.toFixed(2) ?? '—'}</strong>
            </p>
          </>
        )}
      </Card>

      {gpa !== null && (
        <section className="admission-results" aria-live="polite">
          <div className="career-section-heading">
            <div>
              <h2>Шансы при балле {gpa.toFixed(2)}</h2>
              <p>
                Оценка построена на прошлых проходных баллах и не является гарантией зачисления.
              </p>
            </div>
          </div>
          {specialties.isLoading ? (
            <div className="career-loading" aria-label="Загрузка расчёта шансов">
              <Skeleton variant="block" />
              <Skeleton variant="block" />
            </div>
          ) : specialties.isError ? (
            <ErrorState
              title="Не удалось загрузить специальности"
              description="Проверьте соединение и попробуйте ещё раз."
              onRetry={() => void specialties.refetch()}
            />
          ) : (
            <div className="admission-results__grid">
              {sorted.map((specialty) => {
                const presentation = getSpecialtyPresentation(specialty);
                const result = calculateCollegeAdmissionChance({
                  certificateGpa: gpa,
                  baseGrade: 9,
                  cutoffBudgetGpa: specialty.cutoffScoreLastYear,
                  cutoffPaidGpa: specialty.cutoffPaidGpa ?? 3,
                  hasHonorsCertificate: gpa === 5,
                });
                const isClosed = specialty.budgetPlaces === 0 && presentation.paidSeats === 0;
                const primaryLevel =
                  specialty.budgetPlaces > 0 ? result.budgetChance : result.paidChance;
                const meta = isClosed
                  ? { label: 'Набор закрыт', tone: 'neutral' as const }
                  : chanceMeta(primaryLevel);
                return (
                  <Card key={specialty.id} className="admission-result-card">
                    <div className="admission-result-card__head">
                      <div>
                        <span>{specialty.code}</span>
                        <h3>{specialty.title}</h3>
                      </div>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <div className="admission-chance-columns">
                      <div>
                        <strong>Бюджет</strong>
                        {specialty.budgetPlaces === 0 ? (
                          <p>Бюджетных мест нет — расчёт по контракту</p>
                        ) : (
                          <p>
                            {result.budgetGap >= 0 ? 'Запас' : 'Дефицит'}:{' '}
                            {Math.abs(result.budgetGap).toFixed(2)} · {specialty.budgetPlaces} мест
                          </p>
                        )}
                      </div>
                      <div>
                        <strong>Контракт</strong>
                        {presentation.paidSeats === 0 ? (
                          <p>Контрактных мест нет — поступление только на бюджет</p>
                        ) : (
                          <p>
                            {result.paidGap >= 0 ? 'Запас' : 'Дефицит'}:{' '}
                            {Math.abs(result.paidGap).toFixed(2)} · {presentation.paidSeats} мест
                          </p>
                        )}
                      </div>
                    </div>
                    <Link
                      className="career-card-action"
                      to={`/student/specialties/${encodeURIComponent(specialty.code)}`}
                    >
                      <span>Открыть программу</span>
                      <ArrowUpRight size={16} strokeWidth={1.85} aria-hidden="true" />
                    </Link>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}
      <Card className="calculator-note">
        <ListChecks size={20} />
        <p>
          Для подачи документов используйте официальный средний балл из аттестата. Аттестат с
          отличием учитывается в этом расчёте автоматически при среднем балле 5.00.
        </p>
      </Card>
    </div>
  );
}
