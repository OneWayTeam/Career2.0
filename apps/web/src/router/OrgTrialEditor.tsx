import { useEffect, useId, useState } from 'react';
import { hasPermission } from '@career-nav/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  demoSpecialties,
  demoTrials,
  trialSpecialtyCatalog,
  orgTrialsRepository,
  trialFormSchema,
  type OrgTrial,
  type OrgTrialLesson,
  type TrialForm,
} from '@/services/orgTrialsRepository';
import { useAuthStore } from '@/store/authStore';
import { Button, Card, EmptyState, ErrorState, FilterChips, Input, Skeleton, useToast } from '@/ui';
import { useCourseEditorActions, type CourseEditorNotice } from './useCourseEditorActions';
import { useEditorNavigationGuard } from './useEditorNavigationGuard';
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
  courseId: routeCourseId,
  lessonId,
}: {
  courseId?: string;
  lessonId?: string;
}) {
  const { session, activeOrgSubRole } = useAuthStore();
  const rawOrgId = session?.user.organizationId;
  const orgId = rawOrgId ?? '';
  const demo = session?.source === 'mock';
  const canEdit = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:manage_courses');
  const canPublish = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:publish_courses');
  const [createdCourseId, setCreatedCourseId] = useState<string>();
  const [prevRouteCourseId, setPrevRouteCourseId] = useState(routeCourseId);
  const [newShellVersion, setNewShellVersion] = useState(0);

  if (routeCourseId !== prevRouteCourseId) {
    setPrevRouteCourseId(routeCourseId);
    if (!routeCourseId) {
      setCreatedCourseId(undefined);
      setNewShellVersion((version) => version + 1);
    } else if (createdCourseId && routeCourseId !== createdCourseId) {
      setCreatedCourseId(undefined);
    }
  }

  const trialsQueryKey = ['org-trials', session?.user.id, rawOrgId, demo] as const;
  const trialsQuery = useQuery({
    queryKey: trialsQueryKey,
    queryFn: ({ signal }) =>
      demo ? Promise.resolve(demoTrials) : orgTrialsRepository.list(orgId, signal),
    enabled: canEdit && (demo || (Boolean(routeCourseId) && Boolean(rawOrgId))),
    staleTime: demo ? Infinity : 0,
    retry: false,
  });

  if (!canEdit) {
    return (
      <Card>
        <EmptyState
          title="Недостаточно прав"
          description="У вашей роли нет доступа к редактированию профпроб"
          action={<Link to="/org/courses">Вернуться к списку профпроб</Link>}
        />
      </Card>
    );
  }

  if (!demo && !rawOrgId) {
    return (
      <Card>
        <ErrorState
          title="В профиле отсутствует организация"
          description="Обратитесь к администратору организации."
        />
      </Card>
    );
  }

  const trial = routeCourseId
    ? trialsQuery.data?.find((item) => item.id === routeCourseId)
    : undefined;

  if (routeCourseId && createdCourseId !== routeCourseId) {
    if (!trial && trialsQuery.isPending) {
      return (
        <Card>
          <div aria-busy="true">
            <Skeleton />
            <p role="status">Загружаем профпробу</p>
          </div>
        </Card>
      );
    }
    if (!trial && trialsQuery.isError) {
      return (
        <Card>
          <ErrorState
            title="Не удалось загрузить профпробу"
            description="Проверьте подключение и повторите попытку."
            onRetry={() => void trialsQuery.refetch()}
          />
        </Card>
      );
    }
    if (!trial) {
      return (
        <Card>
          <EmptyState
            title="Профпроба не найдена"
            description="Возможно, она была удалена или принадлежит другой организации."
            action={<Link to="/org/courses">Вернуться к списку профпроб</Link>}
          />
        </Card>
      );
    }
  }

  const sessionScope = `${session?.user.id ?? ''}:${rawOrgId ?? ''}:${demo ? 'demo' : 'api'}`;
  const shellKey =
    !routeCourseId || createdCourseId === routeCourseId
      ? `${sessionScope}:new:${newShellVersion}`
      : `${sessionScope}:${routeCourseId}`;

  return (
    <OrgTrialEditorShell
      key={shellKey}
      orgId={orgId}
      rawOrgId={rawOrgId}
      demo={demo}
      trial={trial}
      routeCourseId={routeCourseId}
      lessonId={lessonId}
      canPublish={canPublish}
      trialsQueryKey={trialsQueryKey}
      onCourseCreated={setCreatedCourseId}
    />
  );
}

