import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { useAuthStore } from '@/store/authStore';
import { ToastProvider } from '@/ui';
import { OrgGroupsStudentsPage } from './OrgGroupsStudentsPage';
import { OrgReviewDetailPage } from './OrgReviewDetailPage';
import { OrgReviewsPage } from './OrgReviewsPage';

import { failFormRequest, ORG_FORM_FAILURE_MATRIX } from './orgFormFailures.testSupport';

const { transport } = vi.hoisted(() => ({ transport: vi.fn<typeof fetch>() }));
vi.mock('@/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/apiClient')>();
  const { createFormTestApiClient } = await import('./orgFormFailures.testSupport');
  return { ...actual, apiClient: createFormTestApiClient(actual.createApiClient, transport) };
});

const orgId = '12345678-1000-4000-8000-000000000001';
const workId = '12345678-1000-4000-8000-000000000002';
const courseId = '12345678-1000-4000-8000-000000000003';
const criterionId = '12345678-1000-4000-8000-000000000004';
const secondCriterionId = '12345678-1000-4000-8000-000000000008';
const studentId = '12345678-1000-4000-8000-000000000005';
const groupId = '12345678-1000-4000-8000-000000000006';
const noteId = '12345678-1000-4000-8000-000000000007';
const root = `/api/v1/org/${orgId}`;
const timestamp = '2026-12-01T10:00:00Z';
const course = { id: courseId, title: 'Монтаж электрической схемы' };

function reply(data: unknown) {
  return Response.json({ success: true, data });
}

type TransportOverride = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response> | Response;

function Path() {
  const { pathname } = useLocation();
  return <output aria-label="Текущий маршрут">{pathname}</output>;
}

function open(node: React.ReactNode, subRole: 'CURATOR' | 'TEACHER_REVIEWER') {
  const user: User = {
    id: 'test-user',
    organizationId: orgId,
    fullName: 'Сотрудник',
    email: 'staff@example.test',
    role: 'ORGANIZATION',
    orgSubRoles: [subRole],
    activeOrgSubRole: subRole,
    emailVerified: true,
    mfaEnabled: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  useAuthStore.setState({
    user,
    activeOrgSubRole: subRole,
    status: 'authenticated',
    session: { user, source: 'api', organizationVerification: 'APPROVED' },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/org/test']}>
        <ToastProvider>
          {node}
          <Path />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

afterEach(() => {
  cleanup();
  transport.mockReset();
  useAuthStore.setState(useAuthStore.getInitialState());
});

test('очередь отправляет фильтры статуса, профпробы и школьника и показывает апелляцию', async () => {
  const filtered = vi.fn();
  transport.mockImplementation(async (input) => {
    const url = new URL(String(input));
    expect(url.pathname).toBe(`${root}/reviews`);
    const status = url.searchParams.get('group');
    const chosenCourse = url.searchParams.get('courseId');
    const search = url.searchParams.get('search');
    filtered(status, chosenCourse, search);
    const isAppeal = status === 'appeals';
    const item = {
      id: workId,
      status: isAppeal ? 'MANUAL_PENDING' : 'SUBMITTED',
      isAppeal,
      submittedAt: timestamp,
      reviewedAt: null,
      totalScore: null,
      preliminaryAiScore: 4,
      student: {
        user: { fullName: isAppeal ? 'Анна Орлова' : 'Илья Серов', email: 'pupil@example.test' },
      },
      assignment: { id: criterionId, courseId, title: 'Сборка схемы', course },
    };
    return reply({
      items: [item],
      courses: [course],
      stats: { manualPending: 1, appeals: 1, checkedToday: 0 },
      total: 1,
    });
  });
  const user = open(<OrgReviewsPage />, 'TEACHER_REVIEWER');
  expect(await screen.findByText('Илья Серов')).toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: 'Апелляции' }));
  expect(await screen.findByText('Апелляция · приоритет')).toBeInTheDocument();
  expect(screen.queryByText('Илья Серов')).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Профпроба'), courseId);
  await screen.findByText('Анна Орлова');
  await user.type(screen.getByRole('searchbox', { name: 'Поиск ученика' }), 'Орлова');
  await waitFor(() => expect(filtered).toHaveBeenLastCalledWith('appeals', courseId, 'Орлова'));
  expect(await screen.findByRole('link', { name: 'Открыть работу: Анна Орлова' })).toHaveAttribute(
    'href',
    `/org/reviews/${workId}`,
  );
});

function reviewTransport(onEvaluate?: TransportOverride, onComment?: TransportOverride) {
  const grade = vi.fn();
  transport.mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname;
    if (path === `${root}/submissions/${workId}/evaluate` && init?.method === 'POST') {
      grade(JSON.parse(String(init.body)));
      if (onEvaluate) return onEvaluate(input, init);
      return reply({ id: workId });
    }
    if (onComment && init?.method === 'POST' && path.startsWith(`${root}/submissions/${workId}/`)) {
      return onComment(input, init);
    }
    expect(path).toBe(`${root}/submissions/${workId}`);
    return reply({
      status: 'AI_SCORED',
      textAnswer: 'Подключил датчик.',
      feedbackComment: null,
      appealReason: null,
      totalScore: '3',
      attachmentFileIds: [],
      assignment: {
        title: 'Сборка схемы',
        instructions: 'Подключите датчик.',
        maxScore: '10',
        passingScore: '6',
        rubrics: [
          {
            criteria: [
              {
                id: criterionId,
                title: 'Точность',
                description: 'Проверка соединений',
                maxScore: '8',
              },
              {
                id: secondCriterionId,
                title: 'Оформление',
                description: 'Подписи на схеме',
                maxScore: '2',
              },
            ],
          },
        ],
      },
      student: { user: { fullName: 'Анна Орлова', email: 'pupil@example.test' } },
      rubricScores: [
        { criterionId, scoredByType: 'AI', score: '3', comment: 'Проверьте контакты.' },
        { criterionId: secondCriterionId, scoredByType: 'AI', score: '1.25', comment: '' },
      ],
      messages: [],
    });
  });
  return grade;
}

