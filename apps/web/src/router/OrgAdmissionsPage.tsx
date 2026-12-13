import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  orgAdmissionsRepository as repository,
  type AdmissionGrade,
  type AdmissionParameters,
  type AdmissionSpecialty,
} from '@/services/orgAdmissionsRepository';
import { useAuthStore } from '@/store/authStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  SegmentedTabs,
  Skeleton,
  StatTile,
  useToast,
} from '@/ui';
import { OrgApplicationsQueue } from './OrgApplicationsQueue';
import { OrgPageBanner } from './OrgPageBanner';
import './org-admissions.css';

const number = new Intl.NumberFormat('ru-RU');
const gpa = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const currentYear = Math.min(2035, Math.max(2020, new Date().getFullYear()));

function getTerms(specialty: AdmissionSpecialty, year: number, grade: AdmissionGrade) {
  const scores = specialty.passingScores.filter(
    (score) => score.year === year && score.baseGrade === grade && score.studyForm === 'FULL_TIME',
  );
  return {
    budget: scores.find((score) => score.fundingType === 'BUDGET'),
    paid: scores.find((score) => score.fundingType === 'PAID'),
  };
}

const fields = [
  { key: 'cutoffBudgetGpa', label: 'Проходной балл на бюджет', min: 3, max: 5, step: 0.01 },
  { key: 'cutoffPaidGpa', label: 'Проходной балл на контракт', min: 3, max: 5, step: 0.01 },
  { key: 'budgetSeats', label: 'Бюджетных мест', min: 0, max: 5000, step: 1 },
  { key: 'paidSeats', label: 'Платных мест', min: 0, max: 5000, step: 1 },
] as const;

