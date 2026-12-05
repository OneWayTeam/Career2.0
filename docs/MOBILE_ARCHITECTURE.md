# Mobile Architecture — Career Navigator 2.0 (React Native + Expo)

> **Целевая платформа:** iOS & Android (Expo Managed Workflow + Development Builds)  
> **Среда разработки:** Node `v22.23.5`, `npm` workspaces, JDK 21 (`JAVA_HOME`), Android SDK 36  
> **Связанные ADR:** [ADR-002-navigation.md](./DECISIONS/ADR-002-navigation.md), [ADR-003-state-management.md](./DECISIONS/ADR-003-state-management.md), [ADR-004-design-system-and-theming.md](./DECISIONS/ADR-004-design-system-and-theming.md), [ADR-005-mock-repository-and-api-layer.md](./DECISIONS/ADR-005-mock-repository-and-api-layer.md)

---

## 1. Технологический стек `apps/mobile`

| Категория | Выбор | Обоснование |
| --- | --- | --- |
| **Runtime & Framework** | **Expo SDK 53** (React Native 0.79, React 19, New Architecture) | Полная совместимость с Node 22 LTS, современный Metro с поддержкой `pnpm` workspaces, стабильный Android SDK 35/36 |
| **Language** | **TypeScript 5.x (`strict: true`)** | `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` (где применимо), 0 `any`, 0 `@ts-ignore` |
| **Navigation** | **React Navigation v7** (`@react-navigation/native`, `native-stack`, `bottom-tabs`) | Типизированные `ParamList`, детерминированное переключение деревьев по RBAC-роли, глубокие ссылки, восстановление состояния, простое тестирование в RNTL (подробнее в разделе 2 и `ADR-002`) |
| **Server State** | **TanStack Query v5** (`@tanstack/react-query`) + **`useAsyncResource`** | `QueryClientProvider` в корне (`staleTime: 60s`, `gcTime: 10m`, `retry: 2`) и лёгкий хук `useAsyncResource` на экранах поверх `repositories` |
| **Client State** | **Zustand v5** + **Theme Context** | 3 стора (`useAuthStore`, `useAppStore`, `useCareerStore`) + `ThemeProvider` (`@career-nav/theme-mode`, `light \| dark \| system`, `reduceMotion`) |
| **Forms & Validation** | **React Hook Form + Zod** (`@career-nav/shared-validation`) | Минимальные ререндеры на мобильных формах, общие схемы с Web и API |
| **Animations & Gestures** | **React Native Reanimated v3** + **Gesture Handler v2** | 60fps UI-thread анимации (`transform` и `opacity` only), нативные жесты для BottomSheet и навигации |
| **Graphics & Icons** | **React Native SVG** + единый набор line-иконок (`lucide-react-native` / SVG из Figma `Navigator / Icon`) | Чёткие векторные иконки 24px (stroke 1.5–1.75), круговой и линейный `Progress`, графики навыков |
| **Media & Lists** | **`expo-image`**, **`@shopify/flash-list`**, **`expo-video`** | Высокопроизводительные списки, кэширование изображений с плейсхолдерами, видео-уроки (`S28`) |
| **Storage** | **`expo-secure-store`** + **`@react-native-async-storage/async-storage`** | Токены и 2FA-флаг — в Keychain/Keystore; кэш TanStack Query, настройки темы и черновики — в AsyncStorage |
| **Typography** | **`@expo-google-fonts/manrope`** + **`@expo-google-fonts/inter`** | Точное соответствие `Navigator v02` (`400`, `500`, `600`, `700`), `tabular-nums` для всех метрик |
| **i18n** | **Типизированный словарь `src/localization/ru.ts`** | Строгая русская локализация (`ROLE_LABELS`, `ORG_SUB_ROLE_LABELS`, `tabs.*`, хелпер склонений `pluralizeRu`) |
| **Notifications** | **`expo-notifications`** | Локальные и удалённые push-уведомления (FCM/APNs) с маршрутизацией по deep link |
| **Testing** | **Jest + React Native Testing Library (RNTL)** + **Maestro** (E2E) | Быстрые unit/integration-тесты экранов и потоков + декларативные E2E-сценарии на эмуляторе |

---

## 2. Почему React Navigation v7 вместо Expo Router

> **Примечание к `FIGMA_DESIGN_AUDIT.md`:** В первичном дизайн-аудите упоминался Expo Router как базовый вариант. На этапе архитектурного проектирования ([ADR-002-navigation.md](./DECISIONS/ADR-002-navigation.md)) принято решение использовать **React Navigation v7**.

