import { expect, test, type Page, type Route } from '@playwright/test';

type Theme = 'light' | 'dark';

interface ViewportSpec {
  width: number;
  height: number;
}

interface RouteSpec {
  path: string;
  heading: string;
  marker: string;
  checkAnalyticsTable?: boolean;
}

const ISO = '2026-09-01T10:00:00.000Z';

const IDS = {
  course: 'a1000000-0000-4000-8000-000000000001',
  assignment: 'a2000000-0000-4000-8000-000000000002',
  submission: 'a3000000-0000-4000-8000-000000000003',
  criterion: 'a4000000-0000-4000-8000-000000000004',
  group: 'a5000000-0000-4000-8000-000000000005',
  student: 'a6000000-0000-4000-8000-000000000006',
  specialty: 'a7000000-0000-4000-8000-000000000007',
} as const;

const ORG_ROUTES: RouteSpec[] = [
  {
    path: '/org',
    heading: 'Колледж ГУАП',
    marker: '31',
  },
  {
    path: '/org/team',
    heading: 'Сотрудники',
    marker: 'Марина Волкова',
  },
  {
    path: '/org/courses',
    heading: 'Профпробы',
    marker: 'Диагностика контроллера',
  },
  {
    path: '/org/reviews',
    heading: 'Проверка практических работ',
    marker: 'Анна Орлова',
  },
  {
    path: `/org/reviews/${IDS.submission}`,
    heading: 'Сборка схемы',
    marker: 'Подключил датчик.',
  },
  {
    path: '/org/groups',
    heading: 'Школьные классы-партнёры',
    marker: 'Лицей № 369 · 9Б',
  },
  {
    path: '/org/admissions',
    heading: 'Поступление в колледж',
    marker: 'Информационные системы',
  },
  {
    path: '/org/analytics',
    heading: 'Аналитика профориентации школьников',
    marker: 'Диагностика контроллера',
    checkAnalyticsTable: true,
  },
];

