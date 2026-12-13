import { transferableAbortController } from 'node:util';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, useParams } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApiClient } from '@/services/apiClient';
import { storageRepository } from '@/services/storageRepository';
import {
  orgTrialsRepository,
  type OrgTrial,
  type OrgTrialLesson,
  type TrialForm,
} from '@/services/orgTrialsRepository';
import { ToastProvider } from '@/ui';
import { LessonContentEditor } from './LessonContentEditor';
import { OrgTrialEditor } from './OrgTrialEditor';
import {
  createFormTestApiClient,
  failFormRequest,
  ORG_FORM_FAILURE_MATRIX,
} from './orgFormFailures.testSupport';

const { organizationId, authState } = vi.hoisted(() => {
  const orgId = 'c0ffee00-0000-4000-8000-000000000001';
  return {
    organizationId: orgId,
    authState: {
      session: {
        source: 'api' as const,
        user: {
          id: 'c0ffee00-0000-4000-8000-000000000090',
          organizationId: orgId,
          role: 'ORGANIZATION' as const,
        },
      },
      activeOrgSubRole: 'METHODIST' as const,
    },
  };
});

vi.mock('@/store/authStore', () => ({
  useAuthStore: (selector?: (state: typeof authState) => unknown) =>
    selector ? selector(authState) : authState,
}));

const courseId = 'c0ffee00-0000-4000-8000-000000000002';
const specialty = {
  id: 'c0ffee00-0000-4000-8000-000000000003',
  code: '09.02.07',
  title: 'Информационные системы и программирование',
};

let lessons: OrgTrialLesson[];
let courseValues: TrialForm | null;
let published: boolean;
let assignmentId: string;

function makeLesson(
  orderIndex: number,
  module?: { moduleOrder?: number; moduleTitle?: string | null },
): OrgTrialLesson {
  const moduleOrder = module?.moduleOrder ?? 1;
  const moduleTitle = module?.moduleTitle ?? `Модуль ${moduleOrder}`;
  return {
    id:
      moduleOrder === 1
        ? `c0ffee00-0000-4000-8000-00000000001${orderIndex + 1}`
        : `c0ffee00-0000-4000-8000-${String(moduleOrder).padStart(4, '0')}${String(orderIndex + 1).padStart(8, '0')}`,
    title: 'Новый урок',
    type: 'THEORY',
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
  };
}

function savedTrial(): OrgTrial {
  if (!courseValues) throw new Error('Профпроба не была сохранена');
  const { specialtyIds, ...metadata } = courseValues;
  return {
    id: courseId,
    ...metadata,
    status: published ? 'PUBLISHED' : 'DRAFT',
    updatedAt: '2026-12-06T12:00:00.000Z',
    isProTrial: true,
    specialties: specialtyIds.includes(specialty.id) ? [specialty] : [],
    _count: { lessons: lessons.length },
  };
}

function EditCourseRoute() {
  const { courseId: routeCourseId, lessonId } = useParams<{
    courseId: string;
    lessonId?: string;
  }>();
  return <OrgTrialEditor courseId={routeCourseId} lessonId={lessonId} />;
}

function renderEditor(initialEntries: string[] = ['/org/courses/new'], initialIndex?: number) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      {
        path: '/org/courses',
        element: <div>Список профпроб</div>,
      },
      {
        path: '/org/courses/new',
        element: <OrgTrialEditor />,
      },
      {
        path: '/org/courses/:courseId',
        children: [
          {
            path: 'edit',
            element: <EditCourseRoute />,
          },
          {
            path: 'lessons/:lessonId',
            element: <EditCourseRoute />,
          },
        ],
      },
    ],
    { initialEntries, initialIndex },
  );
  const view = render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { ...view, queryClient, router };
}