Причины выбора React Navigation v7 для Career Navigator 2.0:
1. **Детерминированное переключение деревьев по RBAC-ролям:** в приложении 4 роли и 5 подролей организации, причём `Organization` динамически меняет состав вкладок в зависимости от `OrgSubRole` (`ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER`). В React Navigation v7 корневой `RootNavigator` декларативно монтирует **только** дерево текущей роли — экраны чужих ролей физически не существуют в графе навигации.
2. **Строгая типизация параметров без магии файловой системы:** явные `RootStackParamList`, `StudentTabParamList`, `OrgStackParamList` гарантируют на этапе `tsc --noEmit`, что каждый `navigation.navigate(...)` передаёт корректные параметры.
3. **Тестируемость в RNTL:** экраны и целые навигационные потоки тестируются в Jest/RNTL простым обёртыванием в `<NavigationContainer>` без сложного мокинга файлового роутера и `expo-router/testing-library`.
4. **Контролируемые Deep Links и State Restoration:** нативная конфигурация `linking` (`careernav://`) с Zod-валидацией входящих параметров и явным сохранением/восстановлением `NavigationState` в `AsyncStorage` (с обязательным сбросом при смене роли или выходе).

---

## 3. Структура директорий `apps/mobile`

```text
apps/mobile/
├── app.config.ts                  # Конфигурация Expo (scheme: careernav, plugins, fonts, splash)
├── babel.config.js                # Reanimated plugin + module-resolver
├── metro.config.js                # Поддержка npm workspaces (watchFolders + nodeModulesPaths)
├── tsconfig.json                  # Наследует ../../tsconfig.base.json (strict: true)
└── src/
    ├── app/                       # ErrorBoundary.tsx (Root ErrorBoundary с StatePanel Error)
    ├── navigation/                # Типизированные навигаторы и linking config
    │   ├── RootNavigator.tsx      # Auth / Student / Parent / Organization / Admin switch
    │   ├── AuthNavigator.tsx      # 8 экранов (Splash, Onboarding, Welcome, Login (+2FA), RegisterRole/Form, ForgotPassword, ProfileSetup)
    │   ├── StudentNavigator.tsx   # 5 вкладок с LiquidGlassTabBar (Главная, Обучение, Карьера, Нави, Сервисы)
    │   ├── ParentNavigator.tsx    # 4 вкладки (ParentHomeTab, ParentProgressTab, ParentConsentsTab, ParentMoreTab)
    │   ├── OrgNavigator.tsx       # Унифицированные 3–4 вкладки (Dashboard, Workspace по подроли, Analytics при наличии права, More)
    │   ├── AdminNavigator.tsx     # 5 вкладок (Overview, Orgs, Content, Ai, Audit)
    │   ├── LiquidGlassTabBar.tsx  # Floating frosted bottom tab bar с жестом перетаскивания
    │   ├── linking.ts             # careernav:// & https://navigator.guap.ru + sanitizeDeepLinkParam (Zod)
    │   └── types.ts               # Все ParamList типы
    ├── theme/                     # ThemeProvider (Light/Dark/System, reduceMotion), useTheme()
    ├── components/ui/             # Ядро DS (Button, Card, StatePanel, Skeleton, HubSwitcher, ModalDialog, BottomSheet, Toast, ...)
    ├── features/                  # 9 продуктовых директорий / 52 файла экранов (*Screen.tsx)
    │   ├── auth/                  # 8 экранов: Splash, Onboarding, Welcome, Login (вкл. 2FA TOTP), RegisterRole, RegisterForm, ForgotPassword, ProfileSetup
    │   ├── student/               # 7 экранов: StudentDashboard, CareerRoadmap (Duolingo S-curve + трофей), More, Profile (+Demo Role Switcher & код родителя), Settings, Achievements, Notifications
    │   ├── diagnostics/           # 4 экрана: DiagnosticsHub, DiagnosticRunner (адаптивный 5-фазный движок), DiagnosticResults, SkillsProfile
    │   ├── education/             # 6 экранов: TrialsList, TrialDetail, CoursesCatalog, CourseDetail, Lesson, Assignment
    │   ├── career/                # 8 экранов: SpecialtiesList, SpecialtyDetail, SpecialtyMatching, AdmissionCalculator (СПО GPA 3.00–5.00), AdmissionAnalytics, CareerAnalytics, VacanciesList, VacancyDetail
    │   ├── assistant/             # 1 экран: AiAssistantScreen + naviLocalRouter.ts (локальные сценарии с эскалацией к LLM на 3-м повторе)
    │   ├── parent/                # 5 экранов: ParentDashboard, ParentProgress, ParentReports, ParentConsents, ParentMore
    │   ├── organization/          # 8 экранов (5 подролей): OrgDashboard (inline свитчер подролей), OrgStaff, OrgCourses (rich-конструктор уроков с фото/вложениями), OrgReviews, OrgReviewDetail, OrgGroupsStudents, OrgAdmissions (квоты СПО), OrgAnalytics
    │   └── admin/                 # 5 экранов: AdminOverview, AdminOrgsUsers, AdminContentDiagnostics, AdminAiMonitor, AdminAuditLog
    ├── services/
    │   ├── api.ts                 # Dynamic Proxy `repositories`, resolveDataSourceMode, setForceMockMode, logger (PII redaction), normalizeError, createAppQueryClient
    │   ├── http/                  # apiClient.ts (8s timeout, X-Correlation-Id, Idempotency-Key, single-flight /auth/refresh), httpRepositories.ts, offlineQueue.ts
    │   └── mock/                  # seedData.ts, authRepo, studentRepo, diagnosticsRepo, educationRepo, careerRepo, parentRepo, organizationRepo, adminRepo, notificationsRepo, aiAssistantRepo
    ├── store/                     # Zustand stores: authStore.ts (useAuthStore), appStore.ts (useAppStore) (+ features/career/careerStore.ts useCareerStore)
    ├── storage/                   # secureStorage.ts (career_nav_session_v1), preferencesStorage.ts (onboarding, selectedChildId, navigationState, diagnostic-draft)
    └── localization/              # index.ts, ru.ts (ROLE_LABELS, ORG_SUB_ROLE_LABELS, ru, pluralizeRu)
```