function OrgTrialEditorShell({
  orgId,
  rawOrgId,
  demo,
  trial,
  routeCourseId,
  lessonId,
  canPublish,
  trialsQueryKey,
  onCourseCreated,
}: {
  orgId: string;
  rawOrgId?: string;
  demo: boolean;
  trial?: OrgTrial;
  routeCourseId?: string;
  lessonId?: string;
  canPublish: boolean;
  trialsQueryKey: readonly unknown[];
  onCourseCreated: (id: string) => void;
}) {
  const id = useId();
  const navigate = useNavigate();
  const [courseId, setCourseId] = useState(routeCourseId ?? trial?.id);
  const [lessonCount, setLessonCount] = useState(trial?._count.lessons ?? 0);
  const [lessonBusy, setLessonBusy] = useState(false);
  const [lessonDirty, setLessonDirty] = useState(false);
  const [editorResetKey, setEditorResetKey] = useState(0);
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
      if ((key[2] ?? '') !== orgId || key[3] !== true) continue;
      queryClient.setQueryData<OrgTrial[]>(key, (trials) =>
        trials?.map((row) =>
          row.id === courseId
            ? { ...row, _count: { ...row._count, lessons: demoLessons.length } }
            : row,
        ),
      );
    }
  }, [courseId, demo, demoLessons, orgId, queryClient]);

  const save = async (values: TrialForm, existingId?: string): Promise<{ id: string }> => {
    if (demo) {
      const { specialtyIds, ...metadata } = values;
      const savedId = existingId ?? crypto.randomUUID();
      const now = new Date().toISOString();
      const specialties = demoSpecialties.filter((s) => specialtyIds.includes(s.id));

      await queryClient.cancelQueries({ queryKey: trialsQueryKey });
      queryClient.setQueryData<OrgTrial[]>(trialsQueryKey, (prev = demoTrials) => {
        const existing = existingId ? prev.find((row) => row.id === existingId) : undefined;
        const nextRow: OrgTrial = {
          ...metadata,
          id: savedId,
          status: existing?.status ?? 'DRAFT',
          updatedAt: now,
          isProTrial: true,
          specialties,
          _count: existing?._count ?? { lessons: demoLessons.length },
        };

        return [nextRow, ...prev.filter((row) => row.id !== savedId)];
      });

      return { id: savedId };
    }

    if (!rawOrgId) {
      throw new Error('Организация не выбрана');
    }

    const saved = await orgTrialsRepository.save(orgId, values, existingId);
    await queryClient.invalidateQueries({ queryKey: trialsQueryKey });
    return { id: saved.id };
  };

  const changePublication = async (targetId: string, publish: boolean) => {
    let updated: { id: string; status: OrgTrial['status']; updatedAt: string };

    if (demo) {
      updated = {
        id: targetId,
        status: publish ? 'PUBLISHED' : 'DRAFT',
        updatedAt: new Date().toISOString(),
      };
    } else {
      if (!rawOrgId) {
        throw new Error('Организация не выбрана');
      }
      updated = await orgTrialsRepository.publish(orgId, targetId, publish);
    }

    await queryClient.cancelQueries({ queryKey: trialsQueryKey });
    queryClient.setQueryData<OrgTrial[]>(trialsQueryKey, (prev) =>
      (prev ?? (demo ? demoTrials : undefined))?.map((row) =>
        row.id === updated.id
          ? { ...row, status: updated.status, updatedAt: updated.updatedAt }
          : row,
      ),
    );
  };

  const {
    values,
    setValues,
    dirty,
    busy,
    error,
    status,
    saveDraft,
    togglePublication,
    discardChanges,
  } = useCourseEditorActions<TrialForm>({
    initialValues: {
      title: trial?.title ?? '',
      shortDescription: trial?.shortDescription ?? '',
      level: trial?.level ?? 'SCHOOL_9',
      deliveryFormat: trial?.deliveryFormat ?? 'ONLINE',
      durationHours: trial?.durationHours ?? 2,
      specialtyIds: trial?.specialties.map(({ id }) => id) ?? [],
    },
    existingId: routeCourseId ?? trial?.id,
    initialStatus: trial?.status,
    activeLessons: lessonCount,
    validate(values) {
      const parsed = trialFormSchema.safeParse(values);
      return parsed.success
        ? { data: parsed.data }
        : { error: parsed.error.issues[0]?.message ?? 'Проверьте поля профпробы.' };
    },
    save: (formValues, existingId) => saveAndRemember(formValues, existingId),
    changePublication,
    onNotice(notice) {
      showToast(noticeToasts[notice]);
    },
  });

  const allowNavigation = useEditorNavigationGuard(
    dirty || (Boolean(lessonId) && lessonDirty),
    busy || lessonBusy,
    () => {
      discardChanges();
      setLessonDirty(false);
      setEditorResetKey((key) => key + 1);
    },
  );

  async function saveAndRemember(formValues: TrialForm, existingId?: string) {
    const saved = await save(formValues, existingId);
    setCourseId(saved.id);
    if (!routeCourseId) {
      onCourseCreated(saved.id);
      allowNavigation(() => {
        navigate(`/org/courses/${encodeURIComponent(saved.id)}/edit`, { replace: true });
      });
    }
    return saved;
  }

  const query = useQuery({
    queryKey: ['trial-specialties', orgId],
    queryFn: ({ signal }) => orgTrialsRepository.specialties(orgId, signal),
    enabled: !demo,
    retry: false,
  });

  const courseQueryKey = ['org-trial-course', orgId, courseId] as const;
  const courseQuery = useQuery({
    queryKey: courseQueryKey,
    queryFn: ({ signal }) => orgTrialsRepository.course(orgId, courseId!, signal),
    enabled: !demo && Boolean(courseId),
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

  const lessons = demo ? demoLessons : (courseQuery.data?.lessons ?? []);
  const activeLesson = lessonId ? lessons.find((item) => item.id === lessonId) : undefined;
  const programTitle = values.title.trim() || trial?.title || 'Новая профпроба';
  const passportHref = courseId
    ? `/org/courses/${encodeURIComponent(courseId)}/edit`
    : '/org/courses/new';

  return (
    <Card>
      <div className="org-course-editor">
        <nav className="org-course-editor-breadcrumbs" aria-label="Хлебные крошки">
          <ol>
            <li>
              <Link to="/org/courses">Профпробы</Link>
            </li>
            <li>
              {lessonId ? (
                <Link to={passportHref}>{programTitle}</Link>
              ) : (
                <span aria-current="page">{programTitle}</span>
              )}
            </li>
            {lessonId && (
              <li>
                <span aria-current="page">{activeLesson?.title ?? 'Урок'}</span>
              </li>
            )}
          </ol>
        </nav>
        <div className="org-trial-toolbar">
          <h1>{courseId ? 'Редактировать профпробу' : 'Создать профпробу'}</h1>
          <div className="org-staff-actions">
            <Button
              variant="secondary"
              disabled={busy || lessonBusy}
              onClick={() => navigate('/org/courses')}
            >
              К списку профпроб
            </Button>
          </div>
        </div>
        <div className="org-course-editor-layout">
          <aside className="org-course-editor-sidebar" aria-label="Структура профпробы">
            <div className="org-trial-toolbar">
              <h2>Программа</h2>
              <Button
                variant={!lessonId ? 'secondary' : 'quiet'}
                aria-current={!lessonId ? 'page' : undefined}
                disabled={busy || lessonBusy}
                onClick={() => navigate(passportHref)}
              >
                Паспорт профпробы
              </Button>
            </div>
            <OrgTrialLessons
              orgId={orgId}
              courseId={courseId}
              demo={demo}
              demoLessons={demoLessons}
              setDemoLessons={setDemoLessons}
              activeLessonId={lessonId}
              disabled={busy || lessonBusy}
              mutationsDisabled={dirty || lessonDirty}
              onLessonCount={setLessonCount}
              onEdit={(lesson) => {
                if (!courseId) {
                  showToast({ tone: 'error', message: 'Сначала сохраните черновик профпробы.' });
                  return;
                }
                navigate(
                  `/org/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lesson.id)}`,
                );
              }}
              onDeleteActive={(deletedLesson) => {
                if (courseId && deletedLesson.id === lessonId) {
                  setLessonDirty(false);
                  allowNavigation(() => {
                    navigate(`/org/courses/${encodeURIComponent(courseId)}/edit`, {
                      replace: true,
                    });
                  });
                }
              }}
            />
          </aside>
          <div className="org-course-editor-workspace">
            {lessonId ? (
              !demo && courseQuery.isPending ? (
                <div aria-busy="true">
                  <Skeleton />
                  <p role="status">Загружаем урок</p>
                </div>
              ) : !demo && courseQuery.isError ? (
                <ErrorState
                  title="Не удалось загрузить урок"
                  description="Повторите попытку."
                  onRetry={() => void courseQuery.refetch()}
                />
              ) : !activeLesson ? (
                <EmptyState
                  title="Урок не найден"
                  description="Проверьте адрес или выберите урок в структуре профпробы."
                  action={
                    <Button variant="secondary" onClick={() => navigate(passportHref)}>
                      К паспорту профпробы
                    </Button>
                  }
                />
              ) : (
                <LessonContentEditor
                  key={`${activeLesson.id}-${editorResetKey}`}
                  lesson={activeLesson}
                  organizationId={orgId}
                  busy={lessonBusy}
                  onDirtyChange={setLessonDirty}
                  onClose={() => navigate(passportHref)}
                  onSave={async (content) => {
                    setLessonBusy(true);
                    try {
                      const { assignment, ...lessonContent } = content;
                      if (demo) {
                        const savedAssignment = assignment
                          ? {
                              ...assignmentToApi(assignment),
                              id: assignment.id ?? crypto.randomUUID(),
                            }
                          : null;
                        setDemoLessons((current) =>
                          current.map((lesson) =>
                            lesson.id === activeLesson.id
                              ? { ...lesson, ...lessonContent, assignment: savedAssignment }
                              : lesson,
                          ),
                        );
                      } else {
                        await orgTrialsRepository.updateLesson(
                          orgId,
                          activeLesson.id,
                          lessonContent,
                        );
                        if (assignment) {
                          const payload = assignmentToApi(assignment);
                          if (activeLesson.assignment?.id) {
                            await orgTrialsRepository.updateAssignment(
                              orgId,
                              activeLesson.assignment.id,
                              payload,
                            );
                          } else {
                            if (!courseId) throw new Error('Сначала сохраните профпробу.');
                            await orgTrialsRepository.createAssignment(
                              orgId,
                              courseId,
                              activeLesson.id,
                              payload,
                            );
                          }
                        } else if (activeLesson.assignment?.id) {
                          await orgTrialsRepository.deleteAssignment(
                            orgId,
                            activeLesson.assignment.id,
                          );
                        }
                        await queryClient.invalidateQueries({
                          queryKey: courseQueryKey,
                        });
                      }
                      setLessonDirty(false);
                      showToast({ tone: 'success', message: 'Урок сохранён.' });
                    } finally {
                      setLessonBusy(false);
                    }
                  }}
                />
              )
            ) : (
              <form
                key={editorResetKey}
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
                      onChange={(e) =>
                        setValues({ ...values, shortDescription: e.currentTarget.value })
                      }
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
                          level:
                            e.currentTarget.value === 'SCHOOL_10_11' ? 'SCHOOL_10_11' : 'SCHOOL_9',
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
                          deliveryFormat:
                            e.currentTarget.value === 'OFFLINE' ? 'OFFLINE' : 'ONLINE',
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
                    onChange={(e) =>
                      setValues({ ...values, durationHours: e.currentTarget.valueAsNumber })
                    }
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
                <div className="org-staff-actions">
                  {dirty && <span role="status">Есть несохранённые изменения</span>}
                  {error && <span role="alert">{error}</span>}
                  {canChangePublication && needsLesson && (
                    <small id={`${id}-publication`}>
                      Добавьте хотя бы один урок для публикации
                    </small>
                  )}
                  <Button type="submit" disabled={busy} variant="secondary">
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
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