describe('OrgTrialEditor assignment workflow', () => {
  beforeEach(() => {
    vi.stubGlobal('AbortController', function () {
      return transferableAbortController();
    });

    lessons = [];
    courseValues = null;
    published = false;
    assignmentId = 'c0ffee00-0000-4000-8000-000000000099';

    vi.spyOn(orgTrialsRepository, 'specialties').mockResolvedValue([specialty]);
    vi.spyOn(orgTrialsRepository, 'list').mockImplementation(async () =>
      courseValues ? [savedTrial()] : [],
    );
    vi.spyOn(orgTrialsRepository, 'save').mockImplementation(async (_orgId, values) => {
      courseValues = values;
      return savedTrial();
    });
    vi.spyOn(orgTrialsRepository, 'publish').mockImplementation(async (_orgId, id, next) => {
      published = next;
      return {
        id,
        status: next ? 'PUBLISHED' : 'DRAFT',
        updatedAt: '2026-12-06T12:00:00.000Z',
      };
    });
    vi.spyOn(orgTrialsRepository, 'course').mockImplementation(async () => ({ lessons }));
    vi.spyOn(orgTrialsRepository, 'createLesson').mockImplementation(
      async (_orgId, _courseId, order, module) => {
        const lesson = makeLesson(order, module);
        lessons = [...lessons, lesson];
        return lesson;
      },
    );
    vi.spyOn(orgTrialsRepository, 'updateLesson').mockImplementation(
      async (_orgId, lessonId, values) => {
        const lesson = lessons.find((item) => item.id === lessonId);
        if (!lesson) throw new Error('Lesson not found');
        Object.assign(lesson, values);
        return lesson;
      },
    );
    vi.spyOn(orgTrialsRepository, 'updateLessonOrder').mockImplementation(
      async (_orgId, lessonId, orderIndex) => {
        const lesson = lessons.find((item) => item.id === lessonId);
        if (!lesson) throw new Error('Lesson not found');
        const updated = { ...lesson, orderIndex };
        lessons = lessons.map((item) => (item.id === lessonId ? updated : item));
        return updated;
      },
    );
    vi.spyOn(orgTrialsRepository, 'createAssignment').mockImplementation(
      async (_orgId, _courseId, lessonId, values) => {
        const lesson = lessons.find((item) => item.id === lessonId);
        if (!lesson) throw new Error('Lesson not found');
        lesson.assignment = {
          id: assignmentId,
          ...values,
          evaluationMode: values.evaluationMode,
          rubric: values.rubric
            ? {
                id: 'c0ffee00-0000-4000-8000-000000000098',
                version: 1,
                criteria: values.rubric.criteria.map((criterion, index) => ({
                  ...criterion,
                  id: `criterion-${index + 1}`,
                })),
              }
            : null,
        };
        return lesson.assignment;
      },
    );
    vi.spyOn(orgTrialsRepository, 'updateAssignment').mockImplementation(
      async (_orgId, id, values) => {
        const lesson = lessons.find((item) => item.assignment?.id === id);
        if (!lesson?.assignment) throw new Error('Assignment not found');
        lesson.assignment = {
          ...lesson.assignment,
          ...values,
          evaluationMode: values.evaluationMode,
          rubric: values.rubric
            ? {
                id: 'c0ffee00-0000-4000-8000-000000000097',
                version: 2,
                criteria: values.rubric.criteria.map((criterion, index) => ({
                  ...criterion,
                  id: `criterion-${index + 1}`,
                })),
              }
            : null,
        };
        return lesson.assignment;
      },
    );
    vi.spyOn(orgTrialsRepository, 'deleteAssignment').mockImplementation(async (_orgId, id) => {
      const lesson = lessons.find((item) => item.assignment?.id === id);
      if (!lesson) throw new Error('Assignment not found');
      lesson.assignment = null;
      return { id, deleted: true };
    });
    vi.spyOn(storageRepository, 'lessonFileUrl').mockResolvedValue(
      'https://files.guap.example/lab.png',
    );
    vi.spyOn(storageRepository, 'uploadLessonFile').mockImplementation(async (file) => ({
      fileId:
        file.type === 'image/png'
          ? 'c0ffee00-0000-4000-8000-000000000010'
          : 'c0ffee00-0000-4000-8000-000000000011',
      name: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    }));

    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.removeAttribute('open');
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('creates an offline GUAP trial, saves ordered lessons and a rubric, then restores and removes the assignment', async () => {
    const first = renderEditor();
    expect(first.router.state.location.pathname).toBe('/org/courses/new');

    fireEvent.change(screen.getByLabelText('Название'), {
      target: { value: 'Стенд автоматизации' },
    });
    fireEvent.change(screen.getByLabelText('Подробное описание'), {
      target: { value: 'Практическая профпроба по проектированию стенда.' },
    });
    fireEvent.change(screen.getByLabelText('Формат'), { target: { value: 'OFFLINE' } });
    fireEvent.click(await screen.findByRole('button', { name: /09\.02\.07/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить черновик' }));

    await waitFor(() =>
      expect(orgTrialsRepository.save).toHaveBeenCalledWith(
        organizationId,
        expect.objectContaining({
          deliveryFormat: 'OFFLINE',
          specialtyIds: [specialty.id],
        }),
        undefined,
      ),
    );
    await waitFor(() => {
      expect(first.router.state.location.pathname).toBe(`/org/courses/${courseId}/edit`);
      expect(orgTrialsRepository.list).toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Добавить урок' })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Добавить урок' }));
    const lessonEditor = await screen.findByRole('region', { name: 'Редактор урока Новый урок' });
    const firstLessonId = lessons[0]!.id;
    expect(first.router.state.location.pathname).toBe(
      `/org/courses/${courseId}/lessons/${firstLessonId}`,
    );

    fireEvent.change(within(lessonEditor).getByLabelText('Название урока'), {
      target: { value: 'Сборка лабораторного стенда' },
    });
    fireEvent.change(within(lessonEditor).getByLabelText('Краткое описание урока'), {
      target: { value: 'Соберите схему по инструкции.' },
    });
    const richSurface = within(lessonEditor).getByRole('textbox', {
      name: 'Редактор текста',
    });
    richSurface.innerHTML = '<h2>Подготовка</h2><p>Проверьте питание перед запуском.</p>';
    fireEvent.input(richSurface);

    fireEvent.click(within(lessonEditor).getByRole('tab', { name: /Видео и материалы/ }));
    const photoInput = lessonEditor.querySelector('input[type="file"]');
    if (!(photoInput instanceof HTMLInputElement)) throw new Error('В редакторе нет поля фото');
    fireEvent.change(photoInput, {
      target: { files: [new File(['png'], 'lab.png', { type: 'image/png' })] },
    });
    await screen.findByAltText('Фото урока 1');
    const fileInputs = lessonEditor.querySelectorAll('input[type="file"]');
    const attachmentInput = fileInputs.item(1);
    if (!(attachmentInput instanceof HTMLInputElement))
      throw new Error('В редакторе нет поля файла');
    fireEvent.change(attachmentInput, {
      target: { files: [new File(['pdf'], 'worksheet.pdf', { type: 'application/pdf' })] },
    });
    await screen.findByText('worksheet.pdf');
    fireEvent.click(within(lessonEditor).getByRole('button', { name: 'Сохранить урок' }));

    await waitFor(() =>
      expect(orgTrialsRepository.updateLesson).toHaveBeenCalledWith(
        organizationId,
        firstLessonId,
        expect.objectContaining({
          theoryMarkdown: '## Подготовка\n\nПроверьте питание перед запуском.',
          imageUrls: ['asset://lesson-file/c0ffee00-0000-4000-8000-000000000010'],
          attachments: [
            expect.objectContaining({
              fileId: 'c0ffee00-0000-4000-8000-000000000011',
              url: 'asset://lesson-file/c0ffee00-0000-4000-8000-000000000011',
            }),
          ],
        }),
      ),
    );
    expect(first.router.state.location.pathname).toBe(
      `/org/courses/${courseId}/lessons/${firstLessonId}`,
    );

    await waitFor(() =>
      expect(within(lessonEditor).getByRole('button', { name: 'Закрыть' })).toBeEnabled(),
    );
    fireEvent.click(within(lessonEditor).getByRole('button', { name: 'Закрыть' }));
    await waitFor(() =>
      expect(first.router.state.location.pathname).toBe(`/org/courses/${courseId}/edit`),
    );

    const lessonListAfterFirst = within(
      await screen.findByRole('region', { name: 'Уроки профпробы' }),
    );
    await lessonListAfterFirst.findByRole('button', {
      name: 'Редактировать урок Сборка лабораторного стенда',
    });

    fireEvent.click(lessonListAfterFirst.getByRole('button', { name: 'Добавить урок' }));
    const secondLessonEditor = await screen.findByRole('region', {
      name: 'Редактор урока Новый урок',
    });
    const secondLessonId = lessons[1]!.id;
    expect(first.router.state.location.pathname).toBe(
      `/org/courses/${courseId}/lessons/${secondLessonId}`,
    );
    fireEvent.click(within(secondLessonEditor).getByRole('button', { name: 'Закрыть' }));
    await waitFor(() =>
      expect(first.router.state.location.pathname).toBe(`/org/courses/${courseId}/edit`),
    );

    const lessonList = within(await screen.findByRole('region', { name: 'Уроки профпробы' }));
    const moduleLessons = within(lessonList.getByRole('list', { name: 'Модуль 1' }));
    const lessonRows = moduleLessons.getAllByRole('listitem');
    const secondLessonRow = lessonRows.at(1);
    if (!secondLessonRow) throw new Error('В профпробе не создан второй урок');
    fireEvent.click(
      within(secondLessonRow).getByRole('button', {
        name: 'Переместить урок Новый урок вверх',
      }),
    );
    await waitFor(() => expect(orgTrialsRepository.updateLessonOrder).toHaveBeenCalledTimes(2));

    fireEvent.click(
      lessonList.getByRole('button', { name: 'Редактировать урок Сборка лабораторного стенда' }),
    );
    const assignmentEditor = await screen.findByRole('region', {
      name: 'Редактор урока Сборка лабораторного стенда',
    });
    expect(first.router.state.location.pathname).toBe(
      `/org/courses/${courseId}/lessons/${firstLessonId}`,
    );

    fireEvent.click(within(assignmentEditor).getByRole('tab', { name: 'Задание и оценка' }));
    fireEvent.click(within(assignmentEditor).getByRole('button', { name: 'Добавить задание' }));
    fireEvent.change(within(assignmentEditor).getByLabelText('Название задания'), {
      target: { value: 'Проверка стенда' },
    });
    fireEvent.change(within(assignmentEditor).getByLabelText('Инструкция школьнику'), {
      target: { value: 'Соберите схему и опишите результат.' },
    });
    fireEvent.change(within(assignmentEditor).getByLabelText('Название критерия 1'), {
      target: { value: 'Точность сборки' },
    });
    fireEvent.change(within(assignmentEditor).getByLabelText('Описание критерия 1'), {
      target: { value: 'Соответствие электрической схеме.' },
    });
    fireEvent.change(within(assignmentEditor).getByLabelText('Максимальный балл критерия 1'), {
      target: { value: '4' },
    });
    fireEvent.click(within(assignmentEditor).getByRole('button', { name: 'Добавить критерий' }));
    fireEvent.change(within(assignmentEditor).getByLabelText('Название критерия 2'), {
      target: { value: 'Проверка работы' },
    });
    fireEvent.change(within(assignmentEditor).getByLabelText('Описание критерия 2'), {
      target: { value: 'Стенд проходит контрольный запуск.' },
    });
    fireEvent.change(within(assignmentEditor).getByLabelText('Максимальный балл критерия 2'), {
      target: { value: '6' },
    });
    expect(within(assignmentEditor).getByText('Общий максимальный балл: 10')).toBeVisible();
    fireEvent.change(within(assignmentEditor).getByLabelText('Проходной балл'), {
      target: { value: '7' },
    });
    fireEvent.click(within(assignmentEditor).getByRole('button', { name: 'Сохранить урок' }));

    await waitFor(() =>
      expect(orgTrialsRepository.createAssignment).toHaveBeenCalledWith(
        organizationId,
        courseId,
        firstLessonId,
        expect.objectContaining({
          evaluationMode: 'AI_RUBRIC',
          maxScore: 10,
          passingScore: 7,
          rubric: {
            criteria: expect.arrayContaining([
              expect.objectContaining({ orderIndex: 1 }),
              expect.objectContaining({ orderIndex: 2 }),
            ]),
          },
        }),
      ),
    );
    expect(first.router.state.location.pathname).toBe(
      `/org/courses/${courseId}/lessons/${firstLessonId}`,
    );

    await waitFor(() =>
      expect(within(assignmentEditor).getByRole('button', { name: 'Закрыть' })).toBeEnabled(),
    );
    fireEvent.click(within(assignmentEditor).getByRole('button', { name: 'Закрыть' }));
    await waitFor(() =>
      expect(first.router.state.location.pathname).toBe(`/org/courses/${courseId}/edit`),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Опубликовать' }));
    await waitFor(() =>
      expect(orgTrialsRepository.publish).toHaveBeenCalledWith(organizationId, courseId, true),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Сохранить изменения' }));
    await waitFor(() =>
      expect(orgTrialsRepository.save).toHaveBeenNthCalledWith(
        2,
        organizationId,
        expect.any(Object),
        courseId,
      ),
    );

    first.unmount();
    const reopened = renderEditor([`/org/courses/${courseId}/edit`]);

    // Existing trial opens directly on Structure tab with ordered lessons
    const reopenedLessonList = within(
      await screen.findByRole('region', { name: 'Уроки профпробы' }),
    );
    const reopenedModule = within(
      await reopenedLessonList.findByRole('list', { name: 'Модуль 1' }),
    );
    const reopenedRows = reopenedModule.getAllByRole('listitem');
    expect(
      within(reopenedRows[0]!).getByRole('button', { name: 'Редактировать урок Новый урок' }),
    ).toBeInTheDocument();
    expect(
      within(reopenedRows[1]!).getByRole('button', {
        name: 'Редактировать урок Сборка лабораторного стенда',
      }),
    ).toBeInTheDocument();

    // Passport tab preserves format and specialties
    fireEvent.click(screen.getByRole('tab', { name: 'Паспорт профпробы' }));
    expect(await screen.findByLabelText('Формат')).toHaveValue('OFFLINE');
    expect(screen.getByRole('button', { name: /09\.02\.07/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Reopen lesson from Structure tab
    fireEvent.click(screen.getByRole('tab', { name: /Структура программы/ }));
    const reopenedLessonsAgain = within(
      await screen.findByRole('region', { name: 'Уроки профпробы' }),
    );
    fireEvent.click(
      reopenedLessonsAgain.getByRole('button', {
        name: 'Редактировать урок Сборка лабораторного стенда',
      }),
    );
    const reopenedEditor = await screen.findByRole('region', {
      name: 'Редактор урока Сборка лабораторного стенда',
    });
    expect(reopened.router.state.location.pathname).toBe(
      `/org/courses/${courseId}/lessons/${firstLessonId}`,
    );

    fireEvent.click(within(reopenedEditor).getByRole('tab', { name: /Видео и материалы/ }));
    expect(await within(reopenedEditor).findByAltText('Фото урока 1')).toBeVisible();
    expect(within(reopenedEditor).getByText('worksheet.pdf')).toBeVisible();

    fireEvent.click(within(reopenedEditor).getByRole('tab', { name: 'Задание и оценка' }));
    expect(within(reopenedEditor).getByLabelText('Название задания')).toHaveValue(
      'Проверка стенда',
    );
    expect(within(reopenedEditor).getByLabelText('Инструкция школьнику')).toHaveValue(
      'Соберите схему и опишите результат.',
    );
    expect(within(reopenedEditor).getByLabelText('Режим проверки')).toHaveValue('AI_RUBRIC');
    expect(within(reopenedEditor).getByLabelText('Название критерия 1')).toHaveValue(
      'Точность сборки',
    );
    expect(within(reopenedEditor).getByLabelText('Проходной балл')).toHaveValue(7);
    expect(within(reopenedEditor).getByText('Общий максимальный балл: 10')).toBeVisible();

    fireEvent.click(within(reopenedEditor).getByRole('button', { name: 'Удалить задание' }));
    fireEvent.click(within(reopenedEditor).getByRole('button', { name: 'Сохранить урок' }));
    await waitFor(() =>
      expect(orgTrialsRepository.deleteAssignment).toHaveBeenCalledWith(
        organizationId,
        assignmentId,
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'К структуре программы' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'К структуре программы' }));
    await waitFor(() =>
      expect(reopened.router.state.location.pathname).toBe(`/org/courses/${courseId}/edit`),
    );
    reopened.unmount();
  }, 15_000);

  it('opens a deep lesson link and guards unsaved changes with a custom Modal (no browser confirm)', async () => {
    courseValues = {
      title: 'Стенд автоматизации',
      shortDescription: 'Практическая профпроба по проектированию стенда.',
      level: 'SCHOOL_9',
      deliveryFormat: 'OFFLINE',
      durationHours: 2,
      specialtyIds: [specialty.id],
    };
    const lesson: OrgTrialLesson = {
      ...makeLesson(1),
      title: 'Сборка лабораторного стенда',
    };
    lessons = [lesson];

    const view = renderEditor(['/org/courses', `/org/courses/${courseId}/lessons/${lesson.id}`], 1);
    const editor = await screen.findByRole('region', {
      name: 'Редактор урока Сборка лабораторного стенда',
    });
    expect(view.router.state.location.pathname).toBe(
      `/org/courses/${courseId}/lessons/${lesson.id}`,
    );

    fireEvent.change(within(editor).getByLabelText('Название урока'), {
      target: { value: 'Несохранённое название' },
    });

    const confirmSpy = vi.spyOn(window, 'confirm');
    await act(async () => {
      await view.router.navigate(-1);
    });
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(await screen.findByText('Несохранённые изменения')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Остаться' }));
    expect(view.router.state.location.pathname).toBe(
      `/org/courses/${courseId}/lessons/${lesson.id}`,
    );
    expect(within(editor).getByLabelText('Название урока')).toHaveValue('Несохранённое название');

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'К структуре программы' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'К структуре программы' }));
    expect(await screen.findByText('Несохранённые изменения')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Уйти без сохранения' }));
    await waitFor(() =>
      expect(view.router.state.location.pathname).toBe(`/org/courses/${courseId}/edit`),
    );
    expect(confirmSpy).not.toHaveBeenCalled();
    view.unmount();
  });

  it('adds a second module to a saved trial and opens the new lesson at its editable address', async () => {
    courseValues = {
      title: 'Стенд автоматизации',
      shortDescription: 'Практическая профпроба по проектированию стенда.',
      level: 'SCHOOL_9',
      deliveryFormat: 'OFFLINE',
      durationHours: 2,
      specialtyIds: [specialty.id],
    };
    const existingLesson: OrgTrialLesson = {
      ...makeLesson(1),
      title: 'Сборка лабораторного стенда',
    };
    lessons = [existingLesson];

    const view = renderEditor([`/org/courses/${courseId}/edit`]);
    const lessonList = within(await screen.findByRole('region', { name: 'Уроки профпробы' }));
    await lessonList.findByRole('list', { name: 'Модуль 1' });

    fireEvent.click(lessonList.getByRole('button', { name: 'Добавить модуль' }));

    await waitFor(() =>
      expect(orgTrialsRepository.createLesson).toHaveBeenCalledWith(organizationId, courseId, 1, {
        moduleOrder: 2,
        moduleTitle: 'Модуль 2',
      }),
    );

    const createdLesson = lessons[1]!;
    expect(createdLesson.id).not.toBe(existingLesson.id);
    await screen.findByRole('region', { name: 'Редактор урока Новый урок' });
    expect(view.router.state.location.pathname).toBe(
      `/org/courses/${courseId}/lessons/${createdLesson.id}`,
    );

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'К структуре программы' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'К структуре программы' }));
    const returnedList = within(await screen.findByRole('region', { name: 'Уроки профпробы' }));
    const secondModule = within(await returnedList.findByRole('list', { name: 'Модуль 2' }));
    expect(
      secondModule.getByRole('button', { name: 'Редактировать урок Новый урок' }),
    ).toBeInTheDocument();

    view.unmount();
  });

  const saveResponseSchema = z.object({
    id: z.string(),
    title: z.string(),
  });

  function renderLessonEditor(
    onSave: Parameters<typeof LessonContentEditor>[0]['onSave'],
    lesson: OrgTrialLesson = makeLesson(1),
  ) {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <LessonContentEditor
            lesson={lesson}
            organizationId={organizationId}
            busy={false}
            onSave={onSave}
            onClose={() => undefined}
          />
        </ToastProvider>
      </QueryClientProvider>,
    );
  }

  it('rejects invalid lesson title and duration without calling onSave', async () => {
    const onSave = vi.fn(async () => undefined);
    renderLessonEditor(onSave);

    const titleInput = screen.getByLabelText('Название урока');
    const durationInput = screen.getByLabelText('Длительность, минут');
    const saveButton = screen.getByRole('button', { name: 'Сохранить урок' });

    fireEvent.change(titleInput, { target: { value: 'А' } });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(
        within(screen.getByRole('region', { name: /Редактор урока/ })).getByRole('alert'),
      ).toHaveTextContent('Введите название от двух символов.');
    });
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(titleInput, { target: { value: 'Корректный урок' } });
    fireEvent.change(durationInput, { target: { value: '0' } });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(
        within(screen.getByRole('region', { name: /Редактор урока/ })).getByRole('alert'),
      ).toHaveTextContent('Укажите длительность от 1 до 600 минут.');
    });
    expect(onSave).not.toHaveBeenCalled();
  });

  it.each(ORG_FORM_FAILURE_MATRIX)(
    'keeps lesson draft, shows error toast, and allows retry on %s',
    async (failure) => {
      const lesson = makeLesson(1);
      let attempts = 0;
      const fetcherSpy = vi.fn<typeof fetch>(async (_input, init) => {
        attempts += 1;
        if (attempts === 1) {
          return failFormRequest(failure, init?.signal);
        }
        return Response.json({ success: true, data: { id: lesson.id, title: 'Черновик урока' } });
      });

      const client = createApiClient('https://api.example.test', fetcherSpy);
      const onSave = vi.fn(
        async (content: Parameters<Parameters<typeof LessonContentEditor>[0]['onSave']>[0]) => {
          await client.request(`/org/${organizationId}/lessons/${lesson.id}`, saveResponseSchema, {
            method: 'PATCH',
            timeoutMs: 100,
            body: content,
          });
        },
      );

      renderLessonEditor(onSave, lesson);

      const titleInput = screen.getByLabelText('Название урока');
      const theoryInput = screen.getByLabelText('Полный текст урока');
      const saveButton = screen.getByRole('button', { name: 'Сохранить урок' });

      fireEvent.change(titleInput, { target: { value: 'Черновик урока' } });
      fireEvent.change(theoryInput, {
        target: { value: 'Подробный теоретический материал урока' },
      });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(
          screen.getByText('Не удалось сохранить урок. Попробуйте ещё раз.', {
            selector: 'p[role=alert]',
          }),
        ).toBeVisible();
        const toastList = screen.getByRole('list', { name: 'Уведомления' });
        expect(toastList).toHaveClass('ui-toast-stack');
        expect(within(toastList).getByRole('listitem')).toHaveAttribute('data-tone', 'error');
      });

      expect(titleInput).toHaveValue('Черновик урока');
      expect(theoryInput).toHaveValue('Подробный теоретический материал урока');

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledTimes(2);
        expect(fetcherSpy).toHaveBeenCalledTimes(2);
      });
      expect(onSave).toHaveBeenLastCalledWith(
        expect.objectContaining({
          title: 'Черновик урока',
          theoryMarkdown: 'Подробный теоретический материал урока',
        }),
      );
      await waitFor(() => {
        expect(
          screen.queryByText('Не удалось сохранить урок. Попробуйте ещё раз.', {
            selector: 'p[role=alert]',
          }),
        ).not.toBeInTheDocument();
      });
    },
  );

  it('rejects invalid new OrgTrialEditor name without calling save', async () => {
    const save = vi.mocked(orgTrialsRepository.save);
    renderEditor();

    await screen.findByText(/Информационные системы и программирование/i);

    const titleInput = screen.getByLabelText('Название');
    const descriptionInput = screen.getByLabelText('Подробное описание');
    fireEvent.click(await screen.findByRole('button', { name: /09[.]02[.]07/ }));

    fireEvent.change(titleInput, { target: { value: 'АБ' } });
    fireEvent.change(descriptionInput, {
      target: { value: 'Достаточно длинное описание новой профпробы' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить черновик' }));

    await waitFor(() => {
      expect(screen.getByText(/Введите название от трёх символов/i)).toBeInTheDocument();
    });
    expect(save).not.toHaveBeenCalled();
  });

  it.each(ORG_FORM_FAILURE_MATRIX)(
    'keeps trial metadata and shows an error toast on %s',
    async (failure) => {
      const save = vi.mocked(orgTrialsRepository.save);
      renderEditor();

      await screen.findByText(/Информационные системы и программирование/i);

      const titleInput = screen.getByLabelText('Название');
      const descriptionInput = screen.getByLabelText('Подробное описание');
      fireEvent.click(await screen.findByRole('button', { name: /09[.]02[.]07/ }));

      fireEvent.change(titleInput, {
        target: { value: 'Разработка веб-приложений' },
      });
      fireEvent.change(descriptionInput, {
        target: { value: 'Практическое знакомство с разработкой интерфейсов' },
      });

      const client = createFormTestApiClient(createApiClient, (_input, init) =>
        failFormRequest(failure, init?.signal),
      );
      save.mockImplementationOnce(async (_orgId, values) => {
        await client.request(`/org/${organizationId}/courses`, z.object({ id: z.string() }), {
          method: 'POST',
          body: values,
        });
        return savedTrial();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Сохранить черновик' }));

      await waitFor(() => {
        expect(save).toHaveBeenCalledTimes(1);
        const toastList = screen.getByRole('list', { name: 'Уведомления' });
        expect(toastList).toHaveClass('ui-toast-stack');
        expect(within(toastList).getByRole('listitem')).toHaveAttribute('data-tone', 'error');
        expect(toastList).toHaveTextContent('Не удалось сохранить профпробу');
      });

      expect(titleInput).toHaveValue('Разработка веб-приложений');
      expect(descriptionInput).toHaveValue('Практическое знакомство с разработкой интерфейсов');
    },
  );
});
