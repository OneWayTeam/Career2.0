import { ApiError } from '@career-nav/api-contracts';
import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
import {
  type ParentChildReport,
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
import { ParentConsentsPage } from './ParentConsentsPage';
import { ParentReportsPage } from './ParentReportsPage';

vi.mock('@/config/env', () => ({
  env: {
    apiUrl: 'https://api.example/api/v1',
    dataSource: 'api',
    appName: 'Карьерный навигатор ГУАП',
  },
}));

const INITIAL_AUTH_STATE = useAuthStore.getState();
const FORBIDDEN_LEGAL_RE = /152-?\s*фз|фз-?\s*152|федеральн\w*\s+закон|ст\.\s*9/i;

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

function authenticateParent(source: 'api' | 'mock' = 'api') {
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
  };
  useAuthStore.setState({
    user,
    activeOrgSubRole: undefined,
    session: { user, source, onboardingCompleted: true },
    status: 'authenticated',
    isBusy: false,
  });
}

function renderReportsPage(ui: ReactNode = <ParentReportsPage />) {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  return render(
    <QueryClientProvider client={testQueryClient}>
      <MemoryRouter initialEntries={['/parent/reports']}>
        <ThemeProvider>
          <ToastProvider>{ui}</ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function makeChildFixture(): ParentChildSummary {
  return structuredClone(parentDemoData.getChildren()[0]!);
}

function makeReportFixture(): ParentChildReport {
  return structuredClone(parentDemoData.getReport('demo-student-alexey'));
}

let restoreDialogMethods: (() => void) | null = null;

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  restoreDialogMethods = installNativeDialogMethods();
  resetDemoParentState();
  appQueryClient.clear();
  useAppStore.setState({
    selectedChildId: null,
    unreadNotificationsCount: 0,
    hasSyncedUnreadCount: false,
    isOffline: false,
  });
  useAuthStore.setState(INITIAL_AUTH_STATE);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  restoreDialogMethods?.();
  restoreDialogMethods = null;
});

