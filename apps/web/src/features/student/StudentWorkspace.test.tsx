import { calculateCollegeAdmissionChance } from '@career-nav/domain';
import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
import {
  notificationsRepository,
  resetMockNotificationsState,
} from '@/services/notificationsRepository';
import { studentDashboardExtras } from '@/services/studentDashboardExtras';
import {
  calculateReadiness,
  DEMO_ACCESS_CODE,
  parseStrictCertificateGpa,
  resetMockStudentState,
  studentRepository,
} from '@/services/studentRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { AchievementsPage, filterAchievements } from './AchievementsPage';
import { MorePage } from './MorePage';
import { ProfilePage } from './ProfilePage';
import {
  ADMISSION_DEADLINES,
  computeRoadmapFrontier,
  isAdmissionDeadlineActive,
  StudentDashboardPage,
} from './StudentDashboardPage';
import { StudentLayout } from './StudentLayout';

vi.mock('@/config/env', () => ({
  env: {
    apiUrl: 'https://api.example/api/v1',
    dataSource: 'mock',
    appName: 'Карьерный навигатор ГУАП',
  },
}));

const INITIAL_AUTH_STATE = useAuthStore.getState();

function installNativeDialogMethods() {
  const panel = HTMLDialogElement.prototype;
  const show = Object.getOwnPropertyDescriptor(panel, 'showModal');
  const close = Object.getOwnPropertyDescriptor(panel, 'close');
  Object.defineProperties(panel, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  return () => {
    cleanup();
    if (show) Object.defineProperty(panel, 'showModal', show);
    else Reflect.deleteProperty(panel, 'showModal');
    if (close) Object.defineProperty(panel, 'close', close);
    else Reflect.deleteProperty(panel, 'close');
  };
}

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
}

function authenticateStudent(source: 'api' | 'mock' = 'mock', overrides: Partial<User> = {}) {
  const user: User = {
    id: 'student-user-1',
    role: 'STUDENT',
    fullName: 'Артём Соколов',
    email: 'artem.sokolov@guap.ru',
    phone: '+7 (921) 555-26-09',
    orgSubRoles: [],
    emailVerified: true,
    mfaEnabled: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
  useAuthStore.setState({
    user,
    activeOrgSubRole: undefined,
    session: { user, source, onboardingCompleted: true },
    status: 'authenticated',
    isBusy: false,
  });
  return user;
}

function CurrentPath() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="Текущий URL">{pathname + search + hash}</output>;
}

