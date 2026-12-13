import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { z } from 'zod';
import { deterministicUuid } from '../../api/prisma/seed-data';

const API_URL = 'http://localhost:3011/api/v1';
const PASSWORD = process.env.ORG_WORKFLOW_E2E_PASSWORD ?? '';
const STUDENT_EMAIL = 'student@guap-demo.ru';

async function loginAs(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Электронная почта', { exact: true }).fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/org(?:\/dashboard)?$/);
}

async function navTo(page: Page, href: string) {
  await page.locator(`nav a[href="${href}"]:visible`).first().click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
}

const accessTokenSchema = z
  .object({ data: z.object({ accessToken: z.string().min(1) }) })
  .transform(({ data }) => data.accessToken);
const idSchema = z
  .object({ data: z.object({ id: z.string().uuid() }) })
  .transform(({ data }) => data.id);

async function postJson<T extends z.ZodTypeAny>(
  request: APIRequestContext,
  path: string,
  options: { data?: unknown; token?: string; schema: T },
): Promise<z.infer<T>>;
async function postJson(
  request: APIRequestContext,
  path: string,
  options?: { data?: unknown; token?: string },
): Promise<void>;
async function postJson<T extends z.ZodTypeAny>(
  request: APIRequestContext,
  path: string,
  options: { data?: unknown; token?: string; schema?: T } = {},
): Promise<z.infer<T> | void> {
  const response = await request.post(`${API_URL}${path}`, {
    ...(options.data !== undefined ? { data: options.data } : {}),
    ...(options.token ? { headers: { Authorization: `Bearer ${options.token}` } } : {}),
  });
  await expect(response).toBeOK();
  if (!options.schema) return;
  return options.schema.parse(await response.json());
}

async function createReviewSubmission(
  request: APIRequestContext,
): Promise<{ submissionId: string; studentToken: string }> {
  const orgId = deterministicUuid('org:guap');
  const uniqueSuffix = randomUUID().slice(0, 8);

  const [methodistToken, studentToken] = await Promise.all([
    postJson(request, '/auth/login', {
      data: { email: 'org.methodist@guap-demo.ru', password: PASSWORD },
      schema: accessTokenSchema,
    }),
    postJson(request, '/auth/login', {
      data: { email: STUDENT_EMAIL, password: PASSWORD },
      schema: accessTokenSchema,
    }),
  ]);

  const courseId = await postJson(request, `/org/${orgId}/courses`, {
    token: methodistToken,
    data: {
      title: `Профессиональная проба ${uniqueSuffix}`,
      shortDescription: 'Практическая профориентационная проба для ручной проверки',
      level: 'SCHOOL_9',
      durationHours: 1,
      isProTrial: true,
      deliveryFormat: 'ONLINE',
    },
    schema: idSchema,
  });

  const lessonId = await postJson(request, `/org/${orgId}/courses/${courseId}/lessons`, {
    token: methodistToken,
    data: {
      orderIndex: 1,
      title: 'Практическое задание',
      type: 'ASSIGNMENT',
      durationMinutes: 10,
    },
    schema: idSchema,
  });

  const assignmentId = await postJson(request, `/org/${orgId}/courses/${courseId}/assignments`, {
    token: methodistToken,
    data: {
      lessonId,
      title: 'Итоговое задание',
      instructions: 'Опишите все этапы выполнения задания.',
      evaluationMode: 'MANUAL',
      maxScore: 100,
      passingScore: 70,
      rubric: {
        criteria: [
          {
            orderIndex: 1,
            title: 'Полнота решения',
            description: 'Описаны все этапы работы',
            maxScore: 100,
          },
        ],
      },
    },
    schema: idSchema,
  });

  await postJson(request, `/org/${orgId}/courses/${courseId}/publish`, {
    token: methodistToken,
  });

  const submissionId = await postJson(request, `/assignments/${assignmentId}/submit`, {
    token: studentToken,
    data: {
      textAnswer: 'Подробное описание всех этапов выполненного задания.',
    },
    schema: idSchema,
  });

  return { submissionId, studentToken };
}

