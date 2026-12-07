# Career Navigator 2.0 (Карьерный навигатор ГУАП)

Единая цифровая платформа профориентации, профессиональных проб, поступления в Колледж СПО ГУАП и карьерного сопровождения школьников, абитуриентов, родителей, образовательных организаций и операторов платформы (**Full-Stack Monorepo: Web + Backend API + Mobile + 5 Shared Packages**).

---

## Статус проекта (`main`)

- [x] **Монорепозиторий и 5 общих пакетов (`@career-nav/*`):** токены Light/Dark, строгие типы домена, Zod-валидация, API-контракты и чистая бизнес-логика RBAC / калькулятора поступления СПО (`3.00–5.00`)
- [x] **Веб-приложение (`apps/web`, Vite 6 + React 19 + React Router 7 + TanStack Query 5 + Zustand + TypeScript strict):**
  - Публичный лендинг, система авторизации (`/login`, `/login?dev=1`, `/register`, `/forgot-password`, `/reset-password`, `/operator/login` с 2FA, `/org-invitation`), онбординг школьника, центр уведомлений и настройки темы (`Light / Dark / System`)
  - Полный кабинет образовательной организации (`/org/*`) для всех **5 подролей RBAC** (`ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER`): дашборд, сотрудники и приглашения, редактор профпроб/уроков/заданий с рубриками, очередь проверок и апелляций, учебные группы и заметки куратора, очередь заявок абитуриентов, квоты СПО и аналитика по периодам
  - Кабинет родителя (`/parent/*` — дашборд, привязка ребёнка по коду, переключение детей, прогресс, сервисы; расширенные отчёты/согласия и консоль оператора `/admin/*` развиваются в рамках Группы 3)
  - Покрытие **Vitest + React Testing Library** и **Playwright E2E** + автопроверка `lint:emoji`
- [x] **Серверная часть и БД (`apps/api`, NestJS 11 + PostgreSQL 16 + Prisma 6.6 + Redis 7 / BullMQ + MinIO):**
  - **65 таблиц PostgreSQL** и **40 перечислений (ENUM)** в 11 предметных доменах (A–K), идемпотентный seed (104 вопроса диагностики, специальности СПО ГУАП, демо-аккаунты всех ролей и подролей)
  - **160+ HTTP-операций** под префиксом `/api/v1/*` + интерактивный OpenAPI 3.0 (`/api/docs`)
  - JWT Access/Refresh (Bearer + `HttpOnly; SameSite=Lax` cookies, ротация, reuse detection, `X-Expected-User-Id`), TOTP 2FA для оператора платформы, RBAC/ABAC (`RolesGuard`, `OrgMembershipGuard`, `ParentChildGuard`, `EnrollmentGateGuard`)
  - ИИ-модуль «Нави» (`OpenAI` / `Gemini` / `GigaChat` / `Mock`), 8 инструментов, PII-редакция, `AiSafetyService` и рубричное оценивание
- [x] **Мобильное приложение (`apps/mobile`, Expo SDK 52 + React Native 0.76 + TypeScript strict):**
  - 27 UI-компонентов дизайн-системы `Navigator v02` (Light / Dark / System), 50 экранов в 9 доменах и 6 навигаторов `React Navigation v7` для всех 4 ролей и 5 подролей организации
- [x] **CI/CD (`.github/workflows/ci.yml`):** `typecheck`, `lint` (+ `lint:emoji`), `format:check`, unit/component тесты (Jest + Vitest), Web Playwright E2E, API HTTP E2E, реальный PostgreSQL 16 (`db:validate`, `db:migrate`, двойной запуск `db:seed`, интеграционный тест `org-admissions.integration.spec.ts`) и сборка Web / API / Expo

---

## Структура монорепозитория

```text
career2/
├── apps/
│   ├── api/                       # @career-nav/api — NestJS 11 Modular Monolith REST API
│   │   ├── Dockerfile             # Многоступенчатая сборка образов api и worker
│   │   ├── prisma/                # schema.prisma (65 таблиц, 40 ENUM), миграции и идемпотентный seed
│   │   ├── src/                   # Модули NestJS, guards RBAC/ABAC, LLM-адаптеры, MinIO, BullMQ
│   │   └── test/                  # Security & Flows HTTP E2E-тесты (Supertest)
│   ├── web/                       # @career-nav/web — Vite 6 + React 19 + React Router 7 SPA
│   │   ├── e2e/                   # Playwright E2E-сценарии (Chromium)
│   │   ├── scripts/               # check-no-emoji.mjs, run-vitest.mjs
│   │   └── src/                   # features/, router/, ui/, store/, theme/, api/, config/
│   └── mobile/                    # @career-nav/mobile — Expo SDK 52 + React Native (iOS & Android)
│       ├── src/                   # components/ui/, features/, navigation/, services/, store/, theme/
│       └── __tests__/             # Компонентные и интеграционные тесты Jest + RNTL
├── packages/
│   ├── design-tokens/             # @career-nav/design-tokens — палитра Light/Dark, шрифты, сетка 4px
│   ├── shared-types/              # @career-nav/shared-types — сущности домена, роли и статусы
│   ├── shared-validation/         # @career-nav/shared-validation — Zod-схемы форм, DTO и согласий
│   ├── api-contracts/             # @career-nav/api-contracts — DTO, ApiError и интерфейсы Repository
│   └── domain/                    # @career-nav/domain — RBAC, web/mobile guards, калькулятор СПО (3.00–5.00)
├── docs/                          # Архитектура, навигация, матрица экранов, API, отчёты, ADR
├── .github/workflows/ci.yml       # Полный CI-конвейер (Quality, Tests + PostgreSQL, Build)
├── docker-compose.yml             # Локальный стек: postgres, redis, minio, minio-init, api, worker
├── eslint.config.mjs              # Единый строгий конфиг ESLint v9
├── tsconfig.base.json             # Базовый строгий конфиг TypeScript
└── package.json                   # Корневая конфигурация npm workspaces и скрипты
```