const FIXTURES = {
  me: {
    id: 'test-user',
    email: 'admin@guap.example.test',
    fullName: 'Елена Соколова',
    role: 'ORG_MEMBER',
    status: 'ACTIVE',
    createdAt: ISO,
    updatedAt: ISO,
    orgMemberships: [
      {
        organizationId: 'guap',
        status: 'ACTIVE',
        activeSubRole: 'ORG_ADMIN',
        subRoles: ['ORG_ADMIN'],
        organization: { verificationStatus: 'APPROVED' },
      },
    ],
  },
  notifications: { unreadCount: 0 },
  dashboard: {
    organization: {
      fullName: 'Колледж ГУАП',
      verificationStatus: 'APPROVED',
    },
    activeStudents: 31,
    pendingReviews: 6,
    publishedTrials: 4,
    admissionApplications: 10,
  },
  members: [
    {
      id: 'one',
      user: { fullName: 'Марина Волкова', email: 'marina@example.test' },
      subRoles: ['ORG_ADMIN'],
      status: 'ACTIVE',
      invitedAt: ISO,
    },
  ],
  courses: [
    {
      id: IDS.course,
      title: 'Диагностика контроллера',
      shortDescription: 'Настройка оборудования',
      status: 'PUBLISHED',
      deliveryFormat: 'OFFLINE',
      level: 'SCHOOL_9',
      durationHours: 3,
      updatedAt: ISO,
      isProTrial: true,
      specialties: [],
      _count: { lessons: 2 },
    },
  ],
  reviews: {
    items: [
      {
        id: IDS.submission,
        status: 'MANUAL_PENDING',
        isAppeal: true,
        submittedAt: ISO,
        reviewedAt: null,
        totalScore: null,
        preliminaryAiScore: 4,
        student: { user: { fullName: 'Анна Орлова', email: 'pupil@example.test' } },
        assignment: {
          id: IDS.assignment,
          courseId: IDS.course,
          title: 'Сборка схемы',
          course: { id: IDS.course, title: 'Диагностика контроллера' },
        },
      },
    ],
    courses: [{ id: IDS.course, title: 'Диагностика контроллера' }],
    stats: { manualPending: 0, appeals: 1, checkedToday: 0 },
    total: 1,
  },
  emptyReviews: {
    items: [],
    courses: [],
    stats: { manualPending: 0, appeals: 0, checkedToday: 0 },
    total: 0,
  },
  submission: {
    status: 'AI_SCORED',
    textAnswer: 'Подключил датчик.',
    feedbackComment: null,
    appealReason: null,
    totalScore: '3',
    attachmentFileIds: [],
    attachments: [],
    assignment: {
      title: 'Сборка схемы',
      instructions: 'Подключите датчик.',
      maxScore: '10',
      passingScore: '6',
      rubrics: [
        {
          criteria: [
            {
              id: IDS.criterion,
              title: 'Точность',
              description: 'Проверка соединений',
              maxScore: '10',
            },
          ],
        },
      ],
    },
    student: { user: { fullName: 'Анна Орлова', email: 'pupil@example.test' } },
    rubricScores: [
      {
        criterionId: IDS.criterion,
        scoredByType: 'AI',
        score: '3',
        comment: 'Проверьте контакты.',
      },
    ],
    messages: [],
  },
  groups: [{ id: IDS.group, name: 'Лицей № 369 · 9Б' }],
  groupStudents: {
    students: [
      {
        studentId: IDS.student,
        fullName: 'Анна Орлова',
        email: 'pupil@example.test',
        educationStage: 'SCHOOL_9',
        trials: [{ id: IDS.course, title: 'Диагностика контроллера', status: 'COMPLETED' }],
        specialties: [{ id: IDS.specialty, title: 'Информационные системы' }],
        lastActivityAt: ISO,
        curatorNote: null,
      },
    ],
  },
  specialties: [
    {
      id: IDS.specialty,
      code: '09.02.07',
      title: 'Информационные системы',
      level: 'SPO',
      isActive: true,
      passingScores: [
        {
          year: new Date().getFullYear(),
          baseGrade: 'GRADE_9',
          studyForm: 'FULL_TIME',
          fundingType: 'BUDGET',
          passingScore: 4.5,
          placesCount: 10,
        },
      ],
    },
  ],
  analytics: {
    range: { from: ISO, to: ISO },
    kpi: {
      totalStudents: 30,
      completedStudents: 15,
      selectedSpecialty: 9,
      conversionPercent: 10,
    },
    specialties: [
      {
        id: IDS.specialty,
        code: '09.02.07',
        title: 'Информационные системы',
        count: 9,
      },
    ],
    trials: [
      {
        id: IDS.course,
        title: 'Диагностика контроллера',
        deliveryFormat: 'OFFLINE',
        participants: 15,
        completionPercent: 100,
        averageScorePercent: 80,
      },
    ],
  },
};

function buildCorsHeaders(origin: string): Record<string, string> {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'access-control-allow-headers':
      'authorization,content-type,x-correlation-id,idempotency-key,x-expected-user-id',
    vary: 'Origin',
  };
}

async function fulfillEnvelope(
  route: Route,
  origin: string,
  data: unknown,
  status = 200,
): Promise<void> {
  await route.fulfill({
    status,
    headers: {
      ...buildCorsHeaders(origin),
      'content-type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify({ success: true, data }),
  });
}

function resolveApiData(pathname: string): unknown | undefined {
  if (/\/me$/.test(pathname)) return FIXTURES.me;
  if (pathname.endsWith('/notifications/unread-count')) return FIXTURES.notifications;
  if (pathname.endsWith('/notifications')) return FIXTURES.notifications;
  if (pathname.endsWith('/dashboard')) return FIXTURES.dashboard;
  if (pathname.endsWith('/members')) return FIXTURES.members;
  if (pathname.endsWith('/courses')) return FIXTURES.courses;
  if (pathname.endsWith('/reviews')) return FIXTURES.reviews;
  if (/\/submissions\/[^/]+$/.test(pathname)) return FIXTURES.submission;
  if (/\/groups\/[^/]+\/students$/.test(pathname)) return FIXTURES.groupStudents;
  if (pathname.endsWith('/groups')) return FIXTURES.groups;
  if (pathname.endsWith('/specialties')) return FIXTURES.specialties;
  if (pathname.endsWith('/analytics')) return FIXTURES.analytics;
  return undefined;
}

async function setupApiRoutes(
  page: Page,
  onReviews?: (route: Route, origin: string) => Promise<void>,
): Promise<void> {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const origin = request.headers()['origin'] ?? new URL(request.url()).origin;

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: buildCorsHeaders(origin) });
      return;
    }

    const { pathname } = new URL(request.url());

    if (pathname.endsWith('/reviews') && onReviews) {
      await onReviews(route, origin);
      return;
    }

    const data = resolveApiData(pathname);
    if (data !== undefined) {
      await fulfillEnvelope(route, origin, data);
      return;
    }

    await route.fulfill({
      status: 404,
      headers: {
        ...buildCorsHeaders(origin),
        'content-type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({
        success: false,
        error: { code: 'NOT_FOUND', message: `Unmocked API route: ${pathname}` },
      }),
    });
  });
}

