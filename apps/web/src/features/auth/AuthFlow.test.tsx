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

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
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
  useAuthStore.setState({ status: 'guest', user: null, session: null });
});

afterEach(() => {
  cleanup();
  apiClient.clearSession();
  queryClient.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  backendFetch.mockReset();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

test('форма входа скрывает тестовые аккаунты, валидирует поля, переключает пароль и показывает ошибку сервера в форме и Toast', async () => {
  backendFetch.mockImplementation(async () =>
    Response.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid credentials' } },
      { status: 401 },
    ),
  );

  const user = userEvent.setup();
  renderAt('/login');

  expect(screen.queryByText(/Тестовые аккаунты/i)).not.toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/\bJWT\b|\bRBAC\b/i);
  expect(document.body.textContent).not.toMatch(/3\.00\s*[–-]\s*5\.00/);

  // Icon theme toggle switches light <-> dark cleanly
  await user.click(screen.getByRole('button', { name: 'Переключить на тёмную тему' }));
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  await user.click(screen.getByRole('button', { name: 'Переключить на светлую тему' }));
  expect(document.documentElement).toHaveAttribute('data-theme', 'light');

  await user.click(screen.getByRole('button', { name: /^Войти$/ }));
  expect(screen.getByText('Введите электронную почту')).toBeVisible();
  expect(screen.getByText('Введите пароль')).toBeVisible();
  expect(backendFetch).not.toHaveBeenCalled();

  const passwordInput = screen.getByLabelText('Пароль');
  expect(passwordInput).toHaveAttribute('type', 'password');
  await user.click(screen.getByRole('button', { name: 'Показать пароль' }));
  expect(passwordInput).toHaveAttribute('type', 'text');
  await user.click(screen.getByRole('button', { name: 'Скрыть пароль' }));
  expect(passwordInput).toHaveAttribute('type', 'password');

  await user.type(screen.getByLabelText('Электронная почта'), 'student@guap.ru');
  await user.type(passwordInput, 'WrongPass123');
  await user.click(screen.getByRole('button', { name: /^Войти$/ }));

  await waitFor(() => {
    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toHaveTextContent('Проверьте данные для входа');
  });
  expect(screen.getByRole('list', { name: 'Уведомления' })).toHaveTextContent(
    'Проверьте данные для входа',
  );
});

test('трёхшаговая регистрация проверяет роли, сложность пароля, согласие без 152-ФЗ и ведёт ученика в онбординг', async () => {
  backendFetch.mockImplementation(async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/api/v1/auth/register') {
      return Response.json({
        success: true,
        data: {
          accessToken: 'student-reg-token',
          expiresIn: 900,
          user: { id: 'student-new', role: 'STUDENT' },
        },
      });
    }
    if (path === '/api/v1/me') {
      return Response.json({
        success: true,
        data: {
          id: 'student-new',
          email: 'artem.new@guap.ru',
          fullName: 'Артём Соколов',
          role: 'STUDENT',
          status: 'ACTIVE',
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
          studentProfile: { onboardingCompleted: false },
          orgMemberships: [],
        },
      });
    }
    return Response.json({ success: true, data: { unreadCount: 0 } });
  });

  const user = userEvent.setup();
  renderAt('/register');

  // Stage 1: Role selection
  expect(screen.getByRole('heading', { name: 'Кто вы' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Продолжить' }));

  // Stage 2: Role-specific identity details (NO duplicate role dropdown)
  expect(screen.getByRole('heading', { name: 'Регистрация ученика' })).toBeVisible();
  expect(screen.queryByLabelText('Роль')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Продолжить' }));
  expect(screen.getByText('Введите имя и фамилию')).toBeVisible();
  expect(screen.getByText('Введите электронную почту')).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Сменить роль' }));
  await user.click(screen.getByRole('button', { name: /Родитель/ }));
  await user.click(screen.getByRole('button', { name: 'Продолжить' }));
  expect(screen.getByRole('heading', { name: 'Регистрация родителя' })).toBeVisible();
  expect(screen.getByLabelText('Код связи с ребёнком')).toBeVisible();
  expect(document.body.textContent).not.toMatch(/152\s*-?\s*ФЗ/i);

  await user.click(screen.getByRole('button', { name: 'Сменить роль' }));
  await user.click(screen.getByRole('button', { name: /Организация или партнёр/ }));
  await user.click(screen.getByRole('button', { name: 'Продолжить' }));
  expect(screen.getByRole('heading', { name: 'Регистрация организации' })).toBeVisible();
  expect(screen.getByLabelText('ИНН')).toBeVisible();
  expect(screen.queryByLabelText('Роль в организации')).not.toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/152\s*-?\s*ФЗ/i);

  await user.click(screen.getByRole('button', { name: 'Сменить роль' }));
  await user.click(screen.getByRole('button', { name: /Ученик или абитуриент/ }));
  await user.click(screen.getByRole('button', { name: 'Продолжить' }));
  await user.type(screen.getByLabelText('Имя и фамилия'), 'Артём Соколов');
  await user.type(screen.getByLabelText('Электронная почта'), 'artem.new@guap.ru');
  await user.click(screen.getByRole('button', { name: 'Продолжить' }));

  // Stage 3: Password strength + consent + submit
  expect(screen.getByRole('heading', { name: 'Защита аккаунта' })).toBeVisible();
  expect(document.body.textContent).toContain('Принимаю политику конфиденциальности ГУАП');
  expect(document.body.textContent).not.toMatch(/152\s*-?\s*ФЗ/i);

  await user.type(screen.getByLabelText('Пароль'), 'weak');
  expect(screen.getByText('Слабый')).toBeVisible();

  await user.clear(screen.getByLabelText('Пароль'));
  await user.type(screen.getByLabelText('Пароль'), 'StrongPass2026');
  expect(screen.getByText('Отличный')).toBeVisible();

  await user.type(screen.getByLabelText('Подтверждение пароля'), 'OtherPass2026');
  await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
  expect(screen.getByText('Пароли не совпадают')).toBeVisible();
  expect(screen.getByText('Необходимо согласие на обработку персональных данных')).toBeVisible();

  await user.clear(screen.getByLabelText('Подтверждение пароля'));
  await user.type(screen.getByLabelText('Подтверждение пароля'), 'StrongPass2026');
  await user.click(screen.getByRole('checkbox', { name: /Принимаю политику конфиденциальности/ }));
  await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

  await waitFor(() => {
    expect(screen.getByLabelText('Текущий URL').textContent).toBe('/student/onboarding');
  });
});

test('восстановление пароля отправляет запрос, показывает подтверждение, считает повторы и переносит почту ко входу', async () => {
  backendFetch.mockImplementation(async () =>
    Response.json({ success: true, data: { sent: true } }, { status: 200 }),
  );

  const user = userEvent.setup();
  renderAt('/forgot-password');

  await user.type(screen.getByLabelText('Электронная почта'), 'Student@GUAP.ru');
  await user.click(screen.getByRole('button', { name: 'Отправить ссылку' }));

  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Проверьте почту' })).toBeVisible();
  });
  expect(document.body.textContent).toContain('student@guap.ru');

  await user.click(screen.getByRole('button', { name: 'Отправить письмо повторно' }));
  await waitFor(() => {
    expect(screen.getByText('Повторно отправлено: 1')).toBeVisible();
  });

  await user.click(screen.getByRole('button', { name: 'Вернуться ко входу' }));
  await waitFor(() => {
    expect(screen.getByLabelText('Текущий URL').textContent).toBe('/login');
  });
  expect(screen.getByLabelText('Электронная почта')).toHaveValue('student@guap.ru');
});

