# Отчёт о тестировании и QA-верификации — Career Navigator 2.0 (Карьерный навигатор ГУАП)

- **Последняя актуализация:** `2026-12-07`
- **Целевая ветка:** `main`
- **Конвейер CI:** [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (Node.js `22`, PostgreSQL `16`, Playwright Chromium)
- **Охват воркспейсов:** все **8 воркспейсов** монорепозитория (`@career-nav/api`, `@career-nav/web`, `@career-nav/mobile`, `@career-nav/api-contracts`, `@career-nav/design-tokens`, `@career-nav/domain`, `@career-nav/shared-types`, `@career-nav/shared-validation`)

---

## 1. Обязательные гейты качества и CI-конвейер

Каждый Pull Request в `main` проходит 3 независимых джоба в GitHub Actions (`.github/workflows/ci.yml`):

| Джоб CI | Проверки и команды | Назначение |
| --- | --- | --- |
| **1. Quality** | `npm ci` → `npm run db:generate` → `npm run typecheck` → `npm run lint` → `npm run format:check` | Строгий TypeScript `strict: true` во всех 8 воркспейсах, ESLint v9, запрет эмодзи в `apps/web/src` (`lint:emoji`) и форматирование Prettier |
| **2. Tests (+ PostgreSQL 16)** | `npm run test --workspaces --if-present -- --runInBand` → `npm run web:e2e` → `apps/api` HTTP E2E → `db:validate` → `db:migrate` → **двойной `db:seed`** → `org-admissions.integration.spec.ts` | Полное прохождение Jest (API, Mobile, Domain), Vitest + RTL (Web), Playwright E2E (Chromium), API Security/Flows E2E и реальной интеграции с PostgreSQL 16 + проверка идемпотентности сида |
| **3. Build** | `npm run web:build` → `npm run build --workspace=@career-nav/api` → `expo export --platform ios --platform android` | Проверка production-сборки Web (Vite), Backend API (NestJS) и Mobile (Expo bundles) |

---

## 2. Тестовые контуры и команды локального запуска

### 2.1 Веб-приложение (`@career-nav/web` — Vitest + RTL + Playwright)

```bash
# Компонентные и интеграционные тесты (Vitest + React Testing Library)
npm run web:test

# Первичная установка браузера Chromium для Playwright
npm exec --workspace=@career-nav/web -- playwright install chromium

# Сквозные браузерные тесты (Playwright)
npm run web:e2e

# Проверка запрета эмодзи в веб-исходниках
npm run lint:emoji --workspace=@career-nav/web
```

Покрытые модули `apps/web/src`:
- `ThemeProvider.test.tsx`, `ToastProvider.test.tsx`, `controls.test.tsx` — UI Kit и темы Light / Dark / System;
- `LandingPage.test.tsx`, `AuthFlow.test.tsx`, `AppRouter.test.tsx` — лендинг, вход/регистрация/восстановление, 2FA оператора, `RoleGuard`, `X-Expected-User-Id`, приглашения в организацию;
- `OnboardingPage.test.tsx`, `NotificationsPage.test.tsx`, `SettingsPage.test.tsx` — онбординг, уведомления и настройки;
- `OrgTrialEditor.integration.test.tsx`, `LessonAssignmentEditor.test.tsx`, `useCourseEditorActions.test.tsx` — конструктор профпроб, уроков, вложений и рубрик методиста (2.2);
- `OrgReviewAndGroups.integration.test.tsx` — очередь проверок, апелляции, оценивание по рубрике, учебные группы и заметки куратора (2.3);
- `OrgAdmissionsAnalytics.integration.test.tsx` — очередь заявок абитуриентов, квоты СПО и аналитика по периодам (2.4);
- `ParentWorkspace.test.tsx` — кабинет родителя, привязка и переключение детей, прогресс (3.1);
- `apps/web/e2e/` — Playwright E2E-проверка ключевых веб-маршрутов в реальном браузере Chromium.

### 2.2 Серверная часть (`@career-nav/api` — Jest Unit, HTTP E2E & PostgreSQL Integration)

```bash
# Модульные тесты NestJS (RBAC, сервисы, калькулятор СПО, ИИ-адаптеры, интеграции)
npm test --workspace=@career-nav/api -- --runInBand

# HTTP Security & Flows E2E-тесты (Supertest + in-memory Prisma)
npm test --workspace=@career-nav/api -- --config test/jest-e2e.json --runInBand

# Валидация схемы, миграции и двойной идемпотентный seed
npm run db:validate --workspace=@career-nav/api
npm run db:migrate
npm run db:seed
npm run db:seed

# Реальный интеграционный тест приёмной комиссии против PostgreSQL 16
# Переменные окружения:
#   ORG_ADMISSIONS_INTEGRATION_DATABASE_URL="postgresql://..."
#   ORG_ADMISSIONS_INTEGRATION_PASSWORD="DemoPass123!"
npm test --workspace=@career-nav/api -- org-admissions.integration.spec.ts --runInBand --testTimeout=30000
```

Что проверяет `org-admissions.integration.spec.ts`:
- Полный жизненный цикл заявки (`PENDING -> IN_REVIEW -> RECOMMENDED -> REJECTED -> PENDING`), оптимистичную блокировку (`expectedStatus` -> `409`), конкурентную гонку переоткрытия vs повторной подачи, запрет повторной подачи для `ENROLLED`, синхронный пересчёт счётчиков дашборда и аналитики, запись `Notification` и `AuditLog`, а также обновление квот через `PATCH /org/:orgId/specialties/:specialtyId/admission`.

Что проверяют `security.e2e-spec.ts` и `flows.e2e-spec.ts`:
- IDOR между студентами, `ParentChildGuard`, кросс-тенантную изоляцию `OrgMembershipGuard`, `RolesGuard`, изоляцию подролей организации, `EnrollmentGateGuard`, IDOR приватных файлов `FileAsset`, `Idempotency-Key`, антидублирование XP, ротацию Refresh-токенов + reuse detection, prompt-injection защиту ИИ «Нави».

### 2.3 Доменный слой и мобильное приложение (`@career-nav/domain`, `@career-nav/mobile`)

```bash
# Бизнес-логика RBAC, калькулятор СПО (3.00–5.00), адаптивная диагностика
npm test --workspace=@career-nav/domain

# Компонентные и интеграционные тесты Expo / React Native в Light и Dark темах
npm test --workspace=@career-nav/mobile -- --runInBand
```

- `packages/domain/src/__tests__/domain.test.ts` — матрица прав RBAC для 4 ролей и 5 подролей, `canAccessRoute`/`getVisibleWebNav`, калькулятор СПО (`HIGH`/`BORDERLINE`/`BELOW`), скоринг диагностики и валидация кодов родителя.
- `apps/mobile/__tests__/*` (9 наборов, 75 тестов) — UI Kit (27 компонентов в `light` и `dark`), репозитории, все 50 экранов 4 ролей и 5 подролей, сквозная навигация `React Navigation v7`.

---

## 3. Стандарты Anti-Slop и безопасности

Согласно [ANTI_SLOP_RULES.md](./ANTI_SLOP_RULES.md) поддерживаются следующие инварианты:
- `0` небезопасных типов `any` и подавлений `@ts-ignore` / `@ts-expect-error`;
- `0` эмодзи в коде интерфейса (`apps/web/src` проверяется автоматически скриптом `scripts/check-no-emoji.mjs` в `npm run lint`);
- `0` секретов и `.env`-файлов в Git;
- обязательная идемпотентность `npm run db:seed` при повторных запусках в CI;
- отсутствие упоминаний нормативных актов в пользовательских текстах и UI.
