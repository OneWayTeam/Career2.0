import { expect, test, type Page } from '@playwright/test';
import type { OrgTrialLesson } from '../src/services/orgTrialsRepository';

type Role = 'STUDENT' | 'PARENT' | 'ORG_MEMBER' | 'PLATFORM_ADMIN';

const TRIAL_LESSON = {
  id: 'lesson-a',
  title: 'Схема подключения контроллера',
  type: 'THEORY',
  durationMinutes: 30,
  moduleOrder: 1,
  moduleTitle: 'Модуль 1',
  orderIndex: 1,
  description: 'Подробный разбор входных и выходных каналов промышленного контроллера.',
  theoryMarkdown: null,
  videoUrl: null,
  videoTranscript: null,
} satisfies OrgTrialLesson;

async function mockApi(page: Page, initialRole?: Role, initialSubRole?: string) {
  let role = initialRole;
  const endpoints: string[] = [];
  let trialStatus = 'DRAFT';
  const trial = {
    id: 'trial',
    title: 'Монтаж промышленного контроллера',
    shortDescription: 'Настройка промышленного оборудования.',
    deliveryFormat: 'OFFLINE',
    level: 'SCHOOL_9',
    durationHours: 3,
    updatedAt: '2026-09-10T10:00:00Z',
    isProTrial: true,
    specialties: [{ id: 'program', code: '15.02.14', title: 'Автоматизация' }],
    _count: { lessons: 2 },
  };
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice('/api/v1'.length);
    const headers = {
      'Access-Control-Allow-Origin': request.headers().origin ?? 'http://localhost:3001',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-correlation-id,idempotency-key,x-expected-user-id',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    };
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }
    endpoints.push(path);
    let status = 200;
    let data: unknown;
    if (path === '/auth/operator/login') {
      role = 'PLATFORM_ADMIN';
      data = {
        accessToken: 'operator-test',
        expiresIn: 900,
        user: { id: 'test-user', role },
        mfaVerified: true,
      };
    } else if (path === '/auth/forgot-password') {
      data = {
        message:
          'If an account with that email exists, password reset instructions have been sent.',
      };
    } else if (path === '/auth/reset-password') {
      data = { passwordReset: true };
    } else if (path === '/auth/login') {
      role = 'STUDENT';
      data = { accessToken: 'student-test', expiresIn: 900, user: { id: 'test-user', role } };
    } else if (path === '/auth/logout') {
      role = undefined;
      data = { success: true };
    } else if (path === '/me' && role) {
      data = {
        id: 'test-user',
        email: 'account@guap.example',
        fullName: 'Тестовый пользователь',
        role,
        status: 'ACTIVE',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        orgMemberships: initialSubRole
          ? [
              {
                organizationId: 'guap',
                status: 'ACTIVE',
                activeSubRole: initialSubRole,
                subRoles: [initialSubRole],
                organization: { verificationStatus: 'APPROVED' },
              },
            ]
          : [],
      };
    } else if (path === '/org/guap/members/invitations' && role === 'ORG_MEMBER') {
      data = { inviteToken: 'test-addressed-invite' };
    } else if (path === '/org/guap/members' && role === 'ORG_MEMBER') {
      data = [
        {
          id: 'one',
          user: { fullName: 'Марина Волкова', email: 'marina@example.test' },
          subRoles: ['ORG_ADMIN', 'METHODIST', 'TEACHER_REVIEWER'],
          status: 'ACTIVE',
          invitedAt: '2026-09-01T10:00:00Z',
        },
        {
          id: 'two',
          user: { fullName: 'Дмитрий Орлов', email: 'dmitry@example.test' },
          subRoles: ['CURATOR'],
          status: 'INVITED',
          invitedAt: '2026-09-02T10:00:00Z',
        },
      ];
    } else if (path === '/org/guap/courses' && role === 'ORG_MEMBER') {
      data = [
        { ...trial, status: trialStatus },
        { ...trial, status: trialStatus, id: 'course', title: 'Обычный курс', isProTrial: false },
      ];
    } else if (
      request.method() === 'GET' &&
      path === '/org/guap/courses/trial' &&
      role === 'ORG_MEMBER'
    ) {
      data = { ...trial, status: trialStatus, lessons: [TRIAL_LESSON] };
    } else if (request.method() === 'GET' && path === '/specialties') {
      data = [
        {
          id: 'program',
          code: '15.02.14',
          title: 'Автоматизация',
          instituteName: 'Колледж (ФПТИ) СПО ГУАП',
          passingGpa: 4.5,
        },
      ];
    } else if (
      request.method() === 'POST' &&
      /^\/org\/guap\/courses\/trial\/(publish|unpublish)$/.test(path) &&
      initialSubRole === 'METHODIST'
    ) {
      trialStatus = path.endsWith('/unpublish') ? 'DRAFT' : 'PUBLISHED';
      data = { ...trial, status: trialStatus };
    } else if (path === '/org/guap/dashboard' && role === 'ORG_MEMBER') {
      data = {
        organization: { fullName: 'Колледж (ФПТИ) СПО ГУАП', verificationStatus: 'APPROVED' },
        activeStudents: 31,
        pendingReviews: 6,
        publishedTrials: 4,
        admissionApplications: 10,
      };
    } else if (path === '/parent/children' && role === 'PARENT') {
      data = [
        {
          linkId: 'link-1',
          studentId: 'student-1',
          status: 'ACTIVE',
          linkedAt: '2026-09-01T10:00:00.000Z',
          visibilityScope: {
            canViewDiagnostics: true,
            canViewTrials: true,
            canViewRoadmap: true,
          },
          student: {
            id: 'student-1',
            fullName: 'Алексей Соколов',
            email: 'student@guap-demo.ru',
            educationStage: 'SCHOOL_9',
            gradeOrCourse: '9 класс',
            city: 'Санкт-Петербург',
            gpa: 4.68,
            enrollmentStatus: 'NOT_APPLIED',
            xp: 480,
            level: 4,
          },
        },
      ];
    } else if (path === '/parent/children/student-1/overview' && role === 'PARENT') {
      data = {
        student: {
          id: 'student-1',
          fullName: 'Алексей Соколов',
          educationStage: 'SCHOOL_9',
          gradeOrCourse: '9 класс',
          city: 'Санкт-Петербург',
          gpa: 4.68,
          enrollmentStatus: 'NOT_APPLIED',
          xp: 480,
          level: 4,
          streakDays: 5,
        },
        visibilityScope: {
          canViewDiagnostics: true,
          canViewTrials: true,
          canViewRoadmap: true,
        },
        goalSpecialty: {
          id: 'spec-1',
          code: '09.02.07',
          title: 'Информационные системы и программирование',
          instituteName: 'Колледж (ФПТИ) СПО ГУАП',
          passingGpa: 4.55,
        },
        roadmap: {
          id: 'rm-1',
          currentGoalTitle: 'Поступление в Колледж ГУАП на 09.02.07',
          completionPercent: 60,
          steps: [
            {
              id: 's1',
              order: 1,
              title: 'Пройти диагностику ГУАП',
              description: 'Завершить профориентацию.',
              status: 'COMPLETED',
              xpReward: 100,
              completedAt: '2026-09-05T10:00:00.000Z',
            },
          ],
        },
        trials: [],
        latestDiagnosticSummary: null,
      };
    } else if (path === '/parent/consents' && role === 'PARENT') {
      data = { consents: [], activeDocuments: [], linkedStudentIds: ['student-1'] };
    } else if (path === '/parent/active-child' && role === 'PARENT') {
      data = { activeChildId: 'student-1' };
    } else if (path === '/admin/dashboard' && role === 'PLATFORM_ADMIN') {
      data = {
        generatedAt: '2026-12-07T08:00:00.000Z',
        users: {
          total: 1248,
          active: 1236,
          blocked: 12,
          byRole: {
            STUDENT: 842,
            PARENT: 318,
            ORG_MEMBER: 81,
            PLATFORM_ADMIN: 7,
          },
          activeStudents: 794,
        },
        organizations: {
          total: 5,
          pending: 2,
          approved: 2,
          rejected: 1,
        },
        ai: {
          totalRequests: 4820,
          requestsLast7Days: 612,
          avgLatencyMs: 640,
          fallbackRatePercent: 2.4,
          errorCount: 5,
        },
        content: {
          diagnosticQuestionsCount: 48,
          activeLegalDocumentsCount: 4,
        },
        audit: {
          totalLast24h: 184,
          criticalLast24h: 1,
        },
        sessionTtlMinutes: 30,
      };
    } else if (path === '/admin/organizations' && role === 'PLATFORM_ADMIN') {
      data = {
        items: [],
        total: 0,
        page: 1,
        pageSize: 50,
        counts: {
          all: 5,
          pending: 2,
          approved: 2,
          rejected: 1,
        },
      };
    } else if (path === '/student/profile' && role === 'STUDENT') {
      data = {
        user: {
          id: 'test-user',
          email: 'account@guap.example',
          fullName: 'Тестовый пользователь',
          phone: '+7 (921) 555-26-09',
        },
        profile: {
          birthDate: '2009-05-14',
          educationStage: 'SCHOOL_9',
          gradeOrCourse: '9 класс',
          city: 'Санкт-Петербург',
          region: 'Санкт-Петербург',
          gpaOrExamScore: 4.65,
          interests: ['Программная инженерия'],
          onboardingCompleted: true,
          xp: 420,
          level: 2,
        },
        activeAccessCode: {
          code: 'GUAP26',
          formattedCode: 'GUAP26',
          expiresAt: '2026-12-31T23:59:00.000Z',
        },
      };
    } else if (path === '/roadmap' && role === 'STUDENT') {
      data = {
        id: 'rm-student-1',
        studentId: 'test-user',
        currentGoalTitle: 'Информационные системы и программирование',
        currentGoalSpecialtyId: 'spec-09-02-07',
        currentGoalSpecialty: {
          id: 'spec-09-02-07',
          code: '09.02.07',
          title: 'Информационные системы и программирование',
          level: 'SPO',
        },
        completionPercent: 33,
        nodes: [
          {
            id: 'node-1',
            roadmapId: 'rm-student-1',
            orderIndex: 1,
            title: 'Заполнить профиль и аттестат',
            description: 'Укажите средний балл аттестата.',
            category: 'DIAGNOSTIC',
            status: 'COMPLETED',
            targetRoute: '/student/profile',
            xpReward: 100,
            completedAt: '2026-11-28T12:00:00.000Z',
          },
          {
            id: 'node-2',
            roadmapId: 'rm-student-1',
            orderIndex: 2,
            title: 'Пройти онлайн-профпробу',
            description: 'Решите практический кейс Колледжа ГУАП.',
            category: 'TRIAL',
            status: 'ACTIVE',
            targetRoute: '/student/trials',
            xpReward: 200,
            completedAt: null,
          },
        ],
      };
    } else if (path === '/gamification/me' && role === 'STUDENT') {
      data = {
        xp: 420,
        level: 2,
        streak: { currentStreakDays: 4 },
        achievements: [
          {
            id: 'ach-1',
            code: 'PROFILE_READY',
            type: 'ROADMAP_BADGE',
            title: 'Старт траектории ГУАП',
            subtitle: 'Профиль школьника заполнен',
            xpBonus: 100,
            progressPercent: 100,
            earnedAt: '2026-11-28T12:00:00.000Z',
          },
        ],
      };
    } else if (
      request.method() === 'GET' &&
      (path === '/specialties/09.02.07' || path === '/specialties/spec-09-02-07')
    ) {
      data = {
        id: 'spec-09-02-07',
        code: '09.02.07',
        title: 'Информационные системы и программирование',
        directionName: 'Информатика',
        organization: {
          shortName: 'Колледж ГУАП',
          fullName: 'Колледж (ФПТИ) СПО ГУАП',
        },
        passingScores: [
          {
            year: 2025,
            baseGrade: 'GRADE_9',
            fundingType: 'BUDGET',
            passingScore: 4.68,
            placesCount: 75,
          },
        ],
      };
    } else if (request.method() === 'GET' && path === '/trials' && role === 'STUDENT') {
      data = [];
    } else if (
      request.method() === 'GET' &&
      path === '/diagnostics/results/latest' &&
      role === 'STUDENT'
    ) {
      data = {};
    } else if (path === '/notifications' && role) {
      data = { items: [], unreadCount: 2 };
    } else {
      status = 401;
    }
    await route.fulfill({
      status,
      headers,
      json:
        status === 401
          ? { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }
          : { success: true, data },
    });
  });
  return endpoints;
}

