import type { FormEvent } from 'react';
import { useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  demoSpecialties,
  orgTrialsRepository,
  trialFormSchema,
  type OrgTrial,
  type TrialForm,
} from '@/services/orgTrialsRepository';
import { Button, FilterChips, Input, Modal } from '@/ui';

export function OrgTrialEditor({
  orgId,
  demo,
  trial,
  close,
  save,
}: {
  orgId: string;
  demo: boolean;
  trial?: OrgTrial;
  close: () => void;
  save: (values: TrialForm) => Promise<void>;
}) {
  const id = useId();
  const [values, setValues] = useState<TrialForm>({
    title: trial?.title ?? '',
    shortDescription: trial?.shortDescription ?? '',
    level: trial?.level ?? 'SCHOOL_9',
    deliveryFormat: trial?.deliveryFormat ?? 'ONLINE',
    durationHours: trial?.durationHours ?? 2,
    specialtyIds: trial?.specialties.map(({ id }) => id) ?? [],
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ['trial-specialties', orgId],
    queryFn: ({ signal }) => orgTrialsRepository.specialties(orgId, signal),
    enabled: !demo,
    retry: false,
  });
  // Keep existing links selectable if a specialty is no longer in the public catalog.
  const programs = new Map((trial?.specialties ?? []).map((item) => [item.id, item]));
  for (const item of demo ? demoSpecialties : (query.data ?? [])) programs.set(item.id, item);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const parsed = trialFormSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Проверьте поля');
      return;
    }
    setBusy(true);
    try {
      await save(parsed.data);
      close();
    } catch {
      setError('Не удалось сохранить профпробу. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!busy) close();
      }}
      title={trial ? 'Редактировать профпробу' : 'Создать профпробу'}
    >
      <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate>
        <Input
          label="Название"
          value={values.title}
          onChange={(e) => setValues({ ...values, title: e.currentTarget.value })}
        />
        <label className="ui-field">
          Описание
          <textarea
            rows={4}
            value={values.shortDescription}
            onChange={(e) => setValues({ ...values, shortDescription: e.currentTarget.value })}
          />
        </label>
        <div className="ui-field">
          <label htmlFor={`${id}-level`}>Целевые классы</label>
          <select
            id={`${id}-level`}
            className="ui-theme-select"
            value={values.level}
            onChange={(e) =>
              setValues({
                ...values,
                level: e.currentTarget.value === 'SCHOOL_10_11' ? 'SCHOOL_10_11' : 'SCHOOL_9',
              })
            }
          >
            {trial && trial.level !== 'SCHOOL_9' && trial.level !== 'SCHOOL_10_11' && (
              <option value={trial.level} disabled>
                Ранее классы не были указаны
              </option>
            )}
            <option value="SCHOOL_9">8–9</option>
            <option value="SCHOOL_10_11">10–11</option>
          </select>
        </div>
        <div className="ui-field">
          <label htmlFor={`${id}-format`}>Формат</label>
          <select
            id={`${id}-format`}
            className="ui-theme-select"
            value={values.deliveryFormat}
            onChange={(e) =>
              setValues({
                ...values,
                deliveryFormat: e.currentTarget.value === 'OFFLINE' ? 'OFFLINE' : 'ONLINE',
              })
            }
          >
            <option value="ONLINE">Онлайн</option>
            <option value="OFFLINE">Офлайн · Кампус ГУАП</option>
          </select>
        </div>
        <Input
          label="Длительность, часы"
          type="number"
          step="0.1"
          value={Number.isNaN(values.durationHours) ? '' : values.durationHours}
          onChange={(e) => setValues({ ...values, durationHours: e.currentTarget.valueAsNumber })}
        />
        {!demo && query.isPending && <p role="status">Загружаем специальности</p>}
        {!demo && query.isError && (
          <p>
            Не удалось загрузить специальности.{' '}
            <Button variant="quiet" onClick={() => void query.refetch()}>
              Повторить
            </Button>
          </p>
        )}
        {programs.size > 0 && (
          <FilterChips
            label="Специальности СПО"
            options={[...programs.values()].map(({ id, code, title }) => ({
              value: id,
              label: `${code} ${title}`,
            }))}
            value={values.specialtyIds}
            onChange={(specialtyIds) => setValues({ ...values, specialtyIds })}
          />
        )}
        {!programs.size && (demo || query.isSuccess) && (
          <p>У организации пока нет активных специальностей СПО</p>
        )}
        {error && <p role="alert">{error}</p>}
        <Button type="submit" disabled={busy}>
          Сохранить
        </Button>
      </form>
    </Modal>
  );
}
