# Navigation Map — Career Navigator 2.0 (Mobile & Web)

> **Мобильный движок:** **React Navigation v7** (см. [ADR-002-navigation.md](./DECISIONS/ADR-002-navigation.md)).  
> **Веб-движок (`apps/web`):** **React Router DOM v7** (`BrowserRouter`, `RoleGuard`, `canAccessRoute`, `getVisibleWebNav` из `@career-nav/domain`; см. [WEB_ARCHITECTURE.md](./WEB_ARCHITECTURE.md)).  
> **Соответствие макетам:** выровнено с [FIGMA_DESIGN_AUDIT.md](./FIGMA_DESIGN_AUDIT.md) и [FIGMA_SCREEN_INVENTORY.md](./FIGMA_SCREEN_INVENTORY.md).

---

## 1. Корневой роутер и Protected Route Guards

`RootNavigator` подписан на `useAuthStore` (`session`, `user`, `isHydrated`, `hasCompletedOnboarding`) и **декларативно монтирует только один активный граф** (`resolveRootBranch`: `Auth | Student | Parent | Organization | Admin`). Переход на экраны другой роли невозможен физически.

```mermaid
flowchart TD
    Root["RootNavigator"] -->|!isHydrated| Splash["SplashScreen"]
    Root -->|No session or !hasCompletedOnboarding| Auth["AuthNavigator (8 экранов)"]
    Root -->|role=STUDENT| Student["StudentNavigator (5 вкладок + LiquidGlassTabBar)"]
    Root -->|role=PARENT| Parent["ParentNavigator (4 вкладки)"]
    Root -->|role=ORGANIZATION| Org["OrgNavigator (3–4 вкладки по OrgSubRole)"]
    Root -->|role=PLATFORM_ADMIN| Admin["AdminNavigator (5 вкладок)"]
```

### Route Guards
1. **Auth Guard:** при `401 Unauthorized` `apiClient` выполняет single-flight `/auth/refresh`; при неуспехе — очистка `secureStorage`, уведомление `sessionExpiredHandler` и возврат в `AuthNavigator`.
2. **Operator 2FA & TTL Guard:** для `PLATFORM_ADMIN` вход через `LoginScreen` требует 2FA TOTP (`operatorLogin`), сессия хранит `idleTimeoutMinutes: 30`.
3. **Org Sub-Role Guard:** внутри `OrgNavigator` и экранов `organization/*` проверяются разрешения из `@career-nav/domain`; вкладка `OrgAnalyticsTab` скрывается при отсутствии `org:read_admissions`, а прямые экраны проверяют `can(...)` и показывают `OrgAccessDenied`.

---

## 2. Auth Stack (`AuthNavigator.tsx`, без нижней навигации)

Фактически зарегистрированные экраны (`8` экранов):
- `Splash` (`SplashScreen.tsx`)
- `Onboarding` (`OnboardingScreen.tsx` — свайпы/шаги знакомства и СПО Колледжа ГУАП)
- `Welcome` (`WelcomeScreen.tsx` — стартовый экран и быстрый демо-вход по ролям)
- `Login` (`LoginScreen.tsx` — вход и динамическое 2FA TOTP-поле при выборе `PLATFORM_ADMIN` или ошибке `MFA_REQUIRED`)
- `RegisterRole` (`RegisterRoleScreen.tsx`)
- `RegisterForm` (`RegisterFormScreen.tsx` — регистрация Ученика / Родителя по коду доступа / Организации)
- `ForgotPassword` (`ForgotPasswordScreen.tsx`)
- `ProfileSetup` (`ProfileSetupScreen.tsx` — первичный профиль, выбор класса/балла аттестата и интересов)

> *Примечание:* экраны `OperatorLogin`, `AccountCreated`, `VerifyEmail`, `ResetPasswordSent`, `GuestStart`, `LinkError`, `HelpAndDocs` объединены с перечисленными 8 экранами и не регистрируются отдельными маршрутами в `AuthNavigator`.

---

## 3. Student Navigation Tree (`StudentNavigator.tsx`, 5 вкладок + `LiquidGlassTabBar`)

Названия вкладок в интерфейсе заданы в `src/localization/ru.ts` (`ru.tabs.student`):

