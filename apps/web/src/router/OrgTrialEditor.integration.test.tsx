import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApiClient } from '@/services/apiClient';
import { storageRepository } from '@/services/storageRepository';
import {
  orgTrialsRepository,
  type OrgTrial,
  type OrgTrialLesson,
} from '@/services/orgTrialsRepository';
import { ToastProvider } from '@/ui';
import { LessonContentEditor } from './LessonContentEditor';
import { OrgTrialEditor } from './OrgTrialEditor';
import {
  createFormTestApiClient,
  failFormRequest,
  ORG_FORM_FAILURE_MATRIX,
} from './orgFormFailures.testSupport';

const organizationId = 'c0ffee00-0000-4000-8000-000000000001';
const courseId = 'c0ffee00-0000-4000-8000-000000000002';
const specialty = {
  id: 'c0ffee00-0000-4000-8000-000000000003',
  code: '09.02.07',
  title: 'Информационные системы и программирование',
};

let lessons: OrgTrialLesson[];
let courseValues: Parameters<NonNullable<Parameters<typeof OrgTrialEditor>[0]['save']>>[0] | null;
let published: boolean;
let assignmentId: string;

function makeLesson(orderIndex: number): OrgTrialLesson {
  return {
    id: `c0ffee00-0000-4000-8000-00000000001${orderIndex + 1}`,
    title: 'Новый урок',
    type: 'THEORY',
    durationMinutes: 15,
    moduleOrder: 1,
    moduleTitle: 'Модуль 1',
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

function renderEditor(trial?: OrgTrial) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const save = vi.fn(async (values: NonNullable<typeof courseValues>) => {
    courseValues = values;
    return { id: courseId };
  });
  const changePublication = vi.fn(async (_id: string, next: boolean) => {
    published = next;
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <OrgTrialEditor
          orgId={organizationId}
          demo={false}
          trial={trial}
          close={() => undefined}
          save={save}
          changePublication={changePublication}
          canPublish
        />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { ...view, queryClient, save, changePublication };
}

describe('OrgTrialEditor assignment workflow', () => {
  beforeEach(() => {
    lessons = [];
    courseValues = null;
    published = false;
    assignmentId = 'c0ffee00-0000-4000-8000-000000000099';

    vi.spyOn(orgTrialsRepository, 'specialties').mockResolvedValue([specialty]);
    vi.spyOn(orgTrialsRepository, 'course').mockImplementation(async () => ({ lessons }));
    vi.spyOn(orgTrialsRepository, 'createLesson').mockImplementation(
      async (_orgId, _courseId, order) => {
        const lesson = makeLesson(order);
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
  });

  beforeEach(() => {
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
    vi.restoreAllMocks();
  });

  it('creates an offline GUAP trial, saves ordered lessons and a rubric, then restores and removes the assignment', async () => {
    const first = renderEditor();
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
      expect(first.save).toHaveBeenCalledWith(
        expect.objectContaining({
          deliveryFormat: 'OFFLINE',
          specialtyIds: [specialty.id],
        }),
        undefined,
      ),
    );
    await screen.findByRole('button', { name: 'Добавить урок' });

    fireEvent.click(screen.getByRole('button', { name: 'Добавить урок' }));
    const lessonEditor = await screen.findByRole('region', { name: 'Редактор урока Новый урок' });
    fireEvent.change(within(lessonEditor).getByLabelText('Название урока'), {
      target: { value: 'Сборка лабораторного стенда' },
    });
    fireEvent.change(within(lessonEditor).getByLabelText('Краткое описание урока'), {
      target: { value: 'Соберите схему по инструкции.' },
    });
    fireEvent.change(within(lessonEditor).getByLabelText('Полный текст урока'), {
      target: { value: '## Подготовка\nПроверьте питание перед запуском.' },
    });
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
    await screen.findByRole('heading', { name: 'Сборка лабораторного стенда' });
    expect(orgTrialsRepository.updateLesson).toHaveBeenCalledWith(
      organizationId,
      expect.any(String),
      expect.objectContaining({
        imageUrls: ['asset://lesson-file/c0ffee00-0000-4000-8000-000000000010'],
        attachments: [
          expect.objectContaining({
            fileId: 'c0ffee00-0000-4000-8000-000000000011',
            url: 'asset://lesson-file/c0ffee00-0000-4000-8000-000000000011',
          }),
        ],
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Добавить урок' }));
    const secondLessonEditor = await screen.findByRole('region', {
      name: 'Редактор урока Новый урок',
    });
    fireEvent.click(within(secondLessonEditor).getByRole('button', { name: 'Закрыть' }));
    const lessonList = within(screen.getByRole('region', { name: 'Уроки профпробы' }));
    const lessonRows = lessonList.getAllByRole('listitem');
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
        lessons.find((lesson) => lesson.title === 'Сборка лабораторного стенда')?.id,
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
    await waitFor(() =>
      expect(
        screen.queryByRole('region', { name: 'Редактор урока Сборка лабораторного стенда' }),
      ).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Опубликовать' }));
    await waitFor(() => expect(first.changePublication).toHaveBeenCalledWith(courseId, true));
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    await waitFor(() =>
      expect(first.save).toHaveBeenNthCalledWith(2, expect.any(Object), courseId),
    );

    first.unmount();
    const reopened = renderEditor(savedTrial());
    expect(await screen.findByLabelText('Формат')).toHaveValue('OFFLINE');
    expect(screen.getByRole('button', { name: /09\.02\.07/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await screen.findByRole('heading', { name: 'Сборка лабораторного стенда' });
    const reopenedLessonList = within(screen.getByRole('region', { name: 'Уроки профпробы' }));
    expect(reopenedLessonList.getAllByRole('heading', { level: 3 })[0]).toHaveTextContent(
      'Новый урок',
    );
    fireEvent.click(
      reopenedLessonList.getByRole('button', {
        name: 'Редактировать урок Сборка лабораторного стенда',
      }),
    );
    const reopenedEditor = await screen.findByRole('region', {
      name: 'Редактор урока Сборка лабораторного стенда',
    });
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
    expect(await within(reopenedEditor).findByAltText('Фото урока 1')).toBeVisible();
    expect(within(reopenedEditor).getByText('worksheet.pdf')).toBeVisible();

    fireEvent.click(within(reopenedEditor).getByRole('button', { name: 'Удалить задание' }));
    fireEvent.click(within(reopenedEditor).getByRole('button', { name: 'Сохранить урок' }));
    await waitFor(() =>
      expect(orgTrialsRepository.deleteAssignment).toHaveBeenCalledWith(
        organizationId,
        assignmentId,
      ),
    );
    reopened.unmount();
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
    const { save } = renderEditor();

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
      const { save } = renderEditor();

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
      save.mockImplementationOnce((values) =>
        client.request(`/org/${organizationId}/courses`, z.object({ id: z.string() }), {
          method: 'POST',
          body: values,
        }),
      );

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
