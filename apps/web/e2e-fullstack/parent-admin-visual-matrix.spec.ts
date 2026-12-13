import { expect, test, type Page } from '@playwright/test';

const DEMO_PASSWORD =
  process.env.E2E_DEMO_PASSWORD ?? process.env.SEED_DEFAULT_PASSWORD ?? 'DemoPass123!';
const DEV_TOTP_CODE = '123456';

const FORBIDDEN_LEGAL_RE = new RegExp(
  `${'152'}-?\\s*${'фз'}|${'фз'}-?\\s*${'152'}|федеральн[\\p{L}\\w]*\\s+закон|ст\\.\\s*9`,
  'iu',
);

const THEMES = ['light', 'dark'] as const;
type ThemeName = (typeof THEMES)[number];

const VIEWPORTS = [
  { width: 1440, height: 900, label: '1440px' },
  { width: 1024, height: 768, label: '1024px' },
  { width: 768, height: 1024, label: '768px' },
  { width: 390, height: 844, label: '390px' },
] as const;

interface ScreenTarget {
  id: string;
  label: string;
  path: string;
  heading: string;
}

const PARENT_SCREENS: readonly ScreenTarget[] = [
  { id: 'P1', label: 'Parent · Главная', path: '/parent', heading: 'Кабинет родителя' },
  { id: 'P2', label: 'Parent · Прогресс', path: '/parent/progress', heading: 'Прогресс ребёнка' },
  { id: 'P3', label: 'Parent · Сводный отчёт', path: '/parent/reports', heading: 'Сводный отчёт' },
  {
    id: 'P4',
    label: 'Parent · Согласия',
    path: '/parent/consents',
    heading: 'Согласия родителей',
  },
  { id: 'P5', label: 'Parent · Сервисы', path: '/parent/more', heading: 'Сервисы' },
];

const ADMIN_SCREENS: readonly ScreenTarget[] = [
  {
    id: 'A1',
    label: 'Admin · Пульт оператора',
    path: '/admin/overview',
    heading: 'Пульт оператора',
  },
  {
    id: 'A2',
    label: 'Admin · Организации и пользователи',
    path: '/admin/organizations',
    heading: 'Организации и пользователи',
  },
  {
    id: 'A3',
    label: 'Admin · Контент и документы',
    path: '/admin/content',
    heading: 'Контент и документы',
  },
  { id: 'A4', label: 'Admin · AI Монитор', path: '/admin/ai', heading: 'AI Монитор' },
  { id: 'A5', label: 'Admin · Журнал аудита', path: '/admin/audit', heading: 'Журнал аудита' },
];

interface MatrixCellResult {
  overflowPx: number;
  darkWhiteSurfaceHits: string[];
  bodyLuminance: number;
}

async function applyTheme(page: Page, targetTheme: ThemeName) {
  const current = await page.evaluate(() => document.documentElement.dataset.theme ?? 'light');
  if (current === targetTheme) return;

  const toggleLabel =
    targetTheme === 'dark' ? 'Переключить на тёмную тему' : 'Переключить на светлую тему';
  const toggleBtn = page.getByRole('button', { name: toggleLabel });
  if ((await toggleBtn.count()) > 0 && (await toggleBtn.first().isVisible())) {
    await toggleBtn.first().click();
  } else {
    await page.evaluate((mode) => {
      window.localStorage.setItem('career-nav-theme', mode);
      document.documentElement.dataset.theme = mode;
    }, targetTheme);
  }
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
    .toBe(targetTheme);
}

