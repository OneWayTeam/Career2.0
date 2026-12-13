import { expect, test } from '@playwright/test';
import { resetE2eDatabase } from './resetE2eState';

test.describe.configure({ retries: 0 });
test.beforeEach(() => {
  resetE2eDatabase();
});

const ADMIN_EMAIL = 'admin@guap-demo.ru';
const ADMIN_NAME = 'Администратор Платформы ГУАП';
const DEMO_PASSWORD =
  process.env.E2E_DEMO_PASSWORD ?? process.env.SEED_DEFAULT_PASSWORD ?? 'DemoPass123!';
const DEV_TOTP_CODE = '123456';
const E2E_PENDING_ORG_NAME = 'ИТ-Колледж Невского района (E2E)';

const FORBIDDEN_LEGAL_RE = new RegExp(
  `${'152'}-?\\s*${'фз'}|${'фз'}-?\\s*${'152'}|федеральн[\\p{L}\\w]*\\s+закон|ст\\.\\s*9`,
  'iu',
);

const SECRET_LEAK_RE = new RegExp(
  `${'sk'}-[A-Za-z0-9_-]{4,}|${'Bearer'}\\s+[A-Za-z0-9._-]+|${'AIza'}[A-Za-z0-9_-]{4,}`,
  'i',
);

interface ObservedApiResponse {
  method: string;
  path: string;
  status: number;
}