function renderWithProviders(
  ui: ReactNode,
  { initialEntries = ['/student'] }: { initialEntries?: string[] } = {},
) {
  const testQueryClient = createTestQueryClient();
  return {
    testQueryClient,
    ...render(
      <QueryClientProvider client={testQueryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <ThemeProvider>
            <ToastProvider>
              {ui}
              <CurrentPath />
            </ToastProvider>
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  resetMockStudentState();
  resetMockNotificationsState();
  authenticateStudent('mock');
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  useAuthStore.setState(INITIAL_AUTH_STATE);
  useAppStore.setState(useAppStore.getInitialState());
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Subgroup 1.1: Student helpers', () => {
  it('calculates certificate GPA readiness and validates 3.00–5.00 range', () => {
    expect(calculateReadiness(4.65, 4.68)).toBe(99);
    expect(calculateReadiness(4.9, 4.68)).toBe(100);
    expect(calculateReadiness(4.5, 0)).toBe(0);

    expect(parseStrictCertificateGpa('4,82')).toBe(4.82);
    expect(parseStrictCertificateGpa('4.75')).toBe(4.75);
    expect(parseStrictCertificateGpa('5.50')).toBeNull();
    expect(parseStrictCertificateGpa('2.95')).toBeNull();
    expect(parseStrictCertificateGpa('abc')).toBeNull();
  });

  it('filters achievements by status cleanly', () => {
    const sample = [
      {
        id: '1',
        type: 'ROADMAP_BADGE' as const,
        title: 'A',
        subtitle: '',
        issuedBy: 'ГУАП',
        xpBonus: 100,
        progressPercent: 100,
        earnedAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: '2',
        type: 'DIAGNOSTIC_MILESTONE' as const,
        title: 'B',
        subtitle: '',
        issuedBy: 'ГУАП',
        xpBonus: 50,
        progressPercent: 45,
        earnedAt: null,
      },
    ];
    expect(filterAchievements(sample, 'all')).toHaveLength(2);
    expect(filterAchievements(sample, 'unlocked').map((i) => i.id)).toEqual(['1']);
    expect(filterAchievements(sample, 'progress').map((i) => i.id)).toEqual(['2']);
  });
});

describe('Task 1.1.1: StudentLayout & StudentDashboardPage', () => {
  it('renders StudentLayout 5 main nav items, live unread badge, offline banner, and avatar menu', async () => {
    const user = userEvent.setup();
    useAppStore.setState({
      unreadNotificationsCount: 4,
      hasSyncedUnreadCount: true,
      isOffline: true,
    });

    renderWithProviders(
      <StudentLayout>
        <StudentDashboardPage />
      </StudentLayout>,
      { initialEntries: ['/student'] },
    );

    const nav = screen.getByRole('navigation', { name: 'Основная навигация' });
    const navLinks = within(nav).getAllByRole('link');
    expect(navLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/student',
      '/student/learning',
      '/student/admission',
      '/student/navi',
      '/student/more',
    ]);
    expect(within(nav).getByText('Главная')).toBeVisible();
    expect(within(nav).getByText('Обучение')).toBeVisible();
    expect(within(nav).getByText('Поступление')).toBeVisible();
    expect(within(nav).getByText('Нави')).toBeVisible();
    expect(within(nav).getByText('Сервисы')).toBeVisible();

    expect(screen.getByRole('link', { name: 'Центр уведомлений (4)' })).toBeVisible();
    expect(
      screen.getByText('Нет подключения к сети. Показаны сохранённые данные кабинета'),
    ).toBeVisible();

    const accountBtn = screen.getByRole('button', { name: /Меню аккаунта: Артём Соколов/ });
    expect(accountBtn.querySelector('img[src*="student-avatar"]')).toBeNull();
    expect(accountBtn).toHaveTextContent('АС');

    await user.click(accountBtn);
    const menu = screen.getByRole('menu', { name: 'Меню аккаунта' });
    for (const label of ['Светлая', 'Тёмная', 'Системная']) {
      const themeBtn = within(menu).getByRole('button', { name: label });
      expect(themeBtn).toBeVisible();
      expect(themeBtn).toHaveAttribute('aria-pressed');
    }
    expect(within(menu).getByRole('menuitem', { name: 'Профиль' })).toHaveAttribute(
      'href',
      '/student/profile',
    );
    expect(within(menu).getByRole('menuitem', { name: 'Настройки' })).toHaveAttribute(
      'href',
      '/student/settings',
    );
    expect(within(menu).getByRole('menuitem', { name: 'Выйти' })).toBeVisible();
  });

  it('renders redesigned hero trajectory stage, SPO Navi prompts, aria-describedby tooltips, achievements medallions, and non-negative deadlines', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T12:00:00+03:00'));
    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), {
        matches: query.includes('prefers-reduced-motion: reduce'),
      }),
    );
    const user = userEvent.setup();

    renderWithProviders(<StudentDashboardPage />);

    expect(
      await screen.findByRole('heading', { name: 'Информационные системы и программирование' }),
    ).toBeVisible();
    expect(screen.getByText('Целевая траектория СПО')).toBeVisible();
    expect(screen.getByText('Колледж (ФПТИ) СПО ГУАП')).toBeVisible();
    expect(screen.queryByText(/4\.50/)).not.toBeInTheDocument();

    // Hero primary & secondary CTA links
    expect(screen.getByRole('link', { name: 'Маршрут траектории' })).toHaveAttribute(
      'href',
      '/student/roadmap',
    );
    expect(screen.getByRole('link', { name: 'Сравнить направления' })).toHaveAttribute(
      'href',
      '/student/specialties',
    );

    // Animated hero readiness trajectory stage KPI readout (without manual replay button)
    expect(screen.getByTestId('trajectory-readiness-value')).toHaveTextContent('99%');
    expect(screen.queryByTestId('trajectory-replay-btn')).not.toBeInTheDocument();

    // ИИ Нави dark banner prompt links (strictly GUAP SPO domain)
    const afterSpoPrompt = screen.getByRole('link', { name: 'Куда пойти после СПО?' });
    expect(afterSpoPrompt).toHaveAttribute(
      'href',
      `/student/navi?prompt=${encodeURIComponent('Куда пойти после СПО?')}`,
    );
    const budgetPrompt = screen.getByRole('link', { name: 'Оценить шансы на бюджет' });
    expect(budgetPrompt).toHaveAttribute(
      'href',
      `/student/navi?prompt=${encodeURIComponent('Оценить шансы на бюджет')}`,
    );

    // Horizontal roadmap stepper milestones (plain rail, zero SVG arrowhead) with tooltip wiring
    const roadmapBar = screen.getByTestId('roadmap-horizontal-bar');
    expect(roadmapBar.querySelector('svg')).toBeNull();
    const milestones = screen.getAllByTestId('roadmap-bar-milestone');
    expect(milestones).toHaveLength(6);
    for (const milestone of milestones) {
      const describedBy = milestone.getAttribute('aria-describedby');
      expect(describedBy).toBeTruthy();
      const tooltip = document.getElementById(describedBy!);
      expect(tooltip).not.toBeNull();
      expect(tooltip).toHaveAttribute('role', 'tooltip');
    }
    expect(screen.getByText('6 контрольных точек')).toBeVisible();

    // Compact row cards all expose semantic level-2 headings
    for (const heading of [
      'Калькулятор аттестата',
      'Специальности СПО',
      'Профпробы',
      'Диагностика',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: heading })).toBeVisible();
    }
    expect(screen.getByRole('link', { name: /Специальности СПО/ })).toHaveAttribute(
      'href',
      '/student/specialties',
    );
    expect(screen.getByRole('link', { name: /Профпробы/ })).toHaveAttribute(
      'href',
      '/student/trials',
    );
    expect(screen.getByRole('link', { name: /Диагностика/ })).toHaveAttribute(
      'href',
      '/student/diagnostics',
    );
    expect(screen.getByTestId('diagnostic-mini-radar')).toHaveAttribute('data-state', 'pending');
    expect(screen.queryByTestId('diagnostic-radar-polygon')).not.toBeInTheDocument();
    expect(screen.getByText('Диагностика пройдена')).toBeVisible();
    expect(screen.queryByText(/^Курсы$/i)).not.toBeInTheDocument();

    // Educational progress panel, flat next step row & achievements medallion row
    const progressHeading = screen.getByRole('heading', { name: 'Образовательный прогресс' });
    expect(progressHeading).toBeVisible();
    const progressScope = within(progressHeading.closest('section')!);
    const nextStepLink = progressScope.getByRole('link', {
      name: /Следующий шаг.*Пройти онлайн-профпробу по программированию/,
    });
    expect(nextStepLink).toBeVisible();
    expect(nextStepLink).toHaveAttribute('href', '/student/trials');
    expect(progressScope.getByText('420 XP')).toBeVisible();
    expect(progressScope.getByText('2 из 6')).toBeVisible();

    const achievementsRow = screen.getByTestId('dashboard-achievements-row');
    expect(within(achievementsRow).getAllByRole('img')).toHaveLength(5);
    expect(within(achievementsRow).getByTitle('Старт траектории ГУАП')).toHaveClass(
      'sd-medallion--unlocked',
    );
    expect(within(achievementsRow).getByTitle('Исследователь инженерных треков')).not.toHaveClass(
      'sd-medallion--unlocked',
    );

    // GUAP 2026 College admission deadlines timeline & exported shape (inactive outside campaign)
    expect(ADMISSION_DEADLINES).toHaveLength(3);
    for (const item of ADMISSION_DEADLINES) {
      expect(item.id).toBeTruthy();
      expect(item.dateLabel).toBeTruthy();
      expect(item.hint).toBeTruthy();
      expect(item.href).toMatch(/^\/student\//);
    }
    expect(screen.getByRole('heading', { name: 'Сроки приёма · Колледж ГУАП' })).toBeVisible();
    expect(screen.getByText('Приём документов в Колледж ГУАП (бюджет)')).toBeVisible();
    expect(screen.queryByText('Активно')).not.toBeInTheDocument();
    expect(screen.getByText('Подача оригинала аттестата на зачисление')).toBeVisible();
    expect(screen.getByText('Приказ о зачислении в Колледж ГУАП')).toBeVisible();

    const noticeText = screen.getByTestId('deadlines-notice').textContent ?? '';
    expect(noticeText).not.toMatch(/[-−]\s*\d+/);

    // Strict check: zero words стажировк* or ваканси* or ЕГЭ on the dashboard
    const pageText = document.body.textContent ?? '';
    expect(pageText).not.toMatch(/стажировк|ваканси|егэ/i);

    // Navigating via the flat "Следующий шаг" row reaches the active step route
    await user.click(nextStepLink);
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/student/trials');
  });

  it('activates admission deadline badge strictly inside its real date window', async () => {
    const docsDeadline = ADMISSION_DEADLINES[0]!;
    expect(isAdmissionDeadlineActive(docsDeadline, new Date('2026-05-01T12:00:00+03:00'))).toBe(
      false,
    );
    expect(isAdmissionDeadlineActive(docsDeadline, new Date('2026-07-10T12:00:00+03:00'))).toBe(
      true,
    );
    expect(isAdmissionDeadlineActive(docsDeadline, new Date('2026-12-10T12:00:00+03:00'))).toBe(
      false,
    );

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-07-10T12:00:00+03:00'));
    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), {
        matches: query.includes('prefers-reduced-motion: reduce'),
      }),
    );

    renderWithProviders(<StudentDashboardPage />);
    expect(
      await screen.findByRole('heading', { name: 'Сроки приёма · Колледж ГУАП' }),
    ).toBeVisible();
    expect(screen.getByText('Активно')).toBeVisible();
    expect(screen.getByTestId('deadlines-notice')).toHaveTextContent(
      /До окончания приёма оригиналов: \d+ д/,
    );
  });

  it('renders neutral pending diagnostic radar and contiguous roadmap frontier for out-of-order completion', async () => {
    const frontier = computeRoadmapFrontier(
      [
        { id: 's1', status: 'COMPLETED' },
        { id: 's2', status: 'COMPLETED' },
        { id: 's3', status: 'ACTIVE' },
        { id: 's4', status: 'COMPLETED' },
        { id: 's5', status: 'LOCKED' },
      ],
      's3',
    );
    expect(frontier).toEqual({ solidRatio: 0.5, frontierIndex: 2 });

    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), {
        matches: query.includes('prefers-reduced-motion: reduce'),
      }),
    );
    const baseRoadmap = await studentRepository.getRoadmap();
    vi.spyOn(studentRepository, 'getRoadmap').mockResolvedValueOnce({
      ...baseRoadmap,
      steps: baseRoadmap.steps.map((step) => {
        if (step.id === 'step-diagnostic') return { ...step, status: 'ACTIVE' as const };
        if (step.id === 'step-specialties') return { ...step, status: 'COMPLETED' as const };
        return step;
      }),
    });

    renderWithProviders(<StudentDashboardPage />);
    expect(await screen.findByRole('heading', { level: 2, name: 'Диагностика' })).toBeVisible();
    expect(screen.getByTestId('diagnostic-mini-radar')).toHaveAttribute('data-state', 'pending');
    expect(screen.queryByTestId('diagnostic-radar-polygon')).not.toBeInTheDocument();
    expect(screen.getByText('Пройти тест склонностей')).toBeVisible();

    const milestones = screen.getAllByTestId('roadmap-bar-milestone');
    expect(milestones[3]).toHaveAttribute('data-out-of-order', 'true');
  });

  it('highlights strictly one active milestone and one active progress segment when multiple steps are ACTIVE', async () => {
    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), {
        matches: query.includes('prefers-reduced-motion: reduce'),
      }),
    );
    const baseRoadmap = await studentRepository.getRoadmap();
    vi.spyOn(studentRepository, 'getRoadmap').mockResolvedValueOnce({
      ...baseRoadmap,
      steps: baseRoadmap.steps.map((step) => {
        if (step.id === 'step-trial' || step.id === 'step-specialties') {
          return { ...step, status: 'ACTIVE' as const };
        }
        return step;
      }),
    });

    renderWithProviders(<StudentDashboardPage />);
    const roadmapBar = await screen.findByTestId('roadmap-horizontal-bar');
    const activeMilestones = roadmapBar.querySelectorAll('.sd-roadmap-node--active');
    expect(activeMilestones).toHaveLength(1);
    const milestones = within(roadmapBar).getAllByTestId('roadmap-bar-milestone');
    expect(milestones[2]).toHaveAttribute('data-active', 'true');
    expect(milestones[2]).toHaveAttribute('aria-label', expect.stringContaining('Текущий этап'));
    expect(milestones[3]).not.toHaveAttribute('data-active');
    expect(milestones[3]).toHaveAttribute('aria-label', expect.stringContaining('Впереди'));

    const progressBar = screen.getByRole('progressbar', { name: 'Прогресс этапов маршрута' });
    expect(progressBar.querySelectorAll('.sd-segment--active')).toHaveLength(1);
    const segments = within(progressBar).getAllByTestId('progress-bar-segment');
    expect(segments[2]).toHaveAttribute('data-active', 'true');
    expect(segments[3]).not.toHaveAttribute('data-active');
  });

  it('updates mini-GPA calculator preview and budget chance without calling API mutations', async () => {
    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), {
        matches: query.includes('prefers-reduced-motion: reduce'),
      }),
    );
    const user = userEvent.setup();
    const updateProfileSpy = vi.spyOn(studentRepository, 'updateProfile');
    const requestSpy = vi.spyOn(apiClient, 'request');

    renderWithProviders(<StudentDashboardPage />);

    const gpaValue = await screen.findByTestId('mini-calc-gpa');
    const chanceValue = screen.getByTestId('mini-calc-chance');
    expect(chanceValue).toHaveAttribute('aria-live', 'polite');
    const gpaInput = screen.getByRole('textbox', {
      name: 'Средний балл аттестата для предпросмотра',
    });
    expect(gpaInput).toHaveAttribute('name', 'preview-gpa');
    expect(gpaInput).toHaveAttribute('autocomplete', 'off');
    expect(gpaValue).toHaveTextContent('4.65');
    const expectedAt = (certificateGpa: number) =>
      calculateCollegeAdmissionChance({
        certificateGpa,
        baseGrade: 9,
        cutoffBudgetGpa: 4.68,
        cutoffPaidGpa: 3.85,
      }).budgetProbabilityPercent;
    const initialChance = Number.parseInt(chanceValue.textContent ?? '0', 10);
    expect(initialChance).toBe(expectedAt(4.65));

    const incBtn = screen.getByRole('button', { name: 'Увеличить средний балл' });
    const decBtn = screen.getByRole('button', { name: 'Уменьшить средний балл' });

    await user.click(incBtn);
    expect(gpaValue).toHaveTextContent('4.70');
    expect(Number.parseInt(chanceValue.textContent ?? '0', 10)).toBe(expectedAt(4.7));

    await user.click(decBtn);
    await user.click(decBtn);
    expect(gpaValue).toHaveTextContent('4.60');
    expect(Number.parseInt(chanceValue.textContent ?? '0', 10)).toBe(expectedAt(4.6));

    expect(updateProfileSpy).not.toHaveBeenCalled();
    expect(requestSpy).not.toHaveBeenCalled();
  });

  it('omits fake 4.50, 09.02.07, and 4.68 values when goalSpecialty is null', async () => {
    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), {
        matches: query.includes('prefers-reduced-motion: reduce'),
      }),
    );
    const baseRoadmap = await studentRepository.getRoadmap();
    vi.spyOn(studentRepository, 'getRoadmap').mockResolvedValueOnce({
      ...baseRoadmap,
      currentGoalTitle: 'Выбор специальности',
      currentGoalSpecialtyId: null,
      currentGoalSpecialtyCode: null,
      completionPercent: 33,
    });
    vi.spyOn(studentRepository, 'getGoalSpecialty').mockResolvedValueOnce(null);

    renderWithProviders(<StudentDashboardPage />);
    expect(await screen.findByRole('heading', { name: 'Выбор специальности' })).toBeVisible();
    expect(screen.getByText('Личный маршрут подготовки и поступления')).toBeVisible();
    expect(screen.getByTestId('trajectory-readiness-value')).toHaveTextContent('33%');
    expect(screen.getByTestId('mini-calc-empty')).toHaveTextContent('Выберите специальность');
    expect(screen.queryByTestId('mini-calc-chance')).not.toBeInTheDocument();
    expect(screen.getByText('Все программы колледжа')).toBeVisible();

    const pageText = document.body.textContent ?? '';
    expect(pageText).not.toMatch(/4\.50|09\.02\.07|4\.68/);
  });

  it('plots MiniRadarGraphic from real diagnostic axes and displays live specialties and trials counts', async () => {
    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), {
        matches: query.includes('prefers-reduced-motion: reduce'),
      }),
    );
    vi.spyOn(studentDashboardExtras, 'listSpecialties').mockResolvedValueOnce([
      { id: 'sp-1', code: '24.02.01', title: 'Производство летательных аппаратов', level: 'SPO' },
      { id: 'sp-2', code: '10.02.05', title: 'Информационная безопасность', level: 'SPO' },
      { id: 'sp-3', code: '09.02.01', title: 'Компьютерные системы', level: 'SPO' },
      { id: 'sp-4', code: '09.02.07', title: 'Информационные системы', level: 'SPO' },
    ]);
    vi.spyOn(studentDashboardExtras, 'getTrialsSummary').mockResolvedValueOnce({ total: 2 });
    vi.spyOn(studentDashboardExtras, 'getLatestDiagnosticRadar').mockResolvedValueOnce([
      { label: 'Алгоритмы', score: 90 },
      { label: 'Сети', score: 70 },
      { label: 'БД', score: 80 },
      { label: 'Тестирование', score: 60 },
      { label: 'Интерфейсы', score: 75 },
    ]);

    renderWithProviders(<StudentDashboardPage />);
    expect(await screen.findByTestId('diagnostic-radar-polygon')).toBeInTheDocument();
    expect(screen.getByTestId('diagnostic-mini-radar')).toHaveAttribute('data-state', 'completed');
    const polygon = screen.getByTestId('diagnostic-radar-polygon');
    expect((polygon.getAttribute('points') ?? '').trim().split(/\s+/)).toHaveLength(5);
    expect(screen.getByText('Профиль склонностей')).toBeVisible();

    const specialtiesLink = screen.getByRole('link', { name: /Специальности СПО/ });
    expect(within(specialtiesLink).getByText('09.02.07')).toBeVisible();
    expect(within(specialtiesLink).getByText('24.02.01')).toBeVisible();
    expect(within(specialtiesLink).getByText('10.02.05')).toBeVisible();
    expect(within(specialtiesLink).queryByText('09.02.01')).not.toBeInTheDocument();
    expect(within(specialtiesLink).getByText('4 программы')).toBeVisible();

    expect(screen.getByText('Доступно: 2 профпробы')).toBeVisible();
  });

  it('expands inline StudentLayout smart search on click (no Ctrl+K modal) with layout and typo tolerance', async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <StudentLayout>
        <StudentDashboardPage />
      </StudentLayout>,
      { initialEntries: ['/student'] },
    );

    // Ctrl+K must NOT open any modal dialog or inline combobox
    await user.keyboard('{Control>}k{/Control}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Поиск по кабинету' })).not.toBeInTheDocument();

    // Clicking the header button expands strictly one inline combobox and one listbox (no dialog)
    await user.click(screen.getByRole('button', { name: 'Поиск по кабинету' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const comboboxes = screen.getAllByRole('combobox');
    expect(comboboxes).toHaveLength(1);
    expect(screen.getAllByRole('listbox')).toHaveLength(1);
    const searchInput = comboboxes[0]!;
    expect(searchInput).toHaveAccessibleName('Поиск по кабинету');
    expect(searchInput).toBeVisible();

    // Wrong keyboard layout query: "yfcnhjqrb" -> "Настройки"
    await user.type(searchInput, 'yfcnhjqrb');
    const layoutListbox = screen.getByRole('listbox', { name: 'Результаты поиска' });
    expect(within(layoutListbox).getByRole('option', { name: /Настройки/ })).toBeVisible();

    // Typo-tolerant query: "диагностка" -> "Диагностика"
    await user.clear(searchInput);
    await user.type(searchInput, 'диагностка');
    const typoListbox = screen.getByRole('listbox', { name: 'Результаты поиска' });
    expect(within(typoListbox).getByRole('option', { name: /Диагностика/ })).toBeVisible();

    // Escape closes inline search and restores header button
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('combobox', { name: 'Поиск по кабинету' })).not.toBeInTheDocument();

    // Re-open, select option found via layout conversion, and navigate
    await user.click(screen.getByRole('button', { name: 'Поиск по кабинету' }));
    const reopenInput = screen.getByRole('combobox', { name: 'Поиск по кабинету' });
    await user.type(reopenInput, 'yfcnhjqrb');
    await user.click(
      within(screen.getByRole('listbox', { name: 'Результаты поиска' })).getByRole('option', {
        name: /Настройки/,
      }),
    );

    expect(screen.queryByRole('combobox', { name: 'Поиск по кабинету' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/student/settings');
  });

  it('shows error state and retries dashboard loading on failure', async () => {
    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), {
        matches: query.includes('prefers-reduced-motion: reduce'),
      }),
    );
    const user = userEvent.setup();
    const spy = vi
      .spyOn(studentRepository, 'getProfile')
      .mockRejectedValueOnce(new Error('Network error'));

    renderWithProviders(<StudentDashboardPage />);

    expect(
      await screen.findByRole('heading', { name: 'Не удалось загрузить главную страницу' }),
    ).toBeVisible();

    spy.mockRestore();
    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(
      await screen.findByRole('heading', { name: 'Информационные системы и программирование' }),
    ).toBeVisible();
  });
});

