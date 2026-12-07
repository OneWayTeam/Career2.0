# Карьерный навигатор ГУАП — веб-приложение (`@career-nav/web`)

Веб-приложение построено на **Vite 6, React 19, TypeScript (strict), React Router 7, TanStack Query 5 и Zustand** поверх общих workspace-пакетов `@career-nav/*`. Подробное описание слоёв и модулей находится в [docs/WEB_ARCHITECTURE.md](../../docs/WEB_ARCHITECTURE.md).

---

## Быстрый локальный запуск

### Вариант 1. Подключение к реальному API и PostgreSQL (рекомендуется)

1. Подготовьте PostgreSQL и `apps/api/.env` (см. корневой [README.md](../../README.md)).
2. Примените миграции и наполните БД демо-данными:

```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```

3. Запустите API (`:3000`) и веб-приложение (`:3001`) в двух терминалах:

```bash
# Терминал 1
npm --workspace @career-nav/api run start:dev

# Терминал 2
npm run web:dev
```

### Вариант 2. Автономный mock-режим (без запуска API и БД)

Установите `VITE_DATA_SOURCE=mock` перед запуском `npm run web:dev`. В этом режиме доступен встроенный переключатель ролей и подролей на странице входа и внутри кабинета.

---

## Команды разработки и проверки

Из корня репозитория:

```bash
npm run web:dev                                                      # Dev-сервер Vite (http://localhost:3001)
npm run web:build                                                    # Проверка типов tsc + production-сборка Vite
npm run typecheck --workspace=@career-nav/web                        # Только строгий TypeScript check
npm run lint:emoji --workspace=@career-nav/web                       # Проверка отсутствия эмодзи в apps/web/src
npm run web:test                                                     # Модульные и компонентные тесты (Vitest + RTL)
npm exec --workspace=@career-nav/web -- playwright install chromium  # Установка браузера Chromium (однократно)
npm run web:e2e                                                      # Сквозные E2E-тесты (Playwright)
```

---

## Сетевой режим, аутентификация и безопасность

- **API-адрес:** в dev-режиме при `VITE_DATA_SOURCE=api` (по умолчанию) клиент обращается к `http://<текущий-хост>:3000/api/v1` либо к явно заданному `VITE_API_URL` (с префиксом `/api/v1`). Для разных origin добавьте `http://localhost:3001` в `CORS_ORIGINS` бэкенда. В production-сборке запросы по умолчанию идут на относительный путь `/api/v1` текущего origin (проксируется в `apps/api`).
- **Маршруты входа:**
  - `/login` — стандартный вход (студент, родитель, сотрудник организации);
  - `/login?dev=1` — панель быстрого dev-входа с предзаполненными демо-аккаунтами (доступна в dev-сборке);
  - `/register` — самостоятельная регистрация школьника/родителя (с кодом `GUAP26`) или подача заявки организации;
  - `/forgot-password`, `/reset-password` — восстановление пароля;
  - `/operator/login` — изолированный вход оператора платформы (`PLATFORM_ADMIN`) с обязательным 6-значным кодом 2FA (в dev-сиде: **`123456`**);
  - `/org-invitation` — предпросмотр и принятие приглашения сотрудника организации.
- **Сессия и защита от кросс-вкладочного смешивания:**
  - `accessToken` хранится только в памяти страницы (`authStore`, никогда в `localStorage`) и передаётся в `Authorization: Bearer`.
  - После перезагрузки сессия восстанавливается через `/api/v1/me` и `HttpOnly; SameSite=Lax` cookies (`cn_access_token`, `cn_refresh_token`).
  - При ответе `401` выполняется единый single-flight `POST /api/v1/auth/refresh` для всех параллельных запросов; при отказе сессия очищается.
  - Запросы открытого кабинета передают заголовок `X-Expected-User-Id`: если cookie в браузере переключилась на другой аккаунт, API отклоняет запрос до выполнения мутации, а вкладка завершает локальную сессию.

---

## Реализованные модули и UI-система

- **UI-слой (`src/ui` и `src/theme`):** `AppLayout`, `Card`, `Button`, `Input`, `Dialog`, `SegmentedTabs`, `EmptyState`, `ErrorState`, `Skeleton`, `ThemeProvider` (`light / dark / system`, инициализация без мерцания FOUC до старта React), `ToastProvider` (`useToast`). Эмодзи в коде запрещены — используются иконки `lucide-react`.
- **Публичный контур и общие экраны:** `LandingPage` (`/`), `AuthFlow`, `OnboardingPage`, `ProfileSetupPage`, `NotificationsPage`, `SettingsPage`.
- **Кабинет организации (`/org/*`, все 5 подролей RBAC):** `OrgDashboardPage`, `OrgStaffPage` + `OrgInvitationPage`, `OrgCoursesPage` + выделенные страницы редактора профпроб и уроков (`/org/courses/new`, `/org/courses/:courseId/edit`, `/org/courses/:courseId/lessons/:lessonId` — `OrgTrialEditor`, `OrgTrialLessons`, `LessonAssignmentEditor`, `LessonContentEditor`, `LessonMediaEditor`), `OrgReviewsPage` + `OrgReviewDetailPage`, `OrgGroupsStudentsPage`, `OrgAdmissionsPage` + `OrgApplicationsQueue`, `OrgAnalyticsPage`.
- **Кабинет родителя (`/parent/*`):** `ParentLayout`, `ChildSwitcherBar`, `LinkChildModal`, `ParentDashboardPage`, `ParentProgressPage`, `ParentReportsPage` (`/parent/reports`), `ParentConsentsPage` (`/parent/consents`), `ParentMorePage`.
- **Консоль оператора платформы (`/admin/*`):** `AdminLayout` (с 30-минутным таймером сессии), `AdminOverviewPage` (`/admin/overview`), `AdminOrgsUsersPage` + `AdminUsersTab` (`/admin/organizations`); разделы `/admin/content`, `/admin/ai` и `/admin/audit` добавляются в PR #18 (Подгруппа 3.4).
