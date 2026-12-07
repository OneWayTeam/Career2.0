import type { User } from '@career-nav/shared-types';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AppRouter } from '@/router/AppRouter';
import { apiClient } from '@/services/apiClient';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';

const { backendFetch } = vi.hoisted(() => ({ backendFetch: vi.fn<typeof fetch>() }));

vi.mock('@/config/env', () => ({
  env: {
    apiUrl: 'https://api.example/api/v1',
    dataSource: 'api',
    appName: 'Карьерный навигатор ГУАП',
  },
}));

vi.mock('@/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/apiClient')>();
  return {
    ...actual,
    apiClient: actual.createApiClient('https://api.example/api/v1', backendFetch),
  };
});

function CurrentPath() {
  const { pathname } = useLocation();
  return <output aria-label="Текущий URL">{pathname}</output>;
}

function renderOnboarding(onboardingCompleted = false) {
  const student: User = {
    id: 'student-1',
    role: 'STUDENT',
    fullName: 'Артём Соколов',
    email: 'artem@guap.ru',
    orgSubRoles: [],
    emailVerified: true,
    mfaEnabled: false,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };
  useAuthStore.setState({
    user: student,
    session: { user: student, source: 'api', onboardingCompleted },
    status: 'authenticated',
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/student/onboarding']}>
        <ThemeProvider>
          <ToastProvider>
            <AppRouter />
            <CurrentPath />
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
});

afterEach(() => {
  cleanup();
  apiClient.clearSession();
  queryClient.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  backendFetch.mockReset();
  vi.unstubAllGlobals();
});

test('онбординг требует явного ввода полей, валидирует границы балла аттестата, принимает запятую 4,75 и не упоминает ЕГЭ', async () => {
  backendFetch.mockImplementation(async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/api/v1/student/profile') {
      return Response.json({
        success: true,
        data: {
          birthDate: '2010-05-14T00:00:00.000Z',
          educationStage: 'SCHOOL_9',
          gradeOrCourse: '9 класс',
          city: 'Санкт-Петербург',
          region: 'Санкт-Петербург',
          gpaOrExamScore: 4.75,
          interests: ['Кибербезопасность'],
          onboardingCompleted: true,
          xp: 100,
          level: 1,
        },
      });
    }
    return Response.json({ success: true, data: { unreadCount: 0 } });
  });

  const user = userEvent.setup();
  renderOnboarding();

  expect(document.body.textContent).not.toMatch(/ЕГЭ/i);
  expect(screen.getByLabelText('Дата рождения')).toHaveValue('');
  expect(screen.getByLabelText('Город')).toHaveValue('');
  expect(screen.getByLabelText('Регион')).toHaveValue('');

  await user.click(screen.getByRole('button', { name: 'Далее' }));
  expect(screen.getByRole('heading', { name: 'Карьерный маршрут' })).toBeVisible();

  await user.type(screen.getByLabelText('Дата рождения'), '2010-05-14');
  await user.click(screen.getByRole('button', { name: 'Санкт-Петербург' }));
  await user.click(screen.getByRole('button', { name: 'Далее' }));

  const gpaInput = screen.getByLabelText('Средний балл аттестата');
  expect(document.body.textContent).not.toMatch(/ЕГЭ/i);
  expect(document.body.textContent).not.toMatch(/3\.00\s*[–-]\s*5\.00/);
  expect(gpaInput).toHaveValue('');

  await user.click(screen.getByRole('button', { name: '9 класс' }));
  await user.type(gpaInput, '2.99');
  await user.click(screen.getByRole('button', { name: 'Далее' }));
  expect(screen.getByText('Минимальный средний балл аттестата — 3.00')).toBeVisible();

  await user.clear(gpaInput);
  await user.type(gpaInput, '5.05');
  await user.click(screen.getByRole('button', { name: 'Далее' }));
  expect(screen.getByText('Максимальный средний балл аттестата — 5.00')).toBeVisible();

  await user.clear(gpaInput);
  await user.type(gpaInput, '4,75');
  await user.click(screen.getByRole('button', { name: 'Далее' }));

  expect(screen.getByRole('heading', { name: 'Направления интересов' })).toBeVisible();
  const cyberTile = screen.getByRole('button', { name: /Кибербезопасность/ });
  expect(cyberTile).toHaveAttribute('aria-pressed', 'false');
  await user.click(cyberTile);
  expect(cyberTile).toHaveAttribute('aria-pressed', 'true');
  await user.click(screen.getByRole('button', { name: 'Сохранить и начать' }));

  await waitFor(() => {
    expect(screen.getByLabelText('Текущий URL').textContent).toBe('/student');
  });

  const profileCall = backendFetch.mock.calls.find(
    ([url, init]) =>
      new URL(String(url)).pathname === '/api/v1/student/profile' && init?.method === 'PATCH',
  );
  expect(profileCall).toBeDefined();
  const payload = JSON.parse(String(profileCall?.[1]?.body));
  expect(payload).toMatchObject({
    birthDate: '2010-05-14',
    city: 'Санкт-Петербург',
    region: 'Санкт-Петербург',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9 класс',
    gpaOrExamScore: 4.75,
    interests: ['Кибербезопасность'],
    onboardingCompleted: true,
  });
  expect(useAuthStore.getState().session?.onboardingCompleted).toBe(true);
});

test('кнопка «Пропустить» завершает шаг онбординга без записи вымышленных данных профиля', async () => {
  backendFetch.mockImplementation(async (url, init) => {
    const path = new URL(String(url)).pathname;
    if (path === '/api/v1/student/profile' && init?.method === 'PATCH') {
      return Response.json({
        success: true,
        data: {
          birthDate: null,
          educationStage: 'SCHOOL_10_11',
          gradeOrCourse: null,
          city: null,
          region: null,
          gpaOrExamScore: 0,
          interests: [],
          onboardingCompleted: true,
          xp: 0,
          level: 1,
        },
      });
    }
    return Response.json({ success: true, data: { unreadCount: 0 } });
  });

  const user = userEvent.setup();
  renderOnboarding(false);

  await user.click(screen.getByRole('button', { name: 'Пропустить' }));

  await waitFor(() => {
    expect(screen.getByLabelText('Текущий URL').textContent).toBe('/student');
  });

  const profileCall = backendFetch.mock.calls.find(
    ([url, init]) =>
      new URL(String(url)).pathname === '/api/v1/student/profile' && init?.method === 'PATCH',
  );
  expect(profileCall).toBeDefined();
  expect(JSON.parse(String(profileCall?.[1]?.body))).toEqual({ onboardingCompleted: true });
  expect(useAuthStore.getState().session?.onboardingCompleted).toBe(true);
});

test('повторный вход в пройденный онбординг перенаправляет ученика в кабинет', () => {
  backendFetch.mockImplementation(async () =>
    Response.json({ success: true, data: { unreadCount: 0 } }),
  );
  renderOnboarding(true);
  expect(screen.getByLabelText('Текущий URL').textContent).toBe('/student');
  expect(screen.getByRole('link', { name: 'Главная', current: 'page' })).toBeVisible();
});
