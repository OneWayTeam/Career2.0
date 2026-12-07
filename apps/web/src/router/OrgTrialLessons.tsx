import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { orgTrialsRepository, type OrgTrialLesson } from '@/services/orgTrialsRepository';
import { Button, Badge, EmptyState, ErrorState, Modal, Skeleton, useToast } from '@/ui';

const MAX_MODULE_ORDER = 100;
const MAX_ORDER_INDEX = 500;

const lessonTypes = {
  THEORY: 'Теория',
  VIDEO: 'Видео',
  CHECKLIST: 'Практика',
  ASSIGNMENT: 'Практика',
} as const;

interface LessonModule {
  moduleOrder: number;
  moduleTitle: string;
  lessons: OrgTrialLesson[];
  nextOrder: number;
}

interface AddLessonPayload {
  moduleOrder: number;
  moduleTitle: string;
  orderIndex: number;
}

function attachmentCount(lesson: OrgTrialLesson) {
  if (lesson.attachments) return lesson.attachments.length;
  return Array.isArray(lesson.attachmentsJson) ? lesson.attachmentsJson.length : 0;
}

function groupLessonsByModule(ordered: OrgTrialLesson[]): LessonModule[] {
  const groups = new Map<number, OrgTrialLesson[]>();
  for (const lesson of ordered) {
    const existing = groups.get(lesson.moduleOrder);
    if (existing) existing.push(lesson);
    else groups.set(lesson.moduleOrder, [lesson]);
  }
  return Array.from(groups.entries()).map(([moduleOrder, moduleLessons]) => {
    const customTitle = moduleLessons.find((item) => item.moduleTitle?.trim())?.moduleTitle?.trim();
    const nextOrder = Math.max(0, ...moduleLessons.map((item) => item.orderIndex)) + 1;
    return {
      moduleOrder,
      moduleTitle: customTitle || `Модуль ${moduleOrder}`,
      lessons: moduleLessons,
      nextOrder,
    };
  });
}

function nextAvailableModuleOrder(modules: LessonModule[]): number | undefined {
  const used = new Set(modules.map((mod) => mod.moduleOrder));
  const maxOrder = modules.reduce((max, mod) => Math.max(max, mod.moduleOrder), 0);
  if (maxOrder < MAX_MODULE_ORDER) return maxOrder + 1;
  for (let order = 1; order <= MAX_MODULE_ORDER; order += 1) {
    if (!used.has(order)) return order;
  }
  return undefined;
}

