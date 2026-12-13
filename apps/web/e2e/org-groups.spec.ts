import { expect, test, type Page } from '@playwright/test';

import type { GroupStudent, SchoolGroup } from '../src/services/orgGroupsRepository';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const GROUP_ID = '22222222-2222-4222-8222-222222222222';
const SPECIALTY = { id: 'spec-1', title: 'Программная инженерия' };
const STUDENT_NAMES = [
  'Анна Орлова',
  'Дмитрий Соколов',
  'Мария Волкова',
  'Иван Кузнецов',
  'Екатерина Морозова',
  'Алексей Новиков',
  'София Павлова',
  'Максим Лебедев',
  'Дарья Козлова',
  'Артём Смирнов',
  'Полина Егорова',
  'Никита Васильев',
] as const;

const students: GroupStudent[] = STUDENT_NAMES.map((fullName, i) => ({
  studentId: `33333333-3333-4333-8333-${String(i + 1).padStart(12, '0')}`,
  fullName,
  email: `student${i + 1}@school.guap.example`,
  educationStage: i % 2 === 0 ? '11 класс' : '10 класс',
  roadmapCompletionPercent: (i + 1) * 8,
  hasCompletedDiagnostics: i % 3 !== 0,
  hasApplied: i % 4 === 0,
  goalSpecialty: i % 3 === 0 ? null : SPECIALTY,
  trials:
    i % 3 === 2
      ? []
      : [
          {
            id: `44444444-4444-4444-8444-${String(i + 1).padStart(12, '0')}`,
            title: i % 3 === 0 ? 'Профпроба: Веб-разработка' : 'Профпроба: Робототехника',
            status: i % 3 === 0 ? 'COMPLETED' : 'IN_PROGRESS',
          },
        ],
  specialties: [SPECIALTY],
  lastActivityAt:
    i % 3 === 0 ? '2026-12-10T10:00:00Z' : i % 3 === 1 ? '2026-10-01T10:00:00Z' : null,
  curatorNote:
    i === 0 ? { id: '55555555-5555-4555-8555-000000000001', content: 'Олимпиадник' } : null,
}));

const groups: SchoolGroup[] = [
  {
    id: GROUP_ID,
    name: '11А Лицей №1',
    inviteCode: 'GUAP-11A',
    studentsCount: students.length,
    averageProgress: 52,
  },
];

async function mockCuratorOrgGroupsApi(page: Page) {
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.abort());
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.slice('/api/v1'.length);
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

    let status = 200;
    let data: unknown;

    if (request.method() === 'GET' && path === '/me') {
      data = {
        id: '33333333-3000-4333-8333-000000000001',
        email: 'curator@guap.example',
        fullName: 'Ольга Кураторова',
        role: 'ORG_MEMBER',
        status: 'ACTIVE',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        orgMemberships: [
          {
            id: '22222222-2222-4222-8222-222222222201',
            organizationId: ORG_ID,
            status: 'ACTIVE',
            activeSubRole: 'CURATOR',
            subRoles: ['CURATOR'],
            organization: {
              id: ORG_ID,
              fullName: 'Колледж (ФПТИ) СПО ГУАП',
              verificationStatus: 'APPROVED',
            },
          },
        ],
      };
    } else if (request.method() === 'GET' && path === `/org/${ORG_ID}/groups`) {
      data = groups;
    } else if (
      request.method() === 'GET' &&
      path === `/org/${ORG_ID}/groups/${GROUP_ID}/students`
    ) {
      data = { students };
    } else if (request.method() === 'GET' && path.includes('notification')) {
      data = path.includes('count') || path.includes('unread') ? { count: 0, unreadCount: 0 } : [];
    } else {
      status = 404;
    }

    await route.fulfill({
      status,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(
        status >= 400
          ? { error: { code: 'NOT_FOUND', message: `Unmocked endpoint: ${path}` } }
          : { success: true, data },
      ),
    });
  });
}

test('search, filters, table, and student dialog', async ({ page }) => {
  await mockCuratorOrgGroupsApi(page);
  await page.goto('/org/groups', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Школьные классы-партнёры' })).toBeVisible();

  const table = page.getByRole('table');
  await expect(table).toContainText('Анна Орлова');
  await expect(table).toContainText('student1@school.guap.example');

  const search = page.getByLabel('Поиск школьников');
  await search.fill('Анна Орлова');
  await expect(table).toContainText('Анна Орлова');
  await expect(table).not.toContainText('Дмитрий Соколов');
  await search.fill('');

  const activity = page.getByRole('group', { name: 'Фильтр по активности' });
  await activity.getByRole('button', { name: 'Нет данных' }).click();
  await expect(table).not.toContainText('Анна Орлова');
  await activity.getByRole('button', { name: 'Все', exact: true }).click();

  const trials = page.getByRole('group', { name: 'Фильтр по профпробам' });
  await trials.getByRole('button', { name: 'Есть пройденные' }).click();
  await expect(table).toContainText('Анна Орлова');
  await expect(table).not.toContainText('Дмитрий Соколов');

  await page.getByRole('button', { name: /Анна Орлова/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const closeBtn = dialog.getByRole('button', { name: /закрыть|close/i });
  if (await closeBtn.count()) await closeBtn.first().click();
  else await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('responsive theme matrix has no horizontal overflow', async ({ page }) => {
  await mockCuratorOrgGroupsApi(page);
  await page.goto('/org/groups', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Школьные классы-партнёры' })).toBeVisible();

  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    for (const width of [1440, 768, 390] as const) {
      await page.setViewportSize({ width, height: 900 });
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    }
  }
});