async function readAuthoringSplitLayout(page: Page) {
  return page.evaluate(() => {
    const container = document.querySelector<HTMLElement>('.org-course-editor-layout');
    if (!container) {
      throw new Error('Missing .org-course-editor-layout');
    }
    const style = getComputedStyle(container);
    const [first, second] = Array.from(container.children).map((child) =>
      child.getBoundingClientRect(),
    );
    if (!first || !second) {
      throw new Error('Expected two children in .org-course-editor-layout');
    }
    const columnTracks =
      style.display === 'grid'
        ? style.gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length
        : style.display === 'flex' && style.flexDirection === 'row'
          ? 2
          : 1;

    return {
      columnTracks,
      sideBySide: second.left >= first.right - 2,
      stacked: second.top >= first.bottom - 2,
    };
  });
}

async function assertNoOverflowAndSelectedControl(page: Page, expectedWidth: number) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
  expect(overflow.clientWidth).toBe(expectedWidth);

  const selectedControl = page
    .getByRole('region', { name: 'Уроки профпробы' })
    .locator('[aria-current="page"]')
    .or(page.getByRole('button', { name: 'Предпросмотр урока', pressed: true }))
    .first();
  await expect(selectedControl).toBeVisible();
  const box = await selectedControl.boundingBox();
  expect(box).not.toBeNull();
  if (!box) throw new Error('Expected selected control bounding box');
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(expectedWidth + 1);
}