async function auditViewportCell(
  page: Page,
  screen: ScreenTarget,
  theme: ThemeName,
  viewport: (typeof VIEWPORTS)[number],
): Promise<MatrixCellResult> {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await applyTheme(page, theme);
  // Allow responsive CSS layout & settled theme styles without mid-transition artifacts.
  await page.evaluate(async () => {
    const running = document.getAnimations?.() ?? [];
    await Promise.all(running.map((anim) => anim.finished.catch(() => undefined)));
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });

  await expect(page.getByRole('heading', { name: screen.heading, exact: true })).toBeVisible();

  const metrics = await page.evaluate((currentTheme) => {
    function parseRgba(color: string): [number, number, number, number] | null {
      const match =
        /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(color);
      if (!match) return null;
      return [
        Number(match[1]),
        Number(match[2]),
        Number(match[3]),
        match[4] === undefined ? 1 : Number(match[4]),
      ];
    }

    function luminance(r: number, g: number, b: number): number {
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    }

    const bodyBg = parseRgba(window.getComputedStyle(document.body).backgroundColor) ?? [
      255, 255, 255, 1,
    ];
    const bodyLuminance = luminance(bodyBg[0], bodyBg[1], bodyBg[2]);
    const overflowPx = Math.max(
      0,
      Math.round(document.documentElement.scrollWidth - window.innerWidth),
    );
    const textContent = document.body.innerText ?? '';

    const darkWhiteSurfaceHits: string[] = [];
    if (currentTheme === 'dark') {
      const surfaceSelectors = [
        'main',
        'section',
        'article',
        'aside',
        'header',
        'nav',
        'table',
        'thead',
        'tbody',
        'th',
        'td',
        'button',
        'input',
        'select',
        'textarea',
        '[role="tablist"]',
        '[role="tab"]',
        '[role="dialog"]',
        '.ui-card',
        '.ui-badge',
        '.ui-chip',
      ].join(',');

      const nodes = document.querySelectorAll<HTMLElement>(surfaceSelectors);
      for (const el of nodes) {
        const rect = el.getBoundingClientRect();
        if (rect.width < 12 || rect.height < 12) continue;
        const style = window.getComputedStyle(el);
        if (
          style.display === 'none' ||
          style.visibility === 'hidden' ||
          Number(style.opacity) < 0.1
        ) {
          continue;
        }
        const bg = parseRgba(style.backgroundColor);
        if (!bg || bg[3] < 0.5) continue;
        const lum = luminance(bg[0], bg[1], bg[2]);
        if (lum > 0.85) {
          const cls = typeof el.className === 'string' ? el.className.trim().slice(0, 60) : '';
          darkWhiteSurfaceHits.push(
            `${el.tagName.toLowerCase()}${cls ? `.${cls.replace(/\s+/g, '.')}` : ''} (${style.backgroundColor})`,
          );
          if (darkWhiteSurfaceHits.length >= 10) break;
        }
      }
    }

    return {
      overflowPx,
      bodyLuminance,
      darkWhiteSurfaceHits,
      textContent,
    };
  }, theme);

  expect(
    metrics.textContent,
    `${screen.label} [${theme} @ ${viewport.label}] contains forbidden legal copy`,
  ).not.toMatch(FORBIDDEN_LEGAL_RE);

  expect(
    metrics.overflowPx,
    `${screen.label} [${theme} @ ${viewport.label}] has horizontal overflow (${metrics.overflowPx}px)`,
  ).toBeLessThanOrEqual(1);

  if (theme === 'dark') {
    expect(
      metrics.bodyLuminance,
      `${screen.label} [dark @ ${viewport.label}] body background is not dark (lum=${metrics.bodyLuminance.toFixed(3)})`,
    ).toBeLessThan(0.2);

    expect(
      metrics.darkWhiteSurfaceHits,
      `${screen.label} [dark @ ${viewport.label}] has stuck light surfaces: ${metrics.darkWhiteSurfaceHits.join(', ')}`,
    ).toEqual([]);
  }

  return {
    overflowPx: metrics.overflowPx,
    darkWhiteSurfaceHits: metrics.darkWhiteSurfaceHits,
    bodyLuminance: metrics.bodyLuminance,
  };
}

test('визуальная и адаптивная матрица: все 10 экранов Родителя и Админа × 2 темы × 4 разрешения (80 проверок)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });

  const pageErrors: Error[] = [];
  const serverErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error));
  page.on('response', (response) => {
    if (response.url().includes('/api/v1/') && response.status() >= 500) {
      serverErrors.push(`${response.request().method()} ${response.url()} -> ${response.status()}`);
    }
  });

  const matrixRows: string[] = [
    '| # | Экран | Тема | 1440px | 1024px | 768px | 390px |',
    '|---|-------|------|--------|--------|-------|-------|',
  ];

  async function auditRoleScreens(screens: readonly ScreenTarget[]) {
    for (const screen of screens) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(screen.path);
      await expect(page.getByRole('heading', { name: screen.heading, exact: true })).toBeVisible();

      for (const theme of THEMES) {
        const statuses: string[] = [];
        for (const viewport of VIEWPORTS) {
          const result = await auditViewportCell(page, screen, theme, viewport);
          statuses.push(`OK (ov=${result.overflowPx}px, w=${result.darkWhiteSurfaceHits.length})`);
        }
        matrixRows.push(
          `| ${screen.id} | ${screen.label} (\`${screen.path}\`) | ${theme} | ${statuses.join(' | ')} |`,
        );
      }
    }
  }

  await test.step('Авторизация Родителя и проверка 5 экранов (/parent*) × 2 темы × 4 разрешения', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await page.getByLabel('Электронная почта').fill('parent@guap-demo.ru');
    await page.getByLabel('Пароль', { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page).toHaveURL(/\/parent$/);

    await auditRoleScreens(PARENT_SCREENS);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/parent/more');
    await page.getByRole('button', { name: 'Выйти из аккаунта' }).click();
    const logoutModal = page.getByRole('dialog', { name: 'Выход из аккаунта' });
    await logoutModal.getByRole('button', { name: 'Выйти из аккаунта' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  await test.step('Авторизация Оператора (/operator/login + 2FA) и проверка 5 экранов (/admin*) × 2 темы × 4 разрешения', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/operator/login');
    await page.getByLabel('Электронная почта').fill('admin@guap-demo.ru');
    await page.getByLabel('Пароль', { exact: true }).fill(DEMO_PASSWORD);
    await page.getByLabel('Код 2FA').fill(DEV_TOTP_CODE);
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/overview$/);

    await auditRoleScreens(ADMIN_SCREENS);
  });

  console.log(
    '\n=== VISUAL & RESPONSIVE MATRIX (10 screens x 2 themes x 4 viewports = 80 checks) ===',
  );
  console.log(matrixRows.join('\n'));

  expect(serverErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
