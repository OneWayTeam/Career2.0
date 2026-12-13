import { expect, test } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

async function enableDeterministicStudentDemo(page: import('@playwright/test').Page) {
  await page.route('**/src/config/env.ts*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `export const env = { apiUrl: '/api/v1', dataSource: 'mock', appName: 'Карьерный навигатор ГУАП' };`,
    });
  });
}

async function spaNavigate(page: import('@playwright/test').Page, path: string) {
  await page.evaluate((nextPath) => {
    window.history.pushState({}, '', nextPath);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

async function enterStudentDemo(page: import('@playwright/test').Page, theme: 'light' | 'dark') {
  await enableDeterministicStudentDemo(page);
  await page.addInitScript((selectedTheme) => {
    window.localStorage.setItem('career-nav.theme', selectedTheme);
  }, theme);
  await page.goto('/login');
  await page.getByRole('button', { name: 'Открыть демо' }).click();
  await expect(page).toHaveURL(/\/student$/);
}

test('student journey: profile, diagnostics, trial, admission, Navi third repeat and roadmap', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await enterStudentDemo(page, 'light');

  await spaNavigate(page, '/student/profile');
  await page.getByRole('button', { name: 'Редактировать профиль' }).click();
  const profileDialog = page.getByRole('dialog', { name: 'Редактирование профиля' });
  const profileGpa = profileDialog.getByLabel('Средний балл аттестата (3.00–5.00)');
  await profileGpa.clear();
  await profileGpa.pressSequentially('4,76');
  await expect(profileGpa).toHaveValue('4,76');
  await profileDialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(profileDialog).toBeHidden();
  await expect(page.getByTestId('profile-gpa-value')).toHaveText('4.76');

  await spaNavigate(page, '/student/diagnostics');
  const startDiagnostic = page.getByTestId('diagnostic-start-btn');
  if (await startDiagnostic.isVisible().catch(() => false)) await startDiagnostic.click();
  else await page.getByRole('button', { name: 'Пройти заново' }).click();
  await expect(page.getByTestId('diagnostic-runner-page')).toBeVisible();
  for (let step = 0; step < 16; step += 1) {
    const option = page.locator('[data-testid^="runner-option-"]').first();
    const scale = page.getByTestId('runner-scale-5');
    if (await option.isVisible().catch(() => false)) await option.click();
    else if (await scale.isVisible().catch(() => false)) await scale.click();

    const finish = page.getByTestId('runner-finish-btn');
    if (await finish.isVisible().catch(() => false)) {
      await finish.click();
      break;
    }
    await page.getByTestId('runner-next-btn').click();
  }
  await expect(page).toHaveURL(/\/student\/diagnostics\/results/);

  await spaNavigate(page, '/student/trials');
  await page.getByTestId('open-trial-trial-telemetry-dev').click();
  await page.getByTestId('open-program-step-les-tel-1').click();
  await expect(page.getByTestId('lesson-images-gallery')).toBeVisible();
  await page.getByTestId('lesson-image-btn-0').click();
  await expect(page.getByTestId('lesson-lightbox-image')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('lesson-attachments-list')).toBeVisible();
  await spaNavigate(page, '/student/trials/trial-telemetry-dev/lessons/les-tel-3');
  for (const checkbox of await page.getByRole('checkbox').all()) {
    if (!(await checkbox.isChecked())) await checkbox.check();
  }
  await page.getByTestId('lesson-complete-btn').click();
  await expect(page.getByTestId('lesson-completed-badge')).toBeVisible();

  await spaNavigate(page, '/student/calculator');
  const gpa = page.getByRole('textbox', { name: 'Средний балл аттестата' });
  await gpa.fill('4,76');
  await expect(page.getByRole('heading', { name: 'Шансы при балле 4.76' })).toBeVisible();

  await spaNavigate(page, '/student/navi');
  const naviInput = page.getByRole('textbox', { name: 'Сообщение Нави' });
  for (let repeat = 0; repeat < 3; repeat += 1) {
    await naviInput.fill('Где калькулятор аттестата?');
    await page.getByRole('button', { name: 'Отправить сообщение' }).click();
  }
  await expect(page.getByText('Разберём это вместе.')).toBeVisible();
  await expect(page.locator('.navi-message--assistant')).toHaveCount(4);

  await spaNavigate(page, '/student/roadmap');
  const activeStage = page.locator('[data-testid^="roadmap-stage-"][data-status="ACTIVE"]').first();
  await activeStage.click();
  const activeId = await activeStage.getAttribute('data-testid');
  expect(activeId).toBeTruthy();
  const stepId = activeId?.replace('roadmap-stage-', '') ?? '';
  await page.getByTestId(`roadmap-toggle-${stepId}`).click();
  await expect(page.getByTestId(`roadmap-stage-${stepId}`)).toHaveAttribute(
    'data-status',
    'COMPLETED',
  );
});

test('admission and Navi keep the shared visual language in dark theme', async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await enterStudentDemo(page, 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await spaNavigate(page, '/student/admission-analytics');
  await expect(page.getByRole('heading', { name: 'Аналитика приёма' })).toBeVisible();

  const chartTextColor = await page
    .locator('.admission-line-chart text')
    .first()
    .evaluate((element) => getComputedStyle(element).fill);
  expect(chartTextColor).not.toBe('rgb(0, 0, 0)');

  const analyticsSelect = page.getByLabel('Специальность');
  await expect(analyticsSelect).toHaveCSS('color', 'rgb(241, 245, 249)');
  await expect(analyticsSelect).toHaveCSS('background-color', 'rgb(17, 24, 39)');

  const analyticsIcon = page.locator('.analytics-page .career-section-heading > svg');
  const analyticsTitle = page.getByRole('heading', { name: 'Аналитика приёма' });
  const [iconBox, titleBox] = await Promise.all([
    analyticsIcon.boundingBox(),
    analyticsTitle.boundingBox(),
  ]);
  expect(iconBox).not.toBeNull();
  expect(titleBox).not.toBeNull();
  if (!iconBox || !titleBox) throw new Error('Analytics heading geometry is unavailable');
  expect(iconBox.x).toBeLessThan(titleBox.x);
  expect(titleBox.x - (iconBox.x + iconBox.width)).toBeLessThan(24);

  const hubTabs = page.getByRole('tablist', { name: 'Разделы хаба «Поступление»' });
  await expect(hubTabs).toHaveCSS('border-top-width', '0px');
  const selectedTab = hubTabs.getByRole('tab', { selected: true });
  await expect(selectedTab).toHaveCSS('border-radius', '8px');

  await spaNavigate(page, '/student/matching');
  const selectedPriority = page.locator('.interest-list input:checked + span').first();
  await expect(selectedPriority).toHaveCSS('border-radius', '6.4px');
  await expect(selectedPriority).toHaveCSS('color', 'rgb(96, 165, 250)');

  await spaNavigate(page, '/student/calculator');
  const honorsSwitch = page.getByRole('switch', { name: 'Аттестат с отличием' });
  await honorsSwitch.click();
  await expect(page.getByRole('textbox', { name: 'Средний балл аттестата' })).toHaveValue('5.00');
  await expect(honorsSwitch).toHaveCSS('background-color', 'rgb(37, 99, 235)');

  await page.getByRole('button', { name: 'Посчитать по оценкам' }).click();
  const gradeSelect = page.locator('.subject-grades select').first();
  await expect(gradeSelect).toHaveCSS('color', 'rgb(241, 245, 249)');
  await expect(gradeSelect).toHaveCSS('background-color', 'rgb(17, 24, 39)');

  await spaNavigate(page, '/student/navi');
  const naviHeader = page.getByTestId('navi-header');
  await expect(naviHeader.locator('img')).toHaveCount(0);
  const quickRail = page.getByTestId('navi-quick-commands');
  const quickRailMetrics = await quickRail.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    flexWrap: getComputedStyle(element).flexWrap,
  }));
  expect(quickRailMetrics.flexWrap).toBe('wrap');
  expect(quickRailMetrics.scrollWidth).toBeLessThanOrEqual(quickRailMetrics.clientWidth);
});
