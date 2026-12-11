import { ApiError } from '@career-nav/api-contracts';
import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notificationsRepository } from '@/services/notificationsRepository';
import {
  calculateGpaReadiness,
  normalizeGpa,
  type ParentChildOverview,
  type ParentChildSummary,
  parentDemoData,
  parentRepository,
  resetDemoParentState,
} from '@/services/parentRepository';
import { queryClient as appQueryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { LinkChildModal } from './LinkChildModal';
import { ParentDashboardPage } from './ParentDashboardPage';
import { ParentLayout } from './ParentLayout';
import { ParentMorePage } from './ParentMorePage';
import { ParentProgressPage } from './ParentProgressPage';

vi.mock('@/config/env', () => ({
  env: {
    apiUrl: 'https://api.example/api/v1',
    dataSource: 'api',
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

function authenticateParent(source: 'api' | 'mock' = 'api', overrides: Partial<User> = {}) {
  const user: User = {
    id: 'parent-user-1',
    role: 'PARENT',
    fullName: 'Анна Соколова',
    email: 'parent@guap.ru',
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
  { initialEntries = ['/parent'] }: { initialEntries?: string[] } = {},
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

function getTwoChildrenFixtures(): {
  alexey: ParentChildSummary;
  maria: ParentChildSummary;
  alexeyOverview: ParentChildOverview;
  mariaOverview: ParentChildOverview;
} {
  resetDemoParentState();
  const maria = parentDemoData.linkByCode('GUAP26');
  const [alexey] = parentDemoData.getChildren();
  if (!alexey) {
    throw new Error('Ожидался демо-профиль первого ребёнка');
  }
  const alexeyOverview = structuredClone(parentDemoData.getOverview(alexey.studentId));
  const mariaOverview = structuredClone(parentDemoData.getOverview(maria.studentId));
  resetDemoParentState();
  return { alexey, maria, alexeyOverview, mariaOverview };
}

let restoreDialogMethods: (() => void) | null = null;

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  restoreDialogMethods = installNativeDialogMethods();
  resetDemoParentState();
  appQueryClient.clear();
  useAppStore.getState().resetSessionState();
  useAppStore.getState().setOffline(false);
  useAuthStore.setState(INITIAL_AUTH_STATE, true);
});

afterEach(() => {
  restoreDialogMethods?.();
  restoreDialogMethods = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetDemoParentState();
  appQueryClient.clear();
  useAppStore.getState().resetSessionState();
  useAppStore.getState().setOffline(false);
  useAuthStore.setState(INITIAL_AUTH_STATE, true);
});

describe('ParentLayout routing & unread badge (3.1.1)', () => {
  function renderParentShell(initialPath = '/parent') {
    return renderWithProviders(
      <ParentLayout>
        <Routes>
          <Route path="/parent" element={<div>Страница главной родителя</div>} />
          <Route path="/parent/progress" element={<div>Страница прогресса ребёнка</div>} />
          <Route path="/parent/consents" element={<div>Страница согласий родителя</div>} />
          <Route path="/parent/more" element={<div>Страница раздела Ещё</div>} />
          <Route path="/parent/notifications" element={<div>Страница уведомлений</div>} />
          <Route path="/parent/settings" element={<div>Страница настроек аккаунта</div>} />
        </Routes>
      </ParentLayout>,
      { initialEntries: [initialPath] },
    );
  }

  function getSidebarNav() {
    const sidebar = document.querySelector('.ui-sidebar');
    if (!sidebar) {
      throw new Error('Ожидалась боковая навигация .ui-sidebar');
    }
    return within(sidebar as HTMLElement);
  }

  it('navigates across parent routes and renders synced unread badge on «Уведомления»', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    useAppStore.getState().setUnreadCount(3);

    renderParentShell('/parent');

    const sidebar = getSidebarNav();
    expect(sidebar.getByRole('link', { name: 'Главная' })).toHaveAttribute('href', '/parent');
    expect(sidebar.getByRole('link', { name: 'Прогресс' })).toHaveAttribute(
      'href',
      '/parent/progress',
    );
    expect(sidebar.getByRole('link', { name: 'Согласия' })).toHaveAttribute(
      'href',
      '/parent/consents',
    );
    expect(sidebar.getByRole('link', { name: 'Сервисы' })).toHaveAttribute('href', '/parent/more');

    const bellLink = screen.getByRole('link', { name: 'Уведомления, непрочитанных: 3' });
    expect(bellLink).toHaveAttribute('href', '/parent/notifications');
    expect(bellLink).toHaveTextContent('3');

    await user.click(bellLink);
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/parent/notifications');
    expect(screen.getByText('Страница уведомлений')).toBeVisible();

    act(() => {
      useAppStore.getState().setUnreadCount(5);
    });
    expect(screen.getByRole('link', { name: 'Уведомления, непрочитанных: 5' })).toHaveTextContent(
      '5',
    );

    await user.click(sidebar.getByRole('link', { name: 'Прогресс' }));
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/parent/progress');

    await user.click(sidebar.getByRole('link', { name: 'Согласия' }));
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/parent/consents');
  });

  it('always navigates to /parent/more when clicking «Ещё» and never to /parent/notifications', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    useAppStore.getState().setUnreadCount(2);

    renderParentShell('/parent');
    const sidebar = getSidebarNav();

    const moreLink = sidebar.getByRole('link', { name: 'Сервисы' });
    expect(moreLink).toHaveAttribute('href', '/parent/more');
    expect(moreLink).not.toHaveAttribute('href', '/parent/notifications');

    await user.click(moreLink);
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/parent/more');
    expect(screen.getByText('Страница раздела Ещё')).toBeVisible();

    await user.click(screen.getByRole('link', { name: 'Уведомления, непрочитанных: 2' }));
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/parent/notifications');

    await user.click(sidebar.getByRole('link', { name: 'Сервисы' }));
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/parent/more');
  });

  it('provides header quick access to /parent/settings and logout action', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    const logoutSpy = vi.fn().mockResolvedValue(undefined);
    useAuthStore.setState({ logout: logoutSpy });

    renderParentShell('/parent');

    await user.click(screen.getByRole('button', { name: /Меню аккаунта/ }));
    const settingsLink = screen.getByRole('menuitem', { name: 'Настройки аккаунта' });
    expect(settingsLink).toHaveAttribute('href', '/parent/settings');
    await user.click(settingsLink);
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/parent/settings');
    expect(screen.getByText('Страница настроек аккаунта')).toBeVisible();

    await user.click(screen.getByRole('button', { name: /Меню аккаунта/ }));
    const logoutButton = screen.getByRole('menuitem', { name: 'Выйти' });
    await user.click(logoutButton);
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });
});

describe('ParentDashboardPage empty state, LinkChildModal & child switching (3.1.2 & 3.1.3)', () => {
  it('shows empty state with GUAP26 access-code instructions, CTA to link child, and no 152-ФЗ', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([]);

    renderWithProviders(<ParentDashboardPage />);

    expect(
      await screen.findByRole('heading', { name: 'Профиль ребёнка ещё не привязан' }),
    ).toBeVisible();
    expect(screen.getByText(/GUAP26/)).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(/152-ФЗ/i);

    const ctaButton = screen.getByRole('button', { name: 'Привязать профиль ребёнка' });
    await user.click(ctaButton);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeVisible();
    expect(
      within(dialog).getByRole('heading', { name: 'Привязать профиль ребёнка' }),
    ).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(/152-ФЗ/i);
  });

  it('rejects invalid characters and short codes client-side before calling linkChildByCode', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    const linkSpy = vi.spyOn(parentRepository, 'linkChildByCode');
    const onClose = vi.fn();

    renderWithProviders(<LinkChildModal open onClose={onClose} demo={false} />);

    const dialog = within(screen.getByRole('dialog'));
    const input = dialog.getByLabelText('Код доступа из профиля ученика');
    const submit = dialog.getByRole('button', { name: 'Привязать профиль' });

    await user.type(input, 'AB!1');
    await user.click(submit);

    expect(dialog.getByRole('alert')).toHaveTextContent(
      'Код должен содержать от 6 до 8 латинских букв и цифр',
    );
    expect(linkSpy).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, '12');
    await user.click(submit);

    expect(dialog.getByRole('alert')).toHaveTextContent(
      'Код должен содержать от 6 до 8 латинских букв и цифр',
    );
    expect(linkSpy).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('normalizes lowercase guap26 to GUAP26, links child, selects studentId, shows toast and closes', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    const { maria } = getTwoChildrenFixtures();
    const linkSpy = vi.spyOn(parentRepository, 'linkChildByCode').mockResolvedValue(maria);
    const onClose = vi.fn();
    const onLinked = vi.fn();

    renderWithProviders(<LinkChildModal open onClose={onClose} demo={false} onLinked={onLinked} />);

    const dialog = within(screen.getByRole('dialog'));
    const input = dialog.getByLabelText('Код доступа из профиля ученика');
    await user.type(input, 'guap26');
    expect(input).toHaveValue('GUAP26');

    await user.click(dialog.getByRole('button', { name: 'Привязать профиль' }));

    await waitFor(() => {
      expect(linkSpy).toHaveBeenCalledWith('GUAP26');
    });
    expect(useAppStore.getState().selectedChildId).toBe(maria.studentId);
    expect(onLinked).toHaveBeenCalledWith(maria);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(
      screen.getAllByText(`Профиль привязан: ${maria.student.fullName}`).length,
    ).toBeGreaterThan(0);
  });

  it.each([
    [404, 'NOT_FOUND', 'Код доступа не найден. Проверьте код в профиле школьника'],
    [409, 'CONFLICT', 'Код уже использован или профиль ребёнка уже привязан к вашему аккаунту'],
    [
      400,
      'VALIDATION_ERROR',
      'Срок действия кода истёк или формат неверен. Попросите ребёнка выпустить новый код',
    ],
  ] as const)(
    'displays friendly Russian error message on %i API error',
    async (statusCode, code, expectedMessage) => {
      const user = userEvent.setup();
      authenticateParent('api');
      const linkSpy = vi.spyOn(parentRepository, 'linkChildByCode').mockRejectedValue(
        new ApiError({
          code,
          statusCode,
          message: 'Raw server error',
        }),
      );
      const onClose = vi.fn();

      renderWithProviders(<LinkChildModal open onClose={onClose} demo={false} />);

      const dialog = within(screen.getByRole('dialog'));
      await user.type(dialog.getByLabelText('Код доступа из профиля ученика'), 'guap26');
      await user.click(dialog.getByRole('button', { name: 'Привязать профиль' }));

      await waitFor(() => {
        expect(dialog.getByRole('alert')).toHaveTextContent(expectedMessage);
      });
      expect(linkSpy).toHaveBeenCalledWith('GUAP26');
      expect(onClose).not.toHaveBeenCalled();
    },
  );

  it('switches between Алексей Соколов and Мария Соколова and updates store, GPA, specialty, roadmap and trials', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    const { alexey, maria, alexeyOverview, mariaOverview } = getTwoChildrenFixtures();

    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([alexey, maria]);
    vi.spyOn(parentRepository, 'getChildOverview').mockImplementation(async (studentId) =>
      studentId === maria.studentId ? mariaOverview : alexeyOverview,
    );
    const setActiveSpy = vi.spyOn(parentRepository, 'setActiveChild').mockResolvedValue(undefined);

    renderWithProviders(<ParentDashboardPage />);

    const summarySection = await screen.findByRole('region', { name: 'Сводка по ребёнку' });
    expect(within(summarySection).getByRole('heading', { name: 'Алексей Соколов' })).toBeVisible();
    expect(within(summarySection).getByText('4.68')).toBeVisible();
    expect(
      within(summarySection).getByText('09.02.07 · Информационные системы и программирование'),
    ).toBeVisible();
    expect(within(summarySection).getByText('Выполнено 2 из 5 этапов')).toBeVisible();
    expect(screen.getByText('Онлайн-профпроба: Разработка веб-интерфейсов')).toBeVisible();
    expect(useAppStore.getState().selectedChildId).toBe(alexey.studentId);

    const initialSwitcher = within(screen.getByRole('region', { name: 'Выбор ребёнка' }));
    expect(initialSwitcher.getByRole('button', { name: /Алексей Соколов/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(initialSwitcher.getByRole('button', { name: /Мария Соколова/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await user.click(initialSwitcher.getByRole('button', { name: /Мария Соколова/ }));

    await waitFor(() => {
      const refreshedSummary = screen.getByRole('region', { name: 'Сводка по ребёнку' });
      expect(
        within(refreshedSummary).getByRole('heading', { name: 'Мария Соколова' }),
      ).toBeVisible();
    });

    expect(useAppStore.getState().selectedChildId).toBe(maria.studentId);
    expect(setActiveSpy).toHaveBeenCalledWith(maria.studentId);

    const updatedSwitcher = within(screen.getByRole('region', { name: 'Выбор ребёнка' }));
    expect(updatedSwitcher.getByRole('button', { name: /Мария Соколова/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(updatedSwitcher.getByRole('button', { name: /Алексей Соколов/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    const updatedSummary = within(screen.getByRole('region', { name: 'Сводка по ребёнку' }));
    expect(updatedSummary.getByText('4.85')).toBeVisible();
    expect(
      updatedSummary.getByText(
        '10.02.05 · Обеспечение информационной безопасности автоматизированных систем',
      ),
    ).toBeVisible();
    expect(updatedSummary.getByText('Выполнено 2 из 3 этапов')).toBeVisible();
    expect(screen.getByText('Очная смена: Киберполигон Колледжа ГУАП')).toBeVisible();
    expect(
      screen.queryByText('Онлайн-профпроба: Разработка веб-интерфейсов'),
    ).not.toBeInTheDocument();
  });
});

describe('ParentProgressPage 3 tabs & Онлайн/Офлайн badges (3.1.4)', () => {
  it('renders ChildSwitcherBar and switches cleanly across Маршрут, Диагностика and Профпробы tabs', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    const { alexey, maria, alexeyOverview, mariaOverview } = getTwoChildrenFixtures();

    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([alexey, maria]);
    vi.spyOn(parentRepository, 'getChildOverview').mockImplementation(async (studentId) =>
      studentId === maria.studentId ? mariaOverview : alexeyOverview,
    );

    renderWithProviders(<ParentProgressPage />, { initialEntries: ['/parent/progress'] });

    const switcher = await screen.findByRole('region', { name: 'Выбор ребёнка' });
    expect(within(switcher).getByRole('button', { name: /Алексей Соколов/ })).toBeVisible();
    expect(within(switcher).getByRole('button', { name: /Мария Соколова/ })).toBeVisible();

    const roadmapTab = await screen.findByRole('tab', { name: 'Маршрут' });
    const diagnosticsTab = screen.getByRole('tab', { name: 'Диагностика' });
    const trialsTab = screen.getByRole('tab', { name: 'Профпробы' });

    expect(roadmapTab).toHaveAttribute('aria-selected', 'true');
    const roadmapPanel = screen.getByRole('tabpanel', { name: 'Маршрут' });
    expect(roadmapPanel).toBeVisible();
    expect(
      within(roadmapPanel).getByRole('heading', {
        name: 'Поступление в Колледж ГУАП на 09.02.07',
      }),
    ).toBeVisible();
    expect(within(roadmapPanel).getAllByText('Выполнено').length).toBeGreaterThan(0);
    expect(within(roadmapPanel).getByText('В работе')).toBeVisible();
    expect(within(roadmapPanel).getAllByText('Следующий этап').length).toBeGreaterThan(0);

    await user.click(diagnosticsTab);
    expect(diagnosticsTab).toHaveAttribute('aria-selected', 'true');
    const diagnosticsPanel = screen.getByRole('tabpanel', { name: 'Диагностика' });
    expect(diagnosticsPanel).toBeVisible();
    expect(
      within(diagnosticsPanel).getByRole('heading', { name: 'Итоги диагностики' }),
    ).toBeVisible();
    expect(within(diagnosticsPanel).getByText('Разработка ПО')).toBeVisible();
    expect(within(diagnosticsPanel).getByText('Алгоритмическое мышление')).toBeVisible();
    expect(within(diagnosticsPanel).getByText('86%')).toBeVisible();
    expect(within(diagnosticsPanel).getByText('Командная работа')).toBeVisible();
    expect(
      within(diagnosticsPanel).getByRole('heading', {
        name: 'Рекомендованные специальности',
      }),
    ).toBeVisible();
    expect(within(diagnosticsPanel).getByText('09.02.07')).toBeVisible();
    expect(within(diagnosticsPanel).getByText('10.02.05')).toBeVisible();

    await user.click(trialsTab);
    expect(trialsTab).toHaveAttribute('aria-selected', 'true');
    const trialsPanel = screen.getByRole('tabpanel', { name: 'Профпробы' });
    expect(trialsPanel).toBeVisible();
    expect(
      within(trialsPanel).getByText('Онлайн-профпроба: Разработка веб-интерфейсов'),
    ).toBeVisible();
    expect(
      within(trialsPanel).getByText('Очная лаборатория: Телеметрия и бортовые сети БПЛА'),
    ).toBeVisible();
  });

  it('displays both Онлайн and Офлайн badges in Профпробы tab and supports filter chips', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    const { alexey, alexeyOverview } = getTwoChildrenFixtures();
    const overviewWithAvailableTrial: ParentChildOverview = {
      ...alexeyOverview,
      trials: [
        ...alexeyOverview.trials,
        {
          id: 'trial-alexey-3',
          courseId: 'course-python-intro',
          title: 'Онлайн-интенсив: Основы Python для СПО',
          shortDescription: 'Вводный курс по автоматизации и алгоритмам.',
          organizationName: 'Колледж ГУАП',
          format: 'ONLINE',
          status: 'NOT_STARTED',
          progressPercent: 0,
          durationHours: 6,
          lessonsCount: 5,
          skillTags: ['Python'],
        },
      ],
    };

    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([alexey]);
    vi.spyOn(parentRepository, 'getChildOverview').mockResolvedValue(overviewWithAvailableTrial);

    renderWithProviders(<ParentProgressPage />, {
      initialEntries: ['/parent/progress?tab=trials'],
    });

    const trialsPanel = await screen.findByRole('tabpanel', { name: 'Профпробы' });
    expect(trialsPanel).toBeVisible();

    expect(within(trialsPanel).getAllByText('Онлайн').length).toBeGreaterThan(0);
    expect(within(trialsPanel).getAllByText('Офлайн').length).toBeGreaterThan(0);
    expect(within(trialsPanel).getByText('Онлайн-интенсив: Основы Python для СПО')).toBeVisible();

    const filterGroup = within(
      within(trialsPanel).getByRole('group', { name: 'Фильтр профессиональных проб' }),
    );
    await user.click(filterGroup.getByRole('button', { name: 'Начатые и завершённые' }));

    expect(
      within(trialsPanel).queryByText('Онлайн-интенсив: Основы Python для СПО'),
    ).not.toBeInTheDocument();
    expect(
      within(trialsPanel).getByText('Онлайн-профпроба: Разработка веб-интерфейсов'),
    ).toBeVisible();
    expect(
      within(trialsPanel).getByText('Очная лаборатория: Телеметрия и бортовые сети БПЛА'),
    ).toBeVisible();

    await user.click(filterGroup.getByRole('button', { name: 'Все профпробы' }));
    expect(within(trialsPanel).getByText('Онлайн-интенсив: Основы Python для СПО')).toBeVisible();
  });
});

describe('ParentMorePage unread sync, logout confirmation & zero 152-ФЗ (3.1.4)', () => {
  it('renders profile card, grouped links, and syncs live unread count with useAppStore', async () => {
    authenticateParent('api');
    vi.spyOn(parentRepository, 'getMoreSummary').mockResolvedValue({
      childrenCount: 2,
      pendingConsentsCount: 1,
    });
    const unreadSpy = vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(4);

    renderWithProviders(<ParentMorePage />, { initialEntries: ['/parent/more'] });

    expect(screen.getByText('Анна Соколова')).toBeVisible();
    expect(screen.getByText('parent@guap.ru')).toBeVisible();
    expect(screen.getByText('Родитель')).toBeVisible();
    expect(await screen.findByText('Привязано профилей: 2')).toBeVisible();

    await waitFor(() => {
      expect(unreadSpy).toHaveBeenCalledTimes(1);
      expect(useAppStore.getState().hasSyncedUnreadCount).toBe(true);
      expect(useAppStore.getState().unreadNotificationsCount).toBe(4);
    });
    expect(screen.getByLabelText('Непрочитанных уведомлений: 4')).toHaveTextContent('4');

    expect(screen.getByRole('link', { name: /Сводные отчёты и рекомендации/ })).toHaveAttribute(
      'href',
      '/parent/reports',
    );
    expect(screen.getByRole('link', { name: /Профили детей и привязка по коду/ })).toHaveAttribute(
      'href',
      '/parent',
    );
    expect(screen.getByRole('button', { name: 'Привязать ребёнка' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Согласия родителей/ })).toHaveAttribute(
      'href',
      '/parent/consents',
    );
    expect(screen.getByText('Ожидают: 1')).toBeVisible();
    expect(screen.getByRole('link', { name: /Уведомления/ })).toHaveAttribute(
      'href',
      '/parent/notifications',
    );
    expect(screen.getByRole('link', { name: /Настройки/ })).toHaveAttribute(
      'href',
      '/parent/settings',
    );

    act(() => {
      useAppStore.getState().setUnreadCount(7);
    });
    expect(screen.getByLabelText('Непрочитанных уведомлений: 7')).toHaveTextContent('7');
  });

  it('opens logout confirmation modal, cancels without logging out, and logs out on confirm', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    const logoutSpy = vi.fn().mockResolvedValue(undefined);
    useAuthStore.setState({ logout: logoutSpy });
    vi.spyOn(parentRepository, 'getMoreSummary').mockResolvedValue({
      childrenCount: 1,
      pendingConsentsCount: 0,
    });
    vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(0);

    renderWithProviders(
      <Routes>
        <Route path="/parent/more" element={<ParentMorePage />} />
        <Route path="/login" element={<div>Экран входа</div>} />
      </Routes>,
      { initialEntries: ['/parent/more'] },
    );

    const triggerLogout = screen.getByRole('button', { name: 'Выйти из аккаунта' });
    await user.click(triggerLogout);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Выход из аккаунта' })).toBeVisible();

    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    expect(logoutSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/parent/more');

    await user.click(triggerLogout);
    const confirmDialog = within(screen.getByRole('dialog'));
    await user.click(confirmDialog.getByRole('button', { name: 'Выйти из аккаунта' }));

    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/login');
    });
    expect(screen.getByText('Экран входа')).toBeVisible();
    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(within(toastList).getByText('Вы вышли из аккаунта')).toBeVisible();
  });

  it('never mentions 152-ФЗ across all parent pages, empty state, tabs and modal', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    const { alexey, maria, alexeyOverview, mariaOverview } = getTwoChildrenFixtures();

    const listSpy = vi.spyOn(parentRepository, 'listChildren').mockResolvedValueOnce([]);
    const overviewSpy = vi
      .spyOn(parentRepository, 'getChildOverview')
      .mockImplementation(async (studentId) =>
        studentId === maria.studentId ? mariaOverview : alexeyOverview,
      );
    vi.spyOn(parentRepository, 'getMoreSummary').mockResolvedValue({
      childrenCount: 2,
      pendingConsentsCount: 1,
    });
    vi.spyOn(notificationsRepository, 'getUnreadCount').mockResolvedValue(2);

    const emptyView = renderWithProviders(<ParentDashboardPage />);
    expect(
      await screen.findByRole('heading', { name: 'Профиль ребёнка ещё не привязан' }),
    ).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(/152-ФЗ/i);
    await user.click(screen.getByRole('button', { name: 'Привязать профиль ребёнка' }));
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(/152-ФЗ/i);
    emptyView.unmount();

    listSpy.mockResolvedValue([alexey, maria]);
    const dashboardView = renderWithProviders(<ParentDashboardPage />);
    expect(await screen.findByRole('region', { name: 'Сводка по ребёнку' })).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(/152-ФЗ/i);
    dashboardView.unmount();

    const progressView = renderWithProviders(<ParentProgressPage />, {
      initialEntries: ['/parent/progress'],
    });
    expect(await screen.findByRole('tabpanel', { name: 'Маршрут' })).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(/152-ФЗ/i);
    await user.click(screen.getByRole('tab', { name: 'Диагностика' }));
    expect(document.body.textContent ?? '').not.toMatch(/152-ФЗ/i);
    await user.click(screen.getByRole('tab', { name: 'Профпробы' }));
    expect(document.body.textContent ?? '').not.toMatch(/152-ФЗ/i);
    progressView.unmount();

    const moreView = renderWithProviders(<ParentMorePage />, {
      initialEntries: ['/parent/more'],
    });
    expect(await screen.findByText('Привязано профилей: 2')).toBeVisible();
    expect(overviewSpy).toHaveBeenCalled();
    expect(document.body.textContent ?? '').not.toMatch(/152-ФЗ/i);
    moreView.unmount();
  });
});

describe('Review regression checks: slow listChildren cache sync, demo errors & null passingGpa', () => {
  it('keeps newly linked child selected on ParentProgressPage while a slow listChildren refetch is pending', async () => {
    const user = userEvent.setup();
    authenticateParent('api');
    const { alexey, maria, alexeyOverview, mariaOverview } = getTwoChildrenFixtures();

    let resolveSlowRefetch: ((children: ParentChildSummary[]) => void) | null = null;
    const listSpy = vi
      .spyOn(parentRepository, 'listChildren')
      .mockResolvedValueOnce([alexey])
      .mockImplementationOnce(
        () =>
          new Promise<ParentChildSummary[]>((resolve) => {
            resolveSlowRefetch = resolve;
          }),
      );
    vi.spyOn(parentRepository, 'linkChildByCode').mockResolvedValue(maria);
    vi.spyOn(parentRepository, 'setActiveChild').mockResolvedValue(undefined);
    vi.spyOn(parentRepository, 'getChildOverview').mockImplementation(async (studentId) =>
      studentId === maria.studentId ? mariaOverview : alexeyOverview,
    );

    renderWithProviders(<ParentProgressPage />, { initialEntries: ['/parent/progress'] });

    expect(
      await screen.findByRole('heading', { name: 'Поступление в Колледж ГУАП на 09.02.07' }),
    ).toBeVisible();
    expect(useAppStore.getState().selectedChildId).toBe(alexey.studentId);

    const switcher = within(screen.getByRole('region', { name: 'Выбор ребёнка' }));
    await user.click(switcher.getByRole('button', { name: 'Привязать ребёнка' }));

    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Код доступа из профиля ученика'), 'guap26');
    await user.click(dialog.getByRole('button', { name: 'Привязать профиль' }));

    await waitFor(() => {
      expect(useAppStore.getState().selectedChildId).toBe(maria.studentId);
      expect(
        screen.getByRole('heading', { name: 'Поступление в Колледж ГУАП на 10.02.05' }),
      ).toBeVisible();
    });

    expect(listSpy).toHaveBeenCalledTimes(2);
    expect(useAppStore.getState().selectedChildId).toBe(maria.studentId);

    await act(async () => {
      resolveSlowRefetch?.([alexey, maria]);
    });

    await waitFor(() => {
      expect(useAppStore.getState().selectedChildId).toBe(maria.studentId);
      expect(
        screen.getByRole('heading', { name: 'Поступление в Колледж ГУАП на 10.02.05' }),
      ).toBeVisible();
    });
  });

  it('shows 404 for unknown code and 409 for duplicate link in demo mode', async () => {
    const user = userEvent.setup();
    authenticateParent('mock');
    const onClose = vi.fn();

    const firstModal = renderWithProviders(<LinkChildModal open onClose={onClose} demo />);
    const dialog = within(screen.getByRole('dialog'));
    const input = dialog.getByLabelText('Код доступа из профиля ученика');
    const submit = dialog.getByRole('button', { name: 'Привязать профиль' });

    await user.type(input, 'WRONG1');
    await user.click(submit);

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Код доступа не найден. Проверьте код в профиле школьника',
    );
    expect(onClose).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, 'guap26');
    await user.click(submit);

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    firstModal.unmount();

    const onCloseSecond = vi.fn();
    renderWithProviders(<LinkChildModal open onClose={onCloseSecond} demo />);
    const secondDialog = within(screen.getByRole('dialog'));
    await user.type(secondDialog.getByLabelText('Код доступа из профиля ученика'), 'GUAP26');
    await user.click(secondDialog.getByRole('button', { name: 'Привязать профиль' }));

    expect(await secondDialog.findByRole('alert')).toHaveTextContent(
      'Код уже использован или профиль ребёнка уже привязан к вашему аккаунту',
    );
    expect(onCloseSecond).not.toHaveBeenCalled();
  });

  it('renders cleanly without 4.55 fallback when goalSpecialty or passingGpa is null', async () => {
    authenticateParent('api');
    const { alexey, alexeyOverview } = getTwoChildrenFixtures();
    const overviewWithoutThreshold: ParentChildOverview = {
      ...alexeyOverview,
      goalSpecialty: {
        id: 'spec-no-cutoff',
        code: '24.03.01',
        title: 'Ракетные комплексы и космонавтика',
        instituteName: 'Институт аэрокосмических приборов и систем ГУАП',
        passingGpa: null,
      },
      gpaReadinessPercent: null,
      diagnostics: alexeyOverview.diagnostics
        ? {
            ...alexeyOverview.diagnostics,
            recommendedSpecialties: [
              {
                id: 'spec-no-cutoff',
                code: '24.03.01',
                title: 'Ракетные комплексы и космонавтика',
                instituteName: 'Институт аэрокосмических приборов и систем ГУАП',
                passingGpa: null,
              },
            ],
          }
        : null,
    };

    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([alexey]);
    vi.spyOn(parentRepository, 'getChildOverview').mockResolvedValue(overviewWithoutThreshold);

    const dashboardView = renderWithProviders(<ParentDashboardPage />);
    expect(await screen.findByText('Порог не задан')).toBeVisible();
    expect(screen.getByText('Проходной балл не указан')).toBeVisible();
    expect(document.body.textContent ?? '').not.toContain('4.55');
    dashboardView.unmount();

    const progressView = renderWithProviders(<ParentProgressPage />, {
      initialEntries: ['/parent/progress?tab=diagnostics'],
    });
    expect(await screen.findByText('Проходной балл не указан')).toBeVisible();
    expect(document.body.textContent ?? '').not.toContain('4.55');
    progressView.unmount();
  });

  it('does not scale exam scores > 5 into fake GPA and renders passingConditions explicitly', async () => {
    expect(normalizeGpa(245)).toBeNull();
    expect(normalizeGpa(1.5)).toBeNull();
    expect(normalizeGpa(4.68)).toBe(4.68);
    expect(calculateGpaReadiness(null, 4.65)).toBeNull();

    authenticateParent('api');
    const { alexey, alexeyOverview } = getTwoChildrenFixtures();
    const overviewWithExamOnly: ParentChildOverview = {
      ...alexeyOverview,
      student: {
        ...alexeyOverview.student,
        gpa: null,
      },
      goalSpecialty: {
        id: 'spec-paid-part-time',
        code: '15.02.10',
        title: 'Мехатроника и робототехника',
        instituteName: 'Колледж (ФПТИ) СПО ГУАП',
        passingGpa: 3.9,
        passingConditions: {
          year: 2025,
          baseGrade: 'GRADE_9',
          fundingType: 'PAID',
          studyForm: 'PART_TIME',
          placesCount: 40,
        },
      },
      gpaReadinessPercent: null,
    };

    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([
      { ...alexey, student: { ...alexey.student, gpa: null } },
    ]);
    vi.spyOn(parentRepository, 'getChildOverview').mockResolvedValue(overviewWithExamOnly);

    const view = renderWithProviders(<ParentDashboardPage />);
    expect(await screen.findByText('Не указан')).toBeVisible();
    expect(screen.getByText('Балл не указан')).toBeVisible();
    expect(screen.queryByText(/Готовность:/)).not.toBeInTheDocument();
    expect(
      screen.getByText('Проходной ориентир: 3.90 · 9 кл., платное, очно-заочная, 2025'),
    ).toBeVisible();
    view.unmount();
  });

  it('displays actual education level and organization affiliation for VO and partner programs', async () => {
    authenticateParent('api');
    const { alexey, alexeyOverview } = getTwoChildrenFixtures();
    const overviewWithMixedPrograms: ParentChildOverview = {
      ...alexeyOverview,
      goalSpecialty: {
        id: 'spec-vo-guap',
        code: '24.03.01',
        title: 'Ракетные комплексы и космонавтика',
        instituteName: 'Институт аэрокосмических приборов и систем ГУАП',
        organizationName: 'ГУАП',
        level: 'VO_BACHELOR',
        passingGpa: null,
      },
      gpaReadinessPercent: null,
      diagnostics: alexeyOverview.diagnostics
        ? {
            ...alexeyOverview.diagnostics,
            recommendedSpecialties: [
              {
                id: 'spec-vo-guap',
                code: '24.03.01',
                title: 'Ракетные комплексы и космонавтика',
                instituteName: 'Институт аэрокосмических приборов и систем ГУАП',
                organizationName: 'ГУАП',
                level: 'VO_BACHELOR',
                passingGpa: null,
              },
              {
                id: 'spec-spo-itmo',
                code: '09.02.07',
                title: 'Информационные системы и программирование',
                instituteName: 'Факультет СПО',
                organizationName: 'ИТМО',
                level: 'SPO',
                passingGpa: 4.4,
              },
            ],
          }
        : null,
    };

    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([alexey]);
    vi.spyOn(parentRepository, 'getChildOverview').mockResolvedValue(overviewWithMixedPrograms);

    const dashboardView = renderWithProviders(<ParentDashboardPage />);
    expect(await screen.findByText('Целевая специальность · ВО (бакалавриат)')).toBeVisible();
    expect(screen.getByText('Институт аэрокосмических приборов и систем ГУАП')).toBeVisible();
    dashboardView.unmount();

    const progressView = renderWithProviders(<ParentProgressPage />, {
      initialEntries: ['/parent/progress?tab=diagnostics'],
    });
    const diagnosticsPanel = await screen.findByRole('tabpanel', { name: 'Диагностика' });
    expect(
      within(diagnosticsPanel).getByRole('heading', { name: 'Рекомендованные специальности' }),
    ).toBeVisible();
    expect(
      within(diagnosticsPanel).getByText(
        'ВО (бакалавриат) · Институт аэрокосмических приборов и систем ГУАП',
      ),
    ).toBeVisible();
    expect(within(diagnosticsPanel).getByText('СПО · ИТМО · Факультет СПО')).toBeVisible();
    expect(diagnosticsPanel.textContent ?? '').not.toContain('СПО ГУАП');
    progressView.unmount();
  });
});