test.describe('Org sub-roles E2E workflow', () => {
  test.skip(!PASSWORD, 'ORG_WORKFLOW_E2E_PASSWORD is required');

  test('ORG_ADMIN reviews team registry and persists synthetic invitation', async ({ page }) => {
    await loginAs(page, 'org.admin@guap-demo.ru');
    await navTo(page, '/org/team');
    const main = page.getByRole('main');

    await expect(main.getByRole('list', { name: 'Реестр сотрудников' })).toBeVisible();
    await expect(
      main
        .getByRole('listitem')
        .filter({ hasText: /org\.methodist@guap-demo\.ru|Методист/ })
        .first(),
    ).toBeVisible();

    const inviteEmail = `e2e.methodist.${randomUUID()}@example.test`;
    await main.getByRole('button', { name: 'Пригласить сотрудника' }).click();
    await page.getByLabel('Имя и фамилия').fill('Елена Методист');
    await page.getByLabel('Электронная почта').fill(inviteEmail);
    await page.getByRole('checkbox', { name: 'Методист' }).check();
    await page.getByRole('button', { name: 'Создать приглашение' }).click();

    const inviteInput = page.getByLabel('Ссылка на приглашение');
    await expect(inviteInput).toHaveValue(/\/org-invitation#.+$/);
    await page.getByRole('button', { name: 'Закрыть', exact: true }).click();

    await page.reload();
    await expect(page).toHaveURL(/\/org\/team/);
    const search = main.getByRole('searchbox');
    await search.fill(inviteEmail);
    const invited = main.getByRole('listitem').filter({ hasText: inviteEmail });
    await expect(invited.getByText('Ожидает', { exact: true })).toBeVisible();
  });

  test('METHODIST creates draft trial, adds lesson with photo, and publishes', async ({ page }) => {
    await loginAs(page, 'org.methodist@guap-demo.ru');
    await navTo(page, '/org/courses');
    const main = page.getByRole('main');

    const trialTitle = `Профпроба E2E ${randomUUID().slice(0, 8)}`;
    const lessonTitle = `Урок E2E ${randomUUID().slice(0, 8)}`;
    const lessonText = 'Проверьте питание перед запуском лабораторного стенда.';

    await main.getByRole('button', { name: 'Создать профпробу' }).click();
    const editor = main;
    await editor.getByLabel('Название', { exact: true }).fill(trialTitle);
    await editor
      .getByLabel('Подробное описание')
      .fill('Практическое занятие по сборке лабораторного стенда.');
    await editor.getByLabel('Формат', { exact: true }).selectOption('OFFLINE');
    await editor.getByRole('button', { name: /09\.02\.07/ }).click();
    await editor.getByRole('button', { name: 'Сохранить черновик' }).click();

    await editor.getByRole('button', { name: 'Добавить урок' }).click();
    const lessonRegion = page.getByRole('region', { name: /Редактор урока/ });
    await lessonRegion.getByLabel(/название/i).fill(lessonTitle);
    await lessonRegion.getByLabel('Полный текст урока').fill(lessonText);

    const photoInput = lessonRegion.getByLabel('URL изображения');
    await photoInput.fill(new URL('/assets/landing/editorial-aerospace-lab.jpg', page.url()).href);
    await photoInput
      .locator('xpath=ancestor::div[contains(@class,"org-lesson-photo-url")]')
      .getByRole('button', { name: 'Добавить ссылку' })
      .click();

    const photo = lessonRegion.getByRole('img', { name: 'Фото урока 1' });
    await expect(photo).toBeVisible();
    await expect
      .poll(() => photo.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0);

    await lessonRegion.getByRole('button', { name: /сохранить урок/i }).click();
    await expect(lessonRegion).toHaveAccessibleName(`Редактор урока ${lessonTitle}`);
    await editor.getByRole('button', { name: 'Паспорт профпробы' }).click();

    await editor.getByRole('button', { name: 'Опубликовать', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Закрыть уведомление: Профпроба опубликована' }),
    ).toBeVisible();
    await navTo(page, '/org/courses');
    await page.reload();
    const publishedCard = main.getByRole('listitem').filter({ hasText: trialTitle });
    await expect(publishedCard).toBeVisible();
    await expect(publishedCard.getByText('Опубликована', { exact: true })).toBeVisible();
    await expect(publishedCard.getByText('Офлайн · Кампус ГУАП')).toBeVisible();
    await publishedCard.getByRole('button', { name: 'Редактировать' }).click();
    await editor.getByRole('button', { name: `Редактировать урок ${lessonTitle}` }).click();
    await expect(lessonRegion.getByLabel('Полный текст урока')).toHaveValue(lessonText);
    await expect(photo).toBeVisible();
    await expect
      .poll(() => photo.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0);
  });

  test('TEACHER_REVIEWER grades fresh student submission to ACCEPTED 100', async ({
    page,
    request,
  }) => {
    const { submissionId, studentToken } = await createReviewSubmission(request);

    await loginAs(page, 'org.reviewer@guap-demo.ru');
    await navTo(page, '/org/reviews');
    const main = page.getByRole('main');

    await main.getByRole('tab', { name: 'На проверке' }).click();
    const submissionLink = main.locator(`a[href="/org/reviews/${submissionId}"]`);
    await expect(submissionLink).toBeVisible();
    await submissionLink.click();
    await expect(page).toHaveURL(new RegExp(`/org/reviews/${submissionId}$`));

    await main.getByLabel('Баллы: Полнота решения').fill('100');
    await main.getByLabel('Общий комментарий').fill('Все этапы работы описаны.');
    await main.getByRole('button', { name: 'Принять работу' }).click();

    await expect
      .poll(async () => {
        const res = await request.get(`${API_URL}/submissions/${submissionId}`, {
          headers: { Authorization: `Bearer ${studentToken}` },
        });
        if (!res.ok()) return null;
        const body = await res.json();
        return { status: body.data?.status, totalScore: body.data?.totalScore };
      })
      .toEqual({ status: 'ACCEPTED', totalScore: 100 });
    await expect(page).toHaveURL(/\/org\/reviews$/);
  });

  test('CURATOR saves group curator note across reload', async ({ page }) => {
    await loginAs(page, 'org.curator@guap-demo.ru');
    await navTo(page, '/org/groups');
    const main = page.getByRole('main');

    const groupBtn = main.getByRole('button', { name: /^ГУАП Старт-2026/ });
    const studentBtn = main.getByRole('button', { name: /Алексей Соколов/ });
    const drawer = page.getByRole('dialog', { name: 'Алексей Соколов' });
    await groupBtn.click();
    await expect(
      main.getByRole('heading', { level: 2, name: 'ГУАП Старт-2026 (11 класс)' }),
    ).toBeVisible();

    const note = `Заметка куратора E2E ${randomUUID().slice(0, 8)}`;
    await studentBtn.click();
    const noteInput = drawer.getByLabel('Заметка куратора');
    await noteInput.fill(note);
    await drawer.getByRole('button', { name: 'Сохранить заметку' }).click();
    await expect(
      page.getByRole('button', { name: 'Закрыть уведомление: Заметка сохранена' }),
    ).toBeVisible();

    await page.reload();
    await groupBtn.click();
    await studentBtn.click();
    await expect(noteInput).toHaveValue(note);
  });

  test('ADMISSIONS_CAREER updates and restores quotas, checks analytics, and logs out', async ({
    page,
  }) => {
    await loginAs(page, 'org.admissions@guap-demo.ru');
    await navTo(page, '/org/admissions');
    const main = page.getByRole('main');

    const editBtn = main.getByRole('button', {
      name: 'Редактировать параметры приёма: Информационные системы и программирование',
    });
    await editBtn.click();

    const dialog = page.getByRole('dialog', { name: 'Редактировать параметры приёма' });
    const budgetInput = dialog.getByLabel('Бюджетных мест');
    const paidInput = dialog.getByLabel('Платных мест');
    const prevBudget = await budgetInput.inputValue();
    const prevPaid = await paidInput.inputValue();
    const nextPaid = prevPaid === '15' ? '16' : '15';

    await budgetInput.fill('0');
    await paidInput.fill(nextPaid);
    await dialog.getByRole('button', { name: 'Сохранить параметры' }).click();
    await expect(dialog).toBeHidden();

    await page.reload();
    await editBtn.click();
    await expect(budgetInput).toHaveValue('0');
    await expect(paidInput).toHaveValue(nextPaid);

    await budgetInput.fill(prevBudget);
    await paidInput.fill(prevPaid);
    await dialog.getByRole('button', { name: 'Сохранить параметры' }).click();
    await expect(dialog).toBeHidden();

    await navTo(page, '/org/analytics');
    await expect(
      main.getByRole('heading', { name: 'Аналитика профориентации школьников' }),
    ).toBeVisible();

    await page.getByRole('button', { name: /Меню аккаунта/ }).click();
    await page.getByRole('menuitem', { name: 'Выйти', exact: true }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/org/analytics');
    await expect(page).toHaveURL(/\/login/);
  });
});
