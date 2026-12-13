import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronRight,
  FileCheck2,
  Paperclip,
  PenLine,
  Plus,
  Trash2,
  Video,
  Wrench,
} from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { orgTrialsRepository, type OrgTrialLesson } from '@/services/orgTrialsRepository';
import { Button, Card, EmptyState, ErrorState, Modal, Skeleton, useToast } from '@/ui';

const MAX_MODULE_ORDER = 100;
const MAX_ORDER_INDEX = 500;

const lessonTypes = {
  THEORY: 'Теория',
  VIDEO: 'Видео',
  CHECKLIST: 'Практика',
  ASSIGNMENT: 'Задание',
} as const;

function LessonTypeIcon({ type }: { type: OrgTrialLesson['type'] }) {
  if (type === 'VIDEO') return <Video size={17} strokeWidth={1.75} aria-hidden="true" />;
  if (type === 'ASSIGNMENT') return <FileCheck2 size={17} strokeWidth={1.75} aria-hidden="true" />;
  if (type === 'CHECKLIST') return <Wrench size={17} strokeWidth={1.75} aria-hidden="true" />;
  return <BookOpen size={17} strokeWidth={1.75} aria-hidden="true" />;
}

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
  const [collapsedModules, setCollapsedModules] = useState<ReadonlySet<number>>(() => new Set());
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

  function toggleModuleCollapse(moduleOrder: number) {
    setCollapsedModules((prev) => {
      const next = new Set(prev);
      if (next.has(moduleOrder)) next.delete(moduleOrder);
      else next.add(moduleOrder);
      return next;
    });
  }

  async function reorder(first: OrgTrialLesson, second: OrgTrialLesson) {
    const firstOrder = first.orderIndex;
    const secondOrder = second.orderIndex;
    if (demo) {
      setDemoLessons((current) =>
        current.map((lesson) => {
          if (lesson.id === first.id) return { ...lesson, orderIndex: secondOrder };
          if (lesson.id === second.id) return { ...lesson, orderIndex: firstOrder };
          return lesson;
        }),
      );
      return;
    }
    setIsReordering(true);
    try {
      await orgTrialsRepository.updateLessonOrder(orgId, first.id, secondOrder);
      await orgTrialsRepository.updateLessonOrder(orgId, second.id, firstOrder);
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
    <section className="org-curriculum" aria-labelledby="org-lesson-heading">
      <header className="org-curriculum-header">
        <div className="org-curriculum-header-copy">
          <h2 id="org-lesson-heading">Уроки профпробы</h2>
          <p>
            Создавайте модули и уроки, меняйте порядок прохождения или откройте любой урок для
            редактирования.
          </p>
        </div>
        <div className="org-studio-topbar-actions">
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
            variant={ordered.length ? 'secondary' : 'primary'}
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

      {!courseId && (
        <Card>
          <EmptyState
            title="Сначала сохраните паспорт профпробы"
            description="После сохранения черновика вы сможете добавлять модули и уроки."
          />
        </Card>
      )}
      {!demo && Boolean(courseId) && query.isPending && (
        <Card>
          <Skeleton />
        </Card>
      )}
      {!demo && query.isError && (
        <Card>
          <ErrorState
            title="Не удалось загрузить уроки"
            description="Повторите попытку."
            onRetry={() => void query.refetch()}
          />
        </Card>
      )}
      {((!demo && query.isSuccess) || demo) && !ordered.length && (
        <Card>
          <EmptyState
            title="Уроков пока нет"
            description="Добавьте первый урок или модуль, чтобы собрать программу профпробы."
          />
        </Card>
      )}

      {ordered.length > 0 && (
        <ol className="org-curriculum-modules" aria-label="Программа профпробы">
          {modules.map((mod) => {
            const atModuleLessonLimit = mod.nextOrder > MAX_ORDER_INDEX;
            const moduleHeadingId = `${listId}-module-${mod.moduleOrder}`;
            const isCollapsed = collapsedModules.has(mod.moduleOrder);
            return (
              <li key={mod.moduleOrder} className="org-curriculum-module">
                <div className="org-curriculum-module-head">
                  <div className="org-curriculum-module-title">
                    <span className="org-curriculum-module-num" aria-hidden="true">
                      {mod.moduleOrder}
                    </span>
                    <h3 id={moduleHeadingId}>{mod.moduleTitle}</h3>
                    <span className="org-md-stats">{mod.lessons.length} ур.</span>
                  </div>

                  <div className="org-curriculum-module-controls">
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
                      <Plus aria-hidden="true" size={15} /> Добавить урок
                    </Button>
                    <Button
                      variant="quiet"
                      iconOnly
                      aria-label={
                        isCollapsed
                          ? `Развернуть ${mod.moduleTitle}`
                          : `Свернуть ${mod.moduleTitle}`
                      }
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleModuleCollapse(mod.moduleOrder)}
                    >
                      {isCollapsed ? (
                        <ChevronRight size={17} aria-hidden="true" />
                      ) : (
                        <ChevronDown size={17} aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </div>

                {!isCollapsed && (
                  <ol className="org-curriculum-lessons" aria-labelledby={moduleHeadingId}>
                    {mod.lessons.map((lesson, lessonIndex) => {
                      const isActive = Boolean(activeLessonId && lesson.id === activeLessonId);
                      const filesTotal = attachmentCount(lesson);
                      return (
                        <li
                          key={lesson.id}
                          className="org-curriculum-lesson"
                          data-active={isActive ? 'true' : undefined}
                        >
                          <button
                            type="button"
                            className="org-curriculum-lesson-main"
                            disabled={disabled}
                            aria-label={`Редактировать урок ${lesson.title}`}
                            aria-current={isActive ? 'page' : undefined}
                            onClick={() => onEdit(lesson)}
                          >
                            <span className="org-curriculum-lesson-icon">
                              <LessonTypeIcon type={lesson.type} />
                            </span>
                            <span className="org-curriculum-lesson-info">
                              <span className="org-curriculum-lesson-title">
                                {mod.moduleOrder}.{lessonIndex + 1} {lesson.title}
                              </span>
                              <span className="org-curriculum-lesson-meta">
                                <span>{lessonTypes[lesson.type]}</span>
                                <span>·</span>
                                <span>{lesson.durationMinutes} мин</span>
                                {filesTotal > 0 && (
                                  <>
                                    <span>·</span>
                                    <span
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.25rem',
                                      }}
                                    >
                                      <Paperclip size={12} aria-hidden="true" />
                                      {filesTotal} файл.
                                    </span>
                                  </>
                                )}
                                {lesson.assignment && (
                                  <>
                                    <span>·</span>
                                    <span>Есть практическое задание</span>
                                  </>
                                )}
                              </span>
                            </span>
                          </button>

                          <div className="org-curriculum-lesson-actions">
                            <Button
                              variant="quiet"
                              disabled={disabled}
                              onClick={() => onEdit(lesson)}
                            >
                              <PenLine size={14} aria-hidden="true" /> Открыть
                            </Button>
                            <Button
                              variant="quiet"
                              iconOnly
                              aria-label={`Переместить урок ${lesson.title} вверх`}
                              disabled={isBusy || lessonIndex === 0}
                              onClick={() => void reorder(lesson, mod.lessons[lessonIndex - 1]!)}
                            >
                              <ArrowUp size={15} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="quiet"
                              iconOnly
                              aria-label={`Переместить урок ${lesson.title} вниз`}
                              disabled={isBusy || lessonIndex === mod.lessons.length - 1}
                              onClick={() => void reorder(lesson, mod.lessons[lessonIndex + 1]!)}
                            >
                              <ArrowDown size={15} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="quiet"
                              iconOnly
                              aria-label={`Удалить урок ${lesson.title}`}
                              disabled={isBusy}
                              onClick={() => setPendingDelete(lesson)}
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => !remove.isPending && setPendingDelete(undefined)}
        title="Удалить урок?"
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
              onClick={() => pendingDelete && remove.mutate(pendingDelete)}
            >
              Удалить
            </Button>
          </>
        }
      >
        <p>Урок «{pendingDelete?.title}» будет удалён из программы профпробы.</p>
      </Modal>
    </section>
  );
}
