import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { User } from '@career-nav/shared-types';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { useAuthStore } from '@/store/authStore';
import { useAppStore } from '@/store/appStore';
import { notificationsRepository } from '@/services/notificationsRepository';
import { AppRouter } from './AppRouter';

import { failFormRequest, ORG_FORM_FAILURE_MATRIX } from './orgFormFailures.testSupport';

const { transport } = vi.hoisted(() => ({
  transport: vi.fn<typeof fetch>(),
}));

vi.mock('@/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/apiClient')>();
  const { createFormTestApiClient } = await import('./orgFormFailures.testSupport');
  return {
    ...actual,
    apiClient: createFormTestApiClient(actual.createApiClient, transport),
  };
});

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const SPECIALTY_ID = '33333333-3333-4333-8333-333333333333';
const APPLICATION_ID = '44444444-4444-4444-8444-444444444444';
const TRIAL_WEB_ID = '55555555-5555-4555-8555-555555555555';
const TRIAL_NET_ID = '66666666-6666-4666-8666-666666666666';

const CURRENT_YEAR = new Date().getFullYear();
const SPECIALTY_TITLE = 'Информационные системы и программирование';

const authUser: User = {
  id: USER_ID,
  organizationId: ORG_ID,
  fullName: 'Елена Соколова',
  email: 'admissions@college.test',
  role: 'ORGANIZATION',
  orgSubRoles: ['ADMISSIONS_CAREER'],
  activeOrgSubRole: 'ADMISSIONS_CAREER',
  emailVerified: true,
  mfaEnabled: false,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-01-10T09:00:00.000Z',
};

interface PassingScoreFixture {
  year: number;
  baseGrade: 'GRADE_9';
  studyForm: 'FULL_TIME';
  fundingType: 'BUDGET' | 'PAID';
  passingScore: number;
  placesCount: number;
}

interface SpecialtyFixture {
  id: string;
  code: string;
  title: string;
  level: 'SPO';
  isActive: boolean;
  passingScores: PassingScoreFixture[];
}

interface ApplicationFixture {
  id: string;
  status: 'PENDING' | 'RECOMMENDED';
  fullName: string;
  gpa: number;
  certificateGpa: number;
  fundingType: 'PAID';
  reviewerComment: string | null;
  completedTrials: Array<{ id: string; title: string }>;
  specialty: {
    id: string;
    code: string;
    title: string;
  };
}

interface AnalyticsPeriodFixture {
  range: {
    from: string;
    to: string;
  };
  kpi: {
    totalStudents: number;
    completedStudents: number;
    selectedSpecialty: number;
    conversionPercent: number;
  };
  specialties: Array<{
    id: string;
    code: string;
    title: string;
    count: number;
  }>;
  trials: Array<{
    id: string;
    title: string;
    deliveryFormat: 'ONLINE' | 'OFFLINE';
    participants: number;
    completionPercent: number;
    averageScorePercent: number | null;
  }>;
}

type AnalyticsPeriod = 'MONTH' | 'QUARTER' | 'YEAR';