function AdmissionEditor({
  specialty,
  year,
  grade,
  orgId,
  onSaved,
  onClose,
}: {
  specialty: AdmissionSpecialty;
  year: number;
  grade: AdmissionGrade;
  orgId: string;
  onSaved: (specialty: AdmissionSpecialty) => Promise<void> | void;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const { budget, paid } = getTerms(specialty, year, grade);
  const [values, setValues] = useState({
    cutoffBudgetGpa: budget?.passingScore.toFixed(2) ?? '',
    cutoffPaidGpa: paid?.passingScore.toFixed(2) ?? '',
    budgetSeats: budget?.placesCount.toString() ?? '',
    paidSeats: paid?.placesCount.toString() ?? '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof AdmissionParameters, string>>>({});
  const mutation = useMutation({
    mutationFn: (data: AdmissionParameters) =>
      repository.save(orgId, specialty.id, year, grade, data),
    onSuccess: onSaved,
    onError: () =>
      showToast({ tone: 'error', message: 'Не удалось сохранить параметры поступления' }),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    const nextErrors: typeof errors = {};
    for (const { key, min, max, step } of fields) {
      const raw = values[key].trim().replace(',', '.');
      const valid = step === 1 ? /^\d+$/.test(raw) : /^\d+(?:\.\d{1,2})?$/.test(raw);
      const value = Number(raw);
      if (!valid || value < min || value > max) {
        nextErrors[key] =
          step === 1 ? 'Введите целое число от 0 до 5 000.' : 'Введите балл от 3,00 до 5,00.';
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    mutation.mutate({
      cutoffBudgetGpa: Number(values.cutoffBudgetGpa.replace(',', '.')),
      cutoffPaidGpa: Number(values.cutoffPaidGpa.replace(',', '.')),
      budgetSeats: Number(values.budgetSeats),
      paidSeats: Number(values.paidSeats),
    });
  }

  return (
    <Modal
      open
      title="Редактировать параметры приёма"
      onClose={() => {
        if (!mutation.isPending) onClose();
      }}
    >
      <form className="org-admissions-stack" onSubmit={submit} noValidate>
        <p>
          {specialty.code} · {specialty.title}
        </p>
        <p>
          {year} · после {grade === 'GRADE_9' ? '9' : '11'} класса · очно
        </p>
        {fields.map(({ key, label, step }) => (
          <Input
            key={key}
            label={label}
            inputMode={step === 1 ? 'numeric' : 'decimal'}
            value={values[key]}
            required
            disabled={mutation.isPending}
            error={errors[key]}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setValues((previous) => ({ ...previous, [key]: value }));
              setErrors((previous) => ({ ...previous, [key]: undefined }));
            }}
          />
        ))}
        {mutation.isError && (
          <p role="alert">Не удалось сохранить параметры. Попробуйте ещё раз.</p>
        )}
        <div className="org-admissions-actions">
          <Button type="submit" disabled={mutation.isPending}>
            Сохранить параметры
          </Button>
          <Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>
            Отмена
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Funding({
  title,
  terms,
  emptyLabel,
}: {
  title: string;
  terms: ReturnType<typeof getTerms>['budget'];
  emptyLabel: string;
}) {
  return (
    <div>
      <h3>{title}</h3>
      <dl>
        <dt>Проходной балл</dt>
        <dd>{terms ? gpa.format(terms.passingScore) : 'Нет данных'}</dd>
        <dt>Мест</dt>
        <dd>{terms ? number.format(terms.placesCount) : 'Нет данных'}</dd>
      </dl>
      {terms?.placesCount === 0 && <Badge>{emptyLabel}</Badge>}
    </div>
  );
}

function AdmissionWorkspace({ orgId, userId }: { orgId: string; userId: string }) {
  const [year, setYear] = useState<number>();
  const [grade, setGrade] = useState<AdmissionGrade>('GRADE_9');
  const [editing, setEditing] = useState<AdmissionSpecialty>();
  const client = useQueryClient();
  const { showToast } = useToast();
  const key = ['org-admissions-specialties', orgId, userId];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => repository.list(orgId, signal),
    retry: false,
  });
  if (query.isPending)
    return (
      <div aria-busy="true">
        <Skeleton variant="block" />
      </div>
    );
  if (query.isError)
    return (
      <ErrorState
        title="Не удалось загрузить параметры приёма"
        description="Проверьте соединение и попробуйте ещё раз."
        onRetry={() => void query.refetch()}
      />
    );

  const specialties = query.data.filter(({ level, isActive }) => level === 'SPO' && isActive);
  if (!specialties.length)
    return (
      <EmptyState
        title="Нет специальностей СПО"
        description="Активные специальности вашей организации появятся здесь."
      />
    );
  const availableYears = [
    ...new Set(
      specialties.flatMap(({ passingScores }) =>
        passingScores.filter(({ studyForm }) => studyForm === 'FULL_TIME').map(({ year }) => year),
      ),
    ),
  ].sort((a, b) => b - a);
  const years = [...new Set([currentYear, ...availableYears])].sort((a, b) => b - a);
  const defaultYear = availableYears.includes(currentYear)
    ? currentYear
    : (availableYears[0] ?? currentYear);
  const selectedYear = year !== undefined && years.includes(year) ? year : defaultYear;
  const rows = specialties.map((specialty) => ({
    specialty,
    ...getTerms(specialty, selectedYear, grade),
  }));
  const total = (funding: 'budget' | 'paid') => {
    const known = rows.filter((row) => row[funding] !== undefined);
    if (!known.length) return 'Нет данных';
    const sum = known.reduce((count, row) => count + (row[funding]?.placesCount ?? 0), 0);
    return known.length === rows.length ? number.format(sum) : `${number.format(sum)} (частично)`;
  };

  return (
    <>
      <div className="org-admissions-actions org-admissions-filters">
        <label>
          Год приёма
          <select
            className="ui-theme-select"
            value={selectedYear}
            onChange={(event) => setYear(Number(event.currentTarget.value))}
          >
            {years.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label>
          База поступления
          <select
            className="ui-theme-select"
            value={grade}
            onChange={(event) =>
              setGrade(event.currentTarget.value === 'GRADE_11' ? 'GRADE_11' : 'GRADE_9')
            }
          >
            <option value="GRADE_9">После 9 класса</option>
            <option value="GRADE_11">После 11 класса</option>
          </select>
        </label>
        <p>Очная форма</p>
      </div>
      <div className="org-admissions-stats">
        <StatTile label="Специальностей СПО" value={specialties.length} />
        <StatTile label="Бюджетных мест" value={total('budget')} />
        <StatTile label="Платных мест" value={total('paid')} />
      </div>
      <div className="org-admissions-grid">
        {rows.map(({ specialty, budget, paid }) => (
          <Card key={specialty.id} className="org-admission-card">
            <header className="org-admission-card-head">
              <span className="org-admission-code">{specialty.code}</span>
              <h2>{specialty.title}</h2>
            </header>
            <div className="org-admissions-funding">
              <Funding title="Бюджет" terms={budget} emptyLabel="Нет бюджета" />
              <Funding title="Контракт" terms={paid} emptyLabel="Нет контракта" />
            </div>
            <div className="org-admission-card-foot">
              <Button
                variant="secondary"
                aria-label={`Редактировать параметры приёма: ${specialty.title}`}
                onClick={() => setEditing(specialty)}
              >
                Редактировать параметры приёма
              </Button>
            </div>
          </Card>
        ))}
      </div>
      {editing && (
        <AdmissionEditor
          specialty={editing}
          orgId={orgId}
          year={selectedYear}
          grade={grade}
          onClose={() => setEditing(undefined)}
          onSaved={async (saved) => {
            await client.cancelQueries({ queryKey: key, exact: true });
            client.setQueryData<AdmissionSpecialty[]>(key, (items) =>
              items?.map((item) => (item.id === saved.id ? saved : item)),
            );
            setEditing(undefined);
            showToast({ tone: 'success', message: 'Параметры приёма сохранены' });
            await Promise.all([
              client.invalidateQueries({ queryKey: ['specialties'] }),
              client.invalidateQueries({ queryKey: ['admission-chance'] }),
            ]);
          }}
        />
      )}
    </>
  );
}

export function OrgAdmissionsPage() {
  const { session, activeOrgSubRole } = useAuthStore();
  const [section, setSection] = useState('quotas');
  const orgId = session?.user.organizationId;
  const allowed = activeOrgSubRole === 'ORG_ADMIN' || activeOrgSubRole === 'ADMISSIONS_CAREER';
  return (
    <section className="org-admissions-stack org-admissions-page">
      <OrgPageBanner
        art="analytics"
        kicker="Приёмная кампания СПО · Колледж ГУАП"
        title="Поступление в колледж"
        description="Настройка проходных баллов, бюджетных и платных мест, а также обработка заявок абитуриентов"
      />
      {allowed && orgId && session && session.source !== 'mock' ? (
        <>
          <SegmentedTabs
            label="Раздел приёмной комиссии"
            tabs={[
              { value: 'quotas', label: 'Параметры приёма' },
              { value: 'applications', label: 'Заявки' },
            ]}
            value={section}
            onChange={setSection}
          />
          {section === 'applications' ? (
            <OrgApplicationsQueue
              key={`${orgId}:${session.user.id}`}
              orgId={orgId}
              userId={session.user.id}
            />
          ) : (
            <AdmissionWorkspace
              key={`${orgId}:${session.user.id}`}
              orgId={orgId}
              userId={session.user.id}
            />
          )}
        </>
      ) : (
        <EmptyState
          title="Параметры приёма недоступны"
          description="Для работы нужен аккаунт приёмной комиссии или администратора организации."
        />
      )}
    </section>
  );
}
