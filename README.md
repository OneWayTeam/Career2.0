# Career Navigator 2.0 (Карьерный навигатор ГУАП)

Единая цифровая платформа профориентации, образовательных проб, поступления и карьерного сопровождения школьников, абитуриентов, студентов, родителей и партнёров ГУАП (**Full-Stack Monorepo: Mobile + Backend API + Shared Packages**).

---

## Статус проекта (`develop`)

- [x] **Аудит дизайн-системы Figma (`Navigator v02`):** проиндексированы все **173 уникальных макета** + дополнительные ролевые страницы ([docs/FIGMA_SCREEN_INVENTORY.md](./docs/FIGMA_SCREEN_INVENTORY.md))
- [x] **Монорепозиторий и 5 общих пакетов (`@career-nav/*`):** токены Light/Dark, строгие типы домена, Zod-валидация, API-контракты и чистая бизнес-логика RBAC / калькулятора поступления
- [x] **Мобильное приложение (`apps/mobile`, Expo SDK 52 + React Native 0.76 + TypeScript strict):**
  - 27 UI-компонентов дизайн-системы `Navigator v02` с полным паритетом тем **Light / Dark / System**
  - 43 экранных файла в 9 доменных модулях и 6 навигаторов `React Navigation v7` для всех **4 базовых ролей** и **5 подролей организации**
  - ИИ-навигатор «Нави», калькулятор поступления в Колледж СПО ГУАП по среднему баллу аттестата (`3.00–5.00`, после 9/11 класса, бюджет/контракт), привязка ребёнка по коду (`6–8` символов, например `GUAP26`), обязательная 2FA оператора платформы, подключённый `HttpApiClient`
- [x] **Серверная часть и БД (`apps/api`, NestJS 11 + PostgreSQL 16 + Prisma 6.6 + Redis 7 / BullMQ + MinIO):**
  - **65 таблиц PostgreSQL** и **40 перечислений (ENUM)** в 11 предметных доменах (A–K) + идемпотентный seed (104 вопроса диагностики, специальности ГУАП, демо-аккаунты)
  - **135 HTTP-операций** по **113 маршрутам** `/api/v1/*` + автогенерация OpenAPI 3.0 (`/api/docs`)
  - JWT Access/Refresh с ротацией и reuse detection, TOTP 2FA, RBAC/ABAC (`RolesGuard`, `OrgMembershipGuard`, `ParentChildGuard`, `EnrollmentGateGuard`)
  - ИИ-модуль «Нави» (`OpenAI` / `Gemini` / `GigaChat` / `Mock`), 8 инструментов, PII-редакция, `AiSafetyService` и рубричное оценивание
- [x] **Автоматизированная QA- и Security-верификация:** `0` ошибок TypeScript (`7/7` воркспейсов) / ESLint / Prettier, **16 / 16 unit/integration наборов (142 тестов)** и **2 / 2 Security & E2E набора (15 тестов, все 9 кейсов безопасности Section 13)** пройдено
- [ ] **Веб-приложение (`apps/web`, Next.js App Router):** архитектура спроектирована ([docs/WEB_ARCHITECTURE.md](./docs/WEB_ARCHITECTURE.md)), реализация запланирована следующей фазой поверх общего `/api/v1` и `packages/*`

---

## Структура монорепозитория

