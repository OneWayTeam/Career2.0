import { expect, test } from '@playwright/test';
import { darkColors, lightColors } from '../../../packages/design-tokens/src';

const fixture = '/e2e/fixtures/ui.html';

test('темы, исходные ассеты и навигация работают через обычную точку входа', async ({ page }) => {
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

  const theme = page.getByRole('combobox', { name: 'Цветовая тема' });
  await expect(theme).toHaveValue('system');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await theme.selectOption('dark');
  await page.reload();
  await expect(theme).toHaveValue('dark');
  await expect(root).toHaveAttribute('data-theme', 'dark');

  const menu = page.getByRole('button', { name: 'Открыть меню' });
  await menu.click();
  const drawer = page.getByRole('dialog', { name: 'Разделы' });
  await expect(drawer).toBeVisible();
  await drawer.getByRole('link', { name: 'Колледж ГУАП' }).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/#college$/);

  for (const photo of await page.locator('.ui-hero img').all()) {
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1372);
    await expect(photo).toHaveCSS('object-fit', 'cover');
  }

  const logo = page.locator('.ui-brand-logo');
  await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(199);
  await expect(logo).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(logo).toHaveCSS('border-top-width', '0px');

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(menu).toBeHidden();
  await expect(page.getByRole('link', { name: 'Колледж ГУАП' })).toHaveAttribute(
    'aria-current',
    'location',
  );
  await theme.selectOption('light');
  await expect(root).toHaveAttribute('data-theme', 'light');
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
