import { evaluateAdaptiveStep } from '@career-nav/domain';
import type { DiagnosticAnswer, User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
import {
  ADAPTIVE_MOCK_QUESTIONS,
  diagnosticsRepository,
  resetMockDiagnosticsState,
} from '@/services/diagnosticsRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { DiagnosticResultsPage } from './DiagnosticResultsPage';
import { DiagnosticRunnerPage } from './DiagnosticRunnerPage';
import { DiagnosticsHubPage } from './DiagnosticsHubPage';
import { EducationHubLayout } from './EducationHubLayout';
import { SkillsProfilePage } from './SkillsProfilePage';
import { TrialsListPage } from './TrialsListPage';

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
    id: 'student-diag-1',
    role: 'STUDENT',
    fullName: 'Артём Соколов',
    email: 'student@guap-demo.ru',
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

function CurrentLocationEcho() {
  const location = useLocation();
  return <output aria-label="Текущий маршрут">{`${location.pathname}${location.search}`}</output>;
}

function renderStudentEducationApp(initialEntry = '/student/diagnostics') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <ThemeProvider>
          <ToastProvider>
            <Routes>
              <Route element={<EducationHubLayout />}>
                <Route path="/student/trials" element={<TrialsListPage />} />
                <Route path="/student/diagnostics" element={<DiagnosticsHubPage />} />
                <Route path="/student/diagnostics/results" element={<DiagnosticResultsPage />} />
                <Route
                  path="/student/diagnostics/results/:resultId"
                  element={<DiagnosticResultsPage />}
                />
                <Route path="/student/skills" element={<SkillsProfilePage />} />
              </Route>
              <Route path="/student/diagnostics/run" element={<DiagnosticRunnerPage />} />
              <Route
                path="/student/diagnostics/run/:attemptId"
                element={<DiagnosticRunnerPage />}
              />
              <Route path="/student/specialties" element={<div>Каталог специальностей</div>} />
            </Routes>
            <CurrentLocationEcho />
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
    };
  }
  localStorage.clear();
  resetMockDiagnosticsState();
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