const ANALYTICS_FIXTURES: Record<AnalyticsPeriod, AnalyticsPeriodFixture> = {
  MONTH: {
    range: {
      from: '2026-11-07T00:00:00.000Z',
      to: '2026-12-07T23:59:59.999Z',
    },
    kpi: {
      totalStudents: 142,
      completedStudents: 89,
      selectedSpecialty: 54,
      conversionPercent: 38,
    },
    specialties: [
      {
        id: '77777777-7777-4777-8777-777777777701',
        code: '09.02.07',
        title: 'Информационные системы и программирование',
        count: 24,
      },
      {
        id: '77777777-7777-4777-8777-777777777702',
        code: '09.02.06',
        title: 'Сетевое и системное администрирование',
        count: 19,
      },
      {
        id: '77777777-7777-4777-8777-777777777703',
        code: '10.02.05',
        title: 'Обеспечение информационной безопасности',
        count: 15,
      },
      {
        id: '77777777-7777-4777-8777-777777777704',
        code: '15.02.10',
        title: 'Мехатроника и робототехника',
        count: 12,
      },
      {
        id: '77777777-7777-4777-8777-777777777705',
        code: '11.02.16',
        title: 'Монтаж электронных приборов',
        count: 9,
      },
      {
        id: '77777777-7777-4777-8777-777777777706',
        code: '27.02.07',
        title: 'Управление качеством продукции и систем',
        count: 6,
      },
    ],
    trials: [
      {
        id: TRIAL_WEB_ID,
        title: 'Разработка веб-интерфейсов',
        deliveryFormat: 'ONLINE',
        participants: 76,
        completionPercent: 84,
        averageScorePercent: 91,
      },
      {
        id: TRIAL_NET_ID,
        title: 'Монтаж локальных сетей',
        deliveryFormat: 'OFFLINE',
        participants: 43,
        completionPercent: 72,
        averageScorePercent: null,
      },
    ],
  },
  QUARTER: {
    range: {
      from: '2026-09-07T00:00:00.000Z',
      to: '2026-12-07T23:59:59.999Z',
    },
    kpi: {
      totalStudents: 385,
      completedStudents: 264,
      selectedSpecialty: 168,
      conversionPercent: 44,
    },
    specialties: [
      {
        id: '77777777-7777-4777-8777-777777777701',
        code: '09.02.07',
        title: 'Информационные системы и программирование',
        count: 68,
      },
      {
        id: '77777777-7777-4777-8777-777777777702',
        code: '09.02.06',
        title: 'Сетевое и системное администрирование',
        count: 53,
      },
      {
        id: '77777777-7777-4777-8777-777777777703',
        code: '10.02.05',
        title: 'Обеспечение информационной безопасности',
        count: 41,
      },
      {
        id: '77777777-7777-4777-8777-777777777704',
        code: '15.02.10',
        title: 'Мехатроника и робототехника',
        count: 34,
      },
      {
        id: '77777777-7777-4777-8777-777777777705',
        code: '11.02.16',
        title: 'Монтаж электронных приборов',
        count: 27,
      },
      {
        id: '77777777-7777-4777-8777-777777777706',
        code: '27.02.07',
        title: 'Управление качеством продукции и систем',
        count: 18,
      },
    ],
    trials: [
      {
        id: TRIAL_WEB_ID,
        title: 'Разработка веб-интерфейсов',
        deliveryFormat: 'ONLINE',
        participants: 210,
        completionPercent: 88,
        averageScorePercent: 93,
      },
      {
        id: TRIAL_NET_ID,
        title: 'Монтаж локальных сетей',
        deliveryFormat: 'OFFLINE',
        participants: 115,
        completionPercent: 79,
        averageScorePercent: 82,
      },
    ],
  },
  YEAR: {
    range: {
      from: '2026-09-01T00:00:00.000Z',
      to: '2026-12-07T23:59:59.999Z',
    },
    kpi: {
      totalStudents: 920,
      completedStudents: 645,
      selectedSpecialty: 412,
      conversionPercent: 45,
    },
    specialties: [
      {
        id: '77777777-7777-4777-8777-777777777701',
        code: '09.02.07',
        title: 'Информационные системы и программирование',
        count: 146,
      },
      {
        id: '77777777-7777-4777-8777-777777777702',
        code: '09.02.06',
        title: 'Сетевое и системное администрирование',
        count: 118,
      },
      {
        id: '77777777-7777-4777-8777-777777777703',
        code: '10.02.05',
        title: 'Обеспечение информационной безопасности',
        count: 95,
      },
      {
        id: '77777777-7777-4777-8777-777777777704',
        code: '15.02.10',
        title: 'Мехатроника и робототехника',
        count: 74,
      },
      {
        id: '77777777-7777-4777-8777-777777777705',
        code: '11.02.16',
        title: 'Монтаж электронных приборов',
        count: 58,
      },
      {
        id: '77777777-7777-4777-8777-777777777706',
        code: '27.02.07',
        title: 'Управление качеством продукции и систем',
        count: 39,
      },
    ],
    trials: [
      {
        id: TRIAL_WEB_ID,
        title: 'Разработка веб-интерфейсов',
        deliveryFormat: 'ONLINE',
        participants: 530,
        completionPercent: 90,
        averageScorePercent: 96,
      },
      {
        id: TRIAL_NET_ID,
        title: 'Монтаж локальных сетей',
        deliveryFormat: 'OFFLINE',
        participants: 295,
        completionPercent: 81,
        averageScorePercent: 86,
      },
    ],
  },
};

