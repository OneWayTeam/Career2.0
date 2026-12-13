import { expect, test } from '@playwright/test';
import { resetE2eDatabase } from './resetE2eState';

test.describe.configure({ retries: 0 });
test.beforeEach(() => {
  resetE2eDatabase();
});

const PARENT_EMAIL = 'parent@guap-demo.ru';
const PARENT_NAME = 'Елена Соколова';
const DEMO_PASSWORD =
  process.env.E2E_DEMO_PASSWORD ?? process.env.SEED_DEFAULT_PASSWORD ?? 'DemoPass123!';
const ACCESS_CODE = 'GUAP26';

const FORBIDDEN_LEGAL_RE = new RegExp(
  `${'152'}-?\\s*${'фз'}|${'фз'}-?\\s*${'152'}|федеральн[\\p{L}\\w]*\\s+закон|ст\\.\\s*9`,
  'iu',
);

interface ObservedApiResponse {
  method: string;
  path: string;
  status: number;
}

test('full-stack E2E: реальный apps/web + apps/api + PostgreSQL для роли Родителя (без моков API)', async ({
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

  await page.addInitScript(() => {
    const win = window as Window & { __parentReportPrintCalls?: number };
    win.__parentReportPrintCalls = 0;
    window.print = () => {
      win.__parentReportPrintCalls = (win.__parentReportPrintCalls ?? 0) + 1;
    };
  });

  const mainNav = page.getByRole('navigation', { name: 'Основная навигация' });
  const toasts = page.getByRole('list', { name: 'Уведомления' });
  const summary = page.getByRole('region', { name: 'Сводка по ребёнку' });

  const assertNoForbiddenLegalText = async () => {
    const bodyText = await page.evaluate(() => document.body.textContent ?? '');
    expect(bodyText).not.toMatch(FORBIDDEN_LEGAL_RE);
  };

  await test.step('1. Вход под ролью PARENT через реальный POST /api/v1/auth/login -> /parent', async () => {
    await page.goto('/login');
    await page.getByLabel('Электронная почта').fill(PARENT_EMAIL);
    await page.getByLabel('Пароль', { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Войти', exact: true }).click();

    await expect(page).toHaveURL(/\/parent$/);
    await expect(
      page.getByRole('heading', { name: 'Кабинет родителя', exact: true }),
    ).toBeVisible();
    await expect(
      summary.getByRole('heading', { name: 'Алексей Соколов', exact: true }),
    ).toBeVisible();
    await expect(summary.getByText('4.68', { exact: true })).toBeVisible();

    expect(
      apiResponses.some(
        (item) => item.method === 'POST' && item.path === '/auth/login' && item.status === 200,
      ),
    ).toBe(true);
  });

  await test.step('2. Привязка второго ребёнка по реальному коду GUAP26 -> POST /api/v1/parent/children/link', async () => {
    const switcher = page.getByRole('region', { name: 'Выбор ребёнка' });
    await switcher.getByRole('button', { name: 'Добавить ребёнка' }).click();

    const modal = page.getByRole('dialog', { name: 'Добавить профиль ребёнка' });
    await expect(modal).toBeVisible();
    await modal.getByLabel('Код доступа из профиля ученика').fill(ACCESS_CODE);
    await modal.getByRole('button', { name: 'Добавить профиль' }).click();

    await expect(modal).toBeHidden();
    await expect(toasts.getByText(/Мария Соколова/)).toBeVisible();
    await expect(switcher.getByRole('button', { name: /Мария Соколова/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(
      summary.getByRole('heading', { name: 'Мария Соколова', exact: true }),
    ).toBeVisible();
    await expect(summary.getByText('4.82', { exact: true })).toBeVisible();

    expect(
      apiResponses.some(
        (item) =>
          item.method === 'POST' &&
          item.path === '/parent/children/link' &&
          item.status >= 200 &&
          item.status < 300,
      ),
    ).toBe(true);
  });

  await test.step('3. Переключение между детьми через реальный PATCH /api/v1/parent/active-child', async () => {
    const switcher = page.getByRole('region', { name: 'Выбор ребёнка' });
    const alexeyBtn = switcher.getByRole('button', { name: /Алексей Соколов/ });
    const mariaBtn = switcher.getByRole('button', { name: /Мария Соколова/ });

    await alexeyBtn.click();
    await expect(alexeyBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(
      summary.getByRole('heading', { name: 'Алексей Соколов', exact: true }),
    ).toBeVisible();
    await expect(summary.getByText('4.68', { exact: true })).toBeVisible();

    await mariaBtn.click();
    await expect(mariaBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(
      summary.getByRole('heading', { name: 'Мария Соколова', exact: true }),
    ).toBeVisible();
    await expect(summary.getByText('4.82', { exact: true })).toBeVisible();

    await alexeyBtn.click();
    await expect(alexeyBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(
      summary.getByRole('heading', { name: 'Алексей Соколов', exact: true }),
    ).toBeVisible();
  });

  await test.step('4. Раздел /parent/progress: все 3 вкладки (Маршрут, Диагностика, Профпробы) с реальными данными БД', async () => {
    await mainNav.getByRole('link', { name: 'Прогресс', exact: true }).click();
    await expect(page).toHaveURL(/\/parent\/progress/);
    await expect(
      page.getByRole('heading', { name: 'Прогресс ребёнка', exact: true }),
    ).toBeVisible();

    const roadmapTab = page.getByRole('tab', { name: 'Маршрут', exact: true });
    const diagnosticsTab = page.getByRole('tab', { name: 'Диагностика', exact: true });
    const trialsTab = page.getByRole('tab', { name: 'Профпробы', exact: true });

    await expect(roadmapTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText(/Выполнено \d+ из \d+ этапов/)).toBeVisible();

    await diagnosticsTab.click();
    await expect(diagnosticsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/\/parent\/progress\?tab=diagnostics$/);
    const diagnosticsPanel = page.getByRole('tabpanel', { name: 'Диагностика' });
    await expect(diagnosticsPanel).toBeVisible();
    await expect(
      diagnosticsPanel.getByRole('heading', {
        name: /Итоги диагностики|Диагностика ещё не пройдена/,
      }),
    ).toBeVisible();

    await trialsTab.click();
    await expect(trialsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/\/parent\/progress\?tab=trials$/);
    const trialsPanel = page.getByRole('tabpanel', { name: 'Профпробы' });
    await expect(trialsPanel).toBeVisible();
    await expect(
      trialsPanel.getByText(/Онлайн|Офлайн|Профпробы ещё не начаты/).first(),
    ).toBeVisible();
  });

  await test.step('5. Сводный отчёт /parent/reports: реальные условия приёма, план поддержки и печать', async () => {
    await mainNav.getByRole('link', { name: 'Главная', exact: true }).click();
    await expect(page).toHaveURL(/\/parent$/);
    await page.getByRole('link', { name: 'Сводный отчёт', exact: true }).click();

    await expect(page).toHaveURL(/\/parent\/reports$/);
    await expect(page.getByRole('heading', { name: 'Сводный отчёт', exact: true })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Целевая специальность и условия приёма', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'План поддержки для родителя', exact: true }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Распечатать отчёт' }).click();
    const printCalls = await page.evaluate(
      () =>
        (window as Window & { __parentReportPrintCalls?: number }).__parentReportPrintCalls ?? 0,
    );
    expect(printCalls).toBe(1);
    await assertNoForbiddenLegalText();
  });

  await test.step('6. Согласия /parent/consents: подписание, отзыв в реальной БД и отсутствие 152-ФЗ', async () => {
    await mainNav.getByRole('link', { name: 'Согласия', exact: true }).click();
    await expect(page).toHaveURL(/\/parent\/consents$/);
    await expect(
      page.getByRole('heading', { name: 'Согласия родителей', exact: true }),
    ).toBeVisible();
    await assertNoForbiddenLegalText();

    const pendingCard = page
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: 'Подписать', exact: true }) })
      .first();
    await expect(pendingCard).toBeVisible();
    await pendingCard.getByRole('button', { name: 'Подписать', exact: true }).click();

    const signModal = page.getByRole('dialog');
    await expect(signModal).toBeVisible();
    await assertNoForbiddenLegalText();

    const signSubmit = signModal.getByRole('button', { name: 'Подписать согласие' });
    await expect(signSubmit).toBeDisabled();
    await signModal
      .getByRole('checkbox', {
        name: 'Я ознакомился(ась) с условиями и подтверждаю согласие законного представителя',
      })
      .check();
    await expect(signSubmit).toBeEnabled();
    await signSubmit.click();

    await expect(signModal).toBeHidden();
    await expect(toasts.getByText('Согласие подписано')).toBeVisible();
    expect(
      apiResponses.some(
        (item) =>
          item.method === 'POST' &&
          /^\/parent\/consents\/.+\/sign$/.test(item.path) &&
          item.status >= 200 &&
          item.status < 300,
      ),
    ).toBe(true);

    const signedCard = page
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: 'Отозвать', exact: true }) })
      .first();
    await expect(signedCard).toBeVisible();
    await signedCard.getByRole('button', { name: 'Отозвать', exact: true }).click();

    const withdrawModal = page.getByRole('dialog', { name: 'Отозвать согласие?' });
    await expect(withdrawModal).toBeVisible();
    await assertNoForbiddenLegalText();

    await withdrawModal
      .getByLabel('Причина отзыва (необязательно)')
      .fill('Временно приостанавливаем участие (E2E)');
    await withdrawModal.getByRole('button', { name: 'Отозвать согласие' }).click();

    await expect(withdrawModal).toBeHidden();
    await expect(toasts.getByText('Согласие отозвано')).toBeVisible();
    expect(
      apiResponses.some(
        (item) =>
          item.method === 'POST' &&
          /^\/parent\/consents\/.+\/withdraw$/.test(item.path) &&
          item.status >= 200 &&
          item.status < 300,
      ),
    ).toBe(true);
    await assertNoForbiddenLegalText();
  });

  await test.step('7. Уведомления /parent/notifications: реальный счётчик -> Прочитать все -> 0', async () => {
    const unreadBell = page.getByRole('link', { name: /Уведомления, непрочитанных: [1-9]\d*/ });
    await expect(unreadBell).toBeVisible();
    await unreadBell.click();

    await expect(page).toHaveURL(/\/parent\/notifications$/);
    await expect(page.getByRole('heading', { name: 'Уведомления', exact: true })).toBeVisible();

    const readAllBtn = page.getByRole('button', { name: 'Прочитать все' });
    await expect(readAllBtn).toBeEnabled();
    await readAllBtn.click();

    await expect(toasts.getByText('Все уведомления прочитаны')).toBeVisible();
    await expect(page.getByText('Все прочитано')).toBeVisible();
    await expect(readAllBtn).toBeDisabled();
    const cleanBell = page.getByRole('link', { name: 'Уведомления', exact: true });
    await expect(cleanBell.locator('.session-bell-badge')).toHaveCount(0);
    expect(
      apiResponses.some(
        (item) =>
          item.method === 'POST' &&
          item.path === '/notifications/read-all' &&
          item.status >= 200 &&
          item.status < 300,
      ),
    ).toBe(true);
  });

  await test.step('8. Раздел «Сервисы» (/parent/more) и выход через реальный POST /api/v1/auth/logout', async () => {
    await mainNav.getByRole('link', { name: 'Сервисы', exact: true }).click();
    await expect(page).toHaveURL(/\/parent\/more$/);
    expect(new URL(page.url()).pathname).not.toBe('/parent/notifications');

    const mainContent = page.getByRole('main');
    await expect(mainContent.getByRole('heading', { name: 'Сервисы', exact: true })).toBeVisible();
    await expect(mainContent.getByText(PARENT_NAME, { exact: true })).toBeVisible();
    await expect(mainContent.getByText(PARENT_EMAIL, { exact: true })).toBeVisible();
    await expect(mainContent.getByText('Подключено профилей: 2')).toBeVisible();
    await expect(mainContent.getByRole('link', { name: /Настройки/ })).toHaveAttribute(
      'href',
      '/parent/settings',
    );

    await page.getByRole('button', { name: 'Выйти из аккаунта' }).click();
    const logoutModal = page.getByRole('dialog', { name: 'Выход из аккаунта' });
    await expect(logoutModal).toBeVisible();
    await logoutModal.getByRole('button', { name: 'Выйти из аккаунта' }).click();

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

    await page.goto('/parent');
    await expect(page).toHaveURL(/\/login$/);
  });

  expect(serverErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