test('изменение балла пересчитывает итог, принятие сохраняет критерий и возвращает к очереди', async () => {
  const grade = reviewTransport();
  const user = open(<OrgReviewDetailPage id={workId} />, 'TEACHER_REVIEWER');
  const score = await screen.findByRole('spinbutton', { name: 'Баллы: Точность' });
  expect(score).toHaveValue(3);
  expect(screen.getByText('Проверьте контакты.')).toBeInTheDocument();
  expect(screen.getByText(/Итог: 4,25 из 10/)).toBeInTheDocument();
  await user.clear(score);
  await user.type(score, '7.5');
  expect(screen.getByText(/Итог: 8,75 из 10.*Проходной балл: 6/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Принять работу' }));
  await waitFor(() =>
    expect(grade).toHaveBeenCalledExactlyOnceWith({
      decision: 'ACCEPTED',
      feedbackComment: '',
      rubricScores: [
        { criterionId, score: 7.5, comment: '' },
        { criterionId: secondCriterionId, score: 1.25, comment: '' },
      ],
    }),
  );
  expect(
    await screen.findByRole('button', { name: 'Закрыть уведомление: Решение сохранено' }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText('Текущий маршрут')).toHaveTextContent('/org/reviews');
});

test('возврат на доработку требует комментария', async () => {
  const grade = reviewTransport();
  const user = open(<OrgReviewDetailPage id={workId} />, 'TEACHER_REVIEWER');
  const revise = await screen.findByRole('button', { name: 'Вернуть на доработку' });
  await user.click(revise);
  expect(screen.getByText('Укажите причину возврата на доработку.')).toHaveAttribute(
    'role',
    'alert',
  );
  expect(grade).not.toHaveBeenCalled();
  await user.type(screen.getByRole('textbox', { name: 'Общий комментарий' }), 'Проверьте схему');
  await user.click(revise);
  await waitFor(() =>
    expect(grade).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        decision: 'REVISION_REQUIRED',
        feedbackComment: 'Проверьте схему',
      }),
    ),
  );
});

function groupsTransport(options?: {
  initialGroup?: boolean;
  onCreateGroup?: TransportOverride;
  onUpdateNote?: TransportOverride;
}) {
  const create = vi.fn();
  const updateNote = vi.fn();
  const name = 'ГБОУ СОШ № 321 · 9А';
  let created = options?.initialGroup ?? false;
  transport.mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname;
    if (path === `${root}/groups` && init?.method === 'POST') {
      create(JSON.parse(String(init.body)));
      if (options?.onCreateGroup) return options.onCreateGroup(input, init);
      created = true;
      return reply({ id: groupId, name });
    }
    if (path === `${root}/groups`) return reply(created ? [{ id: groupId, name }] : []);
    if (path === `${root}/groups/${groupId}/students`)
      return reply({
        students: [
          {
            studentId,
            fullName: 'Анна Орлова',
            email: 'pupil@example.test',
            educationStage: 'SCHOOL_9',
            trials: [
              { ...course, status: 'COMPLETED' },
              { id: workId, title: 'Программирование датчиков', status: 'IN_PROGRESS' },
            ],
            specialties: [{ id: courseId, title: 'Автоматизация технологических процессов' }],
            lastActivityAt: timestamp,
            curatorNote: { id: noteId, content: 'Обсудить профпробу' },
          },
        ],
      });
    expect(path).toBe(`${root}/students/${studentId}/note`);
    expect(init?.method).toBe('PATCH');
    const body = JSON.parse(String(init?.body));
    updateNote(body);
    if (options?.onUpdateNote) return options.onUpdateNote(input, init);
    return reply({ id: noteId, content: body.content });
  });
  return { create, updateNote };
}