describe('Subgroup 1.3: EducationHubTabs, Adaptive Diagnostics & Skills Profile', () => {
  it('renders identical 3-tab EducationHubTabs (Профпробы | Диагностика | Навыки) without "Курсы" across all 3 hub pages', async () => {
    const user = userEvent.setup();
    renderStudentEducationApp('/student/diagnostics');

    const assertHubTabs = (expectedActive: string) => {
      const tablist = screen.getByRole('tablist', { name: 'Разделы хаба «Обучение»' });
      const tabs = within(tablist).getAllByRole('tab');
      expect(tabs.map((tab) => tab.textContent)).toEqual(['Профпробы', 'Диагностика', 'Навыки']);
      expect(within(tablist).queryByText(/Курсы/i)).not.toBeInTheDocument();
      expect(within(tablist).getByRole('tab', { name: expectedActive })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    };

    expect(await screen.findByTestId('diagnostics-hub-page')).toBeVisible();
    const initialTablist = screen.getByRole('tablist', { name: 'Разделы хаба «Обучение»' });
    assertHubTabs('Диагностика');

    // Switch to Skills without remounting the hub tablist
    await user.click(screen.getByRole('tab', { name: 'Навыки' }));
    expect(await screen.findByTestId('skills-profile-page')).toBeVisible();
    expect(screen.getByRole('tablist', { name: 'Разделы хаба «Обучение»' })).toBe(initialTablist);
    assertHubTabs('Навыки');

    // Switch to Trials without remounting the hub tablist
    await user.click(screen.getByRole('tab', { name: 'Профпробы' }));
    expect(await screen.findByTestId('trials-list-page')).toBeVisible();
    expect(screen.getByRole('tablist', { name: 'Разделы хаба «Обучение»' })).toBe(initialTablist);
    assertHubTabs('Профпробы');

    // Switch back to Diagnostics without remounting the hub tablist
    await user.click(screen.getByRole('tab', { name: 'Диагностика' }));
    expect(await screen.findByTestId('diagnostics-hub-page')).toBeVisible();
    expect(screen.getByRole('tablist', { name: 'Разделы хаба «Обучение»' })).toBe(initialTablist);
    assertHubTabs('Диагностика');
  });

  it('renders DiagnosticsHubPage hero-diagnostics banner and all 3 attempt statuses (Не пройдена, В процессе, Пройдена)', async () => {
    // 1. Not started
    resetMockDiagnosticsState({ withInitialResult: false });
    renderStudentEducationApp('/student/diagnostics');
    expect(await screen.findByTestId('diagnostics-hub-page')).toBeVisible();
    expect(document.querySelector('[data-image="diagnostics"]')).toBeInTheDocument();
    expect(screen.getByTestId('diagnostic-status-badge')).toHaveTextContent('Не пройдена');
    expect(screen.getByTestId('diagnostic-start-btn')).toBeVisible();
    expect(screen.getByTestId('diagnostic-no-result-card')).toBeVisible();

    // 2. In progress
    cleanup();
    resetMockDiagnosticsState({ withInitialResult: false, withInProgressAttempt: true });
    renderStudentEducationApp('/student/diagnostics');
    expect(await screen.findByTestId('diagnostic-status-badge')).toHaveTextContent('В процессе');
    expect(screen.getByText(/Отвечено на 2 вопр\./)).toBeVisible();
    expect(screen.getByTestId('diagnostic-continue-btn')).toBeVisible();

    // 3. Completed
    cleanup();
    resetMockDiagnosticsState({ withInitialResult: true });
    renderStudentEducationApp('/student/diagnostics');
    expect(await screen.findByTestId('diagnostic-status-badge')).toHaveTextContent('Пройдена');
    expect(screen.getByTestId('diagnostic-view-results-btn')).toBeVisible();
    expect(screen.getByTestId('diagnostic-last-result-card')).toBeVisible();
  });

  it('finishes adaptive DiagnosticRunnerPage early (~7 questions) for decisive answers and navigates to results', async () => {
    const user = userEvent.setup();
    resetMockDiagnosticsState({ withInitialResult: false });
    renderStudentEducationApp('/student/diagnostics/run');

    expect(await screen.findByTestId('diagnostic-runner-page')).toBeVisible();
    expect(screen.getByTestId('runner-phase-badge')).toHaveTextContent('Базовая оценка интересов');
    expect(screen.getByTestId('runner-step-counter').textContent).not.toMatch(/из \d+/i);

    let answeredSteps = 0;

    // Step through adaptive questions choosing IT decisively
    while (answeredSteps < 10) {
      const prompt = screen.getByTestId('runner-question-prompt').textContent ?? '';
      const scale5 = screen.queryByTestId('runner-scale-5');
      if (scale5) {
        await user.click(scale5);
      } else {
        const itButton =
          document.querySelector<HTMLButtonElement>('[data-testid*="-it"]') ??
          document.querySelector<HTMLButtonElement>('[data-testid^="runner-option-"]');
        expect(itButton).not.toBeNull();
        await user.click(itButton!);
      }
      answeredSteps += 1;

      const finishBtn = screen.queryByTestId('runner-finish-btn');
      if (finishBtn) {
        expect(screen.getByTestId('runner-phase-badge')).toHaveTextContent('Профиль сформирован');
        const confidence = Number.parseInt(
          screen.getByTestId('runner-confidence-value').textContent ?? '0',
          10,
        );
        expect(confidence).toBeGreaterThanOrEqual(85);
        await user.click(finishBtn);
        break;
      }

      const nextBtn = screen.getByTestId('runner-next-btn');
      await user.click(nextBtn);
      await waitFor(() => {
        expect(screen.getByTestId('runner-question-prompt').textContent).not.toBe(prompt);
      });
    }

    expect(answeredSteps).toBeGreaterThanOrEqual(6);
    expect(answeredSteps).toBeLessThanOrEqual(8);
    expect(await screen.findByTestId('diagnostic-results-page')).toBeVisible();
    expect(screen.getByLabelText('Текущий маршрут').textContent).toMatch(
      /^\/student\/diagnostics\/results\//,
    );
  });

  it('injects CLARIFYING questions on mixed answers, handles network error retry, and confirms exit modal', async () => {
    const user = userEvent.setup();
    resetMockDiagnosticsState({ withInitialResult: false });
    renderStudentEducationApp('/student/diagnostics/run');

    expect(await screen.findByTestId('diagnostic-runner-page')).toBeVisible();

    // Alternate IT and Cyber across 5 CORE questions to produce mixed confidence < 82%
    const coreSequence = [
      'runner-option-aq-c1-it',
      'runner-option-aq-c2-cyber',
      'runner-option-aq-c3-it',
      'runner-option-aq-c4-cyber',
      'runner-option-aq-c5-it',
    ];

    for (let i = 0; i < coreSequence.length; i += 1) {
      const optId = coreSequence[i]!;
      await user.click(await screen.findByTestId(optId));

      // Inject a one-time network error on step 3 and verify graceful recovery
      if (i === 2) {
        vi.spyOn(diagnosticsRepository, 'submitAnswer').mockRejectedValueOnce(
          new Error('Network error'),
        );
        await user.click(screen.getByTestId('runner-next-btn'));
        expect(await screen.findByTestId('runner-save-error')).toBeVisible();
        // Selection stays intact -> retry succeeds
        await user.click(screen.getByTestId('runner-next-btn'));
      } else {
        await user.click(screen.getByTestId('runner-next-btn'));
      }
    }

    // After 5 mixed CORE answers, adaptive engine enters CLARIFYING phase targeting IT vs Cyber
    await waitFor(() => {
      expect(screen.getByTestId('runner-phase-badge')).toHaveTextContent(
        'Уточнение топ-направлений',
      );
    });
    expect(screen.getByTestId('runner-option-aq-cl1-it')).toBeVisible();
    expect(screen.getByTestId('runner-option-aq-cl1-cyber')).toBeVisible();

    // Verify via domain engine that alternating answers on ADAPTIVE_MOCK_QUESTIONS need > 8 steps
    const simAnswers: DiagnosticAnswer[] = [];
    let simState = evaluateAdaptiveStep(ADAPTIVE_MOCK_QUESTIONS, simAnswers);
    let flip = 0;
    while (!simState.shouldFinish && simState.nextQuestionId && simAnswers.length < 16) {
      const q = ADAPTIVE_MOCK_QUESTIONS.find((item) => item.id === simState.nextQuestionId)!;
      if (q.type === 'SCALE') {
        simAnswers.push({ questionId: q.id, scaleValue: 3, answeredAt: '2026-12-09T10:00:00Z' });
      } else {
        const pick = q.options![flip % q.options!.length]!;
        flip += 1;
        simAnswers.push({
          questionId: q.id,
          selectedOptionIds: [pick.id],
          answeredAt: '2026-12-09T10:00:00Z',
        });
      }
      simState = evaluateAdaptiveStep(ADAPTIVE_MOCK_QUESTIONS, simAnswers);
    }
    expect(simAnswers.length).toBeGreaterThan(8);

    // Exit confirmation modal when leaving mid-test
    await user.click(screen.getByTestId('runner-exit-btn'));
    expect(screen.getByRole('heading', { name: 'Выйти из диагностики?' })).toBeVisible();
    await user.click(screen.getByTestId('runner-confirm-exit-btn'));
    expect(await screen.findByTestId('diagnostics-hub-page')).toBeVisible();
  });

  it('renders DiagnosticResultsPage charts, GUAP SPO specialty recommendations, Online/Offline trials, and supports retake', async () => {
    const user = userEvent.setup();
    renderStudentEducationApp('/student/diagnostics/results/res-mock-initial');

    expect(await screen.findByTestId('diagnostic-results-page')).toBeVisible();
    expect(screen.getByTestId('results-summary-card')).toBeVisible();
    expect(screen.getByTestId('results-confidence-badge')).toHaveTextContent('Уверенность 89%');

    // SVG Radar and Bar charts
    const radar = screen.getByTestId('diagnostic-radar-chart');
    expect(radar.querySelectorAll('polygon').length).toBeGreaterThanOrEqual(5);
    expect(screen.getByTestId('diagnostic-bar-chart')).toBeVisible();

    // GUAP SPO specialties with match %
    const specList = screen.getByTestId('results-specialties-list');
    expect(within(specList).getByTestId('result-specialty-09.02.07')).toBeVisible();
    expect(within(specList).getAllByText(/Совпадение \d+%/).length).toBeGreaterThanOrEqual(1);

    // Recommended trials with Онлайн and Офлайн badges
    const trialsList = screen.getByTestId('results-trials-list');
    expect(within(trialsList).getAllByText('Онлайн').length).toBeGreaterThanOrEqual(1);
    expect(within(trialsList).getAllByText('Офлайн').length).toBeGreaterThanOrEqual(1);

    // Retake starts fresh runner
    await user.click(screen.getByTestId('results-retake-btn'));
    expect(await screen.findByTestId('diagnostic-runner-page')).toBeVisible();
  });

  it('filters Hard/Soft skills on SkillsProfilePage and drills down into TrialsListPage with active skill filter', async () => {
    const user = userEvent.setup();
    renderStudentEducationApp('/student/skills');

    expect(await screen.findByTestId('skills-profile-page')).toBeVisible();
    expect(screen.getByTestId('skills-overall-index')).toHaveTextContent(/\d+%/);
    expect(screen.getByTestId('skills-hard-index')).toHaveTextContent(/\d+%/);
    expect(screen.getByTestId('skills-soft-index')).toHaveTextContent(/\d+%/);

    // Filter: Технические (Hard)
    await user.click(screen.getByRole('button', { name: /Технические \(Hard\)/ }));
    const hardCards = screen
      .getByTestId('skills-list')
      .querySelectorAll('[data-skill-kind="HARD"]');
    const softWhileHard = screen
      .getByTestId('skills-list')
      .querySelectorAll('[data-skill-kind="SOFT"]');
    expect(hardCards.length).toBeGreaterThan(0);
    expect(softWhileHard.length).toBe(0);

    // Filter: Гибкие (Soft)
    await user.click(screen.getByRole('button', { name: /Гибкие \(Soft\)/ }));
    const softCards = screen
      .getByTestId('skills-list')
      .querySelectorAll('[data-skill-kind="SOFT"]');
    const hardWhileSoft = screen
      .getByTestId('skills-list')
      .querySelectorAll('[data-skill-kind="HARD"]');
    expect(softCards.length).toBeGreaterThan(0);
    expect(hardWhileSoft.length).toBe(0);

    // Back to Все and click "Развить на профпробе" for Информационная безопасность (hs-3)
    await user.click(screen.getByRole('button', { name: /^Все \(/ }));
    const cyberSkillCard = screen.getByTestId('skill-card-hs-3');
    expect(within(cyberSkillCard).getByText(/10\.02\.05/)).toBeVisible();
    await user.click(within(cyberSkillCard).getByTestId('develop-skill-hs-3'));

    // TrialsListPage opens with skill filter applied
    expect(await screen.findByTestId('trials-list-page')).toBeVisible();
    expect(screen.getByLabelText('Текущий маршрут').textContent).toContain(
      '/student/trials?skill=',
    );
    expect(screen.getByTestId('trials-active-filter')).toHaveTextContent(
      'Информационная безопасность',
    );
    expect(screen.getByTestId('trial-card-trial-cyber-polygon')).toBeVisible();
    expect(screen.queryByTestId('trial-card-trial-robotics-lab')).not.toBeInTheDocument();

    // Clearing filter shows full trial catalog
    await user.click(screen.getByTestId('trials-clear-filter-btn'));
    expect(await screen.findByTestId('trial-card-trial-robotics-lab')).toBeVisible();
  });

  it('integrates with real API endpoints in API mode (/diagnostics/active, /attempt, /skills)', async () => {
    authenticateStudent('api');
    const requestSpy = vi.spyOn(apiClient, 'request').mockImplementation(async (path) => {
      if (path === '/diagnostics/active') {
        return {
          diagnostic: {
            id: 'diag-api-1',
            title: 'Адаптивная диагностика ГУАП API',
            description: 'API-версия',
            estimatedMinutes: 10,
            version: '2.2',
            questionCount: 1,
          },
          questions: [
            {
              id: 'q-api-1',
              diagnosticId: 'diag-api-1',
              orderIndex: 1,
              category: 'CROSS',
              type: 'SINGLE',
              prompt: 'API вопрос',
              primarySkill: {
                id: 'sk-1',
                code: 'CYBERSEC',
                name: 'Информационная безопасность',
                kind: 'HARD',
                category: 'Кибербезопасность',
              },
              options: [
                {
                  id: 'opt-api-1',
                  orderIndex: 1,
                  label: 'Защита систем',
                  weights: [
                    {
                      skillCode: 'CYBERSEC',
                      skillName: 'Информационная безопасность',
                      weight: 10,
                    },
                  ],
                },
              ],
            },
          ],
        } as never;
      }
      if (path === '/diagnostics/skills') {
        return {
          hasProfile: true,
          updatedAt: '2026-12-09T12:00:00.000Z',
          lastResultId: 'res-api-1',
          dominantTracks: ['ИТ и разработка'],
          hardSkills: [
            {
              id: 'sk-1',
              code: 'PROG',
              name: 'Программирование и разработка ПО',
              category: 'ИТ и разработка',
              score: 91,
              levelLabel: 'Высокий',
              specialtyTags: [
                { code: '09.02.07', title: 'Информационные системы и программирование' },
              ],
            },
          ],
          softSkills: [
            {
              id: 'sk-2',
              code: 'TEAMWORK',
              name: 'Командное взаимодействие',
              category: 'Гибкие навыки',
              score: 78,
              levelLabel: 'Высокий',
              description: 'Уверенная работа в команде.',
              specialtyTags: [],
            },
          ],
        } as never;
      }

      throw new Error(`Unexpected API path: ${path}`);
    });

    const active = await diagnosticsRepository.getActiveDiagnostic();
    expect(active.questions[0]?.adaptiveStage).toBe('CLARIFYING');
    expect(active.questions[0]?.targetDirections).toContain('cyber');
    // Verify CYBERSEC is NOT double-weighted (only mapped direction key, not duplicate Russian domain key)
    expect(active.questions[0]?.options?.[0]?.weightMap).toEqual({ cyber: 10 });

    const skills = await diagnosticsRepository.getSkillProfile();
    expect(skills.hasProfile).toBe(true);
    expect(skills.hardSkills[0]?.specialtyTags[0]?.code).toBe('09.02.07');
    expect(requestSpy).toHaveBeenCalledWith(
      '/diagnostics/active',
      expect.anything(),
      expect.anything(),
    );
    expect(requestSpy).toHaveBeenCalledWith(
      '/diagnostics/skills',
      expect.anything(),
      expect.anything(),
    );
  });

  it('maps real GET /trials API contract (deliveryFormat, specialties, DB skill codes) and filters from SkillsProfilePage without empty catalog', async () => {
    const user = userEvent.setup();
    authenticateStudent('api');

    vi.spyOn(apiClient, 'request').mockImplementation(async (path) => {
      if (path === '/diagnostics/skills') {
        return {
          hasProfile: true,
          updatedAt: '2026-12-10T10:00:00.000Z',
          lastResultId: 'res-api-2',
          dominantTracks: ['Кибербезопасность'],
          hardSkills: [
            {
              id: 'sk-cyber',
              code: 'CYBERSEC',
              name: 'Информационная безопасность',
              category: 'Кибербезопасность',
              score: 90,
              levelLabel: 'Высокий',
              specialtyTags: [
                {
                  code: '10.02.05',
                  title: 'Обеспечение информационной безопасности АС',
                },
              ],
            },
          ],
          softSkills: [],
        } as never;
      }

      if (path === '/trials') {
        // Real LearningService.listTrials() payload shape
        return {
          data: [
            {
              id: 'trial-api-offline-cyber',
              title: 'Очная профпроба на киберполигоне ГУАП',
              shortDescription: 'Анализ сетевых атак и защита узлов.',
              deliveryFormat: 'OFFLINE',
              durationHours: 5,
              skillTags: ['CYBERSEC', 'PROG'],
              organization: { shortName: 'Колледж ГУАП', fullName: 'Колледж ГУАП' },
              specialties: [
                {
                  id: 'spec-10',
                  code: '10.02.05',
                  title: 'Обеспечение информационной безопасности АС',
                  level: 'SPO',
                },
              ],
            },
            {
              id: 'trial-api-online-emb',
              title: 'Онлайн-профпроба по робототехнике',
              shortDescription: 'Моделирование датчиков.',
              deliveryFormat: 'ONLINE',
              durationHours: 4,
              skillTags: ['EMBEDDED'],
              organization: { shortName: 'Колледж ГУАП', fullName: 'Колледж ГУАП' },
              specialties: [
                {
                  id: 'spec-15',
                  code: '15.02.10',
                  title: 'Мехатроника и робототехника',
                  level: 'SPO',
                },
              ],
            },
          ],
        } as never;
      }

      if (path === '/trials/my-enrollments') {
        return [] as never;
      }

      throw new Error(`Unexpected API path: ${path}`);
    });

    // Direct repository contract verification on real API response shape
    const allTrials = await diagnosticsRepository.listTrials();
    expect(allTrials).toHaveLength(2);
    expect(allTrials[0]).toMatchObject({
      id: 'trial-api-offline-cyber',
      format: 'OFFLINE',
      specialtyCodes: ['10.02.05'],
      skillCodes: ['CYBERSEC', 'PROG'],
      skillTags: ['Информационная безопасность', 'Программирование и разработка ПО'],
    });
    expect(allTrials[1]).toMatchObject({
      id: 'trial-api-online-emb',
      format: 'ONLINE',
      specialtyCodes: ['15.02.10'],
      skillCodes: ['EMBEDDED'],
      skillTags: ['Встраиваемые системы и робототехника'],
    });

    // Filtering by Russian skill name matches DB code PROG
    const byRussianName = await diagnosticsRepository.listTrials(
      'Программирование и разработка ПО',
    );
    expect(byRussianName.map((t) => t.id)).toEqual(['trial-api-offline-cyber']);

    // UI flow in API mode: SkillsProfilePage -> "Развить на профпробе" -> TrialsListPage (non-empty, OFFLINE badge, Russian tags)
    renderStudentEducationApp('/student/skills');
    expect(await screen.findByTestId('skills-profile-page')).toBeVisible();
    await user.click(screen.getByTestId('develop-skill-sk-cyber'));

    expect(await screen.findByTestId('trials-list-page')).toBeVisible();
    expect(screen.getByTestId('trials-active-filter')).toHaveTextContent(
      'Информационная безопасность',
    );
    const matchedCard = await screen.findByTestId('trial-card-trial-api-offline-cyber');
    expect(within(matchedCard).getByText('Офлайн · Кампус ГУАП')).toBeVisible();
    expect(within(matchedCard).getByText('Информационная безопасность')).toBeVisible();
    expect(within(matchedCard).getByText('Программирование и разработка ПО')).toBeVisible();
    expect(within(matchedCard).queryByText('CYBERSEC')).not.toBeInTheDocument();
    expect(within(matchedCard).queryByText('PROG')).not.toBeInTheDocument();
    expect(screen.queryByTestId('trial-card-trial-api-online-emb')).not.toBeInTheDocument();
  });
});
