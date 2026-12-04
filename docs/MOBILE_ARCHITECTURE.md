# Mobile Architecture — Career Navigator 2.0 (React Native + Expo)

> **Целевая платформа:** iOS & Android (Expo Managed Workflow + Development Builds)  
> **Среда разработки:** Node `v22.22.3`, `pnpm` via Corepack, JDK 21 (`JAVA_HOME`), Android SDK 36  
> **Связанные ADR:** [ADR-002-navigation.md](./DECISIONS/ADR-002-navigation.md), [ADR-003-state-management.md](./DECISIONS/ADR-003-state-management.md), [ADR-004-design-system-and-theming.md](./DECISIONS/ADR-004-design-system-and-theming.md), [ADR-005-mock-repository-and-api-layer.md](./DECISIONS/ADR-005-mock-repository-and-api-layer.md)

---

## 1. Технологический стек `apps/mobile`

| Категория | Выбор | Обоснование |
| --- | --- | --- |
| **Runtime & Framework** | **Expo SDK 53** (React Native 0.79, React 19, New Architecture) | Полная совместимость с Node 22 LTS, современный Metro с поддержкой `pnpm` workspaces, стабильный Android SDK 35/36 |
| **Language** | **TypeScript 5.x (`strict: true`)** | `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` (где применимо), 0 `any`, 0 `@ts-ignore` |
| **Navigation** | **React Navigation v7** (`@react-navigation/native`, `native-stack`, `bottom-tabs`) | Типизированные `ParamList`, детерминированное переключение деревьев по RBAC-роли, глубокие ссылки, восстановление состояния, простое тестирование в RNTL (подробнее в разделе 2 и `ADR-002`) |
| **Server State** | **TanStack Query v5** (`@tanstack/react-query`) | Кэширование, фоновое обновление, пагинация, offline-first persistence, мутации с откатом |
| **Client State** | **Zustand v5** | Лёгкий store для сессии, активной роли/подроли, темы Light/Dark/System, черновика диагностики и UI-оверлеев |
| **Forms & Validation** | **React Hook Form + Zod** (`@career-nav/shared-validation`) | Минимальные ререндеры на мобильных формах, общие схемы с Web и API |
| **Animations & Gestures** | **React Native Reanimated v3** + **Gesture Handler v2** | 60fps UI-thread анимации (`transform` и `opacity` only), нативные жесты для BottomSheet и навигации |
| **Graphics & Icons** | **React Native SVG** + единый набор line-иконок (`lucide-react-native` / SVG из Figma `Navigator / Icon`) | Чёткие векторные иконки 24px (stroke 1.5–1.75), круговой и линейный `Progress`, графики навыков |
| **Media & Lists** | **`expo-image`**, **`@shopify/flash-list`**, **`expo-video`** | Высокопроизводительные списки, кэширование изображений с плейсхолдерами, видео-уроки (`S28`) |
| **Storage** | **`expo-secure-store`** + **`@react-native-async-storage/async-storage`** | Токены и 2FA-флаг — в Keychain/Keystore; кэш TanStack Query, настройки темы и черновики — в AsyncStorage |
| **Typography** | **`@expo-google-fonts/manrope`** + **`@expo-google-fonts/inter`** | Точное соответствие `Navigator v02` (`400`, `500`, `600`, `700`), `tabular-nums` для всех метрик |
| **i18n** | **`i18next` + `react-i18next`** (`ru` primary, структура готова к расширению) | Строгая русская локализация (плюрализация для RU: `1 курс / 2 курса / 5 курсов`), отсутствие захардкоженных строк в движке |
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
├── metro.config.js                # Поддержка pnpm monorepo (watchFolders + nodeModulesPaths)
├── tsconfig.json                  # Наследует ../../tsconfig.base.json (strict: true)
└── src/
    ├── app/                       # Точка входа (App.tsx, Providers: Query, Theme, SafeArea, Gesture, Nav)
    ├── navigation/                # Типизированные навигаторы и linking config
    │   ├── RootNavigator.tsx      # Auth / Onboarding / Student / Parent / Org / Admin switch
    │   ├── AuthNavigator.tsx
    │   ├── StudentNavigator.tsx
    │   ├── ParentNavigator.tsx
    │   ├── OrganizationNavigator.tsx
    │   ├── AdminNavigator.tsx
    │   ├── linking.ts             # careernav:// deep links + Zod validation
    │   └── types.ts               # Все ParamList типы
    ├── theme/                     # ThemeProvider (Light/Dark/System), useTheme(), createStyles()
    ├── components/
    │   ├── ui/                    # Ядро DS (Button, Field, Selection, Status, Metric, StatePanel, Toast, Modal, BottomSheet)
    │   └── patterns/              # Расширение DS (CourseCard, ChatMessage, ScoreRubricRow, FilterBottomSheet, Progress)
    ├── features/                  # Вертикальные продуктовые модули
    │   ├── auth/                  # Login, Register, GuestStart, ResetPassword, OperatorLogin (2FA)
    │   ├── onboarding/            # S01–S08 multi-step wizard
    │   ├── trajectory/            # Личная траектория, Roadmap S42–S44, Ещё overlay
    │   ├── diagnostic/            # S09–S22, S26: интро, раннер 5 типов вопросов, результаты
    │   ├── trials/                # S23–S41: каталог, уроки, автотесты, ИИ/ручная проверка, сертификаты
    │   ├── catalog/               # Специальности, сравнение, калькулятор поступления, поступление
    │   ├── navi-ai/               # ИИ-навигатор «Нави» чат + история
    │   ├── career/                # Рынок профессий, вакансии (с гейтом), сохранённые
    │   ├── profile/               # Профиль студента, код родителя, безопасность, согласия, уведомления
    │   ├── parent/                # P01–P08: дашборд, отчёт ребёнка, пробы, согласия, добавление по коду
    │   ├── organization/          # O01–O30 (разбито по 5 подролям: admin, methodist, reviewer, curator, admissions)
    │   └── admin/                 # 15 экранов консоли оператора платформы
    ├── data/
    │   ├── repositories/          # RepositoryProvider (DI) + Mock / HTTP реализации
    │   ├── mocks/                 # Реалистичные seed-данные ГУАП (in-memory stateful store)
    │   └── http/                  # HTTP-клиент (fetch/ky + interceptors + refresh token queue)
    ├── store/                     # Zustand stores (authStore, themeStore, diagnosticDraftStore, uiStore)
    ├── i18n/                      # Конфигурация i18next и словари ru.json
    ├── services/                  # secureStorage, pushNotifications, logger, networkMonitor
    └── utils/                     # Общие мобильные хелперы (haptics, filePicker, safeArea)