test('full-stack E2E: реальный apps/web + apps/api + PostgreSQL для роли Администратора (включая /operator/login и 2FA)', async ({
  page,
}) => {
  const pageErrors: Error[] = [];
  const serverErrors: ObservedApiResponse[] = [];
  const apiResponses: ObservedApiResponse[] = [];

  page.on('pageerror', (error) => {
    pageErrors.push(error);
  });

  page.on('response', (response) => {
    const url = response.url();
    if (!url.includes('/api/v1/')) return;
    const parsed = new URL(url);
    const entry: ObservedApiResponse = {
      method: response.request().method(),
      path: parsed.pathname.slice('/api/v1'.length),
      status: response.status(),
    };
    apiResponses.push(entry);
    if (response.status() >= 500) {
      serverErrors.push(entry);
    }
  });

  const mainNav = page.getByRole('navigation', { name: 'Основная навигация' });
  const toasts = page.getByRole('list', { name: 'Уведомления' });

  const assertNoForbiddenLegalText = async () => {
    const bodyText = await page.evaluate(() => document.body.textContent ?? '');
    expect(bodyText).not.toMatch(FORBIDDEN_LEGAL_RE);
  };

  await test.step('1. Вход оператора через /operator/login с проверкой 2FA и dev-кодом 123456', async () => {
    // 1a. Verify regular /login refuses operator login without 2FA and reveals 2FA field.
    await page.goto('/login');
    await page.getByLabel('Электронная почта').fill(ADMIN_EMAIL);
    await page.getByLabel('Пароль', { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Войти', exact: true }).click();

    await expect(page.getByRole('textbox', { name: 'Код 2FA' })).toBeVisible();
    expect(
      apiResponses.some(
        (item) => item.method === 'POST' && item.path === '/auth/login' && item.status === 403,
      ),
    ).toBe(true);

    // 1b. Authenticate via dedicated /operator/login with real dev 2FA code 123456.
    await page.goto('/operator/login');
    await expect(
      page.getByRole('heading', { name: 'Вход для оператора', exact: true }),
    ).toBeVisible();
    await page.getByLabel('Электронная почта').fill(ADMIN_EMAIL);
    await page.getByLabel('Пароль', { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole('textbox', { name: 'Код 2FA' }).fill(DEV_TOTP_CODE);
    await page.getByRole('button', { name: 'Войти', exact: true }).click();

    await expect(page).toHaveURL(/\/admin\/overview$/);
    await expect(page.getByRole('heading', { name: 'Пульт оператора', exact: true })).toBeVisible();
    await expect(page.getByText('2FA подтверждена')).toBeVisible();
    await expect(page.getByRole('article', { name: 'Пользователи' })).toBeVisible();
    await expect(page.getByRole('article', { name: 'Организации на верификации' })).toBeVisible();

    expect(
      apiResponses.some(
        (item) =>
          item.method === 'POST' && item.path === '/auth/operator/login' && item.status === 200,
      ),
    ).toBe(true);
  });

  await test.step('2. Продление операторской сессии через реальный POST /api/v1/auth/refresh', async () => {
    const countdown = page.getByTestId('admin-session-countdown');
    await expect(countdown).toHaveText(/^(30:00|29:5\d|29:4\d)$/);

    await page.getByRole('button', { name: 'Продлить на 30 минут' }).click();

    await expect(toasts.getByText('Сессия продлена на 30 минут')).toBeVisible();
    await expect(countdown).toHaveText(/^(30:00|29:5\d)$/);
    expect(
      apiResponses.some(
        (item) => item.method === 'POST' && item.path === '/auth/refresh' && item.status === 200,
      ),
    ).toBe(true);
  });

  await test.step('3. Верификация реальной PENDING-организации в /admin/organizations', async () => {
    await mainNav.getByRole('link', { name: /Организации/ }).click();
    await expect(page).toHaveURL(/\/admin\/organizations$/);
    await expect(
      page.getByRole('heading', { name: 'Организации и пользователи', exact: true }),
    ).toBeVisible();

    const pendingRow = page.getByRole('row').filter({ hasText: E2E_PENDING_ORG_NAME });
    await expect(pendingRow).toBeVisible();
    await expect(pendingRow.getByText('На проверке', { exact: true })).toBeVisible();

    await pendingRow.getByRole('button', { name: /Одобрить организацию/ }).click();
    const approveModal = page.getByRole('dialog', {
      name: 'Подтвердить верификацию организации',
    });
    await expect(approveModal).toBeVisible();
    await approveModal.getByRole('button', { name: 'Одобрить организацию', exact: true }).click();

    await expect(approveModal).toBeHidden();
    await expect(toasts.getByText('Организация одобрена')).toBeVisible();
    await expect(pendingRow.getByText('Одобрена', { exact: true })).toBeVisible();
    expect(
      apiResponses.some(
        (item) =>
          item.method === 'POST' &&
          /^\/admin\/organizations\/.+\/approve$/.test(item.path) &&
          item.status >= 200 &&
          item.status < 300,
      ),
    ).toBe(true);
  });

  await test.step('4. Фильтрация пользователей и защита от самоблокировки текущего администратора', async () => {
    await page.getByRole('tab', { name: 'Пользователи', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/organizations\?tab=users$/);
    await expect(
      page.getByRole('heading', { name: 'Реестр пользователей', exact: true }),
    ).toBeVisible();

    const roleFilters = page.getByRole('group', { name: 'Фильтр пользователей по роли' });
    await roleFilters.getByRole('button', { name: /Школьники/ }).click();

    const usersTable = page.getByRole('table', { name: 'Список пользователей' });
    const searchInput = page.getByRole('searchbox', {
      name: 'Поиск пользователей по ФИО или email',
    });
    await searchInput.fill('Алексей Соколов');
    await expect(usersTable.getByText('Алексей Соколов')).toBeVisible();

    await page.getByRole('button', { name: 'Очистить поиск', exact: true }).click();
    await roleFilters.getByRole('button', { name: /Администраторы/ }).click();

    const selfRow = usersTable.getByRole('row').filter({ hasText: ADMIN_EMAIL });
    await expect(selfRow.getByText('Текущий аккаунт', { exact: true })).toBeVisible();
    const selfBlockBtn = selfRow.getByRole('button', {
      name: `Нельзя заблокировать текущий аккаунт ${ADMIN_NAME}`,
    });
    await expect(selfBlockBtn).toBeVisible();
    await expect(selfBlockBtn).toBeDisabled();
  });

  await test.step('5. Создание вопроса диагностики и публикация редакции документа в реальной БД', async () => {
    await mainNav.getByRole('link', { name: 'Контент', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/content$/);
    await expect(
      page.getByRole('heading', { name: 'Контент и документы', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('table', { name: 'Список вопросов адаптивной диагностики' }),
    ).toBeVisible();

    const newQuestionPrompt =
      '[E2E] Какая лабораторная практика ГУАП ближе всего к твоим интересам?';

    await page.getByRole('button', { name: 'Добавить вопрос' }).click();
    const questionModal = page.getByRole('dialog', { name: 'Новый вопрос диагностики' });
    await expect(questionModal).toBeVisible();

    await questionModal.getByLabel('Формулировка вопроса').fill(newQuestionPrompt);
    await questionModal.getByLabel('Направление (трек)').fill('Аэрокосмическая инженерия');
    await questionModal
      .getByLabel('Текст варианта 1')
      .fill('Проектирование телеметрии и наземной станции приёма');
    await questionModal
      .getByLabel('Текст варианта 2')
      .fill('Разработка алгоритмов автономной навигации дрона');
    await questionModal.getByRole('button', { name: 'Создать вопрос' }).click();

    await expect(questionModal).toBeHidden();
    await expect(toasts.getByText(/добавлен в банк/)).toBeVisible();
    expect(
      apiResponses.some(
        (item) =>
          item.method === 'POST' &&
          item.path === '/admin/diagnostic-questions' &&
          item.status >= 200 &&
          item.status < 300,
      ),
    ).toBe(true);

    await page.getByRole('tab', { name: 'Документы и согласия', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/content\?tab=documents$/);

    const docsTable = page.getByRole('table', { name: 'Реестр документов и согласий' });
    await expect(docsTable).toBeVisible();
    await assertNoForbiddenLegalText();

    await page.getByRole('button', { name: 'Опубликовать новую редакцию' }).click();
    const publishModal = page.getByRole('dialog', { name: 'Опубликовать новую редакцию' });
    await expect(publishModal).toBeVisible();

    const newDocTitle = 'Политика обработки данных платформы ГУАП (E2E редакция)';
    await publishModal.getByLabel('Версия').fill('9.1.0-e2e');
    await publishModal.getByLabel('Название документа').fill(newDocTitle);
    await publishModal
      .getByLabel('Текст документа')
      .fill(
        'Мы бережно храним сведения школьников и родителей и используем их только для профориентации и участия в программах ГУАП.',
      );
    await publishModal.getByRole('button', { name: 'Опубликовать новую редакцию' }).click();

    await expect(publishModal).toBeHidden();
    await expect(toasts.getByText('Новая редакция документа опубликована')).toBeVisible();
    const publishedRow = docsTable.getByRole('row').filter({ hasText: newDocTitle });
    await expect(publishedRow).toBeVisible();
    await expect(publishedRow).toContainText('v9.1.0-e2e');
    await expect(publishedRow.getByText('Актуальная', { exact: true })).toBeVisible();

    expect(
      apiResponses.some(
        (item) =>
          item.method === 'POST' &&
          item.path === '/admin/legal-versions' &&
          item.status >= 200 &&
          item.status < 300,
      ),
    ).toBe(true);
    await assertNoForbiddenLegalText();
  });

  await test.step('6. AI Монитор /admin/ai: реальные KPI, провайдеры, график за 7 дней и отсутствие секретов', async () => {
    await mainNav.getByRole('link', { name: 'AI Монитор', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/ai$/);
    await expect(page.getByRole('heading', { name: 'AI Монитор', exact: true })).toBeVisible();

    for (const kpiName of [
      'Всего запросов',
      'Средняя задержка (мс)',
      'Доля fallback (%)',
      'Ошибки за период',
    ]) {
      await expect(page.getByRole('article', { name: kpiName })).toBeVisible();
    }

    for (const providerName of ['OpenAI', 'Gemini', 'GigaChat', 'Local/Mock']) {
      await expect(page.getByRole('article', { name: `Провайдер ${providerName}` })).toBeVisible();
    }

    const chart = page.getByRole('list', { name: 'График запросов к ИИ за последние 7 дней' });
    await expect(chart).toBeVisible();
    await expect(chart.getByRole('listitem')).toHaveCount(7);

    const domText = await page.evaluate(() => document.body.textContent ?? '');
    expect(domText).not.toMatch(SECRET_LEAK_RE);
  });

  await test.step('7. Журнал аудита /admin/audit: реальные записи БД, фильтрация и drawer с JSON', async () => {
    await mainNav.getByRole('link', { name: 'Аудит', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/audit$/);
    await expect(page.getByRole('heading', { name: 'Журнал аудита', exact: true })).toBeVisible();

    const categoryGroup = page.getByRole('group', { name: 'Фильтр событий по категории' });
    await categoryGroup.getByRole('button', { name: /Организации/ }).click();

    await page
      .getByRole('searchbox', { name: 'Поиск по актору, IP или действию' })
      .fill('ORGANIZATION_APPROVED');

    const auditTable = page.getByRole('table', { name: 'Журнал событий безопасности' });
    await expect(auditTable.getByText('Одобрение организации').first()).toBeVisible();

    await auditTable
      .getByRole('button', { name: /Детали события Одобрение организации/ })
      .first()
      .click();

    const auditDrawer = page.getByRole('dialog', { name: 'Детали события аудита' });
    await expect(auditDrawer).toBeVisible();
    await expect(auditDrawer.getByLabel('JSON-метаданные события')).toBeVisible();
    await assertNoForbiddenLegalText();

    await auditDrawer.getByRole('button', { name: 'Закрыть', exact: true }).last().click();
    await expect(auditDrawer).toBeHidden();
  });

  await test.step('8. Настройки /admin/settings и выход через реальный POST /api/v1/auth/logout', async () => {
    const accountMenuTrigger = page.getByRole('button', { name: /^Меню аккаунта:/ });
    await accountMenuTrigger.click();
    await page.getByRole('menuitem', { name: 'Настройки', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/settings$/);
    const mainContent = page.getByRole('main');
    await expect(
      mainContent.getByRole('heading', { name: 'Настройки аккаунта', exact: true }),
    ).toBeVisible();
    await expect(mainContent.getByText(ADMIN_EMAIL, { exact: true })).toBeVisible();

    await accountMenuTrigger.click();
    await page.getByRole('menuitem', { name: 'Выйти', exact: true }).click();
    const logoutModal = page.getByRole('dialog', { name: 'Выход из пульта оператора' });
    await expect(logoutModal).toBeVisible();
    await logoutModal.getByRole('button', { name: 'Выйти из аккаунта', exact: true }).click();

    await expect(page).toHaveURL(/\/login$/);
    expect(
      apiResponses.some(
        (item) =>
          item.method === 'POST' &&
          item.path === '/auth/logout' &&
          item.status >= 200 &&
          item.status < 300,
      ),
    ).toBe(true);

    await page.goto('/admin/overview');
    await expect(page).toHaveURL(/\/login$/);
  });

  expect(serverErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
