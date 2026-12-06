import { expect, test, type Page } from '@playwright/test';

type Role = 'STUDENT' | 'PARENT' | 'ORG_MEMBER' | 'PLATFORM_ADMIN';

async function mockApi(page: Page, initialRole?: Role, initialSubRole?: string) {
  let role = initialRole;
  const endpoints: string[] = [];
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice('/api/v1'.length);
    const headers = {
      'Access-Control-Allow-Origin': request.headers().origin ?? 'http://localhost:3001',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-correlation-id,idempotency-key,x-expected-user-id',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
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
    } else if (path === '/notifications' && role) {
      data = { unreadCount: 2 };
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

test('гость входит с защищённого URL и после выхода теряет доступ к кабинету', async ({ page }) => {
  await mockApi(page);
  await page.goto('/student');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Электронная почта').fill('student@guap.example');
  await page.getByLabel('Пароль', { exact: true }).fill('local-test');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByText('Непрочитанные уведомления')).toBeVisible();
  await page.getByRole('button', { name: 'Выйти', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/student');
  await expect(page).toHaveURL(/\/login$/);
});

for (const [role, foreignPath, home] of [
  ['STUDENT', '/admin/audit', '/student'],
  ['PARENT', '/student/diagnostic', '/parent'],
  ['ORG_MEMBER', '/parent/consents', '/org'],
  ['PLATFORM_ADMIN', '/org/team', '/admin'],
] as const) {
  test(`${role} перенаправляется из чужого кабинета в свой`, async ({ page }) => {
    await mockApi(page, role, role === 'ORG_MEMBER' ? 'METHODIST' : undefined);
    await page.goto(foreignPath);
    await expect(page).toHaveURL(new RegExp(`${home}$`));
    await expect(page.getByRole('heading', { name: 'Личный кабинет' })).toBeVisible();
  });
}

test('активная подроль методиста блокирует команду и допускает раздел курсов', async ({ page }) => {
  await mockApi(page, 'ORG_MEMBER', 'METHODIST');
  await page.goto('/org/team');
  await expect(page.getByRole('heading', { name: 'Доступ ограничен' })).toBeVisible();
  await page.goto('/org/courses');
  await expect(page.getByRole('heading', { name: 'Профпробы и курсы' })).toBeVisible();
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
  await expect(page).toHaveURL(/\/admin$/);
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
  await expect(page.getByRole('heading', { name: 'Личный кабинет' })).toBeVisible();

  await page.getByRole('link', { name: 'Личный кабинет' }).click();
  await page.getByRole('link', { name: 'Карьерный навигатор ГУАП' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('link', { name: 'Войти в кабинет' }).click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByRole('heading', { name: 'Личный кабинет' })).toBeVisible();

  expect(documents).toEqual(['/student']);
  expect(endpoints.filter((path) => path === '/me')).toHaveLength(1);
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
  await expect(page.getByRole('heading', { name: 'Личный кабинет' })).toBeVisible();
});