| Tab # | Route Key | Название (`ru.ts`) | Иконка (`lucide-react-native`) | Ключевые экраны во вложенном Stack |
| :---: | --- | --- | --- | --- |
| 1 | `RoadmapTab` | **Главная** | `Home` | `StudentDashboard` (`StudentDashboardScreen`), `Roadmap` (`CareerRoadmapScreen` — Duolingo S-curve), `Achievements`, `Notifications` |
| 2 | `TrialsTab` | **Обучение** | `BookOpen` | `Trials` (`TrialsListScreen`), `TrialDetail`, `CoursesCatalog`, `CourseDetail`, `Lesson`, `Assignment`, а также переключение через `HubSwitcher` в Диагностику (`Diagnostics`, `DiagnosticRunner`, `DiagnosticResults`, `SkillsProfile`) |
| 3 | `CatalogTab` | **Карьера** | `Briefcase` | `Specialties` (`SpecialtiesListScreen`), `SpecialtyDetail`, `SpecialtyMatching`, `AdmissionCalculator` (калькулятор аттестата СПО `3.00–5.00`), `AdmissionAnalytics`, `CareerAnalytics` |
| 4 | `AssistantTab` | **Нави** | `Compass` | `AiAssistant` (`AiAssistantScreen` + `naviLocalRouter.ts` с локальным роутингом и эскалацией к LLM на 3-м повторе) |
| 5 | `MoreTab` | **Сервисы** | `LayoutGrid` | `More` (`MoreScreen` — быстрый каталог сервисов), `Profile` (включая код привязки родителя и Demo Role Switcher), `Settings`, `Achievements`, `Notifications` + кросс-переходы в обучение и карьеру |

---

## 4. Parent Navigation Tree (`ParentNavigator.tsx`, 4 вкладки)

| Tab # | Route Key | Название (`ru.ts`) | Вложенный Stack |
| :---: | --- | --- | --- |
| 1 | `ParentHomeTab` | **Обзор** | `ParentDashboard` (+ привязка ребёнка в `BottomSheet`), `ParentReports`, `Notifications` |
| 2 | `ParentProgressTab` | **Прогресс** | `ParentProgress`, `ParentReports` |
| 3 | `ParentConsentsTab` | **Согласия** | `ParentConsents` (реестр, подписание и отзыв согласий в одном экране с `ModalDialog`) |
| 4 | `ParentMoreTab` | **Ещё** | `ParentMore`, `Profile` (+Demo Role Switcher), `Settings`, `Notifications` |

---

## 5. Organization Navigation Tree (`OrgNavigator.tsx`, унифицированные 3–4 вкладки)

В отличие от ранних схем с разными таб-барами, `OrgNavigator` использует единую структуру вкладок с динамической подменой рабочей вкладки по `resolveOrgWorkspaceConfig(subRole)` и быстрым `FilterChips`-свитчером подролей прямо на `OrgDashboardScreen`:

| Tab # | Route Key | Назначение | Зависимость от подроли (`OrgSubRole`) |
| :---: | --- | --- | --- |
| 1 | `OrgDashboardTab` | **Обзор** | `OrgDashboardScreen`, `NotificationsScreen` (все 5 подролей) |
| 2 | `OrgWorkspaceTab` | **Рабочая зона** | `ORG_ADMIN` -> `OrgStaffScreen`; `METHODIST` -> `OrgCoursesScreen` (rich-конструктор уроков); `TEACHER_REVIEWER` -> `OrgReviewsScreen` + `OrgReviewDetailScreen`; `CURATOR` -> `OrgGroupsStudentsScreen`; `ADMISSIONS_CAREER` -> `OrgAdmissionsScreen` (реестр + квоты СПО) |
| 3 | `OrgAnalyticsTab` | **Аналитика** *(условно)* | Монтируется при наличии права `org:read_admissions` (`ORG_ADMIN` и `ADMISSIONS_CAREER`) -> `OrgAnalyticsScreen` |
| 4 | `OrgMoreTab` | **Ещё** | `OrgMoreScreen` (переход к общим `ProfileScreen`, `SettingsScreen`, `NotificationsScreen`) |

---

## 6. Platform Admin Navigation Tree (`AdminNavigator.tsx`, 5 вкладок)

| Tab # | Route Key | Название | Фактический экран |
| :---: | --- | --- | --- |
| 1 | `AdminOverviewTab` | **Обзор** | `AdminOverviewScreen` + `NotificationsScreen` |
| 2 | `AdminOrgsTab` | **Организ.** | `AdminOrgsUsersScreen` (реестр организаций, верификация, пользователи) |
| 3 | `AdminContentTab` | **Контент** | `AdminContentDiagnosticsScreen` (банк вопросов, юр. документы, реестр согласий) |
| 4 | `AdminAiTab` | **AI** | `AdminAiMonitorScreen` (мониторинг Нави и детали запросов) |
| 5 | `AdminAuditTab` | **Аудит** | `AdminAuditLogScreen` + переходы к `SettingsScreen` и `ProfileScreen` |

