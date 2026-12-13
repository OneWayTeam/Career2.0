import { calculateCollegeAdmissionChance } from '@career-nav/domain';
import { useQuery } from '@tanstack/react-query';
import { Calculator, ListChecks, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { diagnosticsRepository } from '@/services/diagnosticsRepository';
import { Badge, Button, Card, Input, Switch } from '@/ui';
import { getSpecialtyPresentation } from './careerSpecialtyData';

const SUBJECTS = [
  'Русский язык',
  'Математика',
  'Информатика',
  'Физика',
  'Иностранный язык',
  'История',
  'Обществознание',
  'Литература',
] as const;
type InputMode = 'average' | 'subjects';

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
  const [grades, setGrades] = useState<Record<string, number>>(() =>
    Object.fromEntries(SUBJECTS.map((subject) => [subject, 4])),
  );
  const [honors, setHonors] = useState(false);
  const specialties = useQuery({
    queryKey: ['student', 'career', 'specialties'],
    queryFn: ({ signal }) => diagnosticsRepository.listSpecialties(signal),
  });
  const subjectsAverage =
    Object.values(grades).reduce((sum, grade) => sum + grade, 0) / SUBJECTS.length;
  const gpa = mode === 'average' ? parseGpa(averageInput) : subjectsAverage;
  const requestedCode = params.get('specialty');
  const sorted = useMemo(() => {
    const source = (specialties.data ?? []).filter((item) => item.level === 'SPO');
    if (!requestedCode) return source;
    return [...source].sort(
      (a, b) => Number(b.code === requestedCode) - Number(a.code === requestedCode),
    );
  }, [requestedCode, specialties.data]);

  function handleHonorsChange(checked: boolean) {
    setHonors(checked);
    if (!checked) return;
    setMode('average');
    setAverageInput('5.00');
    setGrades(Object.fromEntries(SUBJECTS.map((subject) => [subject, 5])));
  }

  return (
    <div className="admission-calculator" data-testid="admission-calculator">
      <Card className="calculator-input-card">
        <div className="career-section-heading">
          <div>
            <p className="career-kicker">Средний балл 3.00–5.00</p>
            <h2>Калькулятор аттестата</h2>
            <p>Выберите удобный способ ввода. Десятичная точка и запятая работают одинаково.</p>
          </div>
          <Calculator size={30} />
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
            variant={mode === 'subjects' ? 'primary' : 'secondary'}
            aria-pressed={mode === 'subjects'}
            onClick={() => setMode('subjects')}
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
          <div className="subject-grades" data-testid="subject-grades">
            {SUBJECTS.map((subject) => (
              <label key={subject}>
                <span>{subject}</span>
                <select
                  value={grades[subject]}
                  onChange={(event) =>
                    setGrades((current) => ({ ...current, [subject]: Number(event.target.value) }))
                  }
                >
                  {[3, 4, 5].map((grade) => (
                    <option key={grade}>{grade}</option>
                  ))}
                </select>
              </label>
            ))}
            <p className="subject-average">
              Средний балл: <strong>{subjectsAverage.toFixed(2)}</strong>
            </p>
          </div>
        )}
        <Switch
          label="Аттестат с отличием"
          description="При включении средний балл устанавливается на 5.00"
          checked={honors}
          onChange={handleHonorsChange}
        />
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
            <Sparkles size={26} />
          </div>
          <div className="admission-results__grid">
            {sorted.map((specialty) => {
              const presentation = getSpecialtyPresentation(specialty);
              const result = calculateCollegeAdmissionChance({
                certificateGpa: gpa,
                baseGrade: 9,
                cutoffBudgetGpa: specialty.cutoffScoreLastYear,
                cutoffPaidGpa: specialty.cutoffPaidGpa ?? 3,
                hasHonorsCertificate: honors,
              });
              const primaryLevel =
                specialty.budgetPlaces > 0 ? result.budgetChance : result.paidChance;
              const meta = chanceMeta(primaryLevel);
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
                  <Link to={`/student/specialties/${encodeURIComponent(specialty.code)}`}>
                    Открыть программу
                  </Link>
                </Card>
              );
            })}
          </div>
        </section>
      )}
      <Card className="calculator-note">
        <ListChecks size={20} />
        <p>
          Для подачи документов используйте официальный средний балл из аттестата. Аттестат с
          отличием учитывается как преимущество при равенстве результатов.
        </p>
      </Card>
    </div>
  );
}
