import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
import {
  mapRoadmapTargetToWebRoute,
  resetMockStudentState,
  studentRepository,
} from '@/services/studentRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { CareerRoadmapPage, filterRoadmapSteps } from './CareerRoadmapPage';

vi.mock('@/config/env', () => ({
  env: {
    apiUrl: 'https://api.example/api/v1',
    dataSource: 'mock',
    appName: 'Карьерный навигатор ГУАП',
  },
}));

const INITIAL_AUTH_STATE = useAuthStore.getState();

function authenticateStudent(source: 'api' | 'mock' = 'mock') {
  const user: User = {
    id: 'student-roadmap-1',
    role: 'STUDENT',
    fullName: 'Артём Соколов',
    email: 'artem.sokolov@guap.ru',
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

function CurrentPath() {
  const { pathname } = useLocation();
  return <output aria-label="Текущий URL">{pathname}</output>;
}

function renderRoadmap(ui: ReactNode = <CareerRoadmapPage />) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/student/roadmap']}>
        <ThemeProvider>
          <ToastProvider>
            {ui}
            <CurrentPath />
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  resetMockStudentState();
  authenticateStudent('mock');
});

afterEach(() => {
  cleanup();
  useAuthStore.setState(INITIAL_AUTH_STATE);
  useAppStore.setState(useAppStore.getInitialState());
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Subgroup 1.2: CareerRoadmapPage', () => {
  it('renders HUD, 6 winding SVG roadmap nodes, Bezier paths, and final GUAP trophy without internship wording', async () => {
    renderRoadmap();

    expect(await screen.findByRole('heading', { name: 'Карьерный маршрут' })).toBeVisible();

    // Gamification HUD: streak (5 дн.), earned XP (100 + 150 = 250 XP), level (floor(250/200)+1 = 2)
    expect(screen.getByTestId('roadmap-streak-value')).toHaveTextContent('5 дн.');
    expect(screen.getByTestId('roadmap-xp-value')).toHaveTextContent('250 XP');
    expect(screen.getByTestId('roadmap-level-value')).toHaveTextContent('Уровень 2');

    // Chapter progress card
    expect(screen.getByText('Этап 1 · Траектория поступления в Колледж ГУАП')).toBeVisible();
    expect(screen.getByText('Пройдено этапов: 2 из 6')).toBeVisible();
    expect(screen.getByTestId('roadmap-percent-value')).toHaveTextContent('33%');

    // 6 roadmap stage buttons and SVG Bezier paths
    const map = screen.getByTestId('roadmap-winding-map');
    const stageButtons = within(map).getAllByRole('button', { name: /^Этап \d+:/ });
    expect(stageButtons).toHaveLength(6);
    expect(map.querySelectorAll('svg path').length).toBeGreaterThanOrEqual(6);
    expect(within(map).getAllByTestId('roadmap-path-completed')).toHaveLength(2);
    expect(within(map).getAllByTestId('roadmap-path-upcoming')).toHaveLength(4);

    // Callout bubble on active stage
    expect(within(map).getByText('ПРОДОЛЖИТЬ')).toBeVisible();

    // Final trophy pedestal linking to certificate calculator / admission
    const trophy = screen.getByTestId('roadmap-trophy-milestone');
    expect(within(trophy).getByText('Финал · Подача документов в Колледж ГУАП')).toBeVisible();
    expect(
      within(trophy).getByRole('link', { name: /Калькулятор аттестата и подача документов/ }),
    ).toHaveAttribute('href', '/student/calculator');

    // Strict check: zero internship / vacancy wording anywhere on the roadmap page
    const pageText = document.body.textContent ?? '';
    expect(pageText).not.toMatch(/стажировк|ваканси/i);
  });

  it('filters stages across all, active, done and handles EmptyState with reset button', async () => {
    const user = userEvent.setup();
    renderRoadmap();

    expect(await screen.findByTestId('roadmap-winding-map')).toBeVisible();

    // Filter: В работе (1 active stage)
    await user.click(screen.getByRole('button', { name: /В работе \(1\)/ }));
    expect(screen.getAllByRole('button', { name: /^Этап \d+:/ })).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: /Этап 3: Пройти онлайн-профпробу по программированию/ }),
    ).toBeVisible();

    // Filter: Завершено (2 completed stages)
    await user.click(screen.getByRole('button', { name: /Завершено \(2\)/ }));
    expect(screen.getAllByRole('button', { name: /^Этап \d+:/ })).toHaveLength(2);

    // Filter: Все (all 6 stages)
    await user.click(screen.getByRole('button', { name: /Все \(6\)/ }));
    expect(screen.getAllByRole('button', { name: /^Этап \d+:/ })).toHaveLength(6);

    // Verify EmptyState when a filter matches 0 items
    vi.spyOn(studentRepository, 'getRoadmap').mockResolvedValueOnce({
      id: 'rm-empty-done',
      studentId: 'student-roadmap-1',
      currentGoalTitle: 'Информационные системы и программирование',
      currentGoalSpecialtyId: '09.02.07',
      currentGoalSpecialtyCode: '09.02.07',
      completionPercent: 0,
      steps: [
        {
          id: 'only-active',
          roadmapId: 'rm-empty-done',
          order: 1,
          title: 'Заполнить профиль',
          description: 'Начальный шаг',
          category: 'DIAGNOSTIC',
          status: 'ACTIVE',
          targetRoute: '/student/profile',
          xpReward: 100,
        },
      ],
    });
    cleanup();
    renderRoadmap();
    expect(await screen.findByTestId('roadmap-winding-map')).toBeVisible();

    await user.click(screen.getByRole('button', { name: /Завершено \(0\)/ }));
    expect(screen.getByRole('heading', { name: 'Здесь пока пусто' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Показать все этапы' }));
    expect(screen.getByTestId('roadmap-winding-map')).toBeVisible();
    expect(filterRoadmapSteps([], 'all')).toEqual([]);
  });

  it('opens stage popover, completes active stage (updates XP, level, progress, Toast, unlocks next), reopens it, and navigates to module', async () => {
    const user = userEvent.setup();
    renderRoadmap();

    const activeNode = await screen.findByTestId('roadmap-stage-step-trial');
    await user.click(activeNode);

    const popover = screen.getByTestId('roadmap-popover-step-trial');
    expect(within(popover).getByText('Этап 3 из 6')).toBeVisible();
    expect(within(popover).getByText('+200 XP')).toBeVisible();
    expect(within(popover).getByText('Активный этап')).toBeVisible();

    // Complete step 3 (+200 XP -> 450 XP, level 3, 50% progress, unlocks step 4)
    await user.click(within(popover).getByTestId('roadmap-toggle-step-trial'));

    await waitFor(() => {
      expect(screen.getByTestId('roadmap-xp-value')).toHaveTextContent('450 XP');
      expect(screen.getByTestId('roadmap-level-value')).toHaveTextContent('Уровень 3');
      expect(screen.getByTestId('roadmap-percent-value')).toHaveTextContent('50%');
    });
    expect(screen.getByText('Пройдено этапов: 3 из 6')).toBeVisible();
    expect(screen.getByTestId('roadmap-stage-step-specialties')).toHaveAttribute(
      'data-status',
      'ACTIVE',
    );
    expect(
      await within(screen.getByRole('list', { name: 'Уведомления' })).findByText(
        'Этап выполнен: +200 XP',
      ),
    ).toBeVisible();

    // Reopen completed step 3 -> back to 250 XP, level 2, 33%; only one ПРОДОЛЖИТЬ callout even when step 3 & step 4 are both ACTIVE
    await user.click(screen.getByTestId('roadmap-toggle-step-trial'));

    await waitFor(() => {
      expect(screen.getByTestId('roadmap-xp-value')).toHaveTextContent('250 XP');
      expect(screen.getByTestId('roadmap-level-value')).toHaveTextContent('Уровень 2');
      expect(screen.getByTestId('roadmap-percent-value')).toHaveTextContent('33%');
    });
    expect(screen.getByTestId('roadmap-stage-step-trial')).toHaveAttribute('data-status', 'ACTIVE');
    expect(screen.getByTestId('roadmap-stage-step-specialties')).toHaveAttribute(
      'data-status',
      'ACTIVE',
    );
    expect(
      within(screen.getByTestId('roadmap-winding-map')).getAllByText('ПРОДОЛЖИТЬ'),
    ).toHaveLength(1);
    expect(
      await within(screen.getByRole('list', { name: 'Уведомления' })).findByText(
        'Этап возвращён в работу',
      ),
    ).toBeVisible();

    // Open module navigates to target route (/student/trials) and legacy /career/market maps to analytics
    expect(mapRoadmapTargetToWebRoute('/career/market')).toBe('/student/admission-analytics');
    await user.click(screen.getByTestId('roadmap-open-step-trial'));
    expect(screen.getByLabelText('Текущий URL').textContent).toBe('/student/trials');
  });

  it('disables actions on LOCKED stages and closes popover on Escape while restoring focus to the stage button', async () => {
    const user = userEvent.setup();
    renderRoadmap();

    const lockedNode = await screen.findByTestId('roadmap-stage-step-admission');
    expect(lockedNode).toHaveAttribute('data-status', 'LOCKED');

    await user.click(lockedNode);
    const popover = screen.getByTestId('roadmap-popover-step-admission');
    expect(within(popover).getByText('Этап 6 из 6')).toBeVisible();
    expect(within(popover).getByText('Откроется после предыдущего этапа')).toBeVisible();
    expect(within(popover).getByTestId('roadmap-toggle-step-admission')).toBeDisabled();
    expect(within(popover).getByTestId('roadmap-open-step-admission')).toBeDisabled();

    // Escape closes popover and restores keyboard focus back to node button
    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('roadmap-popover-step-admission')).not.toBeInTheDocument();
    expect(lockedNode).toHaveFocus();
    expect(lockedNode).toHaveAttribute('aria-expanded', 'false');

    // Re-open and close by clicking the same node again
    await user.click(lockedNode);
    expect(screen.getByTestId('roadmap-popover-step-admission')).toBeVisible();
    await user.click(lockedNode);
    expect(screen.queryByTestId('roadmap-popover-step-admission')).not.toBeInTheDocument();
  });

  it('works in API mode for complete and reopen endpoints and recovers from load error', async () => {
    const user = userEvent.setup();
    authenticateStudent('api');

    let step2Status: 'ACTIVE' | 'COMPLETED' = 'ACTIVE';
    let step2Completions = 0;
    const requestSpy = vi
      .spyOn(apiClient, 'request')
      .mockImplementationOnce(async () => {
        throw new Error('Temporary API failure');
      })
      .mockImplementation(async (path, _schema, init) => {
        if (path === '/gamification/me') {
          return {
            xp: 100,
            level: 1,
            streak: { currentStreakDays: 4 },
            achievements: [],
          } as never;
        }
        if (path === '/student/roadmap/steps/node-2/complete' && init?.method === 'POST') {
          step2Status = 'COMPLETED';
          step2Completions += 1;
          const xpAdded = step2Completions === 1 ? 250 : 0;
          return { completionPercent: 100, xpAdded, xpAwarded: xpAdded > 0 } as never;
        }
        if (path === '/student/roadmap/steps/node-2/reopen' && init?.method === 'POST') {
          step2Status = 'ACTIVE';
          return { completionPercent: 50 } as never;
        }
        if (path === '/roadmap') {
          return {
            id: 'rm-api',
            studentId: 'student-roadmap-1',
            currentGoalTitle: 'Информационные системы и программирование',
            currentGoalSpecialtyId: 'spec-1',
            completionPercent: step2Status === 'COMPLETED' ? 100 : 50,
            nodes: [
              {
                id: 'node-1',
                roadmapId: 'rm-api',
                orderIndex: 1,
                title: 'Завершить профиль',
                description: 'Шаг 1',
                category: 'DIAGNOSTIC',
                status: 'COMPLETED',
                targetRoute: '/student/profile',
                xpReward: 100,
                completedAt: '2026-12-01T10:00:00.000Z',
              },
              {
                id: 'node-2',
                roadmapId: 'rm-api',
                orderIndex: 2,
                title: 'Подать документы в Колледж ГУАП',
                description: 'Финальный шаг',
                category: 'ADMISSION',
                status: step2Status,
                targetRoute: '/career/admission',
                xpReward: 250,
                completedAt: step2Status === 'COMPLETED' ? '2026-12-07T10:00:00.000Z' : null,
              },
            ],
          } as never;
        }
        throw new Error(`Unexpected API path: ${path}`);
      });

    renderRoadmap();

    expect(
      await screen.findByRole('heading', { name: 'Не удалось загрузить карту маршрута' }),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    const node2 = await screen.findByTestId('roadmap-stage-node-2');
    await user.click(node2);
    await user.click(screen.getByTestId('roadmap-toggle-node-2'));

    await waitFor(() => {
      expect(screen.getByTestId('roadmap-percent-value')).toHaveTextContent('100%');
    });
    expect(requestSpy).toHaveBeenCalledWith(
      '/student/roadmap/steps/node-2/complete',
      expect.anything(),
      expect.objectContaining({ method: 'POST' }),
    );
    expect(
      await within(screen.getByRole('list', { name: 'Уведомления' })).findByText(
        'Этап выполнен: +250 XP',
      ),
    ).toBeVisible();

    await user.click(screen.getByTestId('roadmap-toggle-node-2'));
    await waitFor(() => {
      expect(screen.getByTestId('roadmap-percent-value')).toHaveTextContent('50%');
    });
    expect(requestSpy).toHaveBeenCalledWith(
      '/student/roadmap/steps/node-2/reopen',
      expect.anything(),
      expect.objectContaining({ method: 'POST' }),
    );

    // Re-completing an already rewarded step shows neutral Toast when API returns xpAdded: 0
    await user.click(screen.getByTestId('roadmap-toggle-node-2'));
    await waitFor(() => {
      expect(screen.getByTestId('roadmap-percent-value')).toHaveTextContent('100%');
    });
    expect(
      await within(screen.getByRole('list', { name: 'Уведомления' })).findByText(
        'Этап снова отмечен выполненным',
      ),
    ).toBeVisible();
  });
});
