# Career Navigator 2.0 (Карьерный навигатор ГУАП)

Единая цифровая платформа профориентации, образовательных проб, поступления и карьерного сопровождения школьников, абитуриентов, студентов, родителей и партнёров ГУАП (**Mobile + Web Monorepo**).

---

## Статус проекта (`develop`)

- [x] **Аудит дизайн-системы Figma (`Navigator v02`):** проиндексированы все **173 уникальных макета** + дополнительные ролевые страницы ([docs/FIGMA_SCREEN_INVENTORY.md](./docs/FIGMA_SCREEN_INVENTORY.md))
- [x] **Монорепозиторий и 5 общих пакетов (`@career-nav/*`):** токены Light/Dark, строгие типы домена, Zod-валидация, API-контракты и чистая бизнес-логика RBAC / калькулятора поступления
- [x] **Мобильное приложение (`apps/mobile`, Expo SDK 52 + React Native 0.76 + TypeScript strict):**
  - 27 UI-компонентов дизайн-системы `Navigator v02` с полным паритетом тем **Light / Dark / System**
  - 51 экранный компонент и 6 навигаторов `React Navigation v7` для всех **4 базовых ролей** и **5 подролей организации**
  - ИИ-навигатор «Нави», калькулятор поступления ЕГЭ + ИД, привязка ребёнка по коду (`152-ФЗ`), обязательная 2FA оператора платформы
- [x] **Независимая QA-верификация:** `0` ошибок TypeScript/ESLint/Prettier, **10 / 10 тестовых наборов (82 / 82 тестов Jest)** пройдено ([docs/TESTING_REPORT.md](./docs/TESTING_REPORT.md))
- [ ] **Веб-приложение (`apps/web`, Next.js App Router):** архитектура спроектирована ([docs/WEB_ARCHITECTURE.md](./docs/WEB_ARCHITECTURE.md)), реализация запланирована следующей фазой поверх общих пакетов `packages/*`

---

## Структура монорепозитория

```text
navigate_mobile/
├── apps/
│   ├── mobile/                    # @career-nav/mobile — Expo + React Native (iOS & Android)
│   │   ├── src/
│   │   │   ├── app/               # ErrorBoundary и корневая инициализация оболочки
│   │   │   ├── components/ui/     # 27 примитивов дизайн-системы Navigator v02 (Light & Dark)
│   │   │   ├── features/          # Экраны по доменам: auth, student, diagnostics, education,
│   │   │   │                      # career, assistant, parent, organization, admin
│   │   │   ├── localization/      # Русская локализация, плюрализация и коды ошибок
│   │   │   ├── navigation/        # Root, Auth, Student, Parent, Org (RBAC) и Admin навигаторы
│   │   │   ├── services/          # Контейнер репозиториев, логгер с защитой PII и GUAP mock DB
│   │   │   ├── storage/           # Обёртки SecureStore и AsyncStorage
│   │   │   ├── store/             # Zustand-сторы сессии (authStore) и UI (appStore)
│   │   │   └── theme/             # ThemeProvider и хук useTheme (system / light / dark)
│   │   └── __tests__/             # 9 наборов компонентных и интеграционных тестов (75 тестов)
│   └── web/                       # Задел веб-клиента (архитектура в docs/WEB_ARCHITECTURE.md)
├── packages/
│   ├── design-tokens/             # @career-nav/design-tokens — палитра Light/Dark, шрифты, сетка 4px
│   ├── shared-types/              # @career-nav/shared-types — сущности домена, роли и статусы
│   ├── shared-validation/         # @career-nav/shared-validation — Zod-схемы форм, DTO и 152-ФЗ
│   ├── api-contracts/             # @career-nav/api-contracts — DTO, ApiError и интерфейсы Repository
│   └── domain/                    # @career-nav/domain — RBAC, калькулятор ЕГЭ, скоринг, коды доступа
├── docs/                          # Архитектура, ADR, реестр экранов, матрица готовности и отчёт QA
├── eslint.config.mjs              # Единый строгий конфиг ESLint v9
├── tsconfig.base.json             # Базовый строгий конфиг TypeScript
└── package.json                   # Корневая конфигурация npm workspaces и скрипты проверки
```

---

## Быстрый старт и команды проверки

Требования: **Node.js >= 22.0.0**, **npm >= 10.0.0**.

