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

test('Rocket Journey отображает 4 сцены, 5 проблем, 10 пронумерованных этапов, строгий 2D SVG и калькулятор аттестата', () => {
  renderLanding();

  // Strictly 2D vector presentation: zero canvas/WebGL and zero legacy background grid
  expect(document.querySelector('canvas')).toBeNull();
  expect(document.querySelector('.story-atmosphere-grid')).toBeNull();
  expect(screen.getByTestId('journey-rocket')).toBeInTheDocument();
  expect(screen.getByTestId('altitude-readout')).toHaveTextContent('0 км');
  expect(screen.getByText(/100 км · Линия Кармана/i)).toBeInTheDocument();

  // Scene 1 verbatim copy & CTA
  expect(
    screen.getByRole('heading', { level: 1, name: 'Твой путь к поступлению начинается здесь' }),
  ).toBeVisible();
  expect(
    screen.getByText('Построй персональный маршрут, раскрой свой потенциал и поступи в вуз мечты'),
  ).toBeVisible();
  expect(screen.getByRole('link', { name: 'Начать свой путь' })).toHaveAttribute(
    'href',
    '#problem',
  );

  // Opening -> Problem -> Capabilities -> Outcome -> Route -> Product CTA DOM order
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

  // Scene 2: all 5 student problem obstacles
  expect(PROBLEM_DILEMMAS).toHaveLength(5);
  for (const dilemma of PROBLEM_DILEMMAS) {
    expect(screen.getByRole('heading', { level: 3, name: dilemma.title })).toBeVisible();
  }

  // Scene 3: all 10 numbered real project checkpoints
  expect(STORY_CHECKPOINTS).toHaveLength(10);
  for (const checkpoint of STORY_CHECKPOINTS) {
    expect(screen.getByText(`Этап ${checkpoint.stepNumber}`)).toBeVisible();
    expect(screen.getByRole('heading', { level: 3, name: checkpoint.title })).toBeVisible();
  }

  // Interactive GPA estimator (consistent with 09.02.07 >= 4.68 table, zero ЕГЭ)
  const slider = screen.getByLabelText('Средний балл аттестата');
  expect(screen.getByText('Уверенный конкурс')).toBeVisible();
  expect(screen.getByText(/Демонстрационный пример на основе ориентиров/i)).toBeVisible();
  fireEvent.change(slider, { target: { value: '3.45' } });
  expect(screen.getByText('Точка роста к зачислению')).toBeVisible();
  fireEvent.change(slider, { target: { value: '4.85' } });
  expect(screen.getByText('Высокий шанс на бюджет СПО')).toBeVisible();

  // Scene 4 Admission station, verbatim heading, CTA & header legal documents dialog
  expect(
    screen.getByRole('img', { name: /космическая станция и корпус Колледжа ГУАП/i }),
  ).toBeVisible();
  expect(
    screen.getByRole('heading', { level: 2, name: 'Твоя цель ближе, чем кажется' }),
  ).toBeVisible();
  expect(screen.getByText('Твоё будущее начинается с правильного выбора')).toBeVisible();
  expect(document.querySelector('footer.story-site-footer')).toBeNull();
  const legalTrigger = screen.getByRole('button', {
    name: 'Правовые документы',
    hidden: true,
  });
  fireEvent.click(legalTrigger);
  const legalDialog = screen.getByRole('dialog', {
    name: /Правовые документы и сведения о платформе/i,
  });
  expect(legalDialog).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getAllByRole('link', { name: 'Создать аккаунт' })[0]).toHaveAttribute(
    'href',
    '/register',
  );
  expect(document.body.textContent).not.toMatch(/152\s*-?\s*ФЗ/i);
  expect(document.body.textContent).not.toMatch(/ЕГЭ/i);
  expect(document.body.textContent).not.toMatch(/стажировк/i);
  expect(document.body.textContent).not.toMatch(/ваканси/i);
});

