import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { orgTrialsRepository, type OrgTrialLesson } from '@/services/orgTrialsRepository';
import { Button, EmptyState, ErrorState, Modal, Skeleton, useToast } from '@/ui';

const MAX_MODULE_ORDER = 100;
const MAX_ORDER_INDEX = 500;

const lessonTypes = {
  THEORY: 'Теория',
  VIDEO: 'Видео',
  CHECKLIST: 'Практика',
  ASSIGNMENT: 'Практика',
} as const;

interface AddLessonPayload {
  moduleOrder: number;
  moduleTitle: string;
  orderIndex: number;
}

function attachmentCount(lesson: OrgTrialLesson) {
  if (lesson.attachments) return lesson.attachments.length;
  return Array.isArray(lesson.attachmentsJson) ? lesson.attachmentsJson.length : 0;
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
  const last = ordered.at(-1);
  const appendInNextSlot = last?.orderIndex === MAX_ORDER_INDEX;
  const nextModuleOrder = (last?.moduleOrder ?? 1) + Number(appendInNextSlot);
  const nextOrder = appendInNextSlot ? 1 : (last?.orderIndex ?? 0) + 1;
  const nextModuleTitle = (!appendInNextSlot && last?.moduleTitle) || `Модуль ${nextModuleOrder}`;

  async function refreshLessons() {
    await Promise.all([
      client.invalidateQueries({ queryKey: key }),
      client.invalidateQueries({ queryKey: ['org-trials'] }),
    ]);
  }
  useEffect(() => onLessonCount(ordered.length), [onLessonCount, ordered.length]);

  async function reorder(first: OrgTrialLesson, second: OrgTrialLesson) {
    const crossesModule = first.moduleOrder !== second.moduleOrder;
    const position = ({ orderIndex, moduleOrder, moduleTitle }: OrgTrialLesson) => ({
      orderIndex,
      ...(crossesModule ? { moduleOrder, moduleTitle } : {}),
    });
    if (demo) {
      setDemoLessons((current) =>
        current.map((lesson) => {
          if (lesson.id === first.id) return { ...lesson, ...position(second) };
          if (lesson.id === second.id) return { ...lesson, ...position(first) };
          return lesson;
        }),
      );
      return;
    }
    const move = (lesson: OrgTrialLesson, target: OrgTrialLesson) =>
      crossesModule
        ? orgTrialsRepository.updateLessonOrder(orgId, lesson.id, target.orderIndex, {
            moduleOrder: target.moduleOrder,
            moduleTitle: target.moduleTitle,
          })
        : orgTrialsRepository.updateLessonOrder(orgId, lesson.id, target.orderIndex);
    setIsReordering(true);
    try {
      await move(first, second);
      try {
        await move(second, first);
      } catch (error) {
        await move(first, first);
        throw error;
      }
    } finally {
      await client.invalidateQueries({ queryKey: key });
      setIsReordering(false);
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
  const atLessonLimit = nextModuleOrder > MAX_MODULE_ORDER;
  const addBlocked = isBusy || !courseId || atLessonLimit || (!demo && !query.isSuccess);

  return (
    <section className="org-lesson-section" aria-labelledby="org-lesson-heading">
      <header className="org-lesson-section-heading">
        <h2 id="org-lesson-heading">Уроки профпробы</h2>
        <Button
          disabled={addBlocked}
          title={atLessonLimit ? 'Достигнут лимит уроков' : undefined}
          onClick={() =>
            add.mutate({
              moduleOrder: nextModuleOrder,
              moduleTitle: nextModuleTitle,
              orderIndex: nextOrder,
            })
          }
        >
          <Plus aria-hidden="true" size={16} /> Добавить урок
        </Button>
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
        <EmptyState title="Уроков пока нет" description="Добавьте первый урок профпробы." />
      )}
      {ordered.length > 0 && (
        <ol className="org-lesson-list" aria-label="Программа профпробы">
          {ordered.map((lesson, lessonIndex) => {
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
                      <span>{lessonTypes[lesson.type]}</span>
                      <span>{lesson.durationMinutes} мин</span>
                      {lesson.assignment && <span>Задание</span>}
                      {(lesson.description || lesson.theoryMarkdown) && <span>Есть текст</span>}
                      {Boolean(lesson.imageUrls?.length ?? 0) && (
                        <span>{lesson.imageUrls?.length ?? 0} фото</span>
                      )}
                      {attachmentCount(lesson) > 0 && <span>{attachmentCount(lesson)} файлов</span>}
                    </div>
                  </div>
                </div>
                <div className="org-lesson-row-actions">
                  <Button
                    variant="quiet"
                    disabled={isBusy || lessonIndex === 0}
                    aria-label={`Переместить урок ${lesson.title} вверх`}
                    onClick={() =>
                      void reorder(lesson, ordered[lessonIndex - 1]!).catch(() =>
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
                    disabled={isBusy || lessonIndex === ordered.length - 1}
                    aria-label={`Переместить урок ${lesson.title} вниз`}
                    onClick={() =>
                      void reorder(lesson, ordered[lessonIndex + 1]!).catch(() =>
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