describe('Task 1.1.2: MorePage (All Services)', () => {
  it('supports live service search, empty state with reset, synced unread badge, and logout confirmation', async () => {
    const restoreDialog = installNativeDialogMethods();
    const user = userEvent.setup();
    useAppStore.setState({ unreadNotificationsCount: 3, hasSyncedUnreadCount: true });
    const logoutSpy = vi.spyOn(useAuthStore.getState(), 'logout').mockResolvedValue();

    try {
      renderWithProviders(<MorePage />, { initialEntries: ['/student/more'] });

      expect(await screen.findByRole('heading', { name: 'Все сервисы' })).toBeVisible();

      // Profile card & active code
      expect(screen.getByText('Артём Соколов')).toBeVisible();
      expect(screen.getByText('artem.sokolov@guap.ru')).toBeVisible();
      expect(screen.getByText(`Код ${DEMO_ACCESS_CODE}`)).toBeVisible();

      // 3 categories present, no "Курсы ГУАП" or "Стажировки и вакансии"
      expect(screen.getByRole('heading', { name: 'Траектория и обучение' })).toBeVisible();
      expect(screen.getByRole('heading', { name: 'Поступление в колледж' })).toBeVisible();
      expect(screen.getByRole('heading', { name: 'Личное и настройки' })).toBeVisible();
      expect(screen.queryByText(/Курсы ГУАП/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Стажировки|Вакансии/i)).not.toBeInTheDocument();

      // Live unread badge synced with appStore
      const notificationsLink = screen.getByRole('link', { name: /Уведомления/ });
      expect(within(notificationsLink).getByText('3')).toBeVisible();

      // Live search narrows results
      const searchInput = screen.getByRole('searchbox', { name: 'Поиск сервисов' });
      await user.type(searchInput, 'аттестата');
      expect(screen.getByRole('link', { name: /Калькулятор аттестата/ })).toBeVisible();
      expect(screen.queryByRole('link', { name: /Профиль навыков/ })).not.toBeInTheDocument();

      // Unmatched query renders EmptyState and reset restores catalog
      await user.clear(searchInput);
      await user.type(searchInput, 'несуществующий сервис');
      expect(screen.getByRole('heading', { name: 'Разделы не найдены' })).toBeVisible();

      await user.click(screen.getByRole('button', { name: 'Сбросить поиск' }));
      expect(searchInput).toHaveValue('');
      expect(screen.getAllByRole('link', { name: /Маршрут ГУАП/ })[0]).toBeVisible();

      // Explicit logout button with confirmation dialog
      await user.click(screen.getByRole('button', { name: 'Выйти из аккаунта' }));
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByRole('heading', { name: 'Выйти из аккаунта' })).toBeVisible();
      await user.click(within(dialog).getByRole('button', { name: 'Выйти' }));

      await waitFor(() => {
        expect(logoutSpy).toHaveBeenCalledTimes(1);
      });
    } finally {
      restoreDialog();
    }
  });
});

