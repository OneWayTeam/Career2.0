# Web Architecture — Career Navigator 2.0 (`apps/web`)

> **Актуальный статус:** Веб-приложение `apps/web` **реализовано и работает в монорепозитории** на базе **Vite 6 + React 19 + React Router 7 + TanStack Query 5 + Zustand** поверх общего REST API `/api/v1` и 5 общих пакетов `@career-nav/*`.  
> *Историческая заметка:* ранняя проектная спецификация предусматривала Next.js App Router; при переходе к разработке выбран лёгкий и быстрый стек Vite + React Router 7 с прямым потреблением workspace-пакетов без дублирования серверного слоя.

---

## 1. Назначение и технологический стек `apps/web`

Веб-клиент покрывает публичный лендинг ГУАП, авторизацию всех ролей (включая 2FA оператора и принятие приглашений в организацию) и десктопные/адаптивные рабочие кабинеты:

| Слой | Технология | Назначение |
| --- | --- | --- |
| **Сборка и рантайм** | **Vite 6.2** + **React 19.3** + **TypeScript 5.7 (`strict: true`)** | Мгновенный HMR, прямая компиляция `@career-nav/*`, production-бандл с code splitting |
| **Маршрутизация** | **React Router DOM v7** (`BrowserRouter`, `Routes`, `RoleGuard`) | Декларативная изоляция публичной зоны, авторизации и 4 ролевых кабинетов |
| **Стили и дизайн-токены** | CSS Custom Properties из `@career-nav/design-tokens` + Zero-FOUC скрипт темы в HTML | 100% паритет палитры Light/Dark, типографики `Manrope` + `Inter` и 4px-сетки с Mobile |
| **Серверное состояние** | **TanStack Query v5** (`@tanstack/react-query`) | Кэширование, инвалидация мутаций, фоновое обновление списков и карточек |
| **Клиентское состояние** | **Zustand v5** (`authStore`, `appStore`) | Сессия пользователя в памяти, активная подроль организации, выбранный ребёнок, счётчик уведомлений, офлайн-статус |
| **Формы и валидация** | **React Hook Form + Zod** (`@hookform/resolvers`, `@career-nav/shared-validation`) | Переиспользование схем валидации и сообщений об ошибках с API и Mobile |
| **Иконки и анимация** | **lucide-react** + **GSAP** (лендинг) | Строгий запрет эмодзи (контролируется `npm run lint:emoji --workspace=@career-nav/web`) |
| **Тестирование** | **Vitest 3 + React Testing Library** + **Playwright 1.51 (Chromium)** | Компонентные, интеграционные и сквозные браузерные тесты в CI |

---

## 2. Структура модулей `apps/web/src/`

```text
apps/web/src/
├── main.tsx                       # Точка входа: QueryClientProvider, ThemeProvider, ToastProvider, AppRouter
├── App.tsx                        # Корневой рендер публичного лендинга (LandingPage)
├── config/                        # Типизированная конфигурация окружения (VITE_DATA_SOURCE, VITE_API_URL)
├── api/                           # Единый HTTP-клиент (credentials: 'include', Bearer, single-flight 401 refresh, X-Expected-User-Id)
├── store/                         # authStore.ts, appStore.ts, SessionEffects.tsx
├── theme/                         # ThemeProvider.tsx (light | dark | system, localStorage + prefers-color-scheme)
├── ui/                            # Базовые примитивы дизайн-системы: AppLayout, Card, Dialog, SegmentedTabs,
│                                  # controls (Button, Input, Select), display (EmptyState, ErrorState, Skeleton),
│                                  # brand, ToastProvider
├── router/                        # AppRouter.tsx, RoleGuard, roles.ts, AuthPages.tsx, OrgLayout.tsx и экраны организации:
│                                  # OrgDashboardPage, OrgStaffPage, OrgInvitationPage, OrgCoursesPage,
│                                  # OrgTrialEditor, OrgTrialLessons, LessonContentEditor, LessonMediaEditor,
│                                  # LessonAssignmentEditor, OrgReviewsPage, OrgReviewDetailPage,
│                                  # OrgGroupsStudentsPage, OrgAdmissionsPage, OrgApplicationsQueue, OrgAnalyticsPage
└── features/
    ├── landing/                   # LandingPage, LandingSiteHeader, FloatingAuthButton
    ├── auth/                      # AuthShell, WelcomePage, LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage
    ├── onboarding/                # OnboardingPage, ProfileSetupPage, OnboardingPreviewCard
    ├── parent/                    # ParentLayout, ChildSwitcherBar, LinkChildModal, ParentDashboardPage,
    │                              # ParentProgressPage, ParentMorePage, ParentVisuals
    ├── notifications/             # NotificationsPage (фильтрация, прочтение, массовое прочтение)
    └── settings/                  # SettingsPage (профиль, тема, настройки уведомлений, выход со всех устройств)
```

---

## 3. Структура маршрутов и ролевых оболочек (`AppRouter.tsx`)