---

## Локальный запуск с нуля (PostgreSQL + API + Web)

Требования: **Node.js >= 22.0.0**, **npm >= 10.0.0**, **PostgreSQL 16** (локально или через Docker Compose).

### Шаг 1. Установка зависимостей и настройка `.env`

```bash
# 1. Установка всех воркспейсов монорепозитория
npm install
```

Далее настройте `apps/api/.env` под выбранный способ запуска PostgreSQL (полный список переменных — в `.env.example`):

**Вариант A — через Docker Compose (рекомендуется для быстрого старта):**

`docker-compose.yml` поднимает PostgreSQL 16 с пользователем `career_nav`, паролем `change_me_local_postgres_password` и базой `career_nav_dev` (если не переопределены переменные `POSTGRES_*`).

```bash
# Поднять PostgreSQL, Redis и MinIO из docker-compose.yml
docker compose up -d postgres redis minio minio-init
```

В `apps/api/.env` укажите:

```env
DATABASE_URL="postgresql://career_nav:change_me_local_postgres_password@127.0.0.1:5432/career_nav_dev?schema=public"
CORS_ORIGINS="http://localhost:3001,http://127.0.0.1:3001"
```

**Вариант B — локально установленный PostgreSQL 16 (без Docker):**

```bash
# Создайте базу данных (если ещё не создана)
createdb -U postgres career_nav_dev
```

В `apps/api/.env` укажите учётные данные вашего локального сервера PostgreSQL (например, `postgres:postgres`):

```env
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/career_nav_dev?schema=public"
CORS_ORIGINS="http://localhost:3001,http://127.0.0.1:3001"
```

### Шаг 2. Генерация Prisma-клиента, миграции и наполнение БД

```bash
# 1. Генерация Prisma Client
npm run db:generate

# 2. Применение всех SQL-миграций PostgreSQL
npm run db:migrate

# 3. Идемпотентное наполнение демо-данными ГУАП (безопасно запускать повторно)
npm run db:seed
```

### Шаг 3. Запуск Backend API и Web-приложения

Откройте два терминала:

```bash
# Терминал 1: NestJS API (http://localhost:3000)
npm --workspace @career-nav/api run start:dev

# Терминал 2: Веб-приложение Vite (http://localhost:3001)
npm run web:dev
```

После запуска доступны:
- **Веб-приложение:** `http://localhost:3001`
- **Быстрый dev-вход с автоподстановкой ролей:** `http://localhost:3001/login?dev=1`
- **Вход оператора платформы (2FA):** `http://localhost:3001/operator/login`
- **REST API (префикс):** `http://localhost:3000/api/v1`
- **Swagger UI (OpenAPI 3.0):** `http://localhost:3000/api/docs` (JSON: `/api/docs-json`)
- **Health-пробы:** `/api/v1/health`, `/api/v1/health/live`, `/api/v1/health/ready`
- **Prisma Studio (просмотр БД):** `npm run db:studio`

### Запуск мобильного приложения (`apps/mobile`)

```bash
npm --workspace @career-nav/mobile run start
# Android (JDK 21 должен быть выше JDK 11 в PATH — см. docs/TOOLING_AUDIT.md):
npm --workspace @career-nav/mobile run android
# iOS (macOS):
npm --workspace @career-nav/mobile run ios
```

---

## Демо-аккаунты (все 8 ролей и подролей)

После выполнения `npm run db:seed` в PostgreSQL создаются готовые учётные записи ГУАП.
Единый пароль по умолчанию: **`DemoPass123!`** (переопределяется переменной окружения `SEED_DEFAULT_PASSWORD`).