describe('ParentReportsPage', () => {
  it('renders separate budget and paid quotas, GPA scale, trials, diagnostics, recommendations, and calls window.print()', async () => {
    authenticateParent('api');
    const child = makeChildFixture();
    const report = makeReportFixture();
    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([child]);
    vi.spyOn(parentRepository, 'getChildReport').mockResolvedValue(report);
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => undefined);

    const { container } = renderReportsPage();

    expect(
      await screen.findByRole('heading', { name: 'Целевая специальность и условия приёма' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Высокие шансы')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Бюджет' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Платное' })).toBeInTheDocument();
    expect(screen.getByText('4.55')).toBeInTheDocument();
    expect(screen.getByText('3.95')).toBeInTheDocument();
    expect(screen.getByText(/145\s?000 ₽ \/ год/)).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Готовность по среднему баллу аттестата' }),
    ).toBeInTheDocument();

    expect(screen.getByText('Онлайн')).toBeInTheDocument();
    expect(screen.getByText('Офлайн')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Перейти к согласиям/i })).toHaveAttribute(
      'href',
      '/parent/consents',
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Распечатать отчёт' }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    expect(container.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
  });

  it('shows explicit 0-places badges and preserves actual VO/partner level and affiliation', async () => {
    authenticateParent('api');
    const child = makeChildFixture();
    const report = makeReportFixture();
    report.targetSpecialty = {
      ...report.targetSpecialty!,
      code: '09.03.04',
      title: 'Программная инженерия',
      level: 'VO_BACHELOR',
      organizationName: 'Университет-партнёр',
      instituteName: 'Институт цифровых технологий',
      campaignYear: 2026,
      activePassingGpa: 4.15,
      activePassingConditions: {
        year: 2026,
        baseGrade: 'GRADE_11',
        fundingType: 'PAID',
        studyForm: 'FULL_TIME',
        placesCount: 30,
      },
      budget: {
        year: 2026,
        studyForm: 'FULL_TIME',
        passingGpa: null,
        placesCount: 0,
        available: false,
        tuitionPerYearRub: null,
      },
      paid: {
        year: 2026,
        studyForm: 'FULL_TIME',
        passingGpa: 4.15,
        placesCount: 30,
        available: true,
        tuitionPerYearRub: 210000,
      },
      admissionChance: {
        band: 'HIGH',
        delta: 0.53,
        readinessPercent: 100,
        comparedAgainst: 'PAID',
      },
    };

    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([child]);
    vi.spyOn(parentRepository, 'getChildReport').mockResolvedValue(report);

    renderReportsPage();

    expect(await screen.findByText('Программная инженерия')).toBeInTheDocument();
    expect(screen.getByText('ВО (бакалавриат)')).toBeInTheDocument();
    expect(
      screen.getByText('Университет-партнёр · Институт цифровых технологий'),
    ).toBeInTheDocument();
    expect(screen.getByText('Нет бюджетных мест')).toBeInTheDocument();
    expect(screen.queryByText('СПО ГУАП')).not.toBeInTheDocument();
  });

  it('renders explicit fallback when student GPA is null', async () => {
    authenticateParent('api');
    const child = makeChildFixture();
    child.student.gpa = null;
    const report = makeReportFixture();
    report.student.gpa = null;
    report.targetSpecialty = {
      ...report.targetSpecialty!,
      admissionChance: null,
    };

    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([child]);
    vi.spyOn(parentRepository, 'getChildReport').mockResolvedValue(report);

    renderReportsPage();

    expect(await screen.findByText('Не указан')).toBeInTheDocument();
    expect(screen.getByText('Балл не указан')).toBeInTheDocument();
    expect(
      screen.queryByRole('progressbar', { name: 'Готовность по среднему баллу аттестата' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Высокие шансы')).not.toBeInTheDocument();
  });

  it('hides restricted sections according to visibilityScope', async () => {
    authenticateParent('api');
    const child = makeChildFixture();
    const report = makeReportFixture();
    report.visibilityScope = {
      canViewDiagnostics: false,
      canViewTrials: false,
      canViewRoadmap: false,
    };
    report.diagnosticsSummary = null;
    report.trialsSummary = null;
    report.roadmapSummary = null;

    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([child]);
    vi.spyOn(parentRepository, 'getChildReport').mockResolvedValue(report);

    renderReportsPage();

    const restrictedMessages = await screen.findAllByText('Доступ ограничен настройками ребёнка');
    expect(restrictedMessages).toHaveLength(3);
  });

  it('shows empty state with link button when no children are linked', async () => {
    authenticateParent('api');
    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([]);

    renderReportsPage();

    expect(await screen.findByText('Отчёты пока недоступны')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Привязать ребёнка' })).toBeInTheDocument();
  });

  it('demo reports contain zero prohibited legal references', async () => {
    authenticateParent('mock');
    const { container } = renderReportsPage();

    await waitFor(() => {
      expect(screen.getByText('Алексей Соколов')).toBeInTheDocument();
    });

    expect(container.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
    expect(document.body.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
    expect(JSON.stringify(parentDemoData.getReport('demo-student-alexey'))).not.toMatch(
      FORBIDDEN_LEGAL_RE,
    );
    expect(JSON.stringify(parentDemoData.getReport('demo-student-maria'))).not.toMatch(
      FORBIDDEN_LEGAL_RE,
    );
  });

  it('switches between 2 linked children and updates GPA, budget/paid cutoffs, and recommendations', async () => {
    authenticateParent('api');
    const child1 = makeChildFixture();
    const child2 = structuredClone(parentDemoData.linkByCode('GUAP26'));
    const report1 = makeReportFixture();
    const report2 = structuredClone(parentDemoData.getReport(child2.studentId));

    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([child1, child2]);
    vi.spyOn(parentRepository, 'setActiveChild').mockResolvedValue(undefined);
    const reportSpy = vi
      .spyOn(parentRepository, 'getChildReport')
      .mockImplementation(async (studentId) =>
        studentId === child2.studentId ? report2 : report1,
      );

    renderReportsPage();

    expect(await screen.findByText('4.55')).toBeInTheDocument();
    expect(screen.getByText('3.95')).toBeInTheDocument();
    expect(
      screen.getByText('Удержать запас среднего балла аттестата для 09.02.07'),
    ).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Мария Соколова/i }));

    await waitFor(() => {
      expect(reportSpy).toHaveBeenCalledWith(child2.studentId, expect.anything());
    });
    expect(await screen.findByText('4.62')).toBeInTheDocument();
    expect(screen.getByText('4.10')).toBeInTheDocument();
    expect(
      screen.getByText('Сверить комплект документов к подаче оригинала аттестата'),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
  });
});

describe('ParentConsentsPage', () => {
  it('renders registry, status filters with live counts, child/purpose/required labels, and filters client-side', async () => {
    authenticateParent('api');
    const demoBundle = parentDemoData.getConsents();
    vi.spyOn(parentRepository, 'listConsents').mockResolvedValue(demoBundle);

    const { container } = renderReportsPage(<ParentConsentsPage />);

    expect(await screen.findByRole('heading', { name: 'Согласия родителей' })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: /Все\s*\(3\)/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: /Ожидают\s*\(1\)/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Подписаны\s*\(1\)/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Отозваны\s*\(1\)/ })).toBeInTheDocument();

    expect(
      screen.getByText('Участие в профпробах и передача анкеты в приёмную комиссию'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Обязательное').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Временно отключено/)).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /Ожидают\s*\(1\)/ }));
    expect(
      screen.getByText('Участие в профпробах и передача анкеты в приёмную комиссию'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Персональные рекомендации по специальностям'),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Подписаны\s*\(1\)/ }));
    expect(screen.getByText('Правила обработки данных профиля абитуриента')).toBeInTheDocument();
    expect(
      screen.queryByText('Персональные рекомендации по специальностям'),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Отозваны\s*\(1\)/ }));
    expect(screen.getByText('Персональные рекомендации по специальностям')).toBeInTheDocument();
    expect(screen.getByText('Мария Соколова')).toBeInTheDocument();

    expect(container.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
    expect(document.body.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
  });

  it('opens read-only document preview modal and shows zero forbidden legal citations', async () => {
    authenticateParent('mock');
    const { container } = renderReportsPage(<ParentConsentsPage />);

    const buttons = await screen.findAllByRole('button', { name: 'Текст документа' });
    const user = userEvent.setup();
    await user.click(buttons[0]!);

    expect(
      await screen.findByText(/Настоящим подтверждаю согласие на участие ребёнка/),
    ).toBeInTheDocument();
    expect(container.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
    expect(JSON.stringify(parentDemoData.getConsents())).not.toMatch(FORBIDDEN_LEGAL_RE);

    await user.click(screen.getAllByRole('button', { name: 'Закрыть' })[0]!);
  });

  it('strips markdown heading prefixes and preserves paragraph breaks in document modal', async () => {
    authenticateParent('api');
    const demoBundle = parentDemoData.getConsents();
    demoBundle.consents[0]!.documentBody =
      '# Политика обработки данных\n\nПервый абзац документа.\n\nВторой абзац документа.';
    vi.spyOn(parentRepository, 'listConsents').mockResolvedValue(demoBundle);

    renderReportsPage(<ParentConsentsPage />);

    const buttons = await screen.findAllByRole('button', { name: 'Текст документа' });
    const user = userEvent.setup();
    await user.click(buttons[0]!);

    expect(await screen.findByText('Политика обработки данных')).toBeInTheDocument();
    expect(screen.getByText('Первый абзац документа.')).toBeInTheDocument();
    expect(screen.getByText('Второй абзац документа.')).toBeInTheDocument();
    expect(screen.queryByText(/#\s*Политика/)).not.toBeInTheDocument();
  });

  it('renders empty state per filter with reset button when no consents match status', async () => {
    authenticateParent('api');
    const onlySigned = parentDemoData.getConsents();
    const signedItems = onlySigned.consents.filter((item) => item.status === 'SIGNED');
    vi.spyOn(parentRepository, 'listConsents').mockResolvedValue({
      consents: signedItems,
      counts: {
        all: signedItems.length,
        pending: 0,
        signed: signedItems.length,
        revoked: 0,
      },
    });

    renderReportsPage(<ParentConsentsPage />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('tab', { name: /Отозваны\s*\(0\)/ }));
    expect(screen.getByText('Нет отозванных согласий')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Показать все согласия' }));
    expect(screen.getByText('Правила обработки данных профиля абитуриента')).toBeInTheDocument();
  });

  it('signs a PENDING consent via Sign Modal with checkbox gate, updates counts immediately, and shows Toast', async () => {
    authenticateParent('api');
    const bundle = parentDemoData.getConsents();
    const pendingItem = bundle.consents.find((item) => item.status === 'PENDING')!;
    const signedResponse = {
      ...pendingItem,
      id: 'signed-consent-uuid-1',
      status: 'SIGNED' as const,
      signedAt: '2026-09-18T12:00:00.000Z',
      revokedAt: null,
      withdrawalReason: null,
      updatedAt: '2026-09-18T12:00:00.000Z',
    };

    const listSpy = vi
      .spyOn(parentRepository, 'listConsents')
      .mockResolvedValueOnce(bundle)
      .mockResolvedValue({
        consents: bundle.consents.map((item) =>
          item.id === pendingItem.id ? signedResponse : item,
        ),
        counts: { all: 3, pending: 0, signed: 2, revoked: 1 },
      });
    const signSpy = vi.spyOn(parentRepository, 'signConsent').mockResolvedValue(signedResponse);

    const { container } = renderReportsPage(<ParentConsentsPage />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Подписать' }));

    const submitBtn = screen.getByRole('button', { name: 'Подписать согласие' });
    expect(submitBtn).toBeDisabled();
    expect(container.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);

    await user.click(
      screen.getByRole('checkbox', {
        name: 'Я ознакомился(ась) с условиями и подтверждаю согласие законного представителя',
      }),
    );
    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);

    await waitFor(() => {
      expect(signSpy).toHaveBeenCalledWith(
        { id: pendingItem.id, subjectUserId: pendingItem.subjectUserId },
        false,
      );
    });
    expect((await screen.findAllByText('Согласие подписано')).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByRole('tab', { name: /Ожидают\s*\(0\)/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Подписаны\s*\(2\)/ })).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalled();
  });

  it('withdraws a SIGNED consent via Withdraw Modal with consequences warning, updates counts, and shows Toast', async () => {
    authenticateParent('api');
    const bundle = parentDemoData.getConsents();
    const signedItem = bundle.consents.find((item) => item.status === 'SIGNED')!;
    const revokedResponse = {
      ...signedItem,
      status: 'REVOKED' as const,
      revokedAt: '2026-09-19T14:00:00.000Z',
      withdrawalReason: 'Временно приостанавливаем участие',
      updatedAt: '2026-09-19T14:00:00.000Z',
    };

    vi.spyOn(parentRepository, 'listConsents')
      .mockResolvedValueOnce(bundle)
      .mockResolvedValue({
        consents: bundle.consents.map((item) =>
          item.id === signedItem.id ? revokedResponse : item,
        ),
        counts: { all: 3, pending: 1, signed: 0, revoked: 2 },
      });
    const withdrawSpy = vi
      .spyOn(parentRepository, 'withdrawConsent')
      .mockResolvedValue(revokedResponse);

    const { container } = renderReportsPage(<ParentConsentsPage />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Отозвать' }));

    expect(
      screen.getByText('Что изменится после отзыва подтверждения политики данных'),
    ).toBeInTheDocument();
    expect(screen.getByText(/журнале аудита/i)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);

    const reasonInput = screen.getByLabelText('Причина отзыва (необязательно)');
    await user.type(reasonInput, 'Временно приостанавливаем участие');
    await user.click(screen.getByRole('button', { name: 'Отозвать согласие' }));

    await waitFor(() => {
      expect(withdrawSpy).toHaveBeenCalledWith(
        signedItem.id,
        'Временно приостанавливаем участие',
        false,
      );
    });
    expect((await screen.findAllByText('Согласие отозвано')).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByRole('tab', { name: /Подписаны\s*\(0\)/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Отозваны\s*\(2\)/ })).toBeInTheDocument();
    expect(screen.getByText('Причина: Временно приостанавливаем участие')).toBeInTheDocument();
  });

  it('re-signs a REVOKED consent in demo mode via «Подписать снова» and updates demo state', async () => {
    authenticateParent('mock');
    const { container } = renderReportsPage(<ParentConsentsPage />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Подписать снова' }));

    const submitBtn = screen.getByRole('button', { name: 'Подписать согласие' });
    expect(submitBtn).toBeDisabled();

    await user.click(
      screen.getByRole('checkbox', {
        name: 'Я ознакомился(ась) с условиями и подтверждаю согласие законного представителя',
      }),
    );
    await user.click(submitBtn);

    expect((await screen.findAllByText('Согласие подписано')).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByRole('tab', { name: /Отозваны\s*\(0\)/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Подписаны\s*\(2\)/ })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
  });

  it('shows error Toast and inline alert when signConsent fails on server', async () => {
    authenticateParent('api');
    const bundle = parentDemoData.getConsents();
    vi.spyOn(parentRepository, 'listConsents').mockResolvedValue(bundle);
    vi.spyOn(parentRepository, 'signConsent').mockRejectedValue(new Error('Network error'));

    renderReportsPage(<ParentConsentsPage />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Подписать' }));
    await user.click(
      screen.getByRole('checkbox', {
        name: 'Я ознакомился(ась) с условиями и подтверждаю согласие законного представителя',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Подписать согласие' }));

    const alerts = await screen.findAllByText('Не удалось подписать согласие. Попробуйте ещё раз.');
    expect(alerts.length).toBeGreaterThanOrEqual(1);
  });

  it('sanitizes dirty server strings (152-ФЗ, ФЗ-152, Федеральный закон, Ст. 9) across view, sign, and withdraw modals', async () => {
    authenticateParent('api');
    vi.spyOn(apiClient, 'request').mockResolvedValue({
      consents: [
        {
          id: 'dirty-pending-1',
          documentId: 'doc-dirty-1',
          documentType: 'MINOR_DATA_CONSENT',
          subjectUserId: '11111111-1111-4111-8111-111111111111',
          subjectName: 'Алексей Соколов',
          status: 'PENDING',
          friendlyTitle: 'Согласие на участие в профпробах (152-ФЗ)',
          purpose: 'Обработка анкеты согласно Федеральный закон № 152-ФЗ и Ст. 9.',
          isRequired: true,
          documentVersion: '2.1',
          documentBody:
            '# Согласие по ФЗ-152\n\nНастоящим подтверждаю согласие (Федеральный закон о персональных данных, Ст. 9) на участие в профпробах Колледжа ГУАП.',
          signedAt: null,
          revokedAt: null,
          withdrawalReason: null,
          updatedAt: '2026-09-20T10:00:00.000Z',
        },
        {
          id: 'dirty-signed-1',
          documentId: 'doc-dirty-2',
          documentType: 'PRIVACY_POLICY',
          subjectUserId: '11111111-1111-4111-8111-111111111111',
          subjectName: 'Алексей Соколов',
          status: 'SIGNED',
          friendlyTitle: 'Правила обработки данных ФЗ-152',
          purpose: 'Хранение профиля без нарушений Ст. 9.',
          isRequired: true,
          documentVersion: '1.3',
          documentBody: 'Условия хранения профиля абитуриента (152-ФЗ, Ст. 9).',
          signedAt: '2026-09-01T10:00:00.000Z',
          revokedAt: null,
          withdrawalReason: null,
          updatedAt: '2026-09-01T10:00:00.000Z',
        },
      ],
    });

    const { container } = renderReportsPage(<ParentConsentsPage />);
    expect(await screen.findByText(/Согласие на участие в профпробах/)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
    expect(document.body.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);

    const user = userEvent.setup();
    const viewButtons = screen.getAllByRole('button', { name: 'Текст документа' });
    await user.click(viewButtons[0]!);
    expect(
      await screen.findByText(/Настоящим подтверждаю согласие.*на участие в профпробах/i),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
    await user.click(screen.getAllByRole('button', { name: 'Закрыть' })[0]!);

    await user.click(screen.getByRole('button', { name: 'Подписать' }));
    expect(screen.getByRole('button', { name: 'Подписать согласие' })).toBeDisabled();
    expect(document.body.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
    await user.click(screen.getByRole('button', { name: 'Отмена' }));

    await user.click(screen.getByRole('button', { name: 'Отозвать' }));
    expect(
      screen.getByText('Что изменится после отзыва подтверждения политики данных'),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(FORBIDDEN_LEGAL_RE);
  });

  it('PR #12 regression: signer permissions, per-doc withdrawal consequences, tablist keyboard nav, Russian API errors, separate app specialty, and scoped print class', async () => {
    const user = userEvent.setup();
    authenticateParent('api');

    // 1. Report with active application for a DIFFERENT specialty + print class lifecycle
    vi.spyOn(parentRepository, 'listChildren').mockResolvedValue([
      parentDemoData.getChildren()[0]!,
    ]);
    const baseReport = parentDemoData.getReport('demo-student-alexey');
    vi.spyOn(parentRepository, 'getChildReport').mockResolvedValue({
      ...baseReport,
      activeApplication: {
        id: 'app-other-1',
        specialtyId: 'spec-09-02-01',
        specialtyCode: '09.02.01',
        specialtyTitle: 'Компьютерные системы и комплексы',
        specialtyLevel: 'SPO',
        organizationName: 'Колледж ГУАП',
        matchesTargetSpecialty: false,
        baseGrade: 'GRADE_9',
        fundingType: 'PAID',
        status: 'IN_REVIEW',
        submittedAt: '2026-09-18T10:00:00.000Z',
      },
    });

    const reportRender = renderReportsPage(<ParentReportsPage />);
    expect(
      await screen.findByText('Активная заявка подана на другую специальность'),
    ).toBeInTheDocument();
    expect(screen.getByText('09.02.01 · Компьютерные системы и комплексы')).toBeInTheDocument();
    expect(document.documentElement.classList.contains('parent-print-report-active')).toBe(true);
    reportRender.unmount();
    expect(document.documentElement.classList.contains('parent-print-report-active')).toBe(false);

    // 2. Consents: another signer read-only, unlinked revoked read-only, keyboard nav, per-doc consequences, Russian ApiError
    vi.spyOn(parentRepository, 'listConsents').mockResolvedValue({
      consents: [
        {
          id: 'consent-other-signer',
          documentId: 'doc-minor-2',
          documentType: 'MINOR_DATA_CONSENT',
          subjectUserId: 'child-1',
          signerUserId: 'parent-other',
          subjectName: 'Алексей Соколов',
          status: 'SIGNED',
          isOwnConsent: false,
          isCurrentEdition: true,
          canSign: false,
          canWithdraw: false,
          friendlyTitle: 'Согласие законного представителя',
          purpose: 'Участие в профпробах',
          isRequired: true,
          documentVersion: '2.0',
          documentBody: 'Текст согласия.',
          signedAt: '2026-09-01T10:00:00.000Z',
          revokedAt: null,
          withdrawalReason: null,
          updatedAt: '2026-09-01T10:00:00.000Z',
        },
        {
          id: 'consent-own-unlinked-revoked',
          documentId: 'doc-minor-1',
          documentType: 'MINOR_DATA_CONSENT',
          subjectUserId: 'child-old',
          signerUserId: 'parent-1',
          subjectName: 'Бывший профиль',
          status: 'REVOKED',
          isOwnConsent: true,
          isCurrentEdition: true,
          canSign: false,
          canWithdraw: false,
          friendlyTitle: 'Согласие законного представителя (архив)',
          purpose: 'Участие в профпробах',
          isRequired: true,
          documentVersion: '1.0',
          documentBody: 'Текст согласия.',
          signedAt: '2026-08-01T10:00:00.000Z',
          revokedAt: '2026-09-10T10:00:00.000Z',
          withdrawalReason: 'Отзыв после отключения связи',
          updatedAt: '2026-09-10T10:00:00.000Z',
        },
        {
          id: 'consent-own-ai-signed',
          documentId: 'doc-ai-1',
          documentType: 'AI_PROCESSING_NOTICE',
          subjectUserId: 'parent-1',
          signerUserId: 'parent-1',
          subjectName: 'Елена Соколова',
          status: 'SIGNED',
          isOwnConsent: true,
          isCurrentEdition: true,
          canSign: false,
          canWithdraw: true,
          friendlyTitle: 'Уведомление об ИИ-ассистенте «Нави»',
          purpose: 'Персональные подсказки',
          isRequired: false,
          documentVersion: '1.0',
          documentBody: 'Текст уведомления.',
          signedAt: '2026-09-01T10:00:00.000Z',
          revokedAt: null,
          withdrawalReason: null,
          updatedAt: '2026-09-01T10:00:00.000Z',
        },
      ],
      counts: { all: 3, pending: 0, signed: 2, revoked: 1 },
    });

    vi.spyOn(parentRepository, 'withdrawConsent').mockRejectedValue(
      new ApiError({
        code: 'FORBIDDEN',
        statusCode: 403,
        message: 'Only the original signer can withdraw this consent',
      }),
    );

    renderReportsPage(<ParentConsentsPage />);
    expect(await screen.findByText('Оформлено другим представителем')).toBeInTheDocument();
    expect(
      screen.getByText('Связь с профилем отключена — повторная подпись недоступна'),
    ).toBeInTheDocument();
    // Only the own signed consent gets an «Отозвать» button
    expect(screen.getAllByRole('button', { name: 'Отозвать' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Подписать снова' })).not.toBeInTheDocument();

    // Keyboard navigation on filter tablist
    const allTab = screen.getByRole('tab', { name: /Все/ });
    const pendingTab = screen.getByRole('tab', { name: /Ожидают/ });
    const revokedTab = screen.getByRole('tab', { name: /Отозваны/ });
    allTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(pendingTab).toHaveAttribute('aria-selected', 'true');
    expect(pendingTab).toHaveFocus();
    await user.keyboard('{End}');
    expect(revokedTab).toHaveAttribute('aria-selected', 'true');
    expect(revokedTab).toHaveFocus();
    await user.keyboard('{Home}');
    expect(allTab).toHaveAttribute('aria-selected', 'true');
    expect(allTab).toHaveFocus();

    // Per-document withdrawal copy for AI_PROCESSING_NOTICE + Russian ApiError translation
    await user.click(screen.getByRole('button', { name: 'Отозвать' }));
    expect(
      screen.getByText('Что изменится после отзыва уведомления об ИИ-ассистенте'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/будут ограничены запись/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Отозвать согласие' }));
    const withdrawDialog = screen.getByRole('dialog');
    expect(await within(withdrawDialog).findByRole('alert')).toHaveTextContent(
      'Изменить или отозвать документ может только представитель, который его подписал.',
    );
  });

  it('keeps outdated editions in history without sign action and maps outdated-edition API conflict to Russian', async () => {
    const user = userEvent.setup();
    vi.spyOn(parentRepository, 'listConsents').mockResolvedValue({
      consents: [
        {
          id: 'consent-old-v1',
          documentId: 'doc-minor-v1',
          documentType: 'MINOR_DATA_CONSENT',
          subjectUserId: 'child-1',
          signerUserId: 'parent-1',
          subjectName: 'Алексей Соколов',
          status: 'REVOKED',
          isOwnConsent: true,
          isCurrentEdition: false,
          canSign: false,
          canWithdraw: false,
          friendlyTitle: 'Согласие представителя (версия 1.0)',
          purpose: 'Архивная редакция согласия.',
          isRequired: true,
          documentVersion: '1.0',
          documentBody: 'Архивный текст.',
          signedAt: '2025-09-01T10:00:00.000Z',
          revokedAt: '2026-01-10T10:00:00.000Z',
          withdrawalReason: 'Переход на новую редакцию',
          updatedAt: '2026-01-10T10:00:00.000Z',
        },
        {
          id: 'pending:doc-minor-v2:child-1',
          documentId: 'doc-minor-v2',
          documentType: 'MINOR_DATA_CONSENT',
          subjectUserId: 'child-1',
          signerUserId: 'parent-1',
          subjectName: 'Алексей Соколов',
          status: 'PENDING',
          isOwnConsent: true,
          isCurrentEdition: true,
          canSign: true,
          canWithdraw: false,
          friendlyTitle: 'Согласие представителя (версия 2.0)',
          purpose: 'Действующая редакция согласия.',
          isRequired: true,
          documentVersion: '2.0',
          documentBody: 'Актуальный текст.',
          signedAt: null,
          revokedAt: null,
          withdrawalReason: null,
          updatedAt: '2026-06-01T10:00:00.000Z',
        },
      ],
      counts: { all: 2, pending: 1, signed: 0, revoked: 1 },
    });

    vi.spyOn(parentRepository, 'signConsent').mockRejectedValue(
      new ApiError({
        code: 'CONFLICT',
        statusCode: 409,
        message:
          'Outdated legal document edition cannot be signed; sign the current edition instead',
      }),
    );

    renderReportsPage(<ParentConsentsPage />);
    expect(await screen.findByText('Согласие представителя (версия 1.0)')).toBeInTheDocument();
    expect(
      screen.getByText('Устаревшая редакция (архив) — подписание недоступно'),
    ).toBeInTheDocument();
    // Only the current edition gets a «Подписать» button; archived edition has no «Подписать снова»
    expect(screen.getAllByRole('button', { name: 'Подписать' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Подписать снова' })).not.toBeInTheDocument();

    // If API still returns outdated-edition conflict (race condition), show Russian explanation
    await user.click(screen.getByRole('button', { name: 'Подписать' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('checkbox'));
    await user.click(within(dialog).getByRole('button', { name: 'Подписать согласие' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Устаревшую редакцию документа подписать нельзя. Подпишите действующую редакцию.',
    );
  });

  it('uses conditional withdrawal wording when a co-parent holds an active signature for MINOR_DATA_CONSENT', async () => {
    const user = userEvent.setup();
    vi.spyOn(parentRepository, 'listConsents').mockResolvedValue({
      consents: [
        {
          id: 'consent-minor-own',
          documentId: 'doc-minor-v2',
          documentType: 'MINOR_DATA_CONSENT',
          subjectUserId: 'child-1',
          signerUserId: 'parent-1',
          subjectName: 'Алексей Соколов',
          status: 'SIGNED',
          isOwnConsent: true,
          isCurrentEdition: true,
          canSign: false,
          canWithdraw: true,
          friendlyTitle: 'Согласие представителя (версия 2.0)',
          purpose: 'Подтверждение участия ребёнка.',
          isRequired: true,
          documentVersion: '2.0',
          documentBody: 'Актуальный текст.',
          signedAt: '2026-09-01T10:00:00.000Z',
          revokedAt: null,
          withdrawalReason: null,
          updatedAt: '2026-09-01T10:00:00.000Z',
        },
        {
          id: 'consent-minor-coparent',
          documentId: 'doc-minor-v2',
          documentType: 'MINOR_DATA_CONSENT',
          subjectUserId: 'child-1',
          signerUserId: 'parent-2',
          subjectName: 'Алексей Соколов',
          status: 'SIGNED',
          isOwnConsent: false,
          isCurrentEdition: true,
          canSign: false,
          canWithdraw: false,
          friendlyTitle: 'Согласие представителя (версия 2.0)',
          purpose: 'Подтверждение участия ребёнка.',
          isRequired: true,
          documentVersion: '2.0',
          documentBody: 'Актуальный текст.',
          signedAt: '2026-09-02T10:00:00.000Z',
          revokedAt: null,
          withdrawalReason: null,
          updatedAt: '2026-09-02T10:00:00.000Z',
        },
      ],
      counts: { all: 2, pending: 0, signed: 2, revoked: 0 },
    });

    renderReportsPage(<ParentConsentsPage />);
    await user.click(await screen.findByRole('button', { name: 'Отозвать' }));
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(/остаётся действующая подпись другого законного представителя/i),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/напоминание не появится/i)).toBeInTheDocument();
  });
});