| Зона | Маршруты | Оболочка и доступ |
| --- | --- | --- |
| **Публичная** | `/` | `LandingPage` без авторизации (сессия проверяется только при переходе в кабинет) |
| **Аутентификация** | `/login`, `/login?dev=1`, `/register`, `/forgot-password`, `/reset-password`, `/operator/login`, `/org-invitation` | `AuthShell`; авторизованный пользователь редиректится в свой `homeFor(role)` или на `/student/onboarding` |
| **Школьник / Студент** | `/student`, `/student/onboarding`, `/student/profile-setup`, `/student/notifications`, `/student/settings` | `RoleGuard('STUDENT')` + `AppLayout` (дополнительные разделы траектории, диагностики, профпроб, специальностей и «Нави» подключаются на следующих этапах) |
| **Родитель** | `/parent`, `/parent/overview`, `/parent/progress`, `/parent/consents`, `/parent/reports`, `/parent/more`, `/parent/notifications`, `/parent/settings` | `RoleGuard('PARENT')` + `ParentLayout` с `ChildSwitcherBar`, `LinkChildModal`, сводными отчётами (`ParentReportsPage`) и реестром согласий (`ParentConsentsPage`) |
| **Организация (5 подролей)** | `/org`, `/org/team`, `/org/courses`, `/org/courses/new`, `/org/courses/:courseId/edit`, `/org/courses/:courseId/lessons/:lessonId`, `/org/reviews`, `/org/reviews/:id`, `/org/groups`, `/org/admissions`, `/org/analytics` (`/org/reports`), `/org/profile` (`/org/settings`), `/org/notifications` | `RoleGuard('ORGANIZATION')` + `OrgLayout` с динамическим меню из `getVisibleWebNav('ORGANIZATION', activeOrgSubRole)`, выделенным постраничным редактором профпроб/уроков и проверкой верификации организации (`APPROVED` / `PENDING`) |
| **Оператор платформы** | `/admin`, `/admin/overview`, `/admin/organizations`, `/admin/notifications`, `/admin/settings` *(разделы `/admin/content`, `/admin/ai`, `/admin/audit` — в PR #18, Подгруппа 3.4)* | `RoleGuard('PLATFORM_ADMIN')` + `AdminLayout` с 30-минутным таймером, вход строго через `/operator/login` с 2FA (TOTP) |

---

## 4. Аутентификация, RBAC и защита сессий

1. **Гибридная схема `HttpOnly` Cookie + Bearer в памяти:**
   - Бэкенд выставляет `HttpOnly; SameSite=Lax` cookies (`cn_access_token`, `cn_refresh_token`, с `Secure` в production) при входе и обновлении токенов, а веб-клиент хранит `accessToken` только в памяти (`authStore`) и отправляет `credentials: 'include'`.
   - При перезагрузке страницы `AppRouter` вызывает `authStore.restore()`, восстанавливая контекст через `GET /api/v1/me`.
2. **Single-flight `401 -> refresh -> retry`:**
   - Параллельные запросы, получившие `401`, ожидают один общий вызов `POST /api/v1/auth/refresh`, после чего повторяются с сохранённым `Idempotency-Key` / `X-Correlation-Id`.
3. **Защита от переключения аккаунта в другой вкладке (`X-Expected-User-Id`):**
   - Авторизованные запросы кабинета передают `X-Expected-User-Id`; если `HttpOnly` cookie принадлежит другому пользователю, бэкенд отклоняет запрос до выполнения операции, а вкладка очищает локальную сессию.
4. **Единые RBAC-правила из `@career-nav/domain`:**
   - `RoleGuard` проверяет `canAccessRoute(role, activeOrgSubRole, pathname)`. При недостатке прав отображается `AccessRestricted` без утечки данных раздела.
   - Для сотрудников организаций с неподтверждённым статусом (`PENDING`) вместо рабочих экранов выводится экран ожидания верификации `PendingVerification`.
5. **Операторская безопасность (`PLATFORM_ADMIN`):**
   - Вход выполняется через `/operator/login` с обязательным 6-значным TOTP-кодом (`POST /api/v1/auth/operator/login`), сессия ограничена 30-минутным окном активности и продлевается через `POST /api/v1/auth/operator/extend-session`.

---

## 5. Адаптивность, темизация и контроль качества

- **Breakpoints:** мобильная вёрстка (`< 768px` — drawer/stacked cards), планшет (`768px–1023px`), десктоп (`>= 1024px` — фиксированный левый сайдбар и широкие рабочие панели, включая split-view проверки работ и конструктора курсов).
- **Zero-FOUC темизация:** скрипт в `index.html` выставляет `data-theme` на `<html>` до инициализации React на основе `localStorage` и `prefers-color-scheme`; `ThemeProvider` синхронизирует изменения без мерцания.
- **Проверка качества в CI:**
  - `npm run typecheck` (`tsc --noEmit`)
  - `npm run lint` (ESLint v9 + `lint:emoji` для `apps/web/src`)
  - `npm run web:test` (Vitest + RTL)
  - `npm run web:e2e` (Playwright Chromium)
  - `npm run web:build` (production-сборка Vite)
