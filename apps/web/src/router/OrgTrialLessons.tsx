import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { orgTrialsRepository, type OrgTrialLesson } from '@/services/orgTrialsRepository';
import { Button, Badge, EmptyState, ErrorState, Skeleton, useToast } from '@/ui';

const lessonTypes = {
  THEORY: 'Теория',
  VIDEO: 'Видео',
  CHECKLIST: 'Практика',
  ASSIGNMENT: 'Практика',
} as const;

function attachmentCount(lesson: OrgTrialLesson) {
  if (lesson.attachments) return lesson.attachments.length;
  return Array.isArray(lesson.attachmentsJson) ? lesson.attachmentsJson.length : 0;
}

export function OrgTrialLessons({
  orgId,
  courseId,
  demo,
  initialLessonCount,
  disabled,
  onLessonCount,
  onEdit,
}: {
  orgId: string;
  courseId?: string;
  demo: boolean;
  initialLessonCount: number;
  disabled: boolean;
  onLessonCount: (count: number) => void;
  onEdit: (lesson: OrgTrialLesson) => void;
}) {
  const client = useQueryClient();
  const { showToast } = useToast();
  const [demoLessons, setDemoLessons] = useState<OrgTrialLesson[]>(() =>
    Array.from({ length: initialLessonCount }, (_, index) => ({
      id: `demo-lesson-${index + 1}`,
      title: `Урок ${index + 1}`,
      type: 'THEORY' as const,
      durationMinutes: 15,
      moduleOrder: 1,
      moduleTitle: 'Модуль 1',
      orderIndex: index + 1,
      description: null,
      theoryMarkdown: null,
      videoUrl: null,
      videoTranscript: null,
      imageUrls: [],
      attachments: [],
    })),
  );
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
  const moduleOneCount = ordered.filter((lesson) => lesson.moduleOrder === 1).length;
  useEffect(() => onLessonCount(ordered.length), [onLessonCount, ordered.length]);

  async function reorder(first: OrgTrialLesson, second: OrgTrialLesson) {
    if (demo) {
      setDemoLessons(
        ordered.map((lesson) =>
          lesson.id === first.id
            ? { ...lesson, orderIndex: second.orderIndex }
            : lesson.id === second.id
              ? { ...lesson, orderIndex: first.orderIndex }
              : lesson,
        ),
      );
      return;
    }
    await orgTrialsRepository.updateLessonOrder(orgId, first.id, second.orderIndex);
    await orgTrialsRepository.updateLessonOrder(orgId, second.id, first.orderIndex);
    await client.invalidateQueries({ queryKey: key });
  }

  const add = useMutation({
    mutationFn: async () => {
      if (demo) {
        return {
          id: crypto.randomUUID(),
          title: 'Новый урок',
          type: 'THEORY' as const,
          durationMinutes: 15,
          moduleOrder: 1,
          moduleTitle: 'Модуль 1',
          orderIndex: moduleOneCount + 1,
          description: null,
          theoryMarkdown: null,
          videoUrl: null,
          videoTranscript: null,
          imageUrls: [],
          attachments: [],
          assignment: null,
        } satisfies OrgTrialLesson;
      }
      if (!courseId) throw new Error('Сначала сохраните паспорт профпробы.');
      return orgTrialsRepository.createLesson(orgId, courseId, moduleOneCount + 1);
    },
    onSuccess: async (lesson) => {
      if (demo) setDemoLessons((prev) => [...prev, lesson]);
      else await client.invalidateQueries({ queryKey: key });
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
      else await client.invalidateQueries({ queryKey: key });
      onLessonCount(Math.max(0, ordered.length - 1));
      showToast({ tone: 'success', message: 'Урок удалён.' });
    },
    onError: () => showToast({ tone: 'error', message: 'Не удалось удалить урок.' }),
  });

  return (
    <section className="org-lesson-section" aria-labelledby="org-lesson-heading">
      <header className="org-trial-toolbar">
        <h2 id="org-lesson-heading">Уроки профпробы</h2>
        <Button
          disabled={disabled || add.isPending || (!demo && !courseId)}
          onClick={() => add.mutate()}
        >
          <Plus aria-hidden="true" size={16} /> Добавить урок
        </Button>
      </header>
      {!demo && !courseId && <p>Сохраните черновик, чтобы добавлять уроки.</p>}
      {!demo && query.isPending && <Skeleton />}
      {!demo && query.isError && (
        <ErrorState
          title="Не удалось загрузить уроки"
          description="Повторите попытку."
          onRetry={() => void query.refetch()}
        />
      )}
      {(!demo && query.isSuccess && !ordered.length) || (demo && !ordered.length) ? (
        <EmptyState
          title="Уроков пока нет"
          description="Добавьте урок, чтобы начать собирать программу профпробы."
        />
      ) : (
        <ol className="org-lesson-list">
          {ordered.map((lesson, index) => (
            <li key={lesson.id}>
              <div className="org-lesson-summary">
                <span className="org-lesson-order">{index + 1}</span>
                <div>
                  <h3>{lesson.title}</h3>
                  <div className="org-lesson-badges">
                    <Badge>{lessonTypes[lesson.type]}</Badge>
                    <Badge>{lesson.durationMinutes} мин</Badge>
                    {(lesson.description || lesson.theoryMarkdown) && <Badge>Есть текст</Badge>}
                    {Boolean(lesson.imageUrls?.length ?? 0) && (
                      <Badge>{lesson.imageUrls?.length ?? 0} фото</Badge>
                    )}
                    {attachmentCount(lesson) > 0 && <Badge>{attachmentCount(lesson)} файлов</Badge>}
                  </div>
                </div>
              </div>
              <div className="org-staff-actions">
                <Button
                  variant="quiet"
                  disabled={
                    disabled ||
                    index === 0 ||
                    ordered[index - 1]?.moduleOrder !== lesson.moduleOrder
                  }
                  aria-label={`Переместить урок ${lesson.title} вверх`}
                  onClick={() =>
                    void reorder(lesson, ordered[index - 1]!).catch(() =>
                      showToast({ tone: 'error', message: 'Не удалось изменить порядок уроков.' }),
                    )
                  }
                >
                  <ArrowUp size={16} />
                </Button>
                <Button
                  variant="quiet"
                  disabled={
                    disabled ||
                    index === ordered.length - 1 ||
                    ordered[index + 1]?.moduleOrder !== lesson.moduleOrder
                  }
                  aria-label={`Переместить урок ${lesson.title} вниз`}
                  onClick={() =>
                    void reorder(lesson, ordered[index + 1]!).catch(() =>
                      showToast({ tone: 'error', message: 'Не удалось изменить порядок уроков.' }),
                    )
                  }
                >
                  <ArrowDown size={16} />
                </Button>
                <Button
                  variant="secondary"
                  disabled={disabled}
                  aria-label={`Редактировать урок ${lesson.title}`}
                  onClick={() => onEdit(lesson)}
                >
                  <Pencil size={16} />
                  Редактировать
                </Button>
                <Button
                  variant="quiet"
                  disabled={disabled || remove.isPending}
                  onClick={() => {
                    if (window.confirm(`Удалить урок «${lesson.title}»?`)) remove.mutate(lesson);
                  }}
                >
                  <Trash2 size={16} />
                  Удалить
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
