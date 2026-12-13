import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { naviRepository } from '@/services/naviRepository';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { AdmissionCalculatorPage } from './AdmissionCalculatorPage';
import { AiAssistantPage } from './AiAssistantPage';
import { CareerHubLayout } from './CareerHubLayout';
import { SpecialtiesListPage } from './SpecialtiesListPage';
import { SpecialtyDetailPage } from './SpecialtyDetailPage';

vi.mock('@/config/env', () => ({
  env: {
    apiUrl: 'https://api.example/api/v1',
    dataSource: 'mock',
    appName: 'Карьерный навигатор ГУАП',
  },
}));

const INITIAL_AUTH_STATE = useAuthStore.getState();

function authenticateStudent() {
  const user: User = {
    id: 'student-admission-1',
    role: 'STUDENT',
    fullName: 'Арина Школьница',
    email: 'student@example.ru',
    orgSubRoles: [],
    emailVerified: true,
    mfaEnabled: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  useAuthStore.setState({
    user,
    session: { user, source: 'mock', onboardingCompleted: true },
    status: 'authenticated',
    isBusy: false,
  });
}

function renderPage(element: React.ReactNode, path = '/student/specialties') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <ThemeProvider>
          <ToastProvider>
            <Routes>
              <Route path="*" element={element} />
            </Routes>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  Element.prototype.scrollIntoView = vi.fn();
  authenticateStudent();
});

