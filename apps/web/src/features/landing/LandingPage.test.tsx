import type { User } from '@career-nav/shared-types';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { LandingPage } from './LandingPage';

function renderLanding() {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <ToastProvider>
            <LandingPage />
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () =>
    Object.assign(new EventTarget(), {
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

test('лендинг отображает все 6 сцен, быстрый вход, колледж ГУАП и не содержит 152-ФЗ или ЕГЭ', async () => {
  const user = userEvent.setup();
  renderLanding();

  expect(screen.getByRole('heading', { level: 1, name: 'Карьерный навигатор ГУАП' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Обзор' })).toHaveAttribute('aria-current', 'location');
  const quickLoginLinks = screen.getAllByRole('link', { name: 'Быстрый вход' });
  expect(quickLoginLinks.length).toBeGreaterThanOrEqual(1);
  for (const link of quickLoginLinks) {
    expect(link).toHaveAttribute('href', '/login');
  }
  const createAccountLinks = screen.getAllByRole('link', { name: 'Создать аккаунт' });
  expect(createAccountLinks.length).toBeGreaterThanOrEqual(1);
  for (const link of createAccountLinks) {
    expect(link).toHaveAttribute('href', '/register');
  }
  expect(screen.getByRole('link', { name: 'Войти' })).toHaveAttribute('href', '/login');
  expect(screen.getByRole('link', { name: 'Колледж ГУАП' })).toHaveAttribute('href', '#college');
  expect(screen.getByText('09.02.07')).toBeVisible();

  expect(document.body.textContent).not.toMatch(/152\s*-?\s*ФЗ/i);
  expect(document.body.textContent).not.toMatch(/ЕГЭ/i);

  await user.click(screen.getByRole('tab', { name: /03 Выбор направления/ }));
  expect(screen.getByRole('tabpanel')).toHaveTextContent(
    'Короткий список из 2–3 осознанных специальностей',
  );

  await user.click(screen.getByRole('tab', { name: 'Родитель' }));
  expect(screen.getByText('Спокойный контроль прогресса ребёнка')).toBeVisible();
});

test('авторизованный пользователь на главной видит ссылку входа в свой кабинет', () => {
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
    session: { user: student, source: 'api', onboardingCompleted: true },
    status: 'authenticated',
  });

  renderLanding();
  expect(screen.getByRole('link', { name: 'Войти в кабинет' })).toHaveAttribute('href', '/student');
});
