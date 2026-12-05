import type { User } from '@career-nav/shared-types';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { LandingPage } from './LandingPage';
import { PROBLEM_DILEMMAS, STORY_CHECKPOINTS } from './storyData';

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

test('повествование следует от Hero к проблеме, возможностям, результату, маршруту без номеров и финалу сайта', () => {
  renderLanding();

  // No decorative grid, no numeric checkpoint indices, and no culmination photo plaque
  expect(document.querySelector('.story-atmosphere-grid')).toBeNull();
  expect(document.querySelector('.story-node-index')).toBeNull();
  expect(document.querySelector('.story-culmination-portal')).toBeNull();

  // Opening -> Problem -> Capabilities -> Outcome -> Route -> Product CTA & Footer DOM order
  const opening = document.querySelector('#opening');
  const problem = document.querySelector('#problem');
  const capabilities = document.querySelector('#capabilities');
  const outcomeBridge = document.querySelector('#outcome-bridge');
  const route = document.querySelector('#route-story');
  const productCta = document.querySelector('#product-cta');
  expect(opening && problem && capabilities && outcomeBridge && route && productCta).toBeTruthy();

  if (opening && problem && capabilities && outcomeBridge && route && productCta) {
    expect(
      opening.compareDocumentPosition(problem) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      problem.compareDocumentPosition(capabilities) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      capabilities.compareDocumentPosition(outcomeBridge) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      outcomeBridge.compareDocumentPosition(route) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      route.compareDocumentPosition(productCta) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  }

  for (const dilemma of PROBLEM_DILEMMAS) {
    expect(screen.getByRole('heading', { level: 3, name: dilemma.title })).toBeVisible();
  }

  for (const checkpoint of STORY_CHECKPOINTS) {
    expect(screen.getByRole('heading', { level: 3, name: checkpoint.title })).toBeVisible();
  }

  // Interactive GPA estimator (3.00-5.00, zero ЕГЭ)
  const slider = screen.getByLabelText('Средний балл аттестата (3.00–5.00)');
  fireEvent.change(slider, { target: { value: '3.45' } });
  expect(screen.getByText('Точка роста к зачислению')).toBeVisible();
  fireEvent.change(slider, { target: { value: '4.85' } });
  expect(screen.getByText('Высокий шанс на бюджет СПО')).toBeVisible();

  // Finale CTA & Footer
  expect(screen.getByRole('heading', { level: 2, name: 'Карьерный навигатор ГУАП' })).toBeVisible();
  expect(screen.getByText('Твоё будущее начинается с правильного выбора')).toBeVisible();
  expect(document.querySelector('footer.story-site-footer')).toBeVisible();
  expect(screen.getAllByRole('link', { name: 'Создать аккаунт' })[0]).toHaveAttribute(
    'href',
    '/register',
  );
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