```bash
# 1. Установка зависимостей всех воркспейсов
npm install

# 2. Строгая проверка типов TypeScript во всех 6 пакетах
npm run typecheck

# 3. Статический анализ кода ESLint
npm run lint

# 4. Проверка форматирования Prettier
npm run format:check

# 5. Запуск всех модульных, компонентных и интеграционных тестов Jest
npm run test

# 6. Запуск dev-сервера Expo для мобильного приложения
npm --workspace @career-nav/mobile run start
```

Дополнительные команды запуска мобильного клиента:
- `npm --workspace @career-nav/mobile run android` — запуск на Android-эмуляторе / устройстве (убедитесь, что в `PATH` каталог `%JAVA_HOME%\bin` с JDK 21 расположен выше JDK 11; см. [docs/TOOLING_AUDIT.md](./docs/TOOLING_AUDIT.md)).
- `npm --workspace @career-nav/mobile run ios` — запуск на iOS Simulator (macOS).

---

## Демо-аккаунты, коды доступа и переключение ролей

В режиме `DATA_SOURCE_MODE = 'mock'` приложение предзаполнено реалистичными данными ГУАП. Пароль для всех демо-аккаунтов: **`Password123`**.

| Роль / Подроль | Электронная почта (и алиас) | Доп. код / Примечание |
| --- | --- | --- |
| **Школьник / Абитуриент (`STUDENT`)** | `artem.sokolov@guap.ru` (`student@guap.ru`) | Код привязки для родителя: **`GUAP26`** |
| **Студент СПО (`STUDENT`)** | `darya.morozova@guap.ru` | Код привязки для родителя: **`GUAP27`** |
| **Родитель (`PARENT`)** | `elena.sokolova@guap.ru` (`parent@guap.ru`) | Привязан Артём (`GUAP26`); можно привязать Дарью по **`GUAP27`** |
| **Организация — Все 5 подролей (`ORG_ADMIN`)** | `org.admin@guap.ru` (`org@guap.ru`) | Доступны `ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER` |
| **Узкие подроли организации (`ORGANIZATION`)** | `methodist@guap.ru`, `reviewer@guap.ru`, `curator@guap.ru`, `admissions@guap.ru` | Изолированные профили для проверки строгих RBAC-прав |
| **Оператор платформы (`PLATFORM_ADMIN`)** | `admin@guap.ru` | Обязательный 6-значный код 2FA (TOTP): **`123456`** |

### Быстрое переключение ролей (Role Switcher)
1. **На стартовом экране (`WelcomeScreen`):** блок «Демо-режим» позволяет в одно нажатие открыть приложение под ролью `Ученик`, `Родитель`, `Организация` или `Администратор`.
2. **На экране входа (`LoginScreen`):** чипы «Тестовые аккаунты» автоматически подставляют email, пароль и код 2FA `123456` для оператора.
3. **Внутри приложения (`Профиль` → «Сменить демо-роль»):** шторка `BottomSheet` мгновенно переключает между всеми 4 базовыми ролями и всеми 5 подролями организации (`ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER`), перестраивая нижние вкладки и RBAC-разрешения на лету.

---

## Документация

Полный навигационный индекс документации: **[docs/README.md](./docs/README.md)**.

Ключевые документы:
- **[docs/TESTING_REPORT.md](./docs/TESTING_REPORT.md)** — итоговый отчёт о тестировании, статических проверках и Anti-Slop аудите.
- **[docs/SCREEN_IMPLEMENTATION_MATRIX.md](./docs/SCREEN_IMPLEMENTATION_MATRIX.md)** — матрица реализованных и протестированных мобильных экранов (`Light`, `Dark`, `Tests`, `Status`).
- **[docs/FIGMA_SCREEN_INVENTORY.md](./docs/FIGMA_SCREEN_INVENTORY.md)** — реестр всех 173 уникальных макетов Figma.
- **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** и **[docs/MOBILE_ARCHITECTURE.md](./docs/MOBILE_ARCHITECTURE.md)** — системная и мобильная архитектура.
- **[docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)** — спецификация дизайн-системы `Navigator v02`.
- **[docs/CHANGELOG.md](./docs/CHANGELOG.md)** — журнал изменений по коммитам ветки `develop`.

---

## Лицензия

Проект распространяется под лицензией [MIT](./LICENSE).
