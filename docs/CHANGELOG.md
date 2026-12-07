# Changelog — Career Navigator 2.0 (Карьерный навигатор ГУАП)

Структурированный журнал инженерных изменений репозитория (`main` / `develop`). Каждая запись фиксирует дату, краткое резюме этапа, затронутые модули и выполненные проверки качества.

---

## [Phase 7 — Web Application (Groups 1–4), Organization & Parent Workspaces, CI PostgreSQL] — 2026-12-07

### 7.4 Богатый идемпотентный Demo Seed (4.2.1) и актуализация документации (4.4.1)
- **Ветки / Задачи:** `feat/seed-rich-demo-data` (Задача `4.2.1`), `docs/update-project-documentation` (Задача `4.4.1`).
- **Резюме:**
  - Расширен идемпотентный сид (`apps/api/prisma/seed.ts`, `seed-showcase.ts`): добавлены 8 дополнительных школьников СПО с диагностикой и сертификатами, задание с рубрикой для очной профпробы киберполигона, 12 практических работ во всех статусах (`/org/reviews`: `APPEALED`, `MANUAL_PENDING`, `SUBMITTED`, `AI_SCORED`, `REVISION_REQUIRED`, `ACCEPTED`), 8 заявок абитуриентов во всех статусах (`PENDING`, `IN_REVIEW`, `RECOMMENDED`, `REJECTED`, `CONFIRMED`, с сохранением чистоты `student@guap-demo.ru` для CI-интеграции) и 4 учебные группы с заметками куратора.
  - Актуализированы корневой `README.md`, `apps/web/README.md`, `docs/WEB_ARCHITECTURE.md`, `docs/NAVIGATION_MAP.md`, `docs/SCREEN_IMPLEMENTATION_MATRIX.md`, `docs/API_CONTRACTS.md`, `docs/backend/API_REFERENCE.md`, `docs/TESTING_REPORT.md` и `docs/CHANGELOG.md` под реальный стек Vite + React 19, актуальные маршруты, демо-аккаунты и CI-конвейер.