describe('Tasks 1.1.3 & 1.1.4: ProfilePage & scrollable edit modal', () => {
  it('validates invalid GPA 5.50, accepts 4,82, saves and updates card, copies and regenerates parent access code', async () => {
    const restoreDialog = installNativeDialogMethods();
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const updateSpy = vi.spyOn(studentRepository, 'updateProfile');
    const regenerateSpy = vi.spyOn(studentRepository, 'regenerateParentAccessCode');

    try {
      renderWithProviders(<ProfilePage />, { initialEntries: ['/student/profile'] });

      expect(await screen.findByRole('heading', { name: 'Профиль школьника' })).toBeVisible();
      expect(screen.getByTestId('profile-gpa-value')).toHaveTextContent('4.65');
      expect(screen.getByTestId('parent-access-code')).toHaveTextContent(DEMO_ACCESS_CODE);

      // Copy parent access code
      await user.click(screen.getByRole('button', { name: 'Скопировать' }));
      expect(writeText).toHaveBeenCalledWith(DEMO_ACCESS_CODE);
      const toastStack = await screen.findByRole('list', { name: 'Уведомления' });
      expect(
        within(toastStack).getByText(`Код доступа ${DEMO_ACCESS_CODE} скопирован`),
      ).toBeVisible();

      // Regenerate parent access code
      await user.click(screen.getByRole('button', { name: 'Обновить код' }));
      await waitFor(() => {
        expect(regenerateSpy).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('parent-access-code').textContent).not.toBe(DEMO_ACCESS_CODE);
      });
      const updatedCode = screen.getByTestId('parent-access-code').textContent ?? '';
      expect(updatedCode).toMatch(/^[A-Z0-9]{6,8}$/);
      expect(
        await within(screen.getByRole('list', { name: 'Уведомления' })).findByText(
          `Сформирован новый код: ${updatedCode}`,
        ),
      ).toBeVisible();

      // Open scrollable edit profile modal
      await user.click(screen.getByRole('button', { name: 'Редактировать профиль' }));
      const dialog = screen.getByRole('dialog');
      const gpaInput = within(dialog).getByLabelText('Средний балл аттестата (3.00–5.00)');
      expect(gpaInput).toHaveValue('4.65');

      // Validate out-of-range GPA 5.50
      await user.clear(gpaInput);
      await user.type(gpaInput, '5.50');
      await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));

      expect(
        await within(dialog).findByText('Введите средний балл аттестата от 3.00 до 5.00'),
      ).toBeVisible();
      expect(updateSpy).not.toHaveBeenCalled();

      // Enter valid comma GPA 4,82 and save
      await user.clear(gpaInput);
      await user.type(gpaInput, '4,82');
      await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));

      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            fullName: 'Артём Соколов',
            gpaOrExamScore: 4.82,
          }),
        );
      });

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
      expect(screen.getByTestId('profile-gpa-value')).toHaveTextContent('4.82');
      expect(
        await within(screen.getByRole('list', { name: 'Уведомления' })).findByText(
          'Профиль обновлён',
        ),
      ).toBeVisible();
    } finally {
      restoreDialog();
    }
  });
});