| Роль / Подроль | Email | Страница входа | Примечание / Код |
| --- | --- | --- | --- |
| **Школьник / Абитуриент (`STUDENT`)** | `student@guap-demo.ru` | `/login` | Алексей Соколов (9 класс, привязан к `parent@guap-demo.ru`) |
| **Второй школьник (`STUDENT`)** | `student2@guap-demo.ru` | `/login` | Мария Соколова (код привязки родителя: **`GUAP26`**) |
| **Родитель (`PARENT`)** | `parent@guap-demo.ru` | `/login` | Елена Соколова (привязан Алексей; можно привязать Марию по **`GUAP26`**) |
| **Администратор организации (`ORG_ADMIN`)** | `org.admin@guap-demo.ru` | `/login` | Марина Волкова — управление организацией, командой, приглашениями и аналитикой |
| **Методист (`METHODIST`)** | `org.methodist@guap-demo.ru` | `/login` | Дмитрий Орлов — конструктор профпроб, уроков, заданий и рубрик |
| **Преподаватель-проверяющий (`TEACHER_REVIEWER`)** | `org.reviewer@guap-demo.ru` | `/login` | Ирина Морозова — очередь работ на проверку, апелляции и оценивание |
| **Куратор (`CURATOR`)** | `org.curator@guap-demo.ru` | `/login` | Сергей Павлов — учебные группы (код **`GUAP2026`**), прогресс и заметки |
| **Приёмная комиссия (`ADMISSIONS_CAREER`)** | `org.admissions@guap-demo.ru` | `/login` | Ольга Смирнова — очередь заявок абитуриентов, квоты СПО и аналитика |
| **Оператор платформы (`PLATFORM_ADMIN`)** | `admin@guap-demo.ru` | `/operator/login` | Обязательный dev-код 2FA (TOTP): **`123456`** |
| **Партнёрская организация (`ORG_ADMIN` + `METHODIST`)** | `org.admin@partner-demo.ru` | `/login` | Андрей Кузнецов — проверка кросс-тенантной изоляции организаций |

> **Подсказка для разработки:**
> - Откройте `http://localhost:3001/login?dev=1` для быстрого входа под любой ролью в один клик (в dev-режиме Vite).
> - В автономном mock-режиме веб-клиента (`VITE_DATA_SOURCE=mock`) и мобильного клиента (`DATA_SOURCE_MODE = 'mock'`) доступен встроенный переключатель ролей без подключения к БД.

---

## Команды проверки качества и тестирования

```bash
# Статические проверки по всем воркспейсам
npm run typecheck
npm run lint
npm run format:check

# Все модульные и компонентные тесты (API + Web + Mobile + Domain)
npm run test

# Отдельные тестовые контуры
npm run web:test                                                               # Vitest + RTL (apps/web)
npm exec --workspace=@career-nav/web -- playwright install chromium            # Первичная установка браузера
npm run web:e2e                                                                # Playwright E2E (apps/web)
npm test --workspace=@career-nav/api -- --config test/jest-e2e.json --runInBand # API HTTP E2E (Supertest)

# Интеграционный тест приёмной комиссии против реального PostgreSQL (как в CI)
# Задайте ORG_ADMISSIONS_INTEGRATION_DATABASE_URL и ORG_ADMISSIONS_INTEGRATION_PASSWORD="DemoPass123!"
npm test --workspace=@career-nav/api -- org-admissions.integration.spec.ts --runInBand --testTimeout=30000

# Полная сборка
npm run web:build
npm run build --workspace=@career-nav/api
```

---

## Документация

Полный навигационный индекс: **[docs/README.md](./docs/README.md)**.

Ключевые документы:
- **[apps/web/README.md](./apps/web/README.md)** — запуск, сетевые режимы и тестирование веб-клиента.
- **[docs/WEB_ARCHITECTURE.md](./docs/WEB_ARCHITECTURE.md)** — актуальная архитектура веб-приложения (`Vite 6 + React 19 + React Router 7`).
- **[docs/NAVIGATION_MAP.md](./docs/NAVIGATION_MAP.md)** — карта навигации Web и Mobile по всем ролям и подролям.
- **[docs/SCREEN_IMPLEMENTATION_MATRIX.md](./docs/SCREEN_IMPLEMENTATION_MATRIX.md)** — матрица реализации и покрытия экранов Mobile и Web.
- **[docs/API_CONTRACTS.md](./docs/API_CONTRACTS.md)** и **[docs/backend/API_REFERENCE.md](./docs/backend/API_REFERENCE.md)** — контракты и полный реестр REST API `/api/v1/*`.
- **[docs/TESTING_REPORT.md](./docs/TESTING_REPORT.md)** — отчёт тестирования, CI-конвейера и стандартов качества.
- **[docs/backend/README.md](./docs/backend/README.md)** — архитектура NestJS, схема PostgreSQL 16 (65 таблиц), безопасность, ИИ и развёртывание.
- **[docs/reports/Career_Navigator_2_Backend_Report.md](./docs/reports/Career_Navigator_2_Backend_Report.md)** и **[DOCX](./docs/reports/Career_Navigator_2_Backend_Report.docx)** — итоговый технический отчёт и [ER-диаграмма](./docs/reports/er_diagram.png).
- **[docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)** — дизайн-система `Navigator v02` (Light & Dark).
- **[docs/CHANGELOG.md](./docs/CHANGELOG.md)** — хронологический журнал изменений проекта.

---

## Лицензия

Проект распространяется под лицензией [MIT](./LICENSE).