### 7.3 Кабинет родителя (3.1–3.2), Консоль оператора (3.3) и выделенный редактор профпроб (4.1.1)
- **Резюме:**
  - **3.1–3.2 (Кабинет родителя, PR #9 и PR #12):** `ParentLayout`, `ChildSwitcherBar`, `LinkChildModal`, `ParentDashboardPage`, `ParentProgressPage`, `ParentReportsPage` (сводный отчёт + печать A4), `ParentConsentsPage` (подписание/отзыв, контроль актуальной редакции), эндпоинты `POST /parent/children/link`, `PATCH /parent/active-child`, `GET /parent/children/:id/report`, `POST /parent/consents/:id/withdraw`.
  - **3.3 (Консоль оператора платформы, PR #13):** `AdminLayout` с 30-минутным таймером сессии, `AdminOverviewPage`, `AdminOrgsUsersPage` + `AdminUsersTab`, эндпоинты `GET /admin/dashboard`, `POST /admin/organizations/:id/approve|reject`, `GET/PATCH /admin/users`, мгновенный отзыв JWT-сессий в `JwtAuthGuard` с поддержкой безопасной ротации (`ROTATED`).
  - **4.1.1 (Выделенные страницы редактора профпроб и уроков, PR #14):** маршруты `/org/courses/new`, `/org/courses/:courseId/edit`, `/org/courses/:courseId/lessons/:lessonId`, защита от потери несохранённых правок (`useEditorNavigationGuard`), обновлённый `e2e/session.spec.ts`.
  - **3.4 (PR #18):** редактор банка диагностики, версии документов (`/admin/legal-versions`), AI-монитор (`/admin/ai/monitor`) и журнал аудита.

### 7.2 Веб-кабинет образовательной организации для всех 5 подролей RBAC (Группа 2: 2.1–2.4)
- **Резюме:**
  - **2.1 (Дашборд, команда и приглашения):** `OrgLayout`, `OrgDashboardPage`, `OrgStaffPage`, `OrgInvitationPage`, эндпоинты `GET /org/:orgId/dashboard`, `PATCH /org/:orgId/me/active-role`, `POST /org/invites/preview`, `POST /org/invites/accept`.
  - **2.2 (Конструктор профпроб методиста):** `OrgCoursesPage`, `OrgTrialEditor`, `OrgTrialLessons`, `LessonContentEditor`, `LessonMediaEditor`, `LessonAssignmentEditor`, `POST /org/:orgId/courses/:id/unpublish`.
  - **2.3 (Проверка работ и учебные группы куратора):** `OrgReviewsPage`, `OrgReviewDetailPage`, `OrgGroupsStudentsPage`, эндпоинты `GET /org/:orgId/reviews` (приоритет апелляций и статистика за день) и `PATCH /org/:orgId/students/:studentId/notes`.
  - **2.4 (Приёмная комиссия, квоты СПО и аналитика + CI PostgreSQL):** миграция статусов заявок (`IN_REVIEW`, `RECOMMENDED`), `OrgAdmissionsPage`, `OrgApplicationsQueue`, `OrgAnalyticsPage`, эндпоинты `GET/PATCH /org/:orgId/applications`, `PATCH /org/:orgId/specialties/:specialtyId/admission`, `GET /org/:orgId/analytics`, интеграционный тест `org-admissions.integration.spec.ts` против реального PostgreSQL 16 и двойной `db:seed` в `.github/workflows/ci.yml`.

### 7.1 Инициализация веб-приложения `apps/web` (Vite 6 + React 19 + React Router 7)
- **Резюме:** Развёрнуто веб-приложение `apps/web` поверх общих пакетов `@career-nav/*`: публичный лендинг (`LandingPage`), авторизация и восстановление пароля (`/login`, `/login?dev=1`, `/register`, `/forgot-password`, `/reset-password`, `/operator/login`), онбординг школьника, центр уведомлений, настройки темы (`Light / Dark / System`, Zero-FOUC), `HttpOnly` cookies + `X-Expected-User-Id` + single-flight `401 -> refresh`, UI-примитивы (`src/ui`), Vitest + Playwright E2E и правило `lint:emoji`.

---

## [Phase 6 — Backend Modular Monolith, PostgreSQL 16, AI Infrastructure & Technical Report] — 2026-12-04

### 6.11 Итоговый технический отчёт (DOCX + Markdown + ER-диаграмма), обновление README и CHANGELOG
- **Commit:** *(текущий коммит — `docs(report): generate backend technical report docx and update changelog`)*
- **Резюме:** Сгенерирована высокоразрешающая ER-диаграмма базы данных (`docs/reports/er_diagram.png`, 65 таблиц, 40 ENUM, 11 предметных доменов A–K), подготовлен итоговый технический отчёт для защиты проекта в форматах Markdown (`docs/reports/Career_Navigator_2_Backend_Report.md`) и Microsoft Word (`docs/reports/Career_Navigator_2_Backend_Report.docx`, титульный лист, автооглавление TOC, 7 таблиц с повторяющимися шапками, встроенная ER-диаграмма, нумерация страниц), обновлены `README.md` (Full-Stack Monorepo, Docker Compose, `db:*`, Swagger `/api/docs`, ссылки на отчёт) и `docs/CHANGELOG.md`.
- **Затронутые модули / файлы:**
  - `docs/reports/er_diagram.png`
  - `docs/reports/Career_Navigator_2_Backend_Report.md`
  - `docs/reports/Career_Navigator_2_Backend_Report.docx`
  - `docs/CHANGELOG.md`
  - `README.md`
- **Проверки:** Программная верификация `.docx` (`python-docx`: 97 параграфов, 7 таблиц, 65 строк таблиц БД, 135 строк REST API, 1 встроенное изображение ER-диаграммы, 0 плейсхолдеров), `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm run test`.

---

### 6.10 Полный комплект инженерной документации серверной части (`docs/backend/`)
- **Commit:** `96cda4c` (`docs(backend): add complete backend, database, api, ai, and security documentation`)
- **Резюме:** Подготовлены 14 документов серверной документации в `docs/backend/`: индекс `README.md`, справочник всех 65 таблиц и 40 ENUM (`DATABASE_TABLES.md`), матрица 90 внешних ключей и Mermaid ER (`DATABASE_RELATIONS.md`), полный реестр REST API (`API_REFERENCE.md`), документация ИИ и промптов (`AI_MODULE.md`, `AI_PROMPTS.md`), интеграции/очереди/хранилище (`INTEGRATIONS.md`, `QUEUES_AND_WORKERS.md`, `STORAGE.md`), безопасность персональных данных и OWASP (`SECURITY.md`), тестирование (`TESTING.md`), развёртывание и окружение (`DEPLOYMENT.md`, `ENVIRONMENT.md`) и интеграция мобильного клиента (`FRONTEND_INTEGRATION.md`).
- **Затронутые модули / файлы:**
  - `docs/backend/{README,DATABASE_TABLES,DATABASE_RELATIONS,API_REFERENCE,AI_MODULE,AI_PROMPTS,INTEGRATIONS,QUEUES_AND_WORKERS,STORAGE,SECURITY,TESTING,DEPLOYMENT,ENVIRONMENT,FRONTEND_INTEGRATION}.md`

---

### 6.9 Security & HTTP E2E тестирование серверного API
- **Commit:** `1ed9b0d` (`test(api): add security and e2e test coverage for nestjs api`)
- **Резюме:** Реализованы детерминированный in-memory Prisma-харнесс (`apps/api/test/helpers/in-memory-prisma.ts`), набор безопасности `security.e2e-spec.ts` (10 тестов, покрывающих все 9 кейсов Section 13: IDOR между студентами, `ParentChildGuard`, кросс-тенантная изоляция `OrgMembershipGuard`, `RolesGuard`, изоляция подролей `CURATOR`/`TEACHER_REVIEWER`, `EnrollmentGateGuard` 403/200, IDOR приватных файлов `FileAsset`, `Idempotency-Key` и антидублирование XP) и набор сквозных сценариев `flows.e2e-spec.ts` (5 тестов: health, OpenAPI, ротация Refresh-токенов + reuse detection, подтверждение зачисления -> разблокировка вакансий, AI prompt-injection блок + структурированные action cards).
- **Затронутые модули / файлы:**
  - `apps/api/test/{helpers/in-memory-prisma.ts,security.e2e-spec.ts,flows.e2e-spec.ts}`

---

### 6.8 Сборка NestJS AppModule со Swagger/OpenAPI и подключение мобильного HTTP-клиента
- **Commit:** `b028700` (`feat(integration): wire nestjs app with swagger and connect mobile http api client`)
- **Резюме:** Подключены все 19 модулей в `AppModule`, настроены Swagger UI (`/api/docs`, `/api/docs-json`), `Helmet`, `CORS`, глобальный `ValidationPipe`, `CorrelationIdInterceptor`, `TransformResponseInterceptor` и `GlobalExceptionFilter`; в `apps/mobile` реализован `HttpApiClient` с single-flight обновлением 401 токена, очередью офлайн-запросов и 10 HTTP-репозиториями.
- **Затронутые модули / файлы:**
  - `apps/api/src/{app.module.ts,main.ts}`
  - `apps/mobile/src/services/http/*`, `apps/mobile/src/services/api.ts`

---

### 6.7 Доменные модули REST API (студент, родитель, диагностика, поступление, обучение, организации)
- **Commit:** `8888170` (`feat(api): implement student, parent, diagnostics, admission, learning, and org modules`)
- **Резюме:** Реализованы доменные модули NestJS: `student`, `parent`, `diagnostics` (104 вопроса + расчёт по матрице весов), `specialties`, `admission` (калькулятор 9/11 + подтверждение `ENROLLED`), `roadmap`, `gamification`, `learning` (профпробы, курсы, уроки, задания, рубрики, проверки, сертификаты), `organizations` (5 подролей RBAC, учебные группы, заметки куратора), `labor-market` и `career` (с `EnrollmentGateGuard`).
- **Затронутые модули / файлы:**
  - `apps/api/src/modules/{student,parent,diagnostics,specialties,admission,roadmap,gamification,learning,organizations,labor-market,career}/*`

---

### 6.6 Инфраструктурные интеграции: Redis, BullMQ, MinIO S3, hh.ru и уведомления
- **Commit:** `ea53446` (`feat(integrations): implement redis cache, bullmq queues, minio storage, hh.ru, and notifications`)
- **Резюме:** Внедрены кэширование `ioredis`, очереди и воркеры `BullMQ`, приватное S3-хранилище MinIO с presigned URLs и контролем владельца (`file_assets`), интеграция с API `hh.ru` и мультиканальные уведомления (in-app, push, email, Telegram).
- **Затронутые модули / файлы:**
  - `apps/api/src/{cache,queue,storage,integrations/hh,integrations/notifications,modules/notifications}/*`

---

### 6.5 Модуль искусственного интеллекта «Нави» и рубричное ИИ-оценивание
- **Commit:** `7d6ef76` (`feat(ai): add multi-provider llm adapters, navigator, tools, safety, and grading pipeline`)
- **Резюме:** Реализованы мульти-провайдерные адаптеры (`OpenAiAdapter`, `GeminiAdapter`, `GigaChatAdapter`, `FallbackMockAdapter`), `StudentContextBuilder` с PII-редакцией, управляемая память (`ai_user_memory`), версионируемые промпты (`ai_prompt_templates`), 8 инструментов с allowlist маршрутов, конвейер рубричной проверки (`AiGradingService`) и защита от prompt-injection / защита несовершеннолетних (`AiSafetyService`).
- **Затронутые модули / файлы:**
  - `apps/api/src/integrations/llm/*`, `apps/api/src/modules/ai/*`

---

### 6.4 Аутентификация, guards RBAC/ABAC, юридический контур и согласия, аудит и администрирование
- **Commit:** `883cf02` (`feat(auth): implement common guards, auth with refresh rotation, users, legal, audit, and admin`)
- **Резюме:** Реализованы глобальные `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`, `ParentChildGuard`, хэширование `scrypt`, JWT Access/Refresh rotation + reuse detection, TOTP 2FA (AES-256-GCM), модули `users`, `legal`, `audit` и `admin`.
- **Затронутые модули / файлы:**
  - `apps/api/src/common/*`, `apps/api/src/modules/{auth,users,legal,audit,admin}/*`

---

### 6.3 Схема PostgreSQL 16 (Prisma), начальная миграция и идемпотентный seed на 104 вопроса
- **Commit:** `3fd061f` (`feat(database): implement postgres prisma schema, initial migration, and idempotent seed`)
- **Резюме:** Создана полная схема `apps/api/prisma/schema.prisma` (65 таблиц, 40 ENUM, 90 FK), сгенерирована начальная SQL-миграция PostgreSQL 16 и реализован идемпотентный seed (`seed.ts`, `seed-data.ts`) с банком из 104 вопросов диагностики, специальностями ГУАП и демо-пользователями всех ролей.
- **Затронутые модули / файлы:**
  - `apps/api/prisma/{schema.prisma,seed.ts,seed-data.ts,migrations/*}`

---

### 6.2 Инициализация воркспейса `@career-nav/api` и Docker Compose инфраструктуры
- **Commit:** `58634e2` (`chore(api): initialize nestjs backend workspace and docker compose infrastructure`)
- **Резюме:** Создан воркспейс `apps/api` (NestJS 11 + TypeScript strict), `apps/api/Dockerfile` (таргеты `api` и `worker`), корневой `docker-compose.yml` (6 сервисов: `postgres`, `redis`, `minio`, `minio-init`, `api`, `worker`), health-пробы и Zod-валидация ENV.
- **Затронутые модули / файлы:**
  - `docker-compose.yml`, `.env.example`, `apps/api/{Dockerfile,package.json,tsconfig.json,src/health/*,src/config/*}`

---

### 6.1 Архитектура серверной части, ER-модель PostgreSQL и backend ADR
- **Commit:** `cd6de11` (`docs(backend): add backend architecture, postgres er design, and ADRs`)
- **Резюме:** Зафиксированы архитектурные решения серверного модульного монолита, схема 11 предметных доменов PostgreSQL 16 и записи `ADR-B01..B05`.
- **Затронутые модули / файлы:**
  - `docs/backend/*`

---

## [Phase 5 — Multi-Role Integration, QA Audit & Release Readiness] — 2026-12-04

### 5.2 Независимый QA-аудит, Anti-Slop верификация и финальная синхронизация документации
- **Commit:** `c813260` (`docs: update implementation matrix, testing report, and changelog for release`)
- **Резюме:** Выполнен полный независимый QA-аудит приложения на коммите `7120ec4` (`npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test` — 10/10 наборов, 82/82 тестов, а также программный скан 170 файлов на Anti-Slop и утечки секретов — `0` нарушений). Оформлен итоговый отчёт `docs/TESTING_REPORT.md`, синхронизированы `docs/SCREEN_IMPLEMENTATION_MATRIX.md` и `docs/FIGMA_SCREEN_INVENTORY.md` (`131` мобильный узел переведён в `Tested`), обновлены корневой `README.md`, индекс `docs/README.md` и архитектурные заметки по `npm workspaces`.
- **Затронутые модули / файлы:**
  - `README.md`
  - `docs/TESTING_REPORT.md`
  - `docs/SCREEN_IMPLEMENTATION_MATRIX.md`
  - `docs/FIGMA_SCREEN_INVENTORY.md`
  - `docs/CHANGELOG.md`
  - `docs/README.md`
  - `docs/ARCHITECTURE.md`
  - `docs/DECISIONS/ADR-001-architecture.md`
- **Проверки:** `npm run format:check` (`0` расхождений), `npm run typecheck` (`6/6` воркспейсов, `0` ошибок), `npm run lint` (`0` ошибок), `npm run test` (`10/10` suites, `82/82` tests PASS).

---

### 5.1 Сборка многоролевой навигации, шрифтов, ErrorBoundary и корневого `<App />`
- **Commit:** `7120ec4` (`feat(mobile): wire multi-role navigation, fonts, error boundary, and app root`)
- **Резюме:** Реализованы ролевые навигаторы `React Navigation v7` (`AuthNavigator`, 5-вкладочный `StudentNavigator`, 4-вкладочный `ParentNavigator`, RBAC-адаптивный `OrgNavigator` для 5 подролей `OrgSubRole`, 5-вкладочный `AdminNavigator` и `RootNavigator` с синхронизацией тем Light/Dark, deep links `careernav://` и сохранением навигационного состояния). Подключены шрифты `Manrope` / `Inter` (`expo-font`), глобальный `ErrorBoundary` и сквозные интеграционные тесты переходов между ролями и темами.
- **Затронутые модули / файлы:**
  - `apps/mobile/App.tsx`
  - `apps/mobile/src/app/ErrorBoundary.tsx` (заменил временный `BootstrapScreen.tsx`)
  - `apps/mobile/src/navigation/{RootNavigator,AuthNavigator,StudentNavigator,ParentNavigator,OrgNavigator,AdminNavigator,tabBarOptions,linking,types,index}.ts(x)`
  - `apps/mobile/src/features/career/navigationHelpers.ts`
  - `apps/mobile/jest.setup.ts`
  - `apps/mobile/__tests__/App.test.tsx`, `apps/mobile/__tests__/integration-flows.test.tsx`
- **Проверки:** `npm run typecheck` (`0` ошибок), `npm run lint` (`0` ошибок), `npm run format:check` (PASS), `npm run test` (`10/10` suites, `82/82` tests PASS в Light и Dark).

---

## [Phase 4 — Multi-Role Feature Screens Implementation] — 2026-12-04

### 4.5 Экраны учебной организации (5 подролей RBAC) и оператора платформы
- **Commit:** `e74f818` (`feat(mobile): implement organization rbac and platform admin screens`)
- **Резюме:** Реализованы 7 RBAC-экранов роли `ORGANIZATION` с изоляцией прав по 5 подролям (`ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER`) и шторками фильтров/редакторов, а также 5 экранов роли `PLATFORM_ADMIN` (обзор KPI, верификация организаций, банк диагностики/юр. документы/согласия, AI-мониторинг «Нави», журнал аудита).
- **Затронутые модули / файлы:**
  - `apps/mobile/src/features/organization/{OrgDashboardScreen,OrgStaffScreen,OrgCoursesScreen,OrgReviewsScreen,OrgReviewDetailScreen,OrgGroupsStudentsScreen,OrgAdmissionsScreen,support,index}.ts(x)`
  - `apps/mobile/src/features/admin/{AdminOverviewScreen,AdminOrgsUsersScreen,AdminContentDiagnosticsScreen,AdminAiMonitorScreen,AdminAuditLogScreen,support,index}.ts(x)`
  - `apps/mobile/__tests__/org-admin.test.tsx`
- **Проверки:** Тесты Light/Dark паритета всех 12 экранов, строгих RBAC-гейтов (`hasPermission`), проверки работ по рубрике и фильтрации журнала аудита (`org-admin.test.tsx` — PASS).

---

### 4.4 Специальности ГУАП, калькулятор поступления, карьерная аналитика и ИИ «Нави»
- **Commit:** `21887d6` (`feat(mobile): implement career analytics, admission calculator, and ai assistant`)
- **Резюме:** Реализованы 8 экранов карьерного и абитуриентского контура (`SpecialtiesListScreen`, `SpecialtyDetailScreen`, `SpecialtyMatchingScreen`, `AdmissionCalculatorScreen` с зонами `High`/`Borderline`/`Below`, `AdmissionAnalyticsScreen`, `CareerAnalyticsScreen`, `VacanciesListScreen` с гейтом поступления, `VacancyDetailScreen`) и экран диалога с ИИ-ассистентом «Нави» (`AiAssistantScreen`).
- **Затронутые модули / файлы:**
  - `apps/mobile/src/features/career/*`
  - `apps/mobile/src/features/assistant/{AiAssistantScreen,index}.ts(x)`
  - `apps/mobile/__tests__/career-ai.test.tsx`
- **Проверки:** Компонентные и сценарные тесты в Light/Dark: пересчёт калькулятора ЕГЭ + ИД, фильтрация и `EmptyState`, диалог и сброс истории «Нави» (`career-ai.test.tsx` — PASS).

---

### 4.3 Мобильный контур роли Родитель (`PARENT`)
- **Commit:** `4ac1b6a` (`feat(mobile): implement parent experience screens`)
- **Резюме:** Реализованы 5 экранов родителя (`ParentDashboardScreen` с привязкой ребёнка по коду `GUAP26`/`GUAP27` через `BottomSheet`, `ParentProgressScreen`, `ParentReportsScreen`, `ParentConsentsScreen` с подписанием и отзывом юридических согласий, `ParentMoreScreen`).
- **Затронутые модули / файлы:**
  - `apps/mobile/src/features/parent/{ParentDashboardScreen,ParentProgressScreen,ParentReportsScreen,ParentConsentsScreen,ParentMoreScreen,support,index}.ts(x)`
  - `apps/mobile/__tests__/parent.test.tsx`
- **Проверки:** Тесты рендера в Light и Dark, переключения детей, привязки по коду доступа и управления юридическими согласиями (`parent.test.tsx` — PASS).

---

### 4.2 Профориентационная диагностика, профпробы, курсы, уроки и задания
- **Commit:** `d23d92e` (`feat(mobile): implement diagnostics and education screens`)
- **Резюме:** Реализованы 4 экрана диагностики (`DiagnosticsHubScreen`, `DiagnosticRunnerScreen`, `DiagnosticResultsScreen`, `SkillsProfileScreen`) и 6 экранов образовательного контура (`TrialsListScreen`, `TrialDetailScreen`, `CoursesCatalogScreen`, `CourseDetailScreen`, `LessonScreen`, `AssignmentScreen`).
- **Затронутые модули / файлы:**
  - `apps/mobile/src/features/diagnostics/*`
  - `apps/mobile/src/features/education/*`
  - `apps/mobile/__tests__/edu-diagnostics.test.tsx`
- **Проверки:** Тесты Light/Dark паритета, полного прохождения диагностики, завершения урока с `Toast` и валидации/отправки задания (`edu-diagnostics.test.tsx` — PASS).

---

### 4.1 Авторизация, онбординг и ядро кабинета студента
- **Commit:** `0aca589` (`feat(mobile): implement auth and student core screens`)
- **Резюме:** Реализованы 8 экранов авторизации и онбординга (`SplashScreen`, `OnboardingScreen`, `WelcomeScreen`, `LoginScreen` с поддержкой 2FA оператора, `RegisterRoleScreen`, `RegisterFormScreen`, `ForgotPasswordScreen`, `ProfileSetupScreen`) и 7 базовых экранов студента (`StudentDashboardScreen`, `CareerRoadmapScreen`, `AchievementsScreen`, `ProfileScreen` с кодом родителя и Role Switcher, `NotificationsScreen`, `SettingsScreen`, `MoreScreen`).
- **Затронутые модули / файлы:**
  - `apps/mobile/src/features/auth/*`
  - `apps/mobile/src/features/student/*`
  - `apps/mobile/__tests__/auth-student.test.tsx`
- **Проверки:** Тесты всех 15 экранов в Light/Dark, Zod-валидации входа и регистрации родителя по коду `GUAP26`, переключения темы и этапов маршрута (`auth-student.test.tsx` — PASS).

---

## [Phase 3 — Mobile Infrastructure, Repositories & Design System UI Kit] — 2026-12-04

### 3.2 Слой stateful mock-репозиториев ГУАП, хранилища, Zustand-сторы, i18n и типы навигации
- **Commit:** `61de093` (`feat(mobile): add stateful mock repositories, stores, i18n, and navigation types`)
- **Резюме:** Создана реалистичная in-memory база ГУАП (`seedData.ts`) и 10 типизированных репозиториев (`auth`, `student`, `diagnostics`, `education`, `career`, `parent`, `organization`, `admin`, `aiAssistant`, `notifications`), обёртки `secureStorage` и `preferencesStorage`, сторы `authStore` и `appStore`, словарь локализации `ru`, строгие типы маршрутов и конфигурация `careernav://` с Zod-санитизацией параметров, а также PII-безопасный `logger`.
- **Затронутые модули / файлы:**
  - `apps/mobile/src/services/api.ts`, `apps/mobile/src/services/mock/*`
  - `apps/mobile/src/storage/{secureStorage,preferencesStorage}.ts`
  - `apps/mobile/src/store/{authStore,appStore,index}.ts`
  - `apps/mobile/src/localization/{ru,index}.ts`
  - `apps/mobile/src/navigation/{types,linking,index}.ts`
  - `apps/mobile/__tests__/repositories.test.ts`
- **Проверки:** 10 интеграционных тестов слоя репозиториев, RBAC/2FA, кодов родителя, санитизации deep links и редактирования секретов в логах (`repositories.test.ts` — PASS).

---

### 3.1 Движок темизации Light/Dark и библиотека компонентов `Navigator v02` UI Kit
- **Commit:** `c2a92e3` (`feat(mobile): implement theme engine and navigator v02 ui kit`)
- **Резюме:** Реализован `ThemeProvider` (`system` / `light` / `dark` с сохранением выбора и учётом `Reduce Motion`) и полный набор из 27 переиспользуемых компонентов `Navigator v02` (`Screen`, `AppHeader`, `Text`, `Button`, `IconButton`, `Input`, `SearchInput`, `Select`, `Checkbox`, `RadioGroup`, `Switch`, `SegmentedTabs`, `FilterChips`, `Card`, `ListItem`, `StatTile`, `Badge`, `Avatar`, `Divider`, `ProgressBar`, `ProgressRing`, `BarChart`, `RadarChart`, `StatePanel`, `BottomSheet`, `ModalDialog`, `Toast`).
- **Затронутые модули / файлы:**
  - `apps/mobile/src/theme/{ThemeProvider,useTheme,index}.ts(x)`
  - `apps/mobile/src/components/ui/*`
  - `apps/mobile/__tests__/ui-kit.test.tsx`
- **Проверки:** 16 компонентных тестов в светлой и тёмной темах (`ui-kit.test.tsx` — PASS), `tsc --noEmit`, `eslint`.

---

## [Phase 2 — Monorepo Scaffolding, Shared Packages & Expo Bootstrap] — 2026-12-04

### 2.2 Инициализация мобильного приложения Expo / React Native со строгим TS и Jest
- **Commit:** `fe0dca2` (`feat(mobile): initialize expo react-native app with strict ts and jest setup`)
- **Резюме:** Развёрнут проект `apps/mobile` (`Expo SDK 52`, `React Native 0.76`, `TypeScript strict`), настроены `metro.config.js` и `babel.config.js` для работы с монорепозиторием и алиасом `@/*`, сконфигурирована тестовая среда `jest-expo` + `@testing-library/react-native` и добавлены модульные тесты бизнес-правил `@career-nav/domain`.
- **Затронутые модули / файлы:**
  - `apps/mobile/{package.json,app.json,tsconfig.json,babel.config.js,metro.config.js,jest.config.js,jest.setup.ts,index.ts,App.tsx}`
  - `apps/mobile/__tests__/App.test.tsx`
  - `packages/domain/src/__tests__/domain.test.ts`
- **Проверки:** `npm run typecheck`, `npm run lint`, `npm run test` (`@career-nav/domain` + `@career-nav/mobile` — PASS).

---

### 2.1 Инициализация монорепозитория (`npm workspaces`) и 5 общих пакетов домена
- **Commit:** `c0b45e9` (`chore: initialize monorepo and shared domain packages`)
- **Резюме:** Настроен корневой монорепозиторий (`npm workspaces` из-за системного ограничения `Corepack EPERM` на Windows, единые `tsconfig.base.json`, `eslint.config.mjs`, `.prettierrc.json`) и реализованы 5 платформенно-независимых пакетов без заглушек: `@career-nav/design-tokens`, `@career-nav/shared-types`, `@career-nav/shared-validation`, `@career-nav/api-contracts` и `@career-nav/domain`.
- **Затронутые модули / файлы:**
  - `package.json`, `package-lock.json`, `tsconfig.base.json`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`
  - `apps/web/README.md`
  - `packages/design-tokens/*`, `packages/shared-types/*`, `packages/shared-validation/*`, `packages/api-contracts/*`, `packages/domain/*`
- **Проверки:** Сквозная проверка `npm run typecheck`, `npm run lint`, `npm run format:check` по всем воркспейсам.

---

## [Phase 1 — Architecture, Design System & Documentation Foundation] — 2026-12-04

### 1.6 Дизайн-система `Navigator v02`, матрица экранов, план спринтов и стандарты качества
- **Commit:** `2baa443` (`docs: add design system, implementation matrix, quality guides, and changelog`)
- **Резюме:** Оформлена полная спецификация дизайн-системы `Navigator v02` для Web и Mobile (триада ГУАП `#005AAA` / `#E72B70` / Dark Navy, таблицы семантических токенов Light & Dark с WCAG AA, переключение темы `system`/`light`/`dark`, типографика `Manrope` + `Inter`, сетка `4px`, каталог из 30 семейств UI-компонентов во всех состояниях), дорожная карта разработки `Sprint 0 – Sprint 8`, мастер-матрица всех мобильных экранов и флоу по 4 ролям и 5 подролям организации, а также руководства по тестированию, доступности, производительности, безопасности и корневой индекс `docs/README.md`.
- **Затронутые модули / файлы:**
  - `docs/README.md`, `docs/DESIGN_SYSTEM.md`, `docs/MOBILE_IMPLEMENTATION_PLAN.md`, `docs/SCREEN_IMPLEMENTATION_MATRIX.md`, `docs/TESTING_STRATEGY.md`, `docs/ACCESSIBILITY.md`, `docs/PERFORMANCE.md`, `docs/SECURITY.md`, `docs/CHANGELOG.md`
- **Проверки:** Сверка 100% ссылок между документами `docs/`, трассируемость всех 173 узлов Figma + 21 мобильного узла дополнительных страниц, согласованность имён пакетов `@career-nav/*` и контрактов навигации `React Navigation v7`.

---

### 1.5 Архитектура Web + Mobile монорепозитория, доменная модель, RBAC, контракты и ADR
- **Commit:** `a7380fb` (`docs: add web and mobile architecture, contracts, and ADRs`)
- **Резюме:** Спроектирована архитектура монорепозитория с 5 платформенно-независимыми пакетами (`@career-nav/design-tokens`, `@career-nav/shared-types`, `@career-nav/shared-validation`, `@career-nav/api-contracts`, `@career-nav/domain`), полная архитектура мобильного клиента (`React Native` + `Expo` + `React Navigation v7` + `TanStack Query v5` + `Zustand` + `React Hook Form` & `Zod`), архитектурный чертёж веб-платформы (`Next.js App Router`), полная доменная модель, матрица прав RBAC для 4 ролей и 5 подролей организации, деревья навигации и `careernav://` deep links, контракты REST/Mock-репозиториев и 5 архитектурных решений (`ADR-001..005`).
- **Затронутые модули / файлы:**
  - `docs/PROJECT_OVERVIEW.md`, `docs/ARCHITECTURE.md`, `docs/WEB_ARCHITECTURE.md`, `docs/MOBILE_ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/USER_ROLES.md`, `docs/NAVIGATION_MAP.md`, `docs/API_CONTRACTS.md`, `docs/DECISIONS/ADR-001..005`
- **Проверки:** Проверка ацикличности графа зависимостей пакетов (DAG), полноты сущностей домена, строгого разделения 5 подролей организации и соответствия деревьев навигации макетам Figma.

---

### 1.4 Полный аудит Figma MCP и инвентаризация всех 173 уникальных макетов
- **Commit:** `ebcdbc9` (`docs: complete figma inventory and design audit for all 173 nodes`)
- **Резюме:** Через подключённый сервер Figma MCP (`figma_figma`, файл `ohznKR2wwoJZMHWuNwy5tW`, 16 верхнеуровневых страниц) извлечены метаданные, переменные палитры, типографические стили и компонентные спецификации. Все **173 уникальных узла** из Master Prompt сопоставлены на 100% (`0` пропусков), выявлены и сгруппированы мульти-состояния экранов, а также задокументированы дополнительные мобильные страницы (`01 — Visual reset`, `04 — Public Website`, `07 — Parent`).
- **Затронутые модули / файлы:**
  - `docs/FIGMA_DESIGN_AUDIT.md`
  - `docs/FIGMA_SCREEN_INVENTORY.md`
- **Проверки:** Программная сверка `173 / 173` идентификаторов узлов по XML-метаданным Figma MCP (`get_metadata`, `get_variable_defs`, `get_design_context`).

---

### 1.3 Инженерный аудит окружения и свод правил Anti-Slop
- **Commit:** `d2b58e5` (`docs: add tooling audit and anti-slop rules`)
- **Резюме:** Выполнен аудит локального инструментария разработки (Node.js `v22.22.3`, npm `10.9.8`, Corepack `0.34.6`, Git `2.42.0`, JDK 21 в `JAVA_HOME` vs JDK 11 в `PATH`, Android SDK `36.1`, статус плагина Figma MCP и установленных навыков `unslop` / `find-skills`) и утверждён стандарт визуальной, архитектурной и продуктовой чистоты `ANTI_SLOP_RULES.md`.
- **Затронутые модули / файлы:**
  - `docs/ANTI_SLOP_RULES.md`
  - `docs/TOOLING_AUDIT.md`
- **Проверки:** Read-only верификация версий CLI-инструментов, SSH-доступа к GitHub и аутентификации Figma MCP (`whoami`).

---

### 1.2 Дедупликация и первичный реестр макетов Figma
- **Commit:** `a8a9402` (`docs: add deduplicated figma screen inventory skeleton`)
- **Резюме:** Проведена программная дедупликация всех 5 групп ссылок Figma из Master Prompt: зафиксировано расхождение формулировки («72 макета» в тексте против фактически переданных `72 + 2 + 37 + 15 + 47 = 173` уникальных узлов, `0` дубликатов) и создан единый реестр `FIGMA_SCREEN_INVENTORY.md`.
- **Затронутые модули / файлы:**
  - `docs/FIGMA_SCREEN_INVENTORY.md`
- **Проверки:** Программная проверка уникальности `Node ID` по всем 5 входным группам (`173 raw -> 173 unique`).

---

### 1.1 Инициализация репозитория, ветки `develop` и базовой конфигурации
- **Commit:** `d9feeff` (`chore: initialize repository config and documentation base`)
- **Базовый коммит `main`:** `99ace02` (`Initial commit` — лицензия `MIT`, OneWayTeam)
- **Резюме:** Подключён удалённый репозиторий `git@github.com:OneWayTeam/Career2.0.git`, проверена ветка `origin/main` (`99ace02`), от неё создана рабочая ветка `develop`, добавлены полный `.gitignore` (Node, pnpm, Expo, React Native, Android/iOS, `.env*`, keystores) и корневой обзорный `README.md`.
- **Затронутые модули / файлы:**
  - `.gitignore`
  - `README.md`
- **Проверки:** Проверка `git status`, корректности правил игнорирования секретов и конфигурации автора Git.