describe('Task 1.1.5: AchievementsPage', () => {
  it('displays summary without certificates section and filters unlocked vs in-progress awards', async () => {
    const user = userEvent.setup();

    renderWithProviders(<AchievementsPage />, { initialEntries: ['/student/achievements'] });

    expect(await screen.findByRole('heading', { name: 'Достижения' })).toBeVisible();
    expect(screen.getByText('Открыто 3 из 5')).toBeVisible();
    expect(screen.queryByText(/Сертификаты за пройденные профпробы/i)).not.toBeInTheDocument();

    const list = screen.getByRole('list', { name: 'Список достижений' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);

    // Filter: Получены
    await user.click(screen.getByRole('button', { name: /Получены \(3\)/ }));
    expect(
      within(screen.getByRole('list', { name: 'Список достижений' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.getByText('Старт траектории ГУАП')).toBeVisible();
    expect(screen.queryByText('Исследователь инженерных треков')).not.toBeInTheDocument();

    // Filter: В процессе
    await user.click(screen.getByRole('button', { name: /В процессе \(2\)/ }));
    const inProgressList = screen.getByRole('list', { name: 'Список достижений' });
    expect(within(inProgressList).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Исследователь инженерных треков')).toBeVisible();
    expect(screen.queryByText('Старт траектории ГУАП')).not.toBeInTheDocument();

    // Filter: Все
    await user.click(screen.getByRole('button', { name: /Все \(5\)/ }));
    expect(
      within(screen.getByRole('list', { name: 'Список достижений' })).getAllByRole('listitem'),
    ).toHaveLength(5);
  });

  it('syncs notifications count when opening MorePage without prior store sync', async () => {
    vi.spyOn(notificationsRepository, 'listNotifications').mockResolvedValueOnce({
      items: [],
      unreadCount: 6,
      pagination: { page: 1, limit: 50, total: 6, totalPages: 1 },
    });

    renderWithProviders(<MorePage />, { initialEntries: ['/student/more'] });

    expect(await screen.findByRole('heading', { name: 'Все сервисы' })).toBeVisible();
    await waitFor(() => {
      expect(useAppStore.getState().unreadNotificationsCount).toBe(6);
    });
  });
});

describe('Review fixes: API mode, cache sync, logout confirmation, latest-year budgetPlaces', () => {
  it('requires modal confirmation before logging out from StudentLayout avatar menu', async () => {
    const restoreDialog = installNativeDialogMethods();
    const user = userEvent.setup();
    const logoutSpy = vi.spyOn(useAuthStore.getState(), 'logout').mockResolvedValue();

    try {
      renderWithProviders(
        <StudentLayout>
          <StudentDashboardPage />
        </StudentLayout>,
        { initialEntries: ['/student'] },
      );

      await user.click(screen.getByRole('button', { name: /Меню аккаунта: Артём Соколов/ }));
      await user.click(screen.getByRole('menuitem', { name: 'Выйти' }));

      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByRole('heading', { name: 'Выйти из аккаунта' })).toBeVisible();
      expect(logoutSpy).not.toHaveBeenCalled();

      await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(logoutSpy).not.toHaveBeenCalled();

      await user.click(screen.getByRole('button', { name: /Меню аккаунта: Артём Соколов/ }));
      await user.click(screen.getByRole('menuitem', { name: 'Выйти' }));
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Выйти' }));

      await waitFor(() => {
        expect(logoutSpy).toHaveBeenCalledTimes(1);
      });
    } finally {
      restoreDialog();
    }
  });

  it('API mode: does not fallback to GUAP26 when activeAccessCode is null, preserves code on profile save, and syncs regenerated code to MorePage', async () => {
    const restoreDialog = installNativeDialogMethods();
    const user = userEvent.setup();
    authenticateStudent('api', { fullName: 'Иван Петров', email: 'ivan@guap.test' });

    const requestSpy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (path, _schema, init) => {
        if (path === '/student/profile' && (!init?.method || init.method === 'GET')) {
          return {
            user: {
              id: 'student-user-1',
              email: 'ivan@guap.test',
              fullName: 'Иван Петров',
              phone: '+7 (921) 111-22-33',
            },
            profile: {
              birthDate: '2009-04-10',
              educationStage: 'SCHOOL_9',
              gradeOrCourse: '9 класс',
              city: 'Санкт-Петербург',
              region: 'Санкт-Петербург',
              gpaOrExamScore: 4.55,
              interests: ['Программная инженерия'],
              onboardingCompleted: true,
              xp: 310,
              level: 2,
            },
            activeAccessCode: null,
          } as never;
        }
        if (path === '/student/access-code/regenerate' && init?.method === 'POST') {
          return {
            code: 'NEW77889',
            formattedCode: 'NAVI-NEW7-7889',
            expiresAt: '2026-12-20T12:00:00.000Z',
          } as never;
        }
        if (path === '/student/profile' && init?.method === 'PATCH') {
          return {
            birthDate: '2009-04-10',
            educationStage: 'SCHOOL_9',
            gradeOrCourse: '9 класс',
            city: 'Санкт-Петербург',
            region: 'Санкт-Петербург',
            gpaOrExamScore: 4.78,
            interests: ['Программная инженерия'],
            onboardingCompleted: true,
            xp: 310,
            level: 2,
          } as never;
        }
        if (path === '/me' && init?.method === 'PATCH') {
          return {
            id: 'student-user-1',
            fullName: 'Иван Петров',
            phone: '+7 (921) 111-22-33',
          } as never;
        }
        if (path === '/gamification/me') {
          return {
            xp: 310,
            level: 2,
            streak: { currentStreakDays: 3 },
            achievements: [
              {
                id: 'api-ach-1',
                code: 'ONBOARDING',
                type: 'ROADMAP_BADGE',
                title: 'Анкета заполнена',
                subtitle: 'Профиль настроен',
                xpBonus: 100,
                progressPercent: 100,
                earnedAt: '2026-12-01T10:00:00.000Z',
              },
              {
                id: 'api-ach-2',
                code: 'STREAK_7',
                type: 'DIAGNOSTIC_MILESTONE',
                title: 'Серия 7 дней',
                subtitle: 'Занимайтесь 7 дней подряд',
                xpBonus: 150,
                progressPercent: 43,
                earnedAt: null,
              },
            ],
          } as never;
        }
        if (path === '/notifications') {
          return { items: [], unreadCount: 1 } as never;
        }
        throw new Error(`Unexpected API path: ${path}`);
      });

    try {
      const { testQueryClient } = renderWithProviders(
        <Routes>
          <Route path="/student/profile" element={<ProfilePage />} />
          <Route path="/student/more" element={<MorePage />} />
        </Routes>,
        { initialEntries: ['/student/profile'] },
      );

      // No GUAP26 fallback when API returns activeAccessCode: null
      expect(await screen.findByTestId('parent-access-code-empty')).toBeVisible();
      expect(screen.queryByText(DEMO_ACCESS_CODE)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Скопировать' })).toBeDisabled();

      // Regenerate issues code and updates shared cache
      await user.click(screen.getByRole('button', { name: 'Выпустить код' }));
      expect(await screen.findByTestId('parent-access-code')).toHaveTextContent('NEW77889');

      // Saving profile via PATCH preserves activeAccessCode (does not wipe it!)
      await user.click(screen.getByRole('button', { name: 'Редактировать профиль' }));
      const dialog = screen.getByRole('dialog');
      const gpaInput = within(dialog).getByLabelText('Средний балл аттестата (3.00–5.00)');
      await user.clear(gpaInput);
      await user.type(gpaInput, '4,78');
      await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));

      await waitFor(() => {
        expect(screen.getByTestId('profile-gpa-value')).toHaveTextContent('4.78');
      });
      expect(screen.getByTestId('parent-access-code')).toHaveTextContent('NEW77889');

      // Shared profile query key ensures MorePage reads the newly regenerated code immediately
      const cachedProfile = testQueryClient.getQueryData<{
        activeAccessCode: { code: string } | null;
      }>(['student', 'profile']);
      expect(cachedProfile?.activeAccessCode?.code).toBe('NEW77889');

      // API branch on AchievementsPage renders both unlocked and in-progress catalog items
      cleanup();
      renderWithProviders(<AchievementsPage />, { initialEntries: ['/student/achievements'] });
      expect(await screen.findByText('Открыто 1 из 2')).toBeVisible();
      await user.click(screen.getByRole('button', { name: /В процессе \(1\)/ }));
      expect(screen.getByText('Серия 7 дней')).toBeVisible();
      expect(screen.getByText('43%')).toBeVisible();
      expect(screen.queryByText('Анкета заполнена')).not.toBeInTheDocument();

      expect(requestSpy).toHaveBeenCalledWith(
        '/gamification/me',
        expect.anything(),
        expect.anything(),
      );
    } finally {
      restoreDialog();
    }
  });

  it('computes budgetPlaces strictly for the latest campaign year in getGoalSpecialty', async () => {
    authenticateStudent('api');
    vi.spyOn(apiClient, 'request').mockResolvedValueOnce({
      id: 'spec-1',
      code: '09.02.07',
      title: 'Информационные системы и программирование',
      organization: { shortName: 'Колледж ГУАП', fullName: 'Колледж (ФПТИ) СПО ГУАП' },
      passingScores: [
        {
          year: 2024,
          baseGrade: 'GRADE_9',
          fundingType: 'BUDGET',
          passingScore: 4.5,
          placesCount: 50,
        },
        {
          year: 2025,
          baseGrade: 'GRADE_9',
          fundingType: 'BUDGET',
          passingScore: 4.68,
          placesCount: 50,
        },
        {
          year: 2025,
          baseGrade: 'GRADE_11',
          fundingType: 'BUDGET',
          passingScore: 4.55,
          placesCount: 25,
        },
        {
          year: 2025,
          baseGrade: 'GRADE_9',
          fundingType: 'PAID',
          passingScore: 3.85,
          placesCount: 30,
        },
      ],
    } as never);

    const specialty = await studentRepository.getGoalSpecialty('09.02.07');
    expect(specialty?.budgetPlaces).toBe(75);
    expect(specialty?.cutoffScoreLastYear).toBe(4.68);
    expect(specialty?.cutoffPaidGpa).toBe(3.85);
  });
});
