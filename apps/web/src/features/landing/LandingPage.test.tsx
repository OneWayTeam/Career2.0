import type { User } from '@career-nav/shared-types';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { LandingPage } from './LandingPage';
import { STORY_CHECKPOINTS } from './storyData';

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
  vi.useRealTimers();
  cleanup();
  queryClient.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  useAppStore.setState(useAppStore.getInitialState());
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

test('единая скролл-история отображает все 10 контрольных точек, финал и соблюдает anti-slop без хедера, 152-ФЗ и ЕГЭ', () => {
  renderLanding();

  expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();

  for (const checkpoint of STORY_CHECKPOINTS) {
    expect(screen.getByRole('heading', { level: 3, name: checkpoint.title })).toBeVisible();
  }

  expect(screen.getByRole('heading', { level: 2, name: 'Карьерный навигатор ГУАП' })).toBeVisible();
  expect(screen.getByText('Твоё будущее начинается с правильного выбора')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Создать аккаунт' })).toHaveAttribute(
    'href',
    '/register',
  );

  const loginLinks = screen.getAllByRole('link', { name: 'Войти' });
  expect(loginLinks.length).toBeGreaterThanOrEqual(2);
  for (const link of loginLinks) {
    expect(link).toHaveAttribute('href', '/login');
  }

  expect(document.body.textContent).not.toMatch(/152\s*-?\s*ФЗ/i);
  expect(document.body.textContent).not.toMatch(/ЕГЭ/i);
});

test('плавающая кнопка входа скрывается при активной прокрутке и появляется после паузы', () => {
  vi.useFakeTimers();
  renderLanding();

  const floatingLogin = document.querySelector('.story-floating-auth');
  expect(floatingLogin).not.toBeNull();
  expect(floatingLogin).toHaveAttribute('data-scroll-visible', 'true');

  act(() => {
    window.dispatchEvent(new Event('wheel'));
  });
  expect(floatingLogin).toHaveAttribute('data-scroll-visible', 'false');

  act(() => {
    vi.advanceTimersByTime(320);
  });
  expect(floatingLogin).toHaveAttribute('data-scroll-visible', 'true');
});

test('авторизованный пользователь на главной видит ссылку входа в свой кабинет', () => {
  const student: User = {
    id: 'student-1',
    role: 'STUDENT',
    fullName: 'Алексей Соколов',
    email: 'student@guap-demo.ru',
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