test('куратор создаёт класс и редактирует заметку о школьнике', async () => {
  const { create, updateNote } = groupsTransport();
  const name = 'ГБОУ СОШ № 321 · 9А';
  const user = open(<OrgGroupsStudentsPage />, 'CURATOR');
  await user.click(await screen.findByRole('button', { name: 'Создать класс' }));
  await user.type(screen.getByRole('textbox', { name: 'Название класса' }), name);
  await user.click(screen.getByRole('button', { name: 'Сохранить класс' }));
  expect(await screen.findByRole('heading', { name: 'Анна Орлова' })).toBeInTheDocument();
  expect(create).toHaveBeenCalledExactlyOnceWith({ name });
  expect(screen.getByText('Пройдена')).toBeInTheDocument();
  expect(screen.getByText('В процессе')).toBeInTheDocument();
  expect(screen.getByText('Автоматизация технологических процессов')).toBeInTheDocument();
  expect(screen.getByText(/Последняя активность:/)).not.toHaveTextContent('нет данных');
  expect(screen.queryByText(/готовност/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  const note = screen.getByRole('textbox', { name: 'Заметка куратора' });
  expect(note).toHaveValue('Обсудить профпробу');
  await user.clear(note);
  await user.type(note, 'Пригласить на следующую профпробу');
  await user.click(screen.getByRole('button', { name: 'Сохранить заметку' }));
  expect(
    await screen.findByRole('button', { name: 'Закрыть уведомление: Заметка сохранена' }),
  ).toBeInTheDocument();
  expect(updateNote).toHaveBeenCalledExactlyOnceWith({
    groupId,
    noteId,
    content: 'Пригласить на следующую профпробу',
  });
});

test('форма ReviewComment блокирует пустую отправку, сохраняет черновик при 500 и показывает тост ошибки', async () => {
  const commentRequest = vi.fn();
  const draft = 'Проверь полярность подключения датчика.';
  reviewTransport(undefined, (_input, init) => {
    commentRequest(JSON.parse(String(init?.body)));
    return failFormRequest(500, init?.signal);
  });

  const user = open(<OrgReviewDetailPage id={workId} />, 'TEACHER_REVIEWER');

  const commentInput = await screen.findByRole('textbox', { name: 'Сообщение школьнику' });
  const submitButton = screen.getByRole('button', { name: 'Отправить сообщение' });
  expect(submitButton).toBeDisabled();

  await user.type(commentInput, '   ');
  expect(submitButton).toBeDisabled();
  expect(commentRequest).not.toHaveBeenCalled();

  await user.clear(commentInput);
  await user.type(commentInput, draft);
  expect(submitButton).toBeEnabled();

  await user.click(submitButton);

  await waitFor(() => expect(commentRequest).toHaveBeenCalledTimes(1));
  expect(commentInput).toHaveValue(draft);
  expect(
    await screen.findByRole('button', {
      name: 'Закрыть уведомление: Не удалось отправить сообщение',
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Не удалось отправить сообщение.', { selector: 'p[role=alert]' }),
  ).toBeVisible();
});

test.each(ORG_FORM_FAILURE_MATRIX)(
  'проверка работы при %s сохраняет черновики в textarea и показывает тост ошибки',
  async (failure) => {
    const grade = reviewTransport((_input, init) => failFormRequest(failure, init?.signal));
    const user = open(<OrgReviewDetailPage id={workId} />, 'TEACHER_REVIEWER');
    const score = await screen.findByRole('spinbutton', { name: 'Баллы: Точность' });
    const [rubricComment] = screen.getAllByRole('textbox', { name: 'Комментарий к критерию' });
    if (!rubricComment) throw new Error('Комментарий к критерию отсутствует');
    const feedback = screen.getByRole('textbox', { name: 'Общий комментарий' });
    const draftRubricComment = 'Проверить контакт на клемме B';
    const draftFeedback = 'Нужно уточнить схему подключения';

    await user.clear(score);
    await user.type(score, '7.5');
    await user.type(rubricComment, draftRubricComment);
    await user.type(feedback, draftFeedback);
    await user.click(screen.getByRole('button', { name: 'Принять работу' }));

    await waitFor(() => expect(grade).toHaveBeenCalledTimes(1));
    const toastList = await screen.findByRole('list', { name: 'Уведомления' });
    expect(
      within(toastList).getByRole('button', {
        name: 'Закрыть уведомление: Не удалось сохранить решение',
      }),
    ).toBeInTheDocument();
    expect(score).toHaveValue(7.5);
    expect(rubricComment).toHaveValue(draftRubricComment);
    expect(feedback).toHaveValue(draftFeedback);
    expect(screen.getByLabelText('Текущий маршрут')).toHaveTextContent('/org/test');
  },
);

test.each(ORG_FORM_FAILURE_MATRIX)(
  'редактор класса при %s сохраняет черновик и показывает тост ошибки',
  async (failure) => {
    const { create } = groupsTransport({
      onCreateGroup: (_input, init) => failFormRequest(failure, init?.signal),
    });
    const user = open(<OrgGroupsStudentsPage />, 'CURATOR');
    const draftGroupName = 'ГБОУ СОШ № 321 · 10Б';
    await user.click(await screen.findByRole('button', { name: 'Создать класс' }));
    const groupInput = screen.getByRole('textbox', { name: 'Название класса' });
    await user.type(groupInput, draftGroupName);
    await user.click(screen.getByRole('button', { name: 'Сохранить класс' }));

    await waitFor(() => expect(create).toHaveBeenCalledExactlyOnceWith({ name: draftGroupName }));
    const toastList = await screen.findByRole('list', { name: 'Уведомления' });
    expect(
      within(toastList).getByRole('button', { name: /^Закрыть уведомление:/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Название класса' })).toHaveValue(draftGroupName);
  },
);

test.each(ORG_FORM_FAILURE_MATRIX)(
  'заметка куратора при %s сохраняет черновик и показывает тост ошибки',
  async (failure) => {
    const { updateNote } = groupsTransport({
      initialGroup: true,
      onUpdateNote: (_input, init) => failFormRequest(failure, init?.signal),
    });
    const user = open(<OrgGroupsStudentsPage />, 'CURATOR');
    const note = await screen.findByRole('textbox', { name: 'Заметка куратора' });
    const draftNote = 'Связаться с родителями по итогам профпробы';
    await user.clear(note);
    await user.type(note, draftNote);
    await user.click(screen.getByRole('button', { name: 'Сохранить заметку' }));

    await waitFor(() =>
      expect(updateNote).toHaveBeenCalledExactlyOnceWith({
        groupId,
        noteId,
        content: draftNote,
      }),
    );
    expect(
      await screen.findByText('Не удалось сохранить заметку. Попробуйте ещё раз.'),
    ).toBeVisible();
    const toastList = await screen.findByRole('list', { name: 'Уведомления' });
    expect(
      within(toastList).getByRole('button', { name: /^Закрыть уведомление:/ }),
    ).toBeInTheDocument();
    expect(note).toHaveValue(draftNote);
  },
);

test('локальная валидация отклоняет балл выше критерия без отправки запроса', async () => {
  const grade = reviewTransport();
  const user = open(<OrgReviewDetailPage id={workId} />, 'TEACHER_REVIEWER');
  const score = await screen.findByRole('spinbutton', { name: 'Баллы: Точность' });
  await user.clear(score);
  await user.type(score, '9');
  await user.click(screen.getByRole('button', { name: 'Принять работу' }));

  expect(
    screen.getByText(
      'Заполните баллы в пределах максимума. Можно указать до двух знаков после запятой.',
    ),
  ).toHaveAttribute('role', 'alert');
  expect(grade).not.toHaveBeenCalled();
  expect(score).toHaveValue(9);
});

test('локальная валидация отклоняет пустое название класса без отправки запроса', async () => {
  const { create } = groupsTransport();
  const user = open(<OrgGroupsStudentsPage />, 'CURATOR');
  await user.click(await screen.findByRole('button', { name: 'Создать класс' }));
  const groupInput = screen.getByRole('textbox', { name: 'Название класса' });
  await user.type(groupInput, '   ');
  await user.click(screen.getByRole('button', { name: 'Сохранить класс' }));

  expect(create).not.toHaveBeenCalled();
  expect(groupInput).toHaveValue('   ');
});
