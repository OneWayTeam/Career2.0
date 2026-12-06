import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { useAuthStore } from '@/store/authStore';
import { ToastProvider } from '@/ui';
import { OrgGroupsStudentsPage } from './OrgGroupsStudentsPage';
import { OrgReviewDetailPage } from './OrgReviewDetailPage';
import { OrgReviewsPage } from './OrgReviewsPage';

const { transport } = vi.hoisted(() => ({ transport: vi.fn<typeof fetch>() }));
vi.mock('@/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/apiClient')>();
  return { ...actual, apiClient: actual.createApiClient('https://api.example/api/v1', transport) };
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

function reviewTransport() {
  const grade = vi.fn();
  transport.mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname;
    if (path === `${root}/submissions/${workId}/evaluate` && init?.method === 'POST') {
      grade(JSON.parse(String(init.body)));
      return reply({ id: workId });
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

test('куратор создаёт класс и редактирует заметку о школьнике', async () => {
  const create = vi.fn();
  const updateNote = vi.fn();
  const name = 'ГБОУ СОШ № 321 · 9А';
  let created = false;
  transport.mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname;
    if (path === `${root}/groups` && init?.method === 'POST') {
      create(JSON.parse(String(init.body)));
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
    return reply({ id: noteId, content: body.content });
  });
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