afterEach(() => {
  cleanup();
  useAuthStore.setState(INITIAL_AUTH_STATE);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Subgroup 1.5 admission and Navi', () => {
  it('renders exactly four admission tabs and never shows vacancies', async () => {
    renderPage(
      <CareerHubLayout activeTab="specialties">
        <SpecialtiesListPage />
      </CareerHubLayout>,
    );
    const tablist = screen.getByRole('tablist', { name: 'Разделы хаба «Поступление»' });
    expect(
      within(tablist)
        .getAllByRole('tab')
        .map((tab) => tab.textContent),
    ).toEqual(['Специальности', 'Калькулятор', 'Подбор', 'Аналитика']);
    expect(within(tablist).queryByText(/Вакансии/i)).not.toBeInTheDocument();
  });

  it('keeps zero quotas separate and displays both availability badges', async () => {
    renderPage(<SpecialtiesListPage />);
    expect(await screen.findAllByText('Только контракт')).not.toHaveLength(0);
    expect(screen.getAllByText('Только бюджет')).not.toHaveLength(0);
    expect(screen.getAllByText('нет мест')).not.toHaveLength(0);
    expect(screen.queryByText(/ЕГЭ/i)).not.toBeInTheDocument();
  });

  it('accepts a comma GPA and explains zero-seat calculations', async () => {
    const user = userEvent.setup();
    renderPage(<AdmissionCalculatorPage />, '/student/calculator');
    const input = screen.getByRole('textbox', { name: 'Средний балл аттестата' });
    await user.clear(input);
    await user.type(input, '4,75');
    expect(await screen.findByRole('heading', { name: 'Шансы при балле 4.75' })).toBeVisible();
    expect(screen.getByText('Бюджетных мест нет — расчёт по контракту')).toBeVisible();
    expect(
      screen.getAllByText('Контрактных мест нет — поступление только на бюджет'),
    ).not.toHaveLength(0);
  });

  it('calculates GPA only from entered grade counts and rejects invalid counts', async () => {
    const user = userEvent.setup();
    renderPage(<AdmissionCalculatorPage />, '/student/calculator');
    await user.click(screen.getByRole('button', { name: 'Посчитать по оценкам' }));
    expect(screen.queryByRole('heading', { name: /Шансы при балле/ })).not.toBeInTheDocument();
    const fives = screen.getByRole('textbox', { name: 'Количество оценок «5»' });
    const fours = screen.getByRole('textbox', { name: 'Количество оценок «4»' });
    await user.type(fives, '2');
    expect(screen.getByRole('heading', { name: 'Шансы при балле 5.00' })).toBeVisible();
    await user.type(fours, '3');
    expect(screen.getByRole('heading', { name: 'Шансы при балле 4.40' })).toBeVisible();
    await user.type(fours, '.5');
    expect(screen.getByText('Введите целое число от 0 до 999')).toBeVisible();
    expect(screen.queryByRole('heading', { name: /Шансы при балле/ })).not.toBeInTheDocument();
  });

  it('places quick commands immediately before the input and keeps the light header on surface', async () => {
    vi.spyOn(naviRepository, 'loadLatest').mockResolvedValue({ thread: null, messages: [] });
    renderPage(<AiAssistantPage />, '/student/navi');
    await screen.findByText('С чего начнём?');
    const quick = screen.getByTestId('navi-quick-commands');
    const form = screen.getByRole('textbox', { name: 'Сообщение Нави' }).closest('form');
    expect(quick.nextElementSibling).toBe(form);
    expect(screen.getByTestId('navi-header')).toHaveClass('navi-header');
    expect(screen.getByTestId('navi-header')).not.toHaveStyle({ backgroundColor: 'black' });
    expect(within(screen.getByTestId('navi-header')).queryByRole('img')).not.toBeInTheDocument();
  });

  it('answers repeats one and two locally and calls the backend on the third', async () => {
    const user = userEvent.setup();
    vi.spyOn(naviRepository, 'loadLatest').mockResolvedValue({ thread: null, messages: [] });
    const sendSpy = vi.spyOn(naviRepository, 'sendMessage').mockResolvedValue({
      threadId: 'api-thread',
      userMessage: {
        id: 'api-user',
        threadId: 'api-thread',
        sender: 'USER',
        content: 'Где калькулятор аттестата?',
        status: 'SENT',
        createdAt: new Date().toISOString(),
      },
      assistantMessage: {
        id: 'api-assistant',
        threadId: 'api-thread',
        sender: 'ASSISTANT',
        content: 'Ответ LLM',
        status: 'SENT',
        createdAt: new Date().toISOString(),
      },
    });
    renderPage(<AiAssistantPage />, '/student/navi');
    const input = await screen.findByRole('textbox', { name: 'Сообщение Нави' });
    const submit = screen.getByRole('button', { name: 'Отправить сообщение' });
    for (let index = 0; index < 3; index += 1) {
      await user.type(input, 'Где калькулятор аттестата?');
      await user.click(submit);
    }
    await waitFor(() => expect(sendSpy).toHaveBeenCalledTimes(1));
    expect(screen.getAllByText(/Оценить шансы на бюджет и контракт/)).toHaveLength(2);
    expect(await screen.findByText('Ответ LLM')).toBeVisible();
  });

  it('renders Markdown formatting (headings, bold, lists, tables, code blocks) in Navi replies', async () => {
    vi.spyOn(naviRepository, 'loadLatest').mockResolvedValue({
      thread: {
        id: 'md-thread',
        studentId: 'student-admission-1',
        title: 'Диалог',
        lastMessagePreview: '',
        updatedAt: '2026-12-14T00:00:00.000Z',
      },
      messages: [
        {
          id: 'md-assistant-1',
          threadId: 'md-thread',
          sender: 'ASSISTANT',
          content: [
            '### Как подключить родителя',
            '',
            '1. Открой **Профиль и код**.',
            '2. Нажми `Выпустить код`.',
            '',
            '| Поле | Значение |',
            '| --- | --- |',
            '| Раздел | Профиль |',
            '',
            '```python',
            'print("ok")',
            '```',
          ].join('\n'),
          status: 'SENT',
          createdAt: '2026-12-14T00:00:00.000Z',
        },
      ],
    });

    renderPage(<AiAssistantPage />, '/student/navi');
    const card = await screen.findByTestId('navi-message-md-assistant-1');
    expect(within(card).getByRole('heading', { name: 'Как подключить родителя' })).toBeVisible();
    expect(within(card).getByText('Профиль и код').tagName).toBe('STRONG');
    expect(within(card).getByText('Выпустить код').tagName).toBe('CODE');
    expect(within(card).getByRole('table')).toBeVisible();
    expect(within(card).getByText('print("ok")')).toBeVisible();
    expect(card.textContent).not.toContain('**Профиль и код**');
    expect(card.textContent).not.toContain('```python');
  });

  it('shows the user message immediately while Navi is thinking and renders inline chart and action widgets', async () => {
    const user = userEvent.setup();
    vi.spyOn(naviRepository, 'loadLatest').mockResolvedValue({ thread: null, messages: [] });
    let resolveSend!: (value: Awaited<ReturnType<typeof naviRepository.sendMessage>>) => void;
    vi.spyOn(naviRepository, 'sendMessage').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSend = resolve;
        }),
    );

    renderPage(<AiAssistantPage />, '/student/navi');
    const input = await screen.findByRole('textbox', { name: 'Сообщение Нави' });
    await user.type(input, 'Сравни мои навыки на графике');
    await user.click(screen.getByRole('button', { name: 'Отправить сообщение' }));

    // Optimistic user message and thinking status appear immediately before API resolves
    expect(
      within(screen.getByRole('article')).getByText('Сравни мои навыки на графике'),
    ).toBeVisible();
    expect(screen.getByTestId('navi-thinking-indicator')).toBeVisible();

    resolveSend({
      threadId: 'chart-thread',
      userMessage: {
        id: 'chart-u1',
        threadId: 'chart-thread',
        sender: 'USER',
        content: 'Сравни мои навыки на графике',
        status: 'SENT',
        createdAt: new Date().toISOString(),
      },
      assistantMessage: {
        id: 'chart-a1',
        threadId: 'chart-thread',
        sender: 'ASSISTANT',
        content: [
          'Вот твои сильные стороны:',
          '```chart',
          JSON.stringify({
            type: 'bar',
            title: 'Компетенции',
            unit: '%',
            max: 100,
            items: [{ label: 'Анализ данных', value: 89, tone: 'success' }],
          }),
          '```',
          '```chart',
          JSON.stringify({
            type: 'actions',
            items: [{ label: 'Открыть профпробы', route: '/student/trials' }],
          }),
          '```',
        ].join('\n'),
        status: 'SENT',
        createdAt: new Date().toISOString(),
      },
    });

    expect(await screen.findByTestId('navi-chart-bar')).toBeVisible();
    expect(screen.getByText('Анализ данных')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Открыть профпробы' })).toHaveAttribute(
      'href',
      '/student/trials',
    );
  });

  it('opens specialty details from wildcard /student/* route without route params', async () => {
    renderPage(<SpecialtyDetailPage />, '/student/specialties/09.02.07');
    expect(
      await screen.findByRole('heading', { name: /Информационные системы и программирование/ }),
    ).toBeVisible();
    expect(screen.queryByText('Специальность не найдена')).not.toBeInTheDocument();
  });
});