function jsonResponse<T>(data: T, status = 200): Response {
  return Response.json({ success: true, data }, { status });
}

function getRequestDetails(input: RequestInfo | URL, init?: RequestInit) {
  const url =
    typeof input === 'string' ? new URL(input) : input instanceof URL ? input : new URL(input.url);
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
  return { url, method, body };
}

function renderApp(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <ThemeProvider>
          <ToastProvider>
            <AppRouter />
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function assertAnalyticsView(fixture: AnalyticsPeriodFixture) {
  const kpiChecks: Array<[string, RegExp]> = [
    ['Школьники в профориентации', new RegExp(`^${fixture.kpi.totalStudents}$`)],
    ['Завершили профпробы', new RegExp(`^${fixture.kpi.completedStudents}$`)],
    ['Выбрали специальность СПО', new RegExp(`^${fixture.kpi.selectedSpecialty}$`)],
    ['Конверсия в заявку', new RegExp(`^${fixture.kpi.conversionPercent}(?:\\s*%)?$`)],
  ];

  for (const [label, valuePattern] of kpiChecks) {
    const labelNode = await screen.findByText(label);
    const dl = labelNode.closest('dl');
    expect(dl).not.toBeNull();
    expect(within(dl as HTMLElement).getByText(valuePattern)).toBeInTheDocument();
  }

  for (const specialty of fixture.specialties) {
    expect(await screen.findByText(new RegExp(specialty.title))).toBeInTheDocument();
    expect(await screen.findByText(String(specialty.count))).toBeInTheDocument();
  }

  for (const trial of fixture.trials) {
    const trialTitleNode = await screen.findByText(trial.title);
    const row = trialTitleNode.closest('tr');
    expect(row).not.toBeNull();
    const rowScope = within(row as HTMLElement);

    expect(
      rowScope.getByText(trial.deliveryFormat === 'ONLINE' ? 'Онлайн' : 'Офлайн'),
    ).toBeInTheDocument();
    expect(rowScope.getByText(String(trial.participants))).toBeInTheDocument();
    expect(
      rowScope.getByText(new RegExp(`^${trial.completionPercent}(?:\\s*%)?$`)),
    ).toBeInTheDocument();

    if (trial.averageScorePercent === null) {
      expect(rowScope.getByText(/^(?:—|–|-|н\/д|Нет данных)$/i)).toBeInTheDocument();
    } else {
      expect(
        rowScope.getByText(new RegExp(`^${trial.averageScorePercent}(?:\\s*%)?$`)),
      ).toBeInTheDocument();
    }
  }
}

function createAdmissionSpecialtyFixture(year: number): SpecialtyFixture {
  return {
    id: SPECIALTY_ID,
    code: '09.02.01',
    title: SPECIALTY_TITLE,
    level: 'SPO',
    isActive: true,
    passingScores: [
      {
        year,
        baseGrade: 'GRADE_9',
        studyForm: 'FULL_TIME',
        fundingType: 'BUDGET',
        passingScore: 4.5,
        placesCount: 10,
      },
      {
        year,
        baseGrade: 'GRADE_9',
        studyForm: 'FULL_TIME',
        fundingType: 'PAID',
        passingScore: 4.5,
        placesCount: 10,
      },
    ],
  };
}

describe('OrgAdmissionsAnalytics integration', () => {
  beforeEach(() => {
    Object.defineProperties(HTMLDialogElement.prototype, {
      showModal: {
        configurable: true,
        value(this: HTMLDialogElement) {
          this.setAttribute('open', '');
        },
      },
      close: {
        configurable: true,
        value(this: HTMLDialogElement) {
          this.removeAttribute('open');
        },
      },
    });
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => Object.assign(new EventTarget(), { matches: false })),
    );
    transport.mockReset();
    vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);
    useAuthStore.setState({
      user: authUser,
      activeOrgSubRole: 'ADMISSIONS_CAREER',
      status: 'authenticated',
      session: {
        user: authUser,
        source: 'api',
        organizationVerification: 'APPROVED',
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    useAuthStore.setState(useAuthStore.getInitialState());
    useAppStore.setState(useAppStore.getInitialState());
  });

  it.each(ORG_FORM_FAILURE_MATRIX)(
    'сохраняет введённые параметры в форме и показывает Toast-ошибку при %s',
    async (failure) => {
      const user = userEvent.setup();
      const patchAdmissionTracker = vi.fn();
      const latestYearWithData = CURRENT_YEAR - 1;
      const specialtyState = createAdmissionSpecialtyFixture(latestYearWithData);

      transport.mockImplementation(async (input, init) => {
        const { url, method, body } = getRequestDetails(input, init);

        if (method === 'GET' && url.pathname === '/api/v1/notifications/unread-count') {
          return jsonResponse({ count: 0 });
        }
        if (method === 'GET' && url.pathname === `/api/v1/org/${ORG_ID}/specialties`) {
          return jsonResponse([specialtyState]);
        }
        if (method === 'GET' && url.pathname === `/api/v1/org/${ORG_ID}/applications`) {
          return jsonResponse({ items: [], total: 0 });
        }
        if (
          method === 'PATCH' &&
          url.pathname === `/api/v1/org/${ORG_ID}/specialties/${SPECIALTY_ID}/admission`
        ) {
          patchAdmissionTracker({ pathname: url.pathname, body });
          return failFormRequest(failure, init?.signal);
        }

        throw new Error(`Unhandled request: ${method} ${url.pathname}${url.search}`);
      });

      renderApp('/org/admissions');

      const editButton = await screen.findByRole('button', {
        name: `Редактировать параметры приёма: ${SPECIALTY_TITLE}`,
      });
      await user.click(editButton);

      const dialog = await screen.findByRole('dialog', {
        name: 'Редактировать параметры приёма',
      });
      const dialogScope = within(dialog);

      const budgetGpaInput = dialogScope.getByRole('textbox', { name: 'Проходной балл на бюджет' });
      const paidGpaInput = dialogScope.getByRole('textbox', { name: 'Проходной балл на контракт' });
      const budgetSeatsInput = dialogScope.getByRole('textbox', { name: 'Бюджетных мест' });
      const paidSeatsInput = dialogScope.getByRole('textbox', { name: 'Платных мест' });
      const saveButton = dialogScope.getByRole('button', { name: 'Сохранить параметры' });

      await user.clear(budgetGpaInput);
      await user.type(budgetGpaInput, '4.65');
      await user.clear(paidGpaInput);
      await user.type(paidGpaInput, '3.95');
      await user.clear(budgetSeatsInput);
      await user.type(budgetSeatsInput, '15');
      await user.clear(paidSeatsInput);
      await user.type(paidSeatsInput, '25');
      await user.click(saveButton);

      await waitFor(() => {
        expect(patchAdmissionTracker).toHaveBeenCalledWith({
          pathname: `/api/v1/org/${ORG_ID}/specialties/${SPECIALTY_ID}/admission`,
          body: {
            year: latestYearWithData,
            baseGrade: 'GRADE_9',
            studyForm: 'FULL_TIME',
            cutoffBudgetGpa: 4.65,
            cutoffPaidGpa: 3.95,
            budgetSeats: 15,
            paidSeats: 25,
          },
        });
      });

      expect(
        await dialogScope.findByText('Не удалось сохранить параметры. Попробуйте ещё раз.'),
      ).toBeVisible();
      expect(dialog).toBeInTheDocument();
      expect(budgetGpaInput).toBeVisible();
      expect(budgetGpaInput).toHaveValue('4.65');
      expect(paidGpaInput).toBeVisible();
      expect(paidGpaInput).toHaveValue('3.95');
      expect(budgetSeatsInput).toBeVisible();
      expect(budgetSeatsInput).toHaveValue('15');
      expect(paidSeatsInput).toBeVisible();
      expect(paidSeatsInput).toHaveValue('25');

      const notificationsList = await screen.findByRole('list', { name: 'Уведомления' });
      const errorToast = within(notificationsList).getByRole('listitem');
      expect(errorToast).toHaveAttribute('data-tone', 'error');
      expect(errorToast).toHaveTextContent('Не удалось сохранить параметры поступления');
    },
  );

  it('валидирует проходные баллы и сохраняет нулевые места в параметрах приёма специальности', async () => {
    const user = userEvent.setup();
    const patchAdmissionTracker = vi.fn();
    const latestYearWithData = CURRENT_YEAR - 1;

    let specialtyState = createAdmissionSpecialtyFixture(latestYearWithData);

    transport.mockImplementation(async (input, init) => {
      const { url, method, body } = getRequestDetails(input, init);

      if (method === 'GET' && url.pathname === '/api/v1/notifications/unread-count') {
        return jsonResponse({ count: 0 });
      }
      if (method === 'GET' && url.pathname === `/api/v1/org/${ORG_ID}/specialties`) {
        return jsonResponse([specialtyState]);
      }
      if (method === 'GET' && url.pathname === `/api/v1/org/${ORG_ID}/applications`) {
        return jsonResponse({ items: [], total: 0 });
      }
      if (
        method === 'PATCH' &&
        url.pathname === `/api/v1/org/${ORG_ID}/specialties/${SPECIALTY_ID}/admission`
      ) {
        patchAdmissionTracker({ pathname: url.pathname, body });
        const payload = body as {
          year: number;
          baseGrade: 'GRADE_9';
          studyForm: 'FULL_TIME';
          cutoffBudgetGpa: number;
          cutoffPaidGpa: number;
          budgetSeats: number;
          paidSeats: number;
        };
        specialtyState = {
          ...specialtyState,
          passingScores: [
            {
              year: payload.year,
              baseGrade: payload.baseGrade,
              studyForm: payload.studyForm,
              fundingType: 'BUDGET',
              passingScore: payload.cutoffBudgetGpa,
              placesCount: payload.budgetSeats,
            },
            {
              year: payload.year,
              baseGrade: payload.baseGrade,
              studyForm: payload.studyForm,
              fundingType: 'PAID',
              passingScore: payload.cutoffPaidGpa,
              placesCount: payload.paidSeats,
            },
          ],
        };
        return jsonResponse(specialtyState);
      }

      throw new Error(`Unhandled request: ${method} ${url.pathname}${url.search}`);
    });

    renderApp('/org/admissions');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Поступление в колледж' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Аналитика профориентации школьников' }),
    ).not.toBeInTheDocument();

    expect(await screen.findByRole('combobox', { name: 'Год приёма' })).toHaveValue(
      String(latestYearWithData),
    );

    const editButton = await screen.findByRole('button', {
      name: `Редактировать параметры приёма: ${SPECIALTY_TITLE}`,
    });
    await user.click(editButton);

    const dialog = await screen.findByRole('dialog', {
      name: 'Редактировать параметры приёма',
    });
    const dialogScope = within(dialog);

    const budgetGpaInput = dialogScope.getByRole('textbox', { name: 'Проходной балл на бюджет' });
    const paidGpaInput = dialogScope.getByRole('textbox', { name: 'Проходной балл на контракт' });
    const budgetSeatsInput = dialogScope.getByRole('textbox', { name: 'Бюджетных мест' });
    const paidSeatsInput = dialogScope.getByRole('textbox', { name: 'Платных мест' });
    const saveButton = dialogScope.getByRole('button', { name: 'Сохранить параметры' });

    await user.clear(budgetGpaInput);
    await user.type(budgetGpaInput, '2.99');
    await user.clear(paidGpaInput);
    await user.type(paidGpaInput, '5.01');
    await user.click(saveButton);

    expect(budgetGpaInput).toHaveAttribute('aria-invalid', 'true');
    expect(paidGpaInput).toHaveAttribute('aria-invalid', 'true');
    expect(patchAdmissionTracker).not.toHaveBeenCalled();

    await user.clear(budgetGpaInput);
    await user.type(budgetGpaInput, '4.6');
    await user.clear(paidGpaInput);
    await user.type(paidGpaInput, '3.9');
    await user.clear(budgetSeatsInput);
    await user.type(budgetSeatsInput, '0');
    await user.clear(paidSeatsInput);
    await user.type(paidSeatsInput, '0');
    await user.click(saveButton);

    await waitFor(() => {
      expect(patchAdmissionTracker).toHaveBeenCalledWith({
        pathname: `/api/v1/org/${ORG_ID}/specialties/${SPECIALTY_ID}/admission`,
        body: {
          year: latestYearWithData,
          baseGrade: 'GRADE_9',
          studyForm: 'FULL_TIME',
          cutoffBudgetGpa: 4.6,
          cutoffPaidGpa: 3.9,
          budgetSeats: 0,
          paidSeats: 0,
        },
      });
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(await screen.findByText('Нет бюджета')).toBeInTheDocument();
    expect(await screen.findByText('Нет контракта')).toBeInTheDocument();
  });

  it('обновляет статус заявки абитуриента и отображает рекомендацию и комментарий без перезагрузки', async () => {
    const user = userEvent.setup();
    const patchApplicationTracker = vi.fn();
    const reviewComment = 'Высокий средний балл аттестата и успешное прохождение профпробы.';
    let shouldFailFirstPatch = true;

    let applicationsState: ApplicationFixture[] = [
      {
        id: APPLICATION_ID,
        status: 'PENDING',
        fullName: 'Анна Орлова',
        gpa: 4.5,
        certificateGpa: 4.5,
        fundingType: 'PAID',
        reviewerComment: null,
        completedTrials: [{ id: TRIAL_WEB_ID, title: 'Разработка веб-интерфейсов' }],
        specialty: {
          id: SPECIALTY_ID,
          code: '09.02.07',
          title: SPECIALTY_TITLE,
        },
      },
    ];

    transport.mockImplementation(async (input, init) => {
      const { url, method, body } = getRequestDetails(input, init);

      if (method === 'GET' && url.pathname === '/api/v1/notifications/unread-count') {
        return jsonResponse({ count: 0 });
      }
      if (method === 'GET' && url.pathname === `/api/v1/org/${ORG_ID}/specialties`) {
        return jsonResponse([
          {
            id: SPECIALTY_ID,
            code: '09.02.07',
            title: SPECIALTY_TITLE,
            level: 'SPO',
            isActive: true,
            passingScores: [
              {
                year: CURRENT_YEAR,
                baseGrade: 'GRADE_9',
                studyForm: 'FULL_TIME',
                fundingType: 'PAID',
                passingScore: 4.5,
                placesCount: 10,
              },
            ],
          },
        ]);
      }
      if (method === 'GET' && url.pathname === `/api/v1/org/${ORG_ID}/applications`) {
        return jsonResponse({
          items: applicationsState,
          total: applicationsState.length,
        });
      }
      if (
        method === 'PATCH' &&
        url.pathname === `/api/v1/org/${ORG_ID}/applications/${APPLICATION_ID}`
      ) {
        patchApplicationTracker({ pathname: url.pathname, body });
        if (shouldFailFirstPatch) {
          shouldFailFirstPatch = false;
          return Response.json(
            {
              success: false,
              error: { code: 'HTTP_403', message: 'Недостаточно прав' },
              message: 'Недостаточно прав',
            },
            { status: 403 },
          );
        }
        const payload = body as {
          expectedStatus: 'PENDING';
          status: 'RECOMMENDED';
          comment: string;
        };
        applicationsState = applicationsState.map((item) =>
          item.id === APPLICATION_ID
            ? {
                ...item,
                status: payload.status,
                reviewerComment: payload.comment,
              }
            : item,
        );
        return jsonResponse({
          id: APPLICATION_ID,
          status: payload.status,
          reviewerComment: payload.comment,
        });
      }

      throw new Error(`Unhandled request: ${method} ${url.pathname}${url.search}`);
    });

    renderApp('/org/admissions');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Поступление в колледж' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Заявки' }));

    const changeStatusButton = await screen.findByRole('button', {
      name: 'Изменить статус заявки: Анна Орлова',
    });
    await user.click(changeStatusButton);

    const dialog = await screen.findByRole('dialog', { name: 'Изменить статус заявки' });
    const dialogScope = within(dialog);

    const statusSelect = dialogScope.getByRole('combobox', { name: 'Статус заявки' });
    await user.selectOptions(statusSelect, 'RECOMMENDED');

    const commentInput = dialogScope.getByRole('textbox', {
      name: 'Комментарий для абитуриента',
    });
    await user.type(commentInput, reviewComment);

    await user.click(dialogScope.getByRole('button', { name: 'Сохранить статус' }));

    await waitFor(() => {
      expect(patchApplicationTracker).toHaveBeenCalledTimes(1);
    });

    const errorToastClose = await screen.findByRole('button', {
      name: 'Закрыть уведомление: Не удалось обновить статус заявки',
    });
    expect(errorToastClose).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Изменить статус заявки' })).toBeInTheDocument();
    expect(statusSelect).toHaveValue('RECOMMENDED');
    expect(commentInput).toHaveValue(reviewComment);

    await user.click(dialogScope.getByRole('button', { name: 'Сохранить статус' }));

    await waitFor(() => {
      expect(patchApplicationTracker).toHaveBeenCalledTimes(2);
      expect(patchApplicationTracker).toHaveBeenLastCalledWith({
        pathname: `/api/v1/org/${ORG_ID}/applications/${APPLICATION_ID}`,
        body: {
          expectedStatus: 'PENDING',
          status: 'RECOMMENDED',
          comment: reviewComment,
        },
      });
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(await screen.findByText('Рекомендована', { selector: 'span' })).toBeInTheDocument();
    expect(await screen.findByText(`Комментарий: ${reviewComment}`)).toBeInTheDocument();
  });

  it('отображает аналитику профориентации и обновляет данные при переключении периода', async () => {
    const user = userEvent.setup();
    const getAnalyticsTracker = vi.fn();

    transport.mockImplementation(async (input, init) => {
      const { url, method } = getRequestDetails(input, init);

      if (method === 'GET' && url.pathname === '/api/v1/notifications/unread-count') {
        return jsonResponse({ count: 0 });
      }
      if (method === 'GET' && url.pathname === `/api/v1/org/${ORG_ID}/analytics`) {
        const period = url.searchParams.get('period') as AnalyticsPeriod | null;
        if (period && period in ANALYTICS_FIXTURES) {
          getAnalyticsTracker({ pathname: url.pathname, period });
          return jsonResponse(ANALYTICS_FIXTURES[period]);
        }
      }

      throw new Error(`Unhandled request: ${method} ${url.pathname}${url.search}`);
    });

    renderApp('/org/analytics');

    expect(
      await screen.findByRole('heading', { name: 'Аналитика профориентации школьников' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Поступление в колледж' }),
    ).not.toBeInTheDocument();

    await waitFor(() => {
      expect(getAnalyticsTracker).toHaveBeenCalledWith({
        pathname: `/api/v1/org/${ORG_ID}/analytics`,
        period: 'MONTH',
      });
    });
    await assertAnalyticsView(ANALYTICS_FIXTURES.MONTH);

    await user.click(screen.getByRole('tab', { name: 'Квартал' }));
    await waitFor(() => {
      expect(getAnalyticsTracker).toHaveBeenCalledWith({
        pathname: `/api/v1/org/${ORG_ID}/analytics`,
        period: 'QUARTER',
      });
    });
    await assertAnalyticsView(ANALYTICS_FIXTURES.QUARTER);

    await user.click(screen.getByRole('tab', { name: 'Учебный год' }));
    await waitFor(() => {
      expect(getAnalyticsTracker).toHaveBeenCalledWith({
        pathname: `/api/v1/org/${ORG_ID}/analytics`,
        period: 'YEAR',
      });
    });
    await assertAnalyticsView(ANALYTICS_FIXTURES.YEAR);
  });
});