test('переключатель темы на лендинге переключает data-theme между light и dark', () => {
  renderLanding();
  expect(document.documentElement.dataset.theme).toBe('light');

  const toDark = screen.getByRole('button', { name: 'Переключить на тёмную тему' });
  fireEvent.click(toDark);
  expect(document.documentElement.dataset.theme).toBe('dark');

  const toLight = screen.getByRole('button', { name: 'Переключить на светлую тему' });
  fireEvent.click(toLight);
  expect(document.documentElement.dataset.theme).toBe('light');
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

test('плавающая кнопка входа не скрывается при клавиатурном фокусе и реагирует на изменение prefers-reduced-motion', () => {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const mockMql = {
    matches: false,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    },
  };
  vi.stubGlobal('matchMedia', () => mockMql);

  renderLanding();
  const floatingLogin = document.querySelector<HTMLElement>('.story-floating-auth');
  expect(floatingLogin).not.toBeNull();

  act(() => {
    floatingLogin?.focus();
  });
  expect(document.activeElement).toBe(floatingLogin);
  act(() => {
    window.dispatchEvent(new Event('wheel'));
  });
  expect(floatingLogin).toHaveAttribute('data-scroll-visible', 'true');
  expect(floatingLogin).not.toHaveAttribute('aria-hidden');
  expect(document.activeElement).toBe(floatingLogin);

  act(() => {
    floatingLogin?.blur();
  });

  act(() => {
    mockMql.matches = true;
    for (const listener of listeners) {
      listener({ matches: true } as MediaQueryListEvent);
    }
    window.dispatchEvent(new Event('wheel'));
  });
  expect(floatingLogin).toHaveAttribute('data-scroll-visible', 'true');

  act(() => {
    mockMql.matches = false;
    for (const listener of listeners) {
      listener({ matches: false } as MediaQueryListEvent);
    }
    window.dispatchEvent(new Event('wheel'));
  });
  expect(floatingLogin).toHaveAttribute('data-scroll-visible', 'false');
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

test('индикатор «Скрольте вниз» виден в начале, скрывается при скролле, возвращается после паузы и не появляется внизу страницы', () => {
  vi.useFakeTimers();

  const originalScrollHeight = Object.getOwnPropertyDescriptor(
    document.documentElement,
    'scrollHeight',
  );
  const originalInnerHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight');
  const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');

  let mockScrollY = 0;
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    get: () => 3000,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    get: () => 900,
  });
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => mockScrollY,
  });

  try {
    renderLanding();

    const cue = screen.getByTestId('scroll-down-cue');
    expect(cue).toHaveTextContent('Скрольте вниз');
    expect(cue).toHaveAttribute('data-scroll-visible', 'true');

    // Scroll mid-page -> hides immediately, stays hidden before 2s, reappears after 2s pause
    act(() => {
      mockScrollY = 600;
      window.dispatchEvent(new Event('scroll'));
    });
    expect(cue).toHaveAttribute('data-scroll-visible', 'false');

    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(cue).toHaveAttribute('data-scroll-visible', 'false');

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(cue).toHaveAttribute('data-scroll-visible', 'true');

    // Scroll to the very bottom (scrollHeight - innerHeight = 2100) -> never reappears even after pause
    act(() => {
      mockScrollY = 2100;
      window.dispatchEvent(new Event('scroll'));
    });
    expect(cue).toHaveAttribute('data-scroll-visible', 'false');

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(cue).toHaveAttribute('data-scroll-visible', 'false');

    // Scroll back up away from the bottom -> reappears after 2s pause
    act(() => {
      mockScrollY = 1200;
      window.dispatchEvent(new Event('scroll'));
    });
    expect(cue).toHaveAttribute('data-scroll-visible', 'false');

    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(cue).toHaveAttribute('data-scroll-visible', 'true');
  } finally {
    if (originalScrollHeight) {
      Object.defineProperty(document.documentElement, 'scrollHeight', originalScrollHeight);
    } else {
      delete (document.documentElement as unknown as Record<string, unknown>).scrollHeight;
    }
    if (originalInnerHeight) {
      Object.defineProperty(window, 'innerHeight', originalInnerHeight);
    }
    if (originalScrollY) {
      Object.defineProperty(window, 'scrollY', originalScrollY);
    }
  }
});
