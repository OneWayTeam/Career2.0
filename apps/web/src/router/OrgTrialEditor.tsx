import { useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  demoSpecialties,
  trialSpecialtyCatalog,
  orgTrialsRepository,
  trialFormSchema,
  type OrgTrial,
  type TrialForm,
} from '@/services/orgTrialsRepository';
import { Button, FilterChips, Input, Modal, useToast } from '@/ui';
import { useCourseEditorActions, type CourseEditorNotice } from './useCourseEditorActions';
import { OrgTrialLessons } from './OrgTrialLessons';
import type { OrgTrialLesson } from '@/services/orgTrialsRepository';

const successMessages = {
  saved: 'Профпроба сохранена',
  published: 'Профпроба опубликована',
  unpublished: 'Профпроба снята с публикации',
} satisfies Partial<Record<CourseEditorNotice, string>>;

export function OrgTrialEditor({
  orgId,
  demo,
  trial,
  close,
  save,
  changePublication,
  canPublish,
}: {
  orgId: string;
  demo: boolean;
  trial?: OrgTrial;
  close: () => void;
  save: (values: TrialForm, id?: string) => Promise<{ id: string }>;
  changePublication: (id: string, publish: boolean) => Promise<void>;
  canPublish: boolean;
}) {
  const id = useId();
  const [courseId, setCourseId] = useState(trial?.id);
  const [lessonCount, setLessonCount] = useState(trial?._count.lessons ?? 0);
  const [editingLesson, setEditingLesson] = useState<OrgTrialLesson | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonType, setLessonType] = useState<OrgTrialLesson['type']>('THEORY');
  const [lessonMinutes, setLessonMinutes] = useState(15);
  const [lessonBusy, setLessonBusy] = useState(false);
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  async function saveAndRemember(values: TrialForm, existingId?: string) {
    const saved = await save(values, existingId);
    setCourseId(saved.id);
    return saved;
  }

  const { values, setValues, dirty, busy, error, status, saveDraft, togglePublication } =
    useCourseEditorActions<TrialForm>({
      initialValues: {
        title: trial?.title ?? '',
        shortDescription: trial?.shortDescription ?? '',
        level: trial?.level ?? 'SCHOOL_9',
        deliveryFormat: trial?.deliveryFormat ?? 'ONLINE',
        durationHours: trial?.durationHours ?? 2,
        specialtyIds: trial?.specialties.map(({ id }) => id) ?? [],
      },
      existingId: trial?.id,
      initialStatus: trial?.status,
      activeLessons: lessonCount,
      validate(values) {
        const parsed = trialFormSchema.safeParse(values);
        return parsed.success
          ? { data: parsed.data }
          : { error: parsed.error.issues[0]?.message ?? 'Проверьте поля профпробы.' };
      },
      save: saveAndRemember,
      changePublication,
      onNotice(notice) {
        if (notice in successMessages) {
          showToast({
            tone: 'success',
            message: successMessages[notice as keyof typeof successMessages],
          });
        }
      },
    });
  const query = useQuery({
    queryKey: ['trial-specialties', orgId],
    queryFn: ({ signal }) => orgTrialsRepository.specialties(orgId, signal),
    enabled: !demo,
    retry: false,
  });
  const catalog = demo ? demoSpecialties : (query.data ?? []);
  const programs = new Map((trial?.specialties ?? []).map((item) => [item.id, item]));
  for (const { code } of trialSpecialtyCatalog) {
    const item = catalog.find((specialty) => specialty.code === code);
    if (item) programs.set(item.id, item);
  }
  const published = status === 'PUBLISHED';
  const canChangePublication = canPublish && (published || status === 'DRAFT');
  const needsLesson = !published && lessonCount === 0;

  return (
    <Modal
      open
      onClose={() => {
        if (!busy) close();
      }}
      title={trial ? 'Редактировать профпробу' : 'Создать профпробу'}
      footer={
        <>
          {dirty && <span role="status">Есть несохранённые изменения</span>}
          {error && <span role="alert">{error}</span>}
          {canChangePublication && needsLesson && (
            <small id={`${id}-publication`}>Добавьте хотя бы один урок для публикации</small>
          )}
          <Button type="submit" form={`${id}-form`} disabled={busy} variant="secondary">
            {published ? 'Сохранить изменения' : 'Сохранить черновик'}
          </Button>
          {canChangePublication && (
            <Button
              type="button"
              disabled={busy || needsLesson}
              aria-describedby={needsLesson ? `${id}-publication` : undefined}
              onClick={() => void togglePublication()}
            >
              {published ? 'Снять с публикации' : 'Опубликовать'}
            </Button>
          )}
        </>
      }
    >
      <form
        id={`${id}-form`}
        onSubmit={(event) => {
          event.preventDefault();
          void saveDraft();
        }}
        noValidate
        aria-busy={busy}
      >
        <fieldset
          className="auth-form org-trial-editor-fields"
          disabled={busy}
          aria-label="Паспорт профпробы"
        >
          <Input
            label="Название"
            value={values.title}
            onChange={(e) => setValues({ ...values, title: e.currentTarget.value })}
          />
          <label className="ui-field">
            Подробное описание
            <textarea
              rows={6}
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
              <option value="SCHOOL_9">8–9 класс</option>
              <option value="SCHOOL_10_11">10–11 класс</option>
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
          <OrgTrialLessons
            orgId={orgId}
            courseId={courseId}
            demo={demo}
            initialLessonCount={trial?._count.lessons ?? 0}
            disabled={busy}
            onLessonCount={setLessonCount}
            onEdit={(lesson) => {
              setEditingLesson(lesson);
              setLessonTitle(lesson.title);
              setLessonType(lesson.type);
              setLessonMinutes(lesson.durationMinutes);
            }}
          />
          {editingLesson && (
            <section
              className="org-lesson-inline-editor"
              aria-label={`Редактор урока ${editingLesson.title}`}
            >
              <h3>Редактор урока</h3>
              <Input
                label="Название урока"
                value={lessonTitle}
                onChange={(event) => setLessonTitle(event.currentTarget.value)}
              />
              <div className="ui-field">
                <label htmlFor={`${id}-lesson-type`}>Тип урока</label>
                <select
                  id={`${id}-lesson-type`}
                  className="ui-theme-select"
                  value={lessonType}
                  onChange={(event) =>
                    setLessonType(event.currentTarget.value as OrgTrialLesson['type'])
                  }
                >
                  <option value="THEORY">Теория</option>
                  <option value="VIDEO">Видео</option>
                  <option value="CHECKLIST">Практика</option>
                </select>
              </div>
              <Input
                label="Длительность, минут"
                type="number"
                min="1"
                max="600"
                value={lessonMinutes}
                onChange={(event) => setLessonMinutes(event.currentTarget.valueAsNumber)}
              />
              <div className="org-staff-actions">
                <Button
                  disabled={
                    lessonBusy ||
                    !lessonTitle.trim() ||
                    !Number.isInteger(lessonMinutes) ||
                    lessonMinutes < 1
                  }
                  onClick={() => {
                    setLessonBusy(true);
                    const done = () => {
                      showToast({ tone: 'success', message: 'Урок сохранён.' });
                      setEditingLesson(null);
                    };
                    if (demo) {
                      done();
                      setLessonBusy(false);
                      return;
                    }
                    void orgTrialsRepository
                      .updateLesson(orgId, editingLesson.id, {
                        title: lessonTitle.trim(),
                        type: lessonType,
                        durationMinutes: lessonMinutes,
                      })
                      .then(async () => {
                        await queryClient.invalidateQueries({
                          queryKey: ['org-trial-course', orgId, courseId],
                        });
                        done();
                      })
                      .catch(() =>
                        showToast({ tone: 'error', message: 'Не удалось сохранить урок.' }),
                      )
                      .finally(() => setLessonBusy(false));
                  }}
                >
                  Сохранить урок
                </Button>
                <Button
                  variant="quiet"
                  disabled={lessonBusy}
                  onClick={() => setEditingLesson(null)}
                >
                  Закрыть
                </Button>
              </div>
            </section>
          )}
        </fieldset>
      </form>
    </Modal>
  );
}