---

## 4. Архитектура данных, оффлайн-кэширования и хранилища

### 4.1 Разделение хранилищ
- **`expo-secure-store` (`src/storage/secureStorage.ts`, ключ `career_nav_session_v1`, с memory-fallback на web):** `Session` (`accessToken`, `refreshToken`, `expiresAt`, `user`, `mfaVerified`, `idleTimeoutMinutes`).
- **`@react-native-async-storage/async-storage` (`src/storage/preferencesStorage.ts` + `ThemeProvider.tsx`):**
  - `@career-nav/theme-mode` (`light | dark | system`)
  - `@career-nav/onboarding-completed`
  - `@career-nav/selected-child-id`
  - `@career-nav/navigation-state` (восстанавливается в `RootNavigator` с проверкой активного контекста)
  - `@career-nav/diagnostic-draft:<attemptId>` (локальное сохранение ответов адаптивной диагностики)
  - `@career-nav/offline-mutation-queue-v1` (`src/services/http/offlineQueue.ts` — FIFO-очередь мутаций с сохранением `Idempotency-Key`)

### 4.2 Офлайн-режим и сетевой статус
- Переключение источника данных (`src/services/api.ts`): `resolveDataSourceMode` учитывает `EXPO_PUBLIC_USE_MOCKS`, `EXPO_PUBLIC_DATA_SOURCE`, `NODE_ENV` и `EXPO_PUBLIC_API_URL`. Объект `repositories` реализован как динамический `Proxy`, поддерживающий `setForceMockMode(true)` при работе в Demo Mode / Demo Role Switcher.
- При потере сети или демо-офлайне (`useAppStore.isOfflineDemo`):
  - Экраны отображают `StatePanel` (`loading | empty | error | offline | locked | success | warning` и обёртки `LoadingState`, `EmptyState`, `ErrorState`, `OfflineState`, `Skeleton`) или неинтрузивный `OfflineBanner` с кнопкой повтора.
  - Прогресс диагностики сохраняется локально в `preferencesStorage`, а `offlineQueue.ts` инкапсулирует повторную отправку мутаций с `Idempotency-Key`.

---

## 5. Push-уведомления

1. **Регистрация:** после входа пользователя запрашивается разрешение через `expo-notifications`, получается `ExpoPushToken` и отправляется в `NotificationRepository.registerDeviceToken()`.
2. **Каналы Android:** отдельные каналы (`learning` — проверки и уроки, `admission` — поступление и согласия, `system` — безопасность и 2FA), синхронизированные с экраном настроек `SE|notificationChannels`.
3. **Маршрутизация по нажатию:** payload уведомления содержит валидируемый `deepLink` (например, `careernav://trials/submission/sub_42` или `careernav://parent/consents/con_12`), который открывает целевой экран через `linking.ts` после проверки активной роли.

---

## 6. Обработка ошибок, логирование и производительность

- **Error Boundaries:**
  - `RootErrorBoundary` — перехватывает необработанные исключения рендера, логирует в `Logger.error()`, отображает `StatePanel (Error)` с кнопкой перезапуска экрана/сессии.
  - `FeatureErrorBoundary` — изолирует сбой внутри вкладки (например, в чате «Нави»), сохраняя работоспособность нижней навигации.
- **Логирование (`services/logger.ts`):**
  - Единый фасад (`debug`, `info`, `warn`, `error`) с автоматическим редактированием чувствительных полей (`password`, `token`, `inn`, `birthDate`, `accessCode`).
  - В dev — структурированный вывод в консоль; в production — адаптер для Sentry / Crashlytics (подключается в Phase 4).
- **Производительность (по `ANTI_SLOP_RULES.md`):**
  - Все динамические списки (каталоги специальностей, профпроб, вакансий, очередь проверок, журнал аудита) используют `@shopify/flash-list` с `estimatedItemSize` и стабильными `keyExtractor`.
  - Анимации строго на `react-native-reanimated` (`transform` / `opacity`), с учётом `AccessibilityInfo.isReduceMotionEnabled()`.
  - Тема Light/Dark и шрифты загружаются до скрытия `expo-splash-screen`, исключая мигание верстки.