async function applyThemeInit(page: Page, theme: Theme): Promise<void> {
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((value) => {
    window.localStorage.setItem('career-nav.theme', value);
  }, theme);
}

async function assertNoHorizontalOverflow(
  page: Page,
  routePath: string,
  width: number,
): Promise<void> {
  const report = await page.evaluate(() => {
    const doc = document.documentElement;
    const clientWidth = doc.clientWidth;
    const scrollWidth = doc.scrollWidth;
    const offenders: string[] = [];

    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (style.overflowX === 'auto' || style.overflowX === 'scroll') continue;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      if (rect.right > clientWidth + 1 || el.scrollWidth > el.clientWidth + 1) {
        const tag = el.tagName.toLowerCase();
        const id = el.id ? `#${el.id}` : '';
        const cls =
          typeof el.className === 'string' && el.className.trim()
            ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}`
            : '';
        offenders.push(
          `${tag}${id}${cls}(right=${Math.round(rect.right)},sw=${el.scrollWidth},cw=${el.clientWidth})`,
        );
        if (offenders.length >= 6) break;
      }
    }

    return { clientWidth, scrollWidth, offenders };
  });

  expect(
    report.scrollWidth,
    `Horizontal overflow on ${routePath} at width=${width}px: scrollWidth=${report.scrollWidth} > clientWidth=${report.clientWidth}; local=${report.offenders.join(', ') || 'none'}`,
  ).toBeLessThanOrEqual(report.clientWidth);
}

async function assertCardsAndDarkSurfaces(
  page: Page,
  routePath: string,
  width: number,
  theme: Theme,
): Promise<void> {
  const cards = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('main :is(.ui-card, .org-kpi-card)')).map(
      (el, index) => {
        const bg = window.getComputedStyle(el).backgroundColor;
        const cls =
          typeof el.className === 'string'
            ? el.className.trim().split(/\s+/).slice(0, 3).join('.')
            : '';
        return { index, bg, cls };
      },
    );
  });

  expect(
    cards.length,
    `Expected at least one workspace card on ${routePath} at width=${width}px (${theme})`,
  ).toBeGreaterThan(0);

  if (theme === 'dark') {
    const whiteCards = cards.filter((card) => {
      const match = card.bg.match(
        /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/,
      );
      if (!match) return false;
      const r = Number(match[1]);
      const g = Number(match[2]);
      const b = Number(match[3]);
      const a = match[4] === undefined ? 1 : Number(match[4]);
      return a > 0.2 && r >= 245 && g >= 245 && b >= 245;
    });

    expect(
      whiteCards,
      `Found white workspace card backgrounds in dark theme on ${routePath} at width=${width}px: ${JSON.stringify(whiteCards)}`,
    ).toHaveLength(0);
  }
}

async function assertAnalyticsTableWrapper(
  page: Page,
  routePath: string,
  width: number,
): Promise<void> {
  const table = page.locator('main table').first();
  await expect(table, `Expected analytics table on ${routePath} at width=${width}px`).toBeVisible();

  const wrapperCheck = await table.evaluate((tableEl) => {
    let current: HTMLElement | null = tableEl.parentElement;
    while (current && current.tagName.toLowerCase() !== 'main') {
      const style = window.getComputedStyle(current);
      if (style.overflowX === 'auto') {
        current.focus();
        return {
          found: true,
          overflowX: style.overflowX,
          tabIndex: current.tabIndex,
          focused: document.activeElement === current,
        };
      }
      current = current.parentElement;
    }
    return { found: false, overflowX: null, tabIndex: -1, focused: false };
  });

  expect(
    wrapperCheck.found,
    `Expected analytics table wrapper with overflow-x:auto on ${routePath} at width=${width}px`,
  ).toBe(true);
  expect(
    wrapperCheck.tabIndex,
    `Expected analytics table wrapper to have non-negative tabIndex on ${routePath} at width=${width}px`,
  ).toBeGreaterThanOrEqual(0);
  expect(
    wrapperCheck.focused,
    `Expected analytics table wrapper to be keyboard-focusable on ${routePath} at width=${width}px`,
  ).toBe(true);
}

const MATRIX: Array<{ viewport: ViewportSpec; theme: Theme }> = [
  { viewport: { width: 390, height: 844 }, theme: 'light' },
  { viewport: { width: 390, height: 844 }, theme: 'dark' },
  { viewport: { width: 768, height: 900 }, theme: 'light' },
  { viewport: { width: 768, height: 900 }, theme: 'dark' },
  { viewport: { width: 1024, height: 900 }, theme: 'light' },
  { viewport: { width: 1024, height: 900 }, theme: 'dark' },
  { viewport: { width: 1440, height: 900 }, theme: 'light' },
  { viewport: { width: 1440, height: 900 }, theme: 'dark' },
];

test.describe('org responsive routes', () => {
  for (const { viewport, theme } of MATRIX) {
    test(`all 8 org routes at ${viewport.width}x${viewport.height} (${theme})`, async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'Chromium only');
      test.setTimeout(45_000);

      await page.setViewportSize(viewport);
      await applyThemeInit(page, theme);
      await setupApiRoutes(page);

      for (const routeSpec of ORG_ROUTES) {
        await page.goto(routeSpec.path, { waitUntil: 'domcontentloaded' });

        await expect(
          page.getByRole('heading', { name: routeSpec.heading }).first(),
          `Missing heading "${routeSpec.heading}" on ${routeSpec.path} at width=${viewport.width}px`,
        ).toBeVisible();

        await expect(
          page.locator('main').getByText(routeSpec.marker).first(),
          `Missing seeded data "${routeSpec.marker}" in main on ${routeSpec.path} at width=${viewport.width}px`,
        ).toBeVisible();

        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await assertNoHorizontalOverflow(page, routeSpec.path, viewport.width);
        await assertCardsAndDarkSurfaces(page, routeSpec.path, viewport.width, theme);

        if (routeSpec.checkAnalyticsTable) {
          await assertAnalyticsTableWrapper(page, routeSpec.path, viewport.width);
        }
      }
    });
  }

  test('reviews ErrorState retries after initial HTTP 500 and shows empty state', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Chromium only');
    test.setTimeout(45_000);

    await page.setViewportSize({ width: 390, height: 844 });
    await applyThemeInit(page, 'light');

    let didRetry = false;
    let markFirstStarted!: () => void;
    const firstStarted = new Promise<void>((resolve) => {
      markFirstStarted = resolve;
    });
    let releaseFirstResponse!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirstResponse = resolve;
    });

    await setupApiRoutes(page, async (route, origin) => {
      if (!didRetry) {
        markFirstStarted();
        await firstGate;
        await route.fulfill({
          status: 500,
          headers: {
            ...buildCorsHeaders(origin),
            'content-type': 'application/json; charset=utf-8',
          },
          body: JSON.stringify({
            success: false,
            error: { code: 'INTERNAL_ERROR', message: 'Synthetic 500' },
          }),
        });
        return;
      }

      await fulfillEnvelope(route, origin, FIXTURES.emptyReviews);
    });

    await page.goto('/org/reviews', { waitUntil: 'domcontentloaded' });
    await firstStarted;
    await expect(page.locator('main .ui-skeleton').first()).toBeVisible();

    const retryButton = page.getByRole('button', { name: /Повторить/i });
    await expect(
      retryButton,
      'Retry button should not appear before first /reviews response resolves at width=390px',
    ).toHaveCount(0);

    releaseFirstResponse();

    await expect(
      retryButton,
      'Expected ErrorState retry button after HTTP 500 on /org/reviews at width=390px',
    ).toBeVisible();

    didRetry = true;
    await retryButton.click();

    await expect(
      page.locator('main').getByText('Очередь пока пуста'),
      'Expected empty state title after retry on /org/reviews at width=390px',
    ).toBeVisible();

    await expect(
      retryButton,
      'Retry button should disappear after successful empty response at width=390px',
    ).toHaveCount(0);
  });
});