```text
navigate_mobile/
├── apps/
│   ├── api/                       # @career-nav/api — NestJS 11 Modular Monolith REST API
│   │   ├── Dockerfile             # Многоступенчатая сборка образов api и worker
│   │   ├── prisma/                # schema.prisma (65 таблиц, 40 ENUM), миграции и 104-вопросный seed
│   │   ├── src/                   # 19 модулей NestJS, guards RBAC/ABAC, LLM-адаптеры, MinIO, BullMQ
│   │   └── test/                  # Security & Flows HTTP E2E-тесты (Supertest + in-memory Prisma)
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
│   ├── shared-validation/         # @career-nav/shared-validation — Zod-схемы форм, DTO и согласий
│   ├── api-contracts/             # @career-nav/api-contracts — DTO, ApiError и интерфейсы Repository
│   └── domain/                    # @career-nav/domain — RBAC, калькулятор СПО (GPA 3.00–5.00), скоринг, коды доступа
├── docs/                          # Архитектура, ADR, docs/backend/, docs/reports/ (DOCX + ER PNG)
├── docker-compose.yml             # Локальный стек: postgres, redis, minio, minio-init, api, worker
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

# 2. Строгая проверка типов TypeScript во всех 7 воркспейсах
npm run typecheck

# 3. Статический анализ кода ESLint
npm run lint

# 4. Проверка форматирования Prettier
npm run format:check

# 5. Запуск всех модульных и интеграционных тестов Jest
npm run test

# 6. Запуск dev-сервера Expo для мобильного приложения
npm --workspace @career-nav/mobile run start
```

### Запуск серверной части (`apps/api`) и Docker Compose

Требования для контейнерного запуска: **Docker Desktop** (PostgreSQL 16, Redis 7, MinIO S3).

```bash
# 1. Подготовка переменных окружения (пример в .env.example)
cp .env.example .env

# 2. Запуск инфраструктуры и сервисов (postgres, redis, minio, minio-init, api, worker)
docker compose up -d

# 3. Генерация клиента Prisma, применение миграций и идемпотентное наполнение БД (104 вопроса + ГУАП)
npm run db:generate
npm run db:migrate
npm run db:seed

# 4. Локальный запуск NestJS API в режиме разработки (без контейнера api)
npm --workspace @career-nav/api run start:dev

# 5. Открытие Prisma Studio (просмотр таблиц БД) или полный сброс локальной БД
npm run db:studio
npm run db:reset
```

После запуска API доступны:
- **REST API (базовый префикс):** `http://localhost:3000/api/v1`
- **Swagger UI (OpenAPI 3.0):** `http://localhost:3000/api/docs`
- **OpenAPI JSON-схема:** `http://localhost:3000/api/docs-json`
- **Health-пробы:** `/api/v1/health`, `/api/v1/health/live`, `/api/v1/health/ready`
- **MinIO Console:** `http://localhost:9001`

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
- **[docs/reports/Career_Navigator_2_Backend_Report.docx](./docs/reports/Career_Navigator_2_Backend_Report.docx)** и **[Markdown-версия](./docs/reports/Career_Navigator_2_Backend_Report.md)** — итоговый технический отчёт для защиты проекта (архитектура, все 65 таблиц БД, [ER-диаграмма](./docs/reports/er_diagram.png), все 135 эндпоинтов API, ИИ-модуль «Нави» и результаты тестирования).
- **[docs/backend/README.md](./docs/backend/README.md)** — инженерная документация серверной части, PostgreSQL, безопасности, ИИ-архитектуры и развёртывания.
- **[docs/TESTING_REPORT.md](./docs/TESTING_REPORT.md)** — итоговый отчёт о тестировании, статических проверках и Anti-Slop аудите.
- **[docs/SCREEN_IMPLEMENTATION_MATRIX.md](./docs/SCREEN_IMPLEMENTATION_MATRIX.md)** — матрица реализованных и протестированных мобильных экранов (`Light`, `Dark`, `Tests`, `Status`).
- **[docs/FIGMA_SCREEN_INVENTORY.md](./docs/FIGMA_SCREEN_INVENTORY.md)** — реестр всех 173 уникальных макетов Figma.
- **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** и **[docs/MOBILE_ARCHITECTURE.md](./docs/MOBILE_ARCHITECTURE.md)** — системная и мобильная архитектура.
- **[docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)** — спецификация дизайн-системы `Navigator v02`.
- **[docs/CHANGELOG.md](./docs/CHANGELOG.md)** — журнал изменений по коммитам ветки `develop`.

---

## Лицензия

Проект распространяется под лицензией [MIT](./LICENSE).