---

## 7. Modals, Bottom Sheets и Overlays (`12 — States & Overlays`)

- **Global Modals (`presentation: 'transparentModal'` / portal):**
  - `ModalConfirmation` (`53-13188`) — подтверждение выхода из диагностики (`S18`), отзыва согласия, отклонения заявки организации, публикации курса.
  - `ToastHost` (`53-13279`) — верхние/нижние уведомления об успехе или ошибке.
- **Reusable Bottom Sheets:**
  - `MoreMenuSheet` (`49:986`) — меню «Ещё возможности» студента.
  - `FilterBottomSheet` (`393×760`) — единый параметризованный компонент фильтров для 8 реестров (`P03`, `O04`, `O08`, `O15`, `O16`, `O22`, `O26`, `O29`).
  - `DatePickerSheet` (`53-13303`) и `DropdownSheet` (`53-13280`).
  - `RoleSwitcherSheet` — быстрое переключение `activeOrgSubRole` для сотрудников с несколькими подролями.

---

## 8. Deep Linking (`careernav://`)

Схема приложения: `careernav://` (а также Universal Links / App Links `https://navigator.guap.ru/*` в Phase 4). Все параметры валидируются Zod-схемой в `linking.ts` до перехода.

| Deep Link Pattern | Целевой экран | Требуемая роль |
| --- | --- | --- |
| `careernav://auth/verify?token=...` | `VerifyEmail` (или `LinkError` при невалидном токене) | `GUEST` |
| `careernav://auth/invite?code=...` | `Register` (предзаполненный код организации/группы) | `GUEST` |
| `careernav://operator/login` | `OperatorLogin` | `GUEST` |
| `careernav://student/roadmap/:nodeId` | `RoadmapNodeDetail` | `STUDENT` |
| `careernav://student/trials/:trialId` | `TrialDetail` | `STUDENT` |
| `careernav://student/submissions/:submissionId` | `ManualFeedback` / `AiResult` | `STUDENT` |
| `careernav://student/specialties/:specialtyId` | `SpecialtyDetail` | `STUDENT` |
| `careernav://student/navi/:threadId` | `AiChat` | `STUDENT` |
| `careernav://parent/consents/:consentId` | `SignConsent` | `PARENT` |
| `careernav://org/reviews/:submissionId` | `ReviewWork` | `ORGANIZATION (TEACHER_REVIEWER)` |
| `careernav://org/enrollments/:requestId` | `EnrollmentReview` | `ORGANIZATION (ADMISSIONS_CAREER)` |
| `careernav://admin/organizations/:orgId` | `OrganizationDetail` | `PLATFORM_ADMIN` |

---

## 9. Web Navigation Tree (`apps/web`, React Router v7)

Корневой маршрутизатор [`apps/web/src/router/AppRouter.tsx`](../apps/web/src/router/AppRouter.tsx) разделяет публичные страницы, контур авторизации и 4 изолированных ролевых пространства, защищённых компонентом `RoleGuard` поверх `canAccessRoute(role, activeOrgSubRole, pathname)` из `@career-nav/domain`.

```mermaid
flowchart TD
    WebRoot["AppRouter (BrowserRouter)"] -->|Public| Landing["/ (LandingPage)"]
    WebRoot -->|Auth| AuthWeb["/login, /login?dev=1, /register, /forgot-password, /reset-password, /operator/login, /org-invitation"]
    WebRoot -->|RoleGuard STUDENT| StudentWeb["/student/* (Onboarding, ProfileSetup, Notifications, Settings)"]
    WebRoot -->|RoleGuard PARENT| ParentWeb["/parent/* (ParentLayout + ChildSwitcherBar)"]
    WebRoot -->|RoleGuard ORGANIZATION| OrgWeb["/org/* (OrgLayout + 5 OrgSubRole)"]
    WebRoot -->|RoleGuard PLATFORM_ADMIN| AdminWeb["/admin/* (Operator Console, 2FA)"]
```

### 9.1 Публичные маршруты и авторизация (`apps/web`)