test('страница сброса пароля валидирует токен и новый пароль, вызывает /auth/reset-password и ведёт ко входу', async () => {
  backendFetch.mockImplementation(async (url, init) => {
    const path = new URL(String(url)).pathname;
    if (path === '/api/v1/auth/reset-password' && init?.method === 'POST') {
      return Response.json({ success: true, data: { passwordReset: true } }, { status: 200 });
    }
    return Response.json({ success: false, error: { message: 'Not found' } }, { status: 404 });
  });

  const user = userEvent.setup();
  const invalidView = renderAt('/reset-password');
  expect(screen.getByRole('heading', { name: 'Ссылка недействительна' })).toBeVisible();
  invalidView.unmount();

  renderAt('/reset-password?token=valid-reset-token-1234567890');
  expect(screen.getByRole('heading', { name: 'Новый пароль' })).toBeVisible();

  await user.type(screen.getByLabelText('Новый пароль'), 'NewGuapPass2026');
  await user.type(screen.getByLabelText('Подтверждение пароля'), 'DifferentPass2026');
  await user.click(screen.getByRole('button', { name: 'Сохранить новый пароль' }));
  expect(screen.getByText('Пароли не совпадают')).toBeVisible();
  expect(backendFetch).not.toHaveBeenCalled();

  await user.clear(screen.getByLabelText('Подтверждение пароля'));
  await user.type(screen.getByLabelText('Подтверждение пароля'), 'NewGuapPass2026');
  await user.click(screen.getByRole('button', { name: 'Сохранить новый пароль' }));

  await waitFor(() => {
    expect(screen.getByLabelText('Текущий URL').textContent).toBe('/login');
  });

  const resetCall = backendFetch.mock.calls.find(
    ([url, init]) =>
      new URL(String(url)).pathname === '/api/v1/auth/reset-password' && init?.method === 'POST',
  );
  expect(resetCall).toBeDefined();
  expect(JSON.parse(String(resetCall?.[1]?.body))).toEqual({
    token: 'valid-reset-token-1234567890',
    newPassword: 'NewGuapPass2026',
  });
});

test('вход оператора требует 6-значный код 2FA и отправляет запрос на /auth/operator/login', async () => {
  backendFetch.mockImplementation(async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/api/v1/auth/operator/login') {
      return Response.json({
        success: true,
        data: {
          accessToken: 'admin-token',
          expiresIn: 900,
          mfaVerified: true,
          user: { id: 'admin-1', role: 'PLATFORM_ADMIN' },
        },
      });
    }
    if (path === '/api/v1/me') {
      return Response.json({
        success: true,
        data: {
          id: 'admin-1',
          email: 'admin@guap-demo.ru',
          fullName: 'Администратор Платформы ГУАП',
          role: 'PLATFORM_ADMIN',
          status: 'ACTIVE',
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
          orgMemberships: [],
        },
      });
    }
    return Response.json({ success: true, data: { unreadCount: 0 } });
  });

  const user = userEvent.setup();
  renderAt('/operator/login');

  expect(screen.getByRole('heading', { name: 'Вход для оператора' })).toBeVisible();
  await user.type(screen.getByLabelText('Электронная почта'), 'admin@guap-demo.ru');
  await user.type(screen.getByLabelText('Пароль'), 'DemoPass123!');
  await user.click(screen.getByRole('button', { name: /^Войти$/ }));

  expect(screen.getByText('Введите 6-значный код 2FA')).toBeVisible();
  expect(backendFetch).not.toHaveBeenCalled();

  await user.type(screen.getByLabelText('Код 2FA'), '123456');
  await user.click(screen.getByRole('button', { name: /^Войти$/ }));

  await waitFor(() => {
    expect(screen.getByLabelText('Текущий URL').textContent).toBe('/admin');
  });
});
