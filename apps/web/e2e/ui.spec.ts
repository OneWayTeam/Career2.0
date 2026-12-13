import { expect, test } from '@playwright/test';
import { darkColors, lightColors } from '../../../packages/design-tokens/src';

const fixture = '/e2e/fixtures/ui.html';

test('лендинг переходит от плавающей кнопки входа к хедеру сайта, сохраняет логотип и адаптив', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 390, height: 844 });
  // Stop the React entry point so this assertion covers the pre-render theme.
  await page.route('**/src/main.tsx', (route) => route.abort());
  await page.goto('/');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveCSS('background-color', 'rgb(10, 14, 23)');
  await page.unroute('**/src/main.tsx');
  await page.reload();

  await expect(page.locator('.story-atmosphere-grid')).toHaveCount(0);
  await expect(page.locator('.story-floating-auth')).toBeVisible();
  await expect(page.locator('.story-site-header')).toHaveAttribute('data-header-visible', 'false');

  for (const photo of await page.locator('.story-root img').all()) {
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }

  for (const logo of await page.locator('.ui-brand-logo').all()) {
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(199);
    await expect(logo).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(logo).toHaveCSS('border-top-width', '0px');
  }

  await page.locator('#product-cta').scrollIntoViewIfNeeded();
  await expect(page.locator('.story-site-header')).toHaveAttribute('data-header-visible', 'true');
  await expect(page.locator('.story-site-footer')).toHaveCount(0);
  await page
    .locator('.story-site-header')
    .getByRole('button', { name: 'Правовые документы' })
    .click();
  await expect(
    page.getByRole('dialog', { name: /Правовые документы и сведения о платформе/i }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(mobileOverflow).toBe(false);

  await page.setViewportSize({ width: 1280, height: 900 });
  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(desktopOverflow).toBe(false);
});

for (const mode of ['light', 'dark'] as const) {
  test(`тема ${mode} применяет всю палитру к компонентам и диалогам`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: mode });
    await page.goto(fixture);
    const colors = mode === 'dark' ? darkColors : lightColors;
    const variables = Object.keys(colors).map(
      (key) => '--cn-' + key.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()),
    );
    const mappedColors = await page.locator('html').evaluate((root, names) => {
      const styles = getComputedStyle(root);
      return names.map((name) => styles.getPropertyValue(name).trim());
    }, variables);
    expect(mappedColors).toEqual(Object.values(colors));
    const surface = mode === 'dark' ? 'rgb(19, 25, 38)' : 'rgb(255, 255, 255)';
    const elevated = mode === 'dark' ? 'rgb(28, 36, 54)' : 'rgb(255, 255, 255)';
    await expect(page.getByTestId('card')).toHaveCSS('background-color', surface);
    await expect(page.getByRole('textbox', { name: 'Почта' })).toHaveCSS(
      'background-color',
      surface,
    );
    await expect(page.getByRole('button', { name: '9 классов' })).toHaveCSS(
      'background-color',
      surface,
    );
    await expect(page.getByText('Сохранено', { exact: true })).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)',
    );

    for (const { triggerName, title } of [
      { triggerName: 'Открыть модальное окно', title: 'Поступление' },
      { triggerName: 'Открыть боковую панель', title: 'Документы' },
    ]) {
      const trigger = page.getByRole('button', { name: triggerName });
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: title });
      await expect(dialog).toHaveCSS('background-color', elevated);
      const close = dialog.getByRole('button', { name: 'Закрыть' });
      await expect(close).toBeFocused();
      const body = dialog.locator('.ui-dialog-body');
      await body.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      expect(await body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await expect(close).toBeInViewport();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
    }
  });
}

test('стек сверху справа, таймеры, постоянная ошибка и уведомления внутри модального окна', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(fixture);
  await page.clock.install();
  await page.getByRole('button', { name: 'Открыть модальное окно' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Проверить уведомления' }).click();
  const stack = dialog.getByRole('list', { name: 'Уведомления' });
  await expect(stack.getByRole('listitem')).toHaveCount(4);
  const bounds = await stack.boundingBox();
  expect(bounds?.y).toBeLessThan(32);
  expect(bounds?.x).toBeGreaterThan(750);
  await expect(stack.getByRole('listitem').first()).toHaveCSS('backdrop-filter', 'blur(16px)');
  await expect(stack.getByRole('listitem').first()).toHaveCSS('animation-name', 'ui-toast-enter');

  await page.clock.runFor(4100);
  await expect(stack.getByRole('listitem')).toHaveCount(1);
  await expect(stack).toContainText('Не удалось сохранить заявку');
  await stack.getByRole('button', { name: /Закрыть уведомление/ }).click();
  await expect(stack).toHaveCount(0);
});

test('на узком экране стек центрирован и уважает настройку движения', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(fixture);
  await page.getByRole('button', { name: 'Показать уведомления' }).click();
  const stack = page.getByRole('list', { name: 'Уведомления' });
  const bounds = await stack.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Стек уведомлений не отрисован');
  expect(bounds.y).toBeLessThan(32);
  expect(bounds.x + bounds.width / 2).toBe(195);
  await expect(stack.getByRole('listitem').first()).toHaveCSS('animation-name', 'none');
});

test('уведомление остаётся доступным в верхнем из двух диалогов', async ({ page }) => {
  await page.goto(fixture);
  await page.getByRole('button', { name: 'Открыть боковую панель' }).click();
  await page.getByRole('button', { name: 'Открыть окно поверх панели' }).click();
  const top = page.getByRole('dialog', { name: 'Поступление' });
  await top.getByRole('button', { name: 'Проверить уведомления' }).click();
  const close = top.getByRole('button', {
    name: 'Закрыть уведомление: Не удалось сохранить заявку',
  });
  await close.click();
  await expect(close).toHaveCount(0);
});