| Маршрут | Страница / Компонент | Назначение |
| --- | --- | --- |
| `/` | `LandingPage` | Публичная промо-страница Карьерного навигатора ГУАП |
| `/login` | `LoginPage` | Вход для `STUDENT`, `PARENT`, `ORGANIZATION` (поддерживает `?dev=1` для быстрого dev-входа) |
| `/register` | `RegisterPage` | Регистрация ученика, родителя (с опциональным кодом `GUAP26`) или заявки организации |
| `/forgot-password`, `/reset-password` | `ForgotPasswordPage`, `ResetPasswordPage` | Восстановление и сброс пароля по одноразовому токену |
| `/operator/login` | `LoginPage (operator=true)` | Изолированный вход `PLATFORM_ADMIN` с обязательным 6-значным 2FA (dev-код: `123456`) |
| `/org-invitation` | `OrgInvitationPage` | Предпросмотр и принятие приглашения сотрудника организации по токену |

### 9.2 Кабинет организации (`/org/*`, динамическое меню `OrgLayout`)

Боковое меню строится функцией `getVisibleWebNav('ORGANIZATION', activeOrgSubRole)` с возможностью переключения активной подроли для мульти-ролевых сотрудников (`PATCH /api/v1/org/:orgId/me/active-role`):

| Маршрут | Экран | Доступные подроли (`OrgSubRole`) |
| --- | --- | --- |
| `/org` | `OrgDashboardPage` | Все 5 подролей (`PendingVerification`, если организация не в статусе `APPROVED`) |
| `/org/team` | `OrgStaffPage` + `OrgStaffDialog` | `ORG_ADMIN` |
| `/org/courses` | `OrgCoursesPage` | `METHODIST`, `ORG_ADMIN` |
| `/org/courses/new`, `/org/courses/:courseId/edit` | `OrgTrialEditor` (полноэкранный редактор паспорта и программы профпробы, 4.1.1) | `METHODIST` |
| `/org/courses/:courseId/lessons/:lessonId` | `OrgTrialLessons` + `LessonContentEditor` / `LessonMediaEditor` / `LessonAssignmentEditor` (4.1.1) | `METHODIST` |
| `/org/reviews` | `OrgReviewsPage` | `TEACHER_REVIEWER`, `ORG_ADMIN` |
| `/org/reviews/:id` | `OrgReviewDetailPage` | `TEACHER_REVIEWER`, `ORG_ADMIN` |
| `/org/groups` | `OrgGroupsStudentsPage` | `CURATOR`, `ORG_ADMIN` |
| `/org/admissions` | `OrgAdmissionsPage` + `OrgApplicationsQueue` | `ADMISSIONS_CAREER`, `ORG_ADMIN` |
| `/org/analytics` (`/org/reports`) | `OrgAnalyticsPage` | `ORG_ADMIN`, `ADMISSIONS_CAREER` |
| `/org/profile` (`/org/settings`) | `SettingsPage` | Все 5 подролей |
| `/org/notifications` | `NotificationsPage` | Все 5 подролей |

### 9.3 Кабинет родителя (`/parent/*`, `ParentLayout`)

| Маршрут | Экран | Статус в `main` |
| --- | --- | --- |
| `/parent`, `/parent/overview` | `ParentDashboardPage` (+ `ChildSwitcherBar`, `LinkChildModal`) | Реализовано |
| `/parent/progress` | `ParentProgressPage` | Реализовано |
| `/parent/reports` | `ParentReportsPage` (сводный отчёт ребёнка с печатью A4) | Реализовано (PR #12) |
| `/parent/consents` | `ParentConsentsPage` (реестр, подписание и отзыв согласий) | Реализовано (PR #12) |
| `/parent/more` | `ParentMorePage` | Реализовано |
| `/parent/notifications`, `/parent/settings` | `NotificationsPage`, `SettingsPage` | Реализовано |

### 9.4 Кабинет школьника (`/student/*`) и Оператор платформы (`/admin/*`)

| Пространство | Реализованные маршруты в `main` | Расширение (в работе / PR) |
| --- | --- | --- |
| **Student (`/student/*`)** | `/student`, `/student/onboarding`, `/student/profile-setup`, `/student/notifications`, `/student/settings` | Траектория, диагностика, профпробы, специальности, калькулятор СПО, «Нави» (Группа 1) |
| **Platform Admin (`/admin/*`)** | `/admin` (редирект), `/admin/overview` (`AdminOverviewPage`), `/admin/organizations` (`AdminOrgsUsersPage` + `AdminUsersTab`), `/admin/notifications`, `/admin/settings` (`AdminLayout` с 30-мин. таймером, PR #13) | `/admin/content`, `/admin/ai`, `/admin/audit` (PR #18, Подгруппа 3.4) |