test('гость входит с защищённого URL и после выхода теряет доступ к кабинету', async ({ page }) => {
  await mockApi(page);
  await page.goto('/student');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Электронная почта').fill('student@guap.example');
  await page.getByLabel('Пароль', { exact: true }).fill('local-test');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByRole('link', { name: 'Центр уведомлений (2)' })).toBeVisible();
  await page.getByRole('button', { name: 'Меню аккаунта: Тестовый пользователь' }).click();
  await page.getByRole('menuitem', { name: 'Выйти', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Выйти', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/student');
  await expect(page).toHaveURL(/\/login$/);
});

for (const [role, foreignPath, home] of [
  ['STUDENT', '/admin/audit', '/student'],
  ['PARENT', '/student/diagnostic', '/parent'],
  ['ORG_MEMBER', '/parent/consents', '/org'],
  ['PLATFORM_ADMIN', '/org/team', '/admin/overview'],
] as const) {
  test(`${role} перенаправляется из чужого кабинета в свой`, async ({ page }) => {
    await mockApi(page, role, role === 'ORG_MEMBER' ? 'METHODIST' : undefined);
    await page.goto(foreignPath);
    await expect(page).toHaveURL(new RegExp(`${home}$`));
    const heading =
      role === 'ORG_MEMBER'
        ? 'Колледж (ФПТИ) СПО ГУАП'
        : role === 'PARENT'
          ? 'Кабинет родителя'
          : role === 'PLATFORM_ADMIN'
            ? 'Пульт оператора'
            : 'Информационные системы и программирование';
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    if (role === 'ORG_MEMBER') {
      await expect(page.getByRole('region', { name: 'Показатели организации' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Приоритетные действия' })).toBeVisible();
      await expect(page.getByRole('link', { name: /Проверить работы/ })).toHaveCount(0);
    }
    if (role === 'PLATFORM_ADMIN') {
      await expect(page.getByRole('article', { name: 'Пользователи' })).toBeVisible();
    }
  });
}

test('активная подроль методиста блокирует команду и допускает раздел курсов', async ({ page }) => {
  await mockApi(page, 'ORG_MEMBER', 'METHODIST');
  await page.goto('/org/team');
  await expect(page.getByRole('heading', { name: 'Недостаточно прав' })).toBeVisible();
  await page.goto('/org/courses');
  await expect(page.getByRole('heading', { name: 'Профпробы', exact: true })).toBeVisible();
});

test('методист находит профпробу по коду и меняет статус публикации', async ({ page }) => {
  const endpoints = await mockApi(page, 'ORG_MEMBER', 'METHODIST');
  await page.goto('/org/courses');
  const search = page.getByRole('searchbox', { name: 'Поиск по названию или коду СПО' });
  await search.fill('несуществующее название');
  await expect(page.getByText('Профпробы не найдены')).toBeVisible();
  await search.fill('15.02.14');
  await expect(
    page.getByRole('heading', { name: 'Монтаж промышленного контроллера' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Обычный курс' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Опубликовать', exact: true }).click();
  await expect(
    page.getByRole('list', { name: 'Уведомления' }).getByText('Профпроба опубликована'),
  ).toBeVisible();
  await page.getByRole('tab', { name: 'Опубликована' }).click();
  await page.getByRole('button', { name: 'Снять с публикации' }).click();
  await expect(page.getByText('Профпробы не найдены')).toBeVisible();
  await page.getByRole('tab', { name: 'Черновик' }).click();
  await expect(
    page.getByRole('heading', { name: 'Монтаж промышленного контроллера' }),
  ).toBeVisible();
  expect(endpoints).toContain('/org/guap/courses/trial/publish');
  expect(endpoints).toContain('/org/guap/courses/trial/unpublish');
});

test('методист открывает редактор паспорта и урока, предпросмотр и адаптивную сетку в обеих темах', async ({
  page,
}) => {
  await mockApi(page, 'ORG_MEMBER', 'METHODIST');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/org/courses');

  await page.getByRole('button', { name: 'Редактировать', exact: true }).click();
  await expect(page).toHaveURL(/\/org\/courses\/trial\/edit$/);
  await expect(page.locator('form')).toBeVisible();
  await expect(page.getByLabel('Название', { exact: true })).toHaveValue(
    'Монтаж промышленного контроллера',
  );
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: `Редактировать урок ${TRIAL_LESSON.title}` }).click();
  await expect(page).toHaveURL(/\/org\/courses\/trial\/lessons\/lesson-a$/);
  await expect(page.getByRole('navigation', { name: 'Хлебные крошки' })).toBeVisible();

  const previewButton = page.getByRole('button', { name: 'Предпросмотр урока' });
  await previewButton.click();
  await expect(page.getByText(TRIAL_LESSON.description)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(previewButton).toHaveAttribute('aria-pressed', 'true');

  const desktopLayout = await readAuthoringSplitLayout(page);
  expect(desktopLayout.columnTracks).toBeGreaterThanOrEqual(2);
  expect(desktopLayout.sideBySide).toBe(true);

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await assertNoOverflowAndSelectedControl(page, 1440);

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await assertNoOverflowAndSelectedControl(page, 1440);

  await page.setViewportSize({ width: 768, height: 1024 });
  const tabletLayout = await readAuthoringSplitLayout(page);
  expect(tabletLayout.columnTracks).toBe(1);
  expect(tabletLayout.stacked).toBe(true);
  await assertNoOverflowAndSelectedControl(page, 768);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileLayout = await readAuthoringSplitLayout(page);
  expect(mobileLayout.columnTracks).toBe(1);
  expect(mobileLayout.stacked).toBe(true);
  await assertNoOverflowAndSelectedControl(page, 390);

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await assertNoOverflowAndSelectedControl(page, 390);
});

test('администратор организации просматривает список курсов, но прямые URL создания и редактирования недоступны', async ({
  page,
}) => {
  await mockApi(page, 'ORG_MEMBER', 'ORG_ADMIN');
  await page.goto('/org/courses');
  await expect(page.getByRole('heading', { name: 'Профпробы', exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Монтаж промышленного контроллера' }),
  ).toBeVisible();

  for (const deniedPath of [
    '/org/courses/new',
    '/org/courses/trial/edit',
    '/org/courses/trial/lessons/lesson-a',
  ]) {
    await page.goto(deniedPath);
    await expect(page.getByRole('heading', { name: 'Недостаточно прав' })).toBeVisible();
  }
});

test('оператор использует отдельный маршрут входа и обязательное поле 2FA', async ({ page }) => {
  const endpoints = await mockApi(page);
  await page.goto('/operator/login');
  await page.getByLabel('Электронная почта').fill('operator@guap.example');
  await page.getByLabel('Пароль', { exact: true }).fill('local-test');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page.getByText('Введите 6-значный код 2FA')).toBeVisible();
  expect(endpoints).not.toContain('/auth/operator/login');
  await page.getByLabel('Код 2FA').fill('123456');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/overview$/);
  await expect(page.getByRole('heading', { name: 'Пульт оператора', exact: true })).toBeVisible();
  expect(endpoints).toContain('/auth/operator/login');
  expect(endpoints).not.toContain('/auth/login');
});

test('переходы по ссылке кабинета и логотипу сохраняют состояние SPA', async ({ page }) => {
  const endpoints = await mockApi(page, 'STUDENT');
  const documents: string[] = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest()) documents.push(new URL(request.url()).pathname);
  });
  await page.goto('/student');
  await expect(
    page.getByRole('heading', { name: 'Информационные системы и программирование' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Главная' }).click();
  await page.getByRole('link', { name: 'Карьерный навигатор ГУАП' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('link', { name: 'Войти в кабинет' }).click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(
    page.getByRole('heading', { name: 'Информационные системы и программирование' }),
  ).toBeVisible();

  expect(documents).toEqual(['/student']);
  expect(endpoints.filter((path) => path === '/me')).toHaveLength(1);
});

test('реестр на узком экране ищет по имени и email, фильтрует и сбрасывает поиск', async ({
  page,
}) => {
  await mockApi(page, 'ORG_MEMBER', 'ORG_ADMIN');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/org/team');

  const list = page.getByRole('list', { name: 'Реестр сотрудников' });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(list.getByText('Ожидает')).toBeVisible();
  await expect(list.getByText('Преподаватель-рецензент')).toBeVisible();
  const search = page.getByRole('searchbox');
  await search.fill('ВОЛКОВА');
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await search.fill('DMITRY@');
  await expect(list.getByText('Дмитрий Орлов')).toBeVisible();
  await page.getByRole('button', { name: 'Методист', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Сотрудники не найдены' })).toBeVisible();
  await page.getByRole('button', { name: 'Сбросить поиск и фильтры' }).click();
  await expect(search).toHaveValue('');
  await expect(list.getByRole('listitem')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('приглашение требует подроль, а последнего администратора нельзя отключить', async ({
  page,
}) => {
  const endpoints = await mockApi(page, 'ORG_MEMBER', 'ORG_ADMIN');
  await page.goto('/org/team');

  const admin = page.getByRole('listitem').filter({ hasText: 'Марина Волкова' });
  await admin.getByRole('button', { name: 'Отключить доступ' }).click();
  await expect(page.getByRole('button', { name: 'Подтвердить отключение' })).toBeDisabled();
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();

  await page.getByRole('button', { name: 'Пригласить сотрудника' }).click();
  await page.getByLabel('Имя и фамилия').fill('Новый сотрудник');
  await page.getByLabel('Электронная почта').fill('staff@example.test');
  await page.getByRole('button', { name: 'Создать приглашение' }).click();
  await expect(page.getByText('Выберите хотя бы одну подроль', { exact: true })).toBeVisible();
  expect(endpoints).not.toContain('/org/guap/members/invitations');
  await page.getByRole('checkbox', { name: 'Методист' }).check();
  await page.getByRole('button', { name: 'Создать приглашение' }).click();
  await expect(page.getByLabel('Ссылка на приглашение')).toHaveValue(/#test-addressed-invite$/);
  await expect(page.getByRole('link', { name: 'Открыть готовое письмо' })).toHaveAttribute(
    'href',
    /^mailto:/,
  );
});

test('сквозное восстановление пароля проходит от запроса ссылки до входа с новым паролем', async ({
  page,
}) => {
  const endpoints = await mockApi(page);
  await page.goto('/forgot-password');
  await page.getByLabel('Электронная почта').fill('student@guap.example');
  await page.getByRole('button', { name: 'Отправить ссылку' }).click();
  await expect(page.getByRole('heading', { name: 'Проверьте почту' })).toBeVisible();
  expect(endpoints).toContain('/auth/forgot-password');

  await page.goto('/reset-password?token=valid-reset-token-1234567890');
  await page.getByLabel('Новый пароль', { exact: true }).fill('NewGuapPass2026');
  await page.getByLabel('Подтверждение пароля', { exact: true }).fill('NewGuapPass2026');
  await page.getByRole('button', { name: 'Сохранить новый пароль' }).click();

  await expect(page).toHaveURL(/\/login$/);
  expect(endpoints).toContain('/auth/reset-password');

  await page.getByLabel('Электронная почта').fill('student@guap.example');
  await page.getByLabel('Пароль', { exact: true }).fill('NewGuapPass2026');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(
    page.getByRole('heading', { name: 'Информационные системы и программирование' }),
  ).toBeVisible();
});
