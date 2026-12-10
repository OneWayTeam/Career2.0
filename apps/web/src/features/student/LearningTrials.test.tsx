import { ApiError } from '@career-nav/api-contracts';
import type { SubmissionStatus, User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
import {
  formatLearningError,
  learningRepository,
  resetMockLearningState,
} from '@/services/learningRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { AssignmentPage, getSubmissionStatusMeta } from './AssignmentPage';
import { LessonPage } from './LessonPage';
import { TrialDetailPage } from './TrialDetailPage';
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
    id: 'student-learn-1',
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

function LocationEcho() {
  const location = useLocation();
  return <output aria-label="Текущий маршрут">{`${location.pathname}${location.search}`}</output>;
}

function renderLearningApp(initialEntry = '/student/trials') {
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
              <Route path="/student/courses" element={<Navigate to="/student/trials" replace />} />
              <Route
                path="/student/courses/*"
                element={<Navigate to="/student/trials" replace />}
              />
              <Route path="/student/trials" element={<TrialsListPage />} />
              <Route path="/student/trials/:trialId" element={<TrialDetailPage />} />
              <Route path="/student/trials/:trialId/lessons/:lessonId" element={<LessonPage />} />
              <Route
                path="/student/trials/:trialId/assignments/:assignmentId"
                element={<AssignmentPage />}
              />
              <Route path="/student/diagnostics" element={<div>Диагностика</div>} />
              <Route path="/student/skills" element={<div>Навыки</div>} />
            </Routes>
            <LocationEcho />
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
  resetMockLearningState();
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

describe('Subgroup 1.4: Unified Trials, TrialDetail, Rich Lesson & Practical Assignment', () => {
  it('renders unified TrialsListPage with Online/Offline badges, format/direction filters, search, and /student/courses redirect', async () => {
    const user = userEvent.setup();
    renderLearningApp('/student/courses');

    // Redirected from /student/courses -> /student/trials
    expect(await screen.findByTestId('trials-list-page')).toBeVisible();
    expect(screen.getByLabelText('Текущий маршрут').textContent).toBe('/student/trials');

    // Heading is strictly "Профпробы" without "Онлайн-профпробы" and without "Курсы" tab
    expect(screen.getByRole('heading', { level: 1, name: 'Профпробы' })).toBeVisible();
    const tablist = screen.getByRole('tablist', { name: 'Разделы хаба «Обучение»' });
    expect(
      within(tablist)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Профпробы', 'Диагностика', 'Навыки']);

    // Online and Offline Campus GUAP badges on cards
    expect(await screen.findByTestId('trial-format-trial-telemetry-dev')).toHaveTextContent(
      'Онлайн',
    );
    expect(screen.getByTestId('trial-format-trial-cyber-polygon')).toHaveTextContent(
      'Офлайн · Кампус ГУАП',
    );
    expect(screen.getByTestId('trial-progress-trial-telemetry-dev')).toHaveTextContent('50%');

    // Format filter: Офлайн
    await user.click(screen.getByTestId('trials-format-offline'));
    expect(screen.getByTestId('trial-card-trial-cyber-polygon')).toBeVisible();
    expect(screen.getByTestId('trial-card-trial-robotics-lab')).toBeVisible();
    expect(screen.queryByTestId('trial-card-trial-telemetry-dev')).not.toBeInTheDocument();

    // Format filter: Онлайн
    await user.click(screen.getByTestId('trials-format-online'));
    expect(screen.getByTestId('trial-card-trial-telemetry-dev')).toBeVisible();
    expect(screen.queryByTestId('trial-card-trial-cyber-polygon')).not.toBeInTheDocument();

    // Back to Все + Search query
    await user.click(screen.getByTestId('trials-format-all'));
    await user.type(screen.getByTestId('trials-search-input'), 'Киберполигон');
    expect(screen.getByTestId('trial-card-trial-cyber-polygon')).toBeVisible();
    expect(screen.queryByTestId('trial-card-trial-telemetry-dev')).not.toBeInTheDocument();

    // Empty state + reset
    await user.clear(screen.getByTestId('trials-search-input'));
    await user.type(screen.getByTestId('trials-search-input'), 'несуществующий_запрос');
    expect(screen.getByTestId('trials-empty-state')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Показать все профпробы' }));
    expect(screen.getByTestId('trial-card-trial-telemetry-dev')).toBeVisible();
  });

  it('handles TrialDetailPage enrollment, unlocks program steps, navigates to lesson, and displays certificate on completed trial', async () => {
    const user = userEvent.setup();
    renderLearningApp('/student/trials/trial-cyber-polygon');

    expect(await screen.findByTestId('trial-detail-page')).toBeVisible();
    expect(screen.getByTestId('trial-detail-format')).toHaveTextContent('Офлайн · Кампус ГУАП');
    expect(screen.getByTestId('trial-mentor-card')).toBeVisible();

    // Before enrolling, program buttons are locked
    expect(screen.getByTestId('open-program-step-les-cyb-1')).toBeDisabled();
    expect(screen.getByTestId('trial-enroll-btn')).toBeVisible();

    // Enroll -> button changes to "Продолжить" and lessons unlock
    await user.click(screen.getByTestId('trial-enroll-btn'));
    expect(await screen.findByTestId('trial-continue-btn')).toHaveTextContent('Продолжить');
    expect(screen.getByTestId('open-program-step-les-cyb-1')).not.toBeDisabled();

    // Navigate directly into lesson
    await user.click(screen.getByTestId('open-program-step-les-cyb-1'));
    expect(await screen.findByTestId('lesson-page')).toBeVisible();
    expect(screen.getByLabelText('Текущий маршрут').textContent).toBe(
      '/student/trials/trial-cyber-polygon/lessons/les-cyb-1',
    );

    // Completed trial displays certificate block
    cleanup();
    renderLearningApp('/student/trials/trial-robotics-lab');
    expect(await screen.findByTestId('trial-certificate-card')).toHaveTextContent(
      'GUAP-SPO-2026-0142',
    );
  });

  it('renders LessonPage rich materials (description, gallery lightbox, markdown, video, attachments, checklist), legacy lessons, and completion', async () => {
    const user = userEvent.setup();
    renderLearningApp('/student/trials/trial-telemetry-dev/lessons/les-tel-1');

    expect(await screen.findByTestId('lesson-page')).toBeVisible();
    expect(screen.getByTestId('lesson-description-card')).toHaveTextContent('вводном уроке');

    // Photo gallery + lightbox modal
    const gallery = screen.getByTestId('lesson-images-gallery');
    expect(within(gallery).getAllByRole('button')).toHaveLength(2);
    await user.click(screen.getByTestId('lesson-image-btn-0'));
    expect(screen.getByTestId('lesson-lightbox-image')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Закрыть' }));

    // Styled Markdown: headings, list, tip blockquote, code block
    const mdCard = screen.getByTestId('lesson-markdown-card');
    expect(
      within(mdCard).getByRole('heading', { name: 'Структура пакета телеметрии' }),
    ).toBeVisible();
    expect(within(mdCard).getByRole('heading', { name: 'Ключевые поля пакета' })).toBeVisible();
    expect(mdCard.querySelector('ul li')).not.toBeNull();
    expect(mdCard.querySelector('blockquote.lesson-md-tip')).not.toBeNull();
    expect(mdCard.querySelector('pre.lesson-md-code code')).toHaveTextContent('is_valid_packet');

    // Video card, transcript, attachments, and checklist
    expect(screen.getByTestId('lesson-video-card')).toBeVisible();
    expect(screen.getByTestId('lesson-video-transcript')).toBeVisible();
    expect(screen.getByTestId('lesson-attachment-att-guide-pdf')).toHaveTextContent(
      'Методичка по телеметрии ГУАП.txt',
    );
    expect(screen.getByTestId('lesson-checklist-card')).toBeVisible();

    // Legacy lesson (only theoryMarkdown) renders cleanly without optional cards
    cleanup();
    renderLearningApp('/student/trials/trial-telemetry-dev/lessons/les-tel-2');
    expect(await screen.findByTestId('lesson-markdown-card')).toHaveTextContent(
      'Сглаживание показаний датчиков',
    );
    expect(screen.queryByTestId('lesson-description-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('lesson-images-gallery')).not.toBeInTheDocument();
    expect(screen.queryByTestId('lesson-attachments-list')).not.toBeInTheDocument();

    // Incomplete lesson: toggle checklist, complete lesson, and jump to linked assignment
    cleanup();
    renderLearningApp('/student/trials/trial-telemetry-dev/lessons/les-tel-3');
    expect(await screen.findByTestId('lesson-page')).toBeVisible();
    await user.click(screen.getByTestId('lesson-check-chk-v1'));
    await user.click(screen.getByTestId('lesson-complete-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('lesson-complete-btn')).toBeDisabled();
    });
    expect(
      await within(screen.getByRole('list', { name: 'Уведомления' })).findByText(
        'Урок завершён: +40 XP',
      ),
    ).toBeVisible();

    await user.click(screen.getByTestId('lesson-next-step-btn'));
    expect(await screen.findByTestId('assignment-page')).toBeVisible();
  });

  it('supports AssignmentPage file upload, AI rubric scoring, appeal submission, and comment thread', async () => {
    const user = userEvent.setup();
    renderLearningApp(
      '/student/trials/trial-telemetry-dev/assignments/asgn-telemetry-rubric?lessonId=les-tel-4',
    );

    expect(await screen.findByTestId('assignment-page')).toBeVisible();
    expect(screen.getByTestId('assignment-mode-badge')).toHaveTextContent('AI-рубрика');
    expect(screen.getByTestId('assignment-status-badge')).toHaveTextContent('Черновик');
    expect(screen.getByTestId('rubric-row-crit-arch')).toBeVisible();

    // Attach a valid PDF file via file input
    const fileInput = screen.getByTestId('assignment-file-input');
    const pdfFile = new File(['%PDF-1.4 sample telemetry report'], 'telemetry-solution.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });
    expect(await screen.findByTestId('assignment-attached-files')).toHaveTextContent(
      'telemetry-solution.pdf',
    );

    // Enter text answer and submit
    fireEvent.change(screen.getByTestId('assignment-text-input'), {
      target: {
        value:
          'Реализовал фильтр выбросов телеметрии по скользящему окну из 5 пакетов с валидацией диапазона.',
      },
    });
    await user.click(screen.getByTestId('assignment-submit-btn'));

    // AI_SCORED result card with total score and per-criterion rubric feedback
    expect(await screen.findByTestId('assignment-result-card')).toBeVisible();
    expect(screen.getByTestId('assignment-status-badge')).toHaveTextContent('Оценено ИИ');
    expect(screen.getByTestId('assignment-total-score')).toHaveTextContent('88 / 100 б.');
    expect(screen.getByTestId('rubric-row-crit-arch')).toHaveTextContent('35 / 40');

    // Submit appeal -> status becomes APPEALED
    await user.click(screen.getByTestId('assignment-open-appeal-btn'));
    fireEvent.change(screen.getByTestId('assignment-appeal-input'), {
      target: {
        value:
          'Прошу пересмотреть критерий обработки сбоев — кейс пропущенного пакета описан в приложении.',
      },
    });
    await user.click(screen.getByTestId('assignment-submit-appeal-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('assignment-status-badge')).toHaveTextContent('На апелляции');
    });
    expect(screen.getByTestId('assignment-appeal-reason-echo')).toHaveTextContent(
      'Прошу пересмотреть критерий обработки сбоев',
    );

    // Send a comment in submission chat
    fireEvent.change(screen.getByTestId('assignment-comment-input'), {
      target: { value: 'Подскажите, нужно ли добавить график фильтрации?' },
    });
    await user.click(screen.getByTestId('assignment-send-comment-btn'));
    expect(await screen.findByTestId('assignment-comments-list')).toHaveTextContent(
      'Подскажите, нужно ли добавить график фильтрации?',
    );
  });

  it('handles AUTO_TEST instant grading, REVISION_REQUIRED resubmission, and all SubmissionStatus labels', async () => {
    const user = userEvent.setup();

    // 1. AUTO_TEST mode
    renderLearningApp(
      '/student/trials/trial-cyber-polygon/assignments/asgn-cyber-autotest?lessonId=les-cyb-3',
    );
    expect(await screen.findByTestId('assignment-autotest-form')).toBeVisible();
    expect(screen.getByTestId('assignment-mode-badge')).toHaveTextContent('Автотест');

    await user.click(screen.getByTestId('autotest-cyb-q1-opt-0'));
    await user.click(screen.getByTestId('autotest-cyb-q2-opt-0'));
    await user.click(screen.getByTestId('autotest-cyb-q3-opt-0'));
    await user.click(screen.getByTestId('assignment-submit-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('assignment-status-badge')).toHaveTextContent('Зачтено');
    });
    expect(screen.getByTestId('assignment-total-score')).toHaveTextContent('100 / 100 б.');

    // 2. REVISION_REQUIRED -> resubmit
    cleanup();
    renderLearningApp(
      '/student/trials/trial-quality-team/assignments/asgn-quality-manual?lessonId=les-qual-2',
    );
    expect(await screen.findByTestId('assignment-revision-alert')).toBeVisible();
    expect(screen.getByTestId('assignment-status-badge')).toHaveTextContent('Требуется доработка');
    expect(screen.getByTestId('assignment-comments-list')).toHaveTextContent(
      'Добавьте минимум 3 негативных кейса',
    );

    fireEvent.change(screen.getByTestId('assignment-text-input'), {
      target: {
        value: 'Добавил негативные проверки: пустой email, короткий пароль, невалидный телефон.',
      },
    });
    await user.click(screen.getByTestId('assignment-submit-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('assignment-status-badge')).toHaveTextContent('Отправлено');
    });

    // 3. Exhaustive SubmissionStatus metadata check
    const allStatuses: SubmissionStatus[] = [
      'DRAFT',
      'SUBMITTED',
      'AI_PENDING',
      'AI_SCORED',
      'APPEALED',
      'MANUAL_PENDING',
      'ACCEPTED',
      'REVISION_REQUIRED',
    ];
    for (const status of allStatuses) {
      expect(getSubmissionStatusMeta(status).label.length).toBeGreaterThan(0);
    }
  });

  it('integrates with real API contracts for enroll, lesson complete, presigned MinIO upload, submit and appeal', async () => {
    authenticateStudent('api');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
    } as Response);

    const requestSpy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (path, _schema, init) => {
        if (path === '/trials/tr-1/enroll' && init?.method === 'POST') {
          return { id: 'enr-1', status: 'IN_PROGRESS', progressPercent: 0 } as never;
        }
        if (path === '/trials/tr-1') {
          return {
            id: 'tr-1',
            title: 'API Профпроба ГУАП',
            shortDescription: 'Описание',
            level: 'SCHOOL_9',
            deliveryFormat: 'OFFLINE',
            durationHours: 4,
            skillTags: ['PROG'],
            hasCertificate: true,
            organization: { shortName: 'Колледж ГУАП' },
            specialties: [{ id: 'sp-1', code: '09.02.07', title: 'ИСП' }],
            lessons: [
              {
                id: 'les-1',
                moduleOrder: 1,
                moduleTitle: 'Модуль 1',
                orderIndex: 1,
                title: 'Урок 1',
                type: 'THEORY',
                durationMinutes: 15,
                assignment: null,
              },
            ],
          } as never;
        }
        if (path === '/trials/tr-1/progress') {
          return {
            courseId: 'tr-1',
            enrolled: true,
            status: 'IN_PROGRESS',
            progressPercent: 0,
            certificate: null,
            lessons: [{ id: 'les-1', completed: false }],
            submissions: [],
          } as never;
        }
        if (path === '/lessons/les-1/complete' && init?.method === 'POST') {
          return {
            xpAdded: 40,
            enrollment: { status: 'COMPLETED', progressPercent: 100 },
          } as never;
        }
        if (path === '/storage/upload-url' && init?.method === 'POST') {
          return {
            fileId: '11111111-1111-4111-8111-111111111111',
            uploadUrl: 'http://localhost:9000/career-nav-uploads/signed-put',
            expiresInSeconds: 600,
          } as never;
        }
        if (
          path === '/storage/files/11111111-1111-4111-8111-111111111111/confirm' &&
          init?.method === 'POST'
        ) {
          return {
            id: '11111111-1111-4111-8111-111111111111',
            originalFilename: 'work.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 128,
          } as never;
        }
        if (path === '/assignments/asgn-1/submit' && init?.method === 'POST') {
          return {
            id: 'sub-api-1',
            assignmentId: 'asgn-1',
            attemptNumber: 1,
            textAnswer: 'Решение API',
            attachmentFileIds: ['11111111-1111-4111-8111-111111111111'],
            status: 'AI_SCORED',
            totalScore: 86,
            rubricScores: [{ criterionId: 'c1', score: 86, comment: 'Отлично' }],
            submittedAt: '2026-12-10T10:00:00.000Z',
          } as never;
        }
        if (path === '/submissions/sub-api-1/appeal' && init?.method === 'POST') {
          return {
            id: 'sub-api-1',
            assignmentId: 'asgn-1',
            status: 'APPEALED',
            appealReason: 'Пересмотр балла',
          } as never;
        }
        throw new Error(`Unexpected API path: ${path}`);
      });

    const enrolled = await learningRepository.enrollInTrial('tr-1');
    expect(enrolled.trial.format).toBe('OFFLINE');
    expect(enrolled.trial.studentStatus).toBe('IN_PROGRESS');

    const completed = await learningRepository.completeLesson('tr-1', 'les-1', { c1: true });
    expect(completed.xpAdded).toBe(40);

    const file = new File(['%PDF-1.4 content'], 'work.pdf', { type: 'application/pdf' });
    const uploaded = await learningRepository.uploadAssignmentFile(file);
    expect(uploaded.fileId).toBe('11111111-1111-4111-8111-111111111111');
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://localhost:9000/career-nav-uploads/signed-put',
      expect.objectContaining({ method: 'PUT' }),
    );

    const submitted = await learningRepository.submitAssignment(
      'tr-1',
      {
        id: 'asgn-1',
        courseId: 'tr-1',
        lessonId: 'les-1',
        title: 'Практика',
        instructions: 'Условие',
        checkMode: 'AI_RUBRIC',
        maxScore: 100,
        passingScore: 70,
        allowFileUpload: true,
        rubric: [],
        autoTestQuestions: [],
      },
      { textAnswer: 'Решение API', uploadedFiles: [uploaded] },
    );
    expect(submitted.status).toBe('AI_SCORED');
    expect(submitted.totalScore).toBe(86);

    const appealed = await learningRepository.appealSubmission('sub-api-1', 'Пересмотр балла');
    expect(appealed.status).toBe('APPEALED');
    expect(requestSpy).toHaveBeenCalledWith(
      '/submissions/sub-api-1/appeal',
      expect.anything(),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('handles downloadable attachments, media fallbacks, MinIO offline upload errors and validation hints cleanly in Russian', async () => {
    // 1. Downloadable attachment + image error fallback in LessonPage
    renderLearningApp('/student/trials/trial-telemetry-dev/lessons/les-tel-1');
    const fileAttachment = await screen.findByTestId('lesson-attachment-att-guide-pdf');
    expect(fileAttachment).toHaveAttribute('download', 'Методичка по телеметрии ГУАП.txt');
    expect(fileAttachment).toHaveTextContent('Скачать');
    expect(fileAttachment).toHaveTextContent('1.3 КБ');

    const linkAttachment = screen.getByTestId('lesson-attachment-att-schema-link');
    expect(linkAttachment).toHaveTextContent('Открыть');

    const firstImg = within(screen.getByTestId('lesson-image-btn-0')).getByRole('img');
    fireEvent.error(firstImg);
    expect(await screen.findByTestId('lesson-image-fallback-0')).toHaveTextContent(
      'Иллюстрация 1 временно недоступна',
    );

    cleanup();

    // 2. AssignmentPage shows clear hint when text < 10 chars
    renderLearningApp(
      '/student/trials/trial-telemetry-dev/assignments/asgn-telemetry-rubric?lessonId=les-tel-4',
    );
    const textarea = await screen.findByTestId('assignment-text-input');
    fireEvent.change(textarea, { target: { value: 'ff' } });
    expect(screen.getByTestId('assignment-submit-hint')).toHaveTextContent('2/10');
    expect(screen.getByTestId('assignment-submit-btn')).toBeDisabled();

    // 3. MinIO offline PUT ("Failed to fetch") returns friendly Russian error instead of raw English
    authenticateStudent('api');
    vi.spyOn(apiClient, 'request').mockResolvedValueOnce({
      fileId: '22222222-2222-4222-8222-222222222222',
      uploadUrl: 'http://localhost:9000/career-nav-uploads/offline',
      expiresInSeconds: 600,
    } as never);
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const photo = new File(['\x89PNG\r\n\x1a\ncontent'], 'photo.png', { type: 'image/png' });
    await expect(learningRepository.uploadAssignmentFile(photo)).rejects.toThrow(
      /Хранилище файлов \(MinIO\) недоступно/i,
    );

    // 4. Centralized Russian error formatting for backend/network errors
    expect(formatLearningError(new TypeError('Failed to fetch'), 'Ошибка')).toMatch(
      /сетевой запрос/i,
    );
    expect(
      formatLearningError(
        new ApiError({
          code: 'VALIDATION_ERROR',
          statusCode: 400,
          message: 'File magic-byte signature does not match declared MIME type',
        }),
        'Ошибка',
      ),
    ).toMatch(/не соответствует его формату/i);
    expect(
      formatLearningError(
        new ApiError({
          code: 'CONFLICT',
          statusCode: 409,
          message: "Submission in status 'AI_PENDING' cannot be appealed yet",
        }),
        'Ошибка',
      ),
    ).toMatch(/после завершения проверки/i);
  });
});
