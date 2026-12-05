import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { AppRouter } from '@/router/AppRouter';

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

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <ThemeProvider>
          <ToastProvider>
            <AppRouter />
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

test('форма входа валидирует поля, переключает видимость пароля и показывает ошибку сервера в форме и Toast', async () => {
  backendFetch.mockImplementation(async () =>
    Response.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid credentials' } },
      { status: 401 },
    ),
  );

  const user = userEvent.setup();
  renderAt('/login');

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

test('двухшаговая регистрация проверяет поля для ученика, родителя и организации и не содержит упоминаний закона', async () => {
  const user = userEvent.setup();
  renderAt('/register');

  expect(screen.getByRole('heading', { name: 'Кто вы' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Продолжить' }));
  expect(screen.getByRole('heading', { name: 'Регистрация ученика' })).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
  expect(screen.getByText('Введите имя и фамилию')).toBeVisible();
  expect(screen.getByText('Необходимо согласие на обработку персональных данных')).toBeVisible();
  expect(document.body.textContent).not.toMatch(/152\s*-?\s*ФЗ/i);
  expect(document.body.textContent).toContain('Принимаю политику конфиденциальности ГУАП');

  await user.selectOptions(screen.getByLabelText('Роль'), 'PARENT');
  expect(screen.getByRole('heading', { name: 'Регистрация родителя' })).toBeVisible();
  expect(screen.getByLabelText('Код связи с ребёнком')).toBeVisible();
  expect(document.body.textContent).not.toMatch(/152\s*-?\s*ФЗ/i);

  await user.selectOptions(screen.getByLabelText('Роль'), 'ORGANIZATION');
  expect(screen.getByRole('heading', { name: 'Регистрация организации' })).toBeVisible();
  expect(screen.getByLabelText('ИНН')).toBeVisible();
  expect(document.body.textContent).not.toMatch(/152\s*-?\s*ФЗ/i);
});

test('восстановление пароля отправляет запрос, показывает подтверждение и считает повторные отправки', async () => {
  backendFetch.mockImplementation(async () =>
    Response.json({ success: true, data: { sent: true } }, { status: 200 }),
  );

  const user = userEvent.setup();
  renderAt('/forgot-password');

  await user.type(screen.getByLabelText('Электронная почта'), 'Student@GUAP.ru');
  await user.click(screen.getByRole('button', { name: 'Отправить ссылку' }));

  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Письмо отправлено' })).toBeVisible();
  });
  expect(document.body.textContent).toContain('student@guap.ru');

  await user.click(screen.getByRole('button', { name: 'Отправить письмо повторно' }));
  await waitFor(() => {
    expect(screen.getByText('Повторно отправлено: 1')).toBeVisible();
  });
});