export function OrgTrialLessons({
  orgId,
  courseId,
  demo,
  demoLessons,
  setDemoLessons,
  disabled,
  mutationsDisabled = false,
  activeLessonId,
  onLessonCount,
  onEdit,
  onDeleteActive,
}: {
  orgId: string;
  courseId?: string;
  demo: boolean;
  demoLessons: OrgTrialLesson[];
  setDemoLessons: React.Dispatch<React.SetStateAction<OrgTrialLesson[]>>;
  disabled: boolean;
  mutationsDisabled?: boolean;
  activeLessonId?: string | null;
  onLessonCount: (count: number) => void;
  onEdit: (lesson: OrgTrialLesson) => void;
  onDeleteActive?: (lesson: OrgTrialLesson) => void;
}) {
  const listId = useId();
  const client = useQueryClient();
  const { showToast } = useToast();
  const [pendingDelete, setPendingDelete] = useState<OrgTrialLesson>();
  const [isReordering, setIsReordering] = useState(false);
  const key = ['org-trial-course', orgId, courseId];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => orgTrialsRepository.course(orgId, courseId!, signal),
    enabled: !demo && Boolean(courseId),
    retry: false,
  });
  const lessons = demo ? demoLessons : (query.data?.lessons ?? []);
  const ordered = [...lessons].sort(
    (a, b) => a.moduleOrder - b.moduleOrder || a.orderIndex - b.orderIndex,
  );
  const modules = groupLessonsByModule(ordered);
  const nextModuleOrder = nextAvailableModuleOrder(modules);

  async function refreshLessons() {
    await Promise.all([
      client.invalidateQueries({ queryKey: key }),
      client.invalidateQueries({ queryKey: ['org-trials'] }),
    ]);
  }
  useEffect(() => onLessonCount(ordered.length), [onLessonCount, ordered.length]);

  async function reorder(first: OrgTrialLesson, second: OrgTrialLesson) {
    const module = ordered.filter((lesson) => lesson.moduleOrder === first.moduleOrder);
    const from = module.findIndex(({ id }) => id === first.id);
    const to = module.findIndex(({ id }) => id === second.id);
    [module[from], module[to]] = [second, first];
    const indexes = new Map(module.map(({ id }, index) => [id, index + 1]));
    if (demo) {
      setDemoLessons((current) =>
        current.map((lesson) => ({
          ...lesson,
          orderIndex: indexes.get(lesson.id) ?? lesson.orderIndex,
        })),
      );
      return;
    }
    setIsReordering(true);
    try {
      for (const [index, lesson] of module.entries()) {
        if (lesson.orderIndex !== index + 1) {
          await orgTrialsRepository.updateLessonOrder(orgId, lesson.id, index + 1);
        }
      }
    } finally {
      setIsReordering(false);
      await client.invalidateQueries({ queryKey: key });
    }
  }

  const add = useMutation({
    mutationFn: async ({ moduleOrder, moduleTitle, orderIndex }: AddLessonPayload) => {
      if (!courseId) throw new Error('Сначала сохраните паспорт профпробы.');
      if (demo) {
        return {
          id: crypto.randomUUID(),
          title: 'Новый урок',
          type: 'THEORY' as const,
          durationMinutes: 15,
          moduleOrder,
          moduleTitle,
          orderIndex,
          description: null,
          theoryMarkdown: null,
          videoUrl: null,
          videoTranscript: null,
          imageUrls: [],
          attachments: [],
          assignment: null,
        } satisfies OrgTrialLesson;
      }
      if (moduleOrder === 1 && (!moduleTitle || moduleTitle === 'Модуль 1')) {
        return orgTrialsRepository.createLesson(orgId, courseId, orderIndex);
      }
      return orgTrialsRepository.createLesson(orgId, courseId, orderIndex, {
        moduleOrder,
        moduleTitle,
      });
    },
    onSuccess: async (lesson) => {
      if (demo) setDemoLessons((prev) => [...prev, lesson]);
      else await refreshLessons();
      onLessonCount(ordered.length + 1);
      onEdit(lesson);
    },
    onError: () => showToast({ tone: 'error', message: 'Не удалось добавить урок.' }),
  });

  const remove = useMutation({
    mutationFn: async (lesson: OrgTrialLesson) => {
      if (demo) return lesson;
      return orgTrialsRepository.deleteLesson(orgId, lesson.id).then(() => lesson);
    },
    onSuccess: async (lesson) => {
      if (demo) setDemoLessons((prev) => prev.filter(({ id }) => id !== lesson.id));
      else await refreshLessons();
      onLessonCount(Math.max(0, ordered.length - 1));
      if (activeLessonId && lesson.id === activeLessonId) {
        onDeleteActive?.(lesson);
      }
      setPendingDelete(undefined);
      showToast({ tone: 'success', message: 'Урок удалён.' });
    },
    onError: () => showToast({ tone: 'error', message: 'Не удалось удалить урок.' }),
  });

  const isBusy = disabled || mutationsDisabled || add.isPending || remove.isPending || isReordering;
  const atModuleLimit = nextModuleOrder === undefined;
  const addBlocked = isBusy || !courseId;

  return (
    <section className="org-lesson-section" aria-labelledby="org-lesson-heading">
      <header className="org-trial-toolbar">
        <h2 id="org-lesson-heading">Уроки профпробы</h2>
        <div className="org-staff-actions">
          {!ordered.length && (
            <Button
              variant="secondary"
              disabled={addBlocked}
              onClick={() => add.mutate({ moduleOrder: 1, moduleTitle: 'Модуль 1', orderIndex: 1 })}
            >
              <Plus aria-hidden="true" size={16} /> Добавить урок
            </Button>
          )}
          <Button
            disabled={addBlocked || atModuleLimit}
            title={atModuleLimit ? 'Достигнут лимит модулей' : undefined}
            onClick={() => {
              if (nextModuleOrder === undefined) return;
              add.mutate({
                moduleOrder: nextModuleOrder,
                moduleTitle: `Модуль ${nextModuleOrder}`,
                orderIndex: 1,
              });
            }}
          >
            <Plus aria-hidden="true" size={16} /> Добавить модуль
          </Button>
        </div>
      </header>
      {!courseId && <p>Сохраните черновик, чтобы добавлять уроки.</p>}
      {!demo && Boolean(courseId) && query.isPending && <Skeleton />}
      {!demo && query.isError && (
        <ErrorState
          title="Не удалось загрузить уроки"
          description="Повторите попытку."
          onRetry={() => void query.refetch()}
        />
      )}
      {((!demo && query.isSuccess) || demo) && !ordered.length && (
        <EmptyState
          title="Уроков пока нет"
          description="Добавьте модуль или урок, чтобы начать собирать программу профпробы."
        />
      )}
      {ordered.length > 0 && (
        <ol className="org-lesson-list" aria-label="Программа профпробы">
          {modules.map((mod) => {
            const atModuleLessonLimit = mod.nextOrder > MAX_ORDER_INDEX;
            const moduleHeadingId = `${listId}-module-${mod.moduleOrder}`;
            return (
              <li key={mod.moduleOrder} className="org-lesson-module">
                <div className="org-lesson-module-header">
                  <div className="org-lesson-summary">
                    <span className="org-lesson-order" aria-hidden="true">
                      {mod.moduleOrder}
                    </span>
                    <h3 id={moduleHeadingId}>{mod.moduleTitle}</h3>
                  </div>
                  <Button
                    variant="secondary"
                    disabled={addBlocked || atModuleLessonLimit}
                    title={atModuleLessonLimit ? 'Достигнут лимит уроков в модуле' : undefined}
                    onClick={() =>
                      add.mutate({
                        moduleOrder: mod.moduleOrder,
                        moduleTitle: mod.moduleTitle,
                        orderIndex: mod.nextOrder,
                      })
                    }
                  >
                    <Plus aria-hidden="true" size={16} /> Добавить урок
                  </Button>
                </div>
                <ol className="org-lesson-module-lessons" aria-labelledby={moduleHeadingId}>
                  {mod.lessons.map((lesson, lessonIndex) => {
                    const isActive = Boolean(activeLessonId && lesson.id === activeLessonId);
                    return (
                      <li key={lesson.id} data-active={isActive ? 'true' : undefined}>
                        <div className="org-lesson-summary">
                          <span className="org-lesson-order" aria-hidden="true">
                            {lessonIndex + 1}
                          </span>
                          <div>
                            <button
                              type="button"
                              className="org-lesson-title"
                              disabled={disabled}
                              aria-label={`Редактировать урок ${lesson.title}`}
                              aria-current={isActive ? 'page' : undefined}
                              onClick={() => onEdit(lesson)}
                            >
                              {lesson.title}
                            </button>
                            <div className="org-lesson-badges">
                              <Badge>{lessonTypes[lesson.type]}</Badge>
                              <Badge>{lesson.durationMinutes} мин</Badge>
                              {lesson.assignment && <Badge>Задание</Badge>}
                              {(lesson.description || lesson.theoryMarkdown) && (
                                <Badge>Есть текст</Badge>
                              )}
                              {Boolean(lesson.imageUrls?.length ?? 0) && (
                                <Badge>{lesson.imageUrls?.length ?? 0} фото</Badge>
                              )}
                              {attachmentCount(lesson) > 0 && (
                                <Badge>{attachmentCount(lesson)} файлов</Badge>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="org-staff-actions">
                          <Button
                            variant="quiet"
                            disabled={isBusy || lessonIndex === 0}
                            aria-label={`Переместить урок ${lesson.title} вверх`}
                            onClick={() =>
                              void reorder(lesson, mod.lessons[lessonIndex - 1]!).catch(() =>
                                showToast({
                                  tone: 'error',
                                  message: 'Не удалось изменить порядок уроков.',
                                }),
                              )
                            }
                          >
                            <ArrowUp aria-hidden="true" size={16} />
                          </Button>
                          <Button
                            variant="quiet"
                            disabled={isBusy || lessonIndex === mod.lessons.length - 1}
                            aria-label={`Переместить урок ${lesson.title} вниз`}
                            onClick={() =>
                              void reorder(lesson, mod.lessons[lessonIndex + 1]!).catch(() =>
                                showToast({
                                  tone: 'error',
                                  message: 'Не удалось изменить порядок уроков.',
                                }),
                              )
                            }
                          >
                            <ArrowDown aria-hidden="true" size={16} />
                          </Button>
                          <Button
                            variant="quiet"
                            disabled={isBusy}
                            onClick={() => setPendingDelete(lesson)}
                          >
                            <Trash2 aria-hidden="true" size={16} />
                            Удалить
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </li>
            );
          })}
        </ol>
      )}
      {pendingDelete && (
        <Modal
          open
          title="Удалить урок?"
          onClose={() => {
            if (!remove.isPending) setPendingDelete(undefined);
          }}
          footer={
            <>
              <Button
                variant="secondary"
                disabled={remove.isPending}
                onClick={() => setPendingDelete(undefined)}
              >
                Отмена
              </Button>
              <Button
                variant="danger"
                disabled={remove.isPending}
                onClick={() => remove.mutate(pendingDelete)}
              >
                Удалить урок
              </Button>
            </>
          }
        >
          <p>Урок «{pendingDelete.title}» будет удалён из программы профпробы.</p>
        </Modal>
      )}
    </section>
  );
}
