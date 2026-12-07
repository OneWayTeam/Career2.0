import { useEffect, useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  demoSpecialties,
  trialSpecialtyCatalog,
  orgTrialsRepository,
  trialFormSchema,
  type OrgTrial,
  type OrgTrialLesson,
  type TrialForm,
} from '@/services/orgTrialsRepository';
import { Button, FilterChips, Input, Modal, useToast } from '@/ui';
import { useCourseEditorActions, type CourseEditorNotice } from './useCourseEditorActions';
import { OrgTrialLessons } from './OrgTrialLessons';
import { LessonContentEditor } from './LessonContentEditor';
import { assignmentToApi } from '@/services/assignmentModel';

const noticeToasts = {
  saved: { tone: 'success', message: 'Профпроба сохранена' },
  published: { tone: 'success', message: 'Профпроба опубликована' },
  unpublished: { tone: 'success', message: 'Профпроба снята с публикации' },
  'save-error': {
    tone: 'error',
    message: 'Не удалось сохранить профпробу. Попробуйте ещё раз.',
  },
  'publish-error': {
    tone: 'error',
    message: 'Не удалось опубликовать профпробу. Сохранённые изменения доступны в черновике.',
  },
  'unpublish-error': {
    tone: 'error',
    message: 'Не удалось снять профпробу с публикации.',
  },
} satisfies Record<CourseEditorNotice, { tone: 'success' | 'error'; message: string }>;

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
  const [lessonBusy, setLessonBusy] = useState(false);
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [demoLessons, setDemoLessons] = useState<OrgTrialLesson[]>(
    () =>
      (trial
        ? queryClient.getQueryData<OrgTrialLesson[]>(['demo-trial-lessons', orgId, trial.id])
        : undefined) ??
      Array.from({ length: demo ? (trial?._count.lessons ?? 0) : 0 }, (_, index) => ({
        id: `demo-lesson-${index + 1}`,
        title: `Урок ${index + 1}`,
        type: 'THEORY',
        durationMinutes: 15,
        moduleOrder: 1,
        moduleTitle: 'Модуль 1',
        orderIndex: index + 1,
        description: null,
        theoryMarkdown: null,
        videoUrl: null,
        videoTranscript: null,
      })),
  );
  useEffect(() => {
    if (!demo || !courseId) return;
    queryClient.setQueryData(['demo-trial-lessons', orgId, courseId], demoLessons);
    for (const [key] of queryClient.getQueriesData<OrgTrial[]>({ queryKey: ['org-trials'] })) {
      if (key[2] !== orgId || key[3] !== true) continue;
      queryClient.setQueryData<OrgTrial[]>(key, (trials) =>
        trials?.map((row) =>
          row.id === courseId
            ? { ...row, _count: { ...row._count, lessons: demoLessons.length } }
            : row,
        ),
      );
    }
  }, [courseId, demo, demoLessons, orgId, queryClient]);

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
        showToast(noticeToasts[notice]);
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
        </fieldset>
      </form>
      <OrgTrialLessons
        orgId={orgId}
        courseId={courseId}
        demo={demo}
        demoLessons={demoLessons}
        setDemoLessons={setDemoLessons}
        disabled={busy}
        onLessonCount={setLessonCount}
        onEdit={setEditingLesson}
      />
      {editingLesson && (
        <LessonContentEditor
          key={editingLesson.id}
          lesson={editingLesson}
          organizationId={orgId}
          busy={lessonBusy}
          onClose={() => setEditingLesson(null)}
          onSave={async (content) => {
            setLessonBusy(true);
            try {
              const { assignment, ...lessonContent } = content;
              if (demo) {
                const savedAssignment = assignment
                  ? { ...assignmentToApi(assignment), id: assignment.id ?? crypto.randomUUID() }
                  : null;
                setDemoLessons((current) =>
                  current.map((lesson) =>
                    lesson.id === editingLesson.id
                      ? { ...lesson, ...lessonContent, assignment: savedAssignment }
                      : lesson,
                  ),
                );
              } else {
                await orgTrialsRepository.updateLesson(orgId, editingLesson.id, lessonContent);
                if (assignment) {
                  const payload = assignmentToApi(assignment);
                  if (editingLesson.assignment?.id) {
                    await orgTrialsRepository.updateAssignment(
                      orgId,
                      editingLesson.assignment.id,
                      payload,
                    );
                  } else {
                    if (!courseId) throw new Error('Сначала сохраните профпробу.');
                    await orgTrialsRepository.createAssignment(
                      orgId,
                      courseId,
                      editingLesson.id,
                      payload,
                    );
                  }
                } else if (editingLesson.assignment?.id) {
                  await orgTrialsRepository.deleteAssignment(orgId, editingLesson.assignment.id);
                }
                await queryClient.invalidateQueries({
                  queryKey: ['org-trial-course', orgId, courseId],
                });
              }
              showToast({ tone: 'success', message: 'Урок сохранён.' });
              setEditingLesson(null);
            } finally {
              setLessonBusy(false);
            }
          }}
        />
      )}
    </Modal>
  );
}