```

---

## 4. Архитектура данных, оффлайн-кэширования и хранилища

### 4.1 Разделение хранилищ
- **`expo-secure-store` (зашифровано ОС):** `accessToken`, `refreshToken`, `operatorSessionExpiresAt`, `biometricEnabled`.
- **`@react-native-async-storage/async-storage`:**
  - `themePreference` (`light | dark | system`)
  - `tanStackQueryCache` (персистентный кэш через `@tanstack/query-async-storage-persister` для чтения траектории, уроков и профиля в офлайне)
  - `diagnosticDraft:<attemptId>` (локальное сохранение ответов диагностики для сценариев `S14` Пауза / `S17` Возобновление / `S18` Выход)
  - `navigationState` (только в dev или с проверкой `userId` и `role` при старте).

### 4.2 Офлайн-режим и сетевой статус
- `@react-native-community/netinfo` интегрирован с `onlineManager` из TanStack Query.
- При потере сети:
  - Кэшированные экраны (траектория, расписание уроков, сохранённые вакансии) остаются доступными с неинтрузивным индикатором устаревших данных.
  - Экраны, требующие обязательного онлайна (отправка теста, ИИ-навигатор «Нави», подписание согласия), отображают `StatePanel (Offline)` (`53-17160` LearningOffline) с кнопкой повтора.
  - Прогресс диагностики сохраняется локально и синхронизируется при восстановлении соединения.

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
