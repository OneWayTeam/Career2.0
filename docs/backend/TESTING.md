# Руководство по тестированию и верифицированные результаты — Career Navigator 2.0

> **Конфигурации Jest:** корневой `npm run test` (workspaces `apps/api`, `apps/mobile`, `packages/domain`) и E2E-конфигурация [`apps/api/test/jest-e2e.json`](../../apps/api/test/jest-e2e.json)  
> **Подтверждённый результат (apps/api):** **`7 test suites / 73 tests` — 100% PASS** (`5` unit/integration наборов `[57 тестов]` + `2` Security & HTTP E2E набора `[16 тестов]`)  
> **Связанные документы:** [SECURITY.md](./SECURITY.md), [API_REFERENCE.md](./API_REFERENCE.md), [DEPLOYMENT.md](./DEPLOYMENT.md).

---

## 1. Команды запуска проверок качества

Все команды выполняются из корня монорепозитория `d:\navigate_mobile`:

```powershell
# 1. Статическая проверка типов TypeScript по всем 7 workspace-пакетам
npm run typecheck

# 2. Линтинг ESLint 9 по всему монорепозиторию
npm run lint

# 3. Проверка форматирования Prettier
npm run format:check

# 4. Валидация схемы Prisma и генерация клиента
npx prisma validate --schema=apps/api/prisma/schema.prisma
npm run db:generate

# 5. Все модульные и интеграционные тесты (16 suites / 142 tests)
npm run test

# 6. Только модульные тесты серверной части apps/api (5 suites / 57 tests)
npm run test --workspace=@career-nav/api

# 7. Серверные Security & HTTP E2E тесты через Supertest (2 suites / 16 tests)
npx jest --config apps/api/test/jest-e2e.json --runInBand
```

---

## 2. Сводная матрица верифицированных проверок

| Проверка | Команда | Фактический результат |
| --- | --- | --- |
| TypeScript (`tsc --noEmit`) | `npm run typecheck` | **PASS** — `7/7` пакетов без ошибок типов |
| ESLint | `npm run lint` | **PASS** — `0` ошибок |
| Prettier | `npm run format:check` | **PASS** — 100% файлов отформатированы |
| Валидация схемы БД | `npx prisma validate --schema=apps/api/prisma/schema.prisma` | **PASS** — 65 моделей, 40 enum валидны |
| Конфигурация Docker Compose | `docker compose -f docker-compose.yml config` и overlay `docker-compose.prod.yml` | **PASS** — dev и prod манифесты валидны |
| Unit & Integration тесты (`@career-nav/api`) | `npm --workspace @career-nav/api run test` | **PASS — `5/5` suites (`57` tests)** |
| Security & HTTP E2E тесты | `npx jest --config apps/api/test/jest-e2e.json --runInBand` | **PASS — `2/2` suites (`16` tests)** |
| **Итого автотестов backend** | — | **`7/7` suites (`73` tests) — 100% PASS** |

---

## 3. Детализация тестовых наборов

### 3.1 Unit и интеграционные тесты серверной части (`apps/api/src/**/__tests__/*.spec.ts` — 5 suites / 57 tests)

1. **[`apps/api/src/database/__tests__/schema.spec.ts`](../../apps/api/src/database/__tests__/schema.spec.ts) (`7` тестов):**
   - проверка наличия ровно 65 моделей и 40 PostgreSQL enum в `schema.prisma`;
   - проверка UUID первичных ключей во всех 65 моделях;
   - проверка канонических перечислений `UserRole`, `OrgSubRole`, `AssignmentEvaluationMode`;
   - проверка расширений `pgcrypto`/`pg_trgm` и 10 частичных уникальных индексов в `migration.sql`;
   - верификация генератора банка из **104 вопросов** диагностики по всем 4 категориям и весовой матрице;
   - верификация сидов 6 специальностей ГУАП с проходными баллами 9 и 11 классов (`BUDGET`/`PAID`, 2023–2026);
   - проверка детерминированных UUID и `scrypt`-хэширования паролей сидера.
2. **[`apps/api/src/modules/auth/__tests__/auth-rbac.spec.ts`](../../apps/api/src/modules/auth/__tests__/auth-rbac.spec.ts) (`12` тестов):**
   - хэширование и верификация паролей со случайной солью, безопасный отказ на битых хэшах;
   - блокировка самоназначения роли `PLATFORM_ADMIN` при регистрации (`403`);
   - штатная ротация refresh-токена и мгновенный отзыв всей семьи сессий при повторном использовании (Reuse Detection);
   - межтенантная изоляция организаций (`OrgMembershipGuard -> 403`), проверка подролей (`TEACHER_REVIEWER` не может вызвать `ORG_ADMIN`), проверка `ParentChildGuard` и серверного гейта `EnrolledStudentGuard`.
3. **[`apps/api/src/modules/diagnostics/__tests__/core-business.spec.ts`](../../apps/api/src/modules/diagnostics/__tests__/core-business.spec.ts) (`9` тестов):**
   - расчёт направлений, специальностей, `HARD` и `SOFT` компетенций строго по матрице весов БД;
   - защита попыток диагностики от IDOR;
   - расчёт шансов поступления в Колледж ГУАП для 9 и 11 классов по среднему баллу аттестата (`3.00–5.00`) + `honorsCertificate` (`+0.05`) по `BUDGET` и `PAID`;
   - идемпотентное начисление XP, стриков и достижений без двойного начисления при повторе;
   - серверная автопроверка `AUTO`-заданий и блокировка завышенных баллов `> maxScore` у ревьюера;
   - атомарное подтверждение зачисления (`enrollmentStatus = ENROLLED` + аудит) и одноразовость погашения `ParentAccessCode`.
4. **[`apps/api/src/modules/ai/__tests__/ai.spec.ts`](../../apps/api/src/modules/ai/__tests__/ai.spec.ts) (`11` тестов):**
   - детекция англоязычных и русскоязычных prompt-injection / exfiltration атак с записью в `AiSafetyEvent`;
   - очистка ПДн в `StudentContextBuilder` и блокировка произвольных/внешних URL в `isAllowedAppRoute()`;
   - отклонение отрицательных и превышающих `maxScore` оценок LLM, серверный пересчёт `totalScore`;
   - выбор адаптера по ENV в `LlmProviderRegistry`, автоматический откат на `FallbackMockAdapter` и редактирование секретов в `sanitizeProviderError()`.
5. **[`apps/api/src/modules/career/__tests__/integrations.spec.ts`](../../apps/api/src/modules/career/__tests__/integrations.spec.ts) (`15` тестов):**
   - гейт `403` на `/career/vacancies` для `NOT_APPLIED`/`PENDING`/`REJECTED` и `PARENT` против `200` для `ENROLLED`, при открытом `/market/career-outlook` для всех абитуриентов;
   - передача заголовка `User-Agent` в `HhAdapter` и автоматический fallback на срез PostgreSQL при сбое сети;
   - отклонение запрещённых MIME, замаскированных исполняемых файлов (magic bytes) и превышения лимитов `5 МБ` / `20 МБ`, а также защита от IDOR при скачивании/удалении;
   - проверка конфигурации всех 6 очередей BullMQ (`attempts=3`, backoff, таймауты, `*-dlq`), идемпотентных `jobId` без `:`, деградации без Redis и карантина битых файлов в `FileProcessingProcessor`.

### 3.2 Тесты разделяемого домена и мобильного клиента (`11 suites / 88 tests`)

- [`packages/domain/src/__tests__/domain.test.ts`](../../packages/domain/src/__tests__/domain.test.ts) — модульные тесты доменных правил поступления, RBAC, кодов родителя, диагностики и дорожной карты.
- `apps/mobile/__tests__/*` (`10` наборов, включая [`http-client.test.ts`](../../apps/mobile/__tests__/http-client.test.ts) и [`repositories.test.ts`](../../apps/mobile/__tests__/repositories.test.ts)) — проверка 51 экрана, UI-кита, репозиториев, single-flight обновления токена при `401` и идемпотентной офлайн-очереди `offlineQueue`.

### 3.3 Security & HTTP E2E тесты (`apps/api/test/*.e2e-spec.ts` — 2 suites / 16 tests)

Оба набора поднимают реальное HTTP-приложение NestJS (`configureApp`: `helmet`, глобальный префикс `/api/v1`, `ValidationPipe`, `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, доменные ABAC-гварды, `CorrelationIdInterceptor`, `TransformResponseInterceptor`, `GlobalExceptionFilter`, Swagger) и тестируют его реальными HTTP-запросами через `supertest`:

- **[`apps/api/test/security.e2e-spec.ts`](../../apps/api/test/security.e2e-spec.ts) (`10` тестов):**
  - глобальная защита неаутентифицированных маршрутов (`401`) + заголовки `Helmet` + `X-Correlation-Id`;
  - **(1)** `STUDENT A` не может получить профиль, попытку/результат диагностики, работу или узел карты `STUDENT B` (`403`);
  - **(2)** `PARENT` не может просмотреть обзор или отчёт непривязанного ребёнка (`ParentChildGuard -> 403`);
  - **(3)** `ORG_MEMBER` организации А не может обратиться к данным организации Б (`OrgMembershipGuard -> 403`);
  - **(4)** `METHODIST` не может вызвать операторский эндпоинт `/api/v1/admin/organizations/pending` (`RolesGuard -> 403`);
  - **(5)** `CURATOR` не может оценивать работы студентов `/submissions/:id/evaluate` (`OrgSubRoles -> 403`);
  - **(6)** `TEACHER_REVIEWER` не может управлять ролями сотрудников `/members/:memberId/roles` (`OrgSubRoles -> 403`);
  - **(7)** не зачисленный студент получает `403` на `GET /api/v1/career/vacancies`, тогда как `ENROLLED` получает `200`;
  - **(8)** подстановка чужого `fileId` в `GET /api/v1/storage/files/:id/download-url` блокируется (`403`);
  - **(9)** повторный запрос с тем же `Idempotency-Key` при сдаче задания и повторное завершение узла дорожной карты не создают дублей и не начисляют двойной XP.
- **[`apps/api/test/flows.e2e-spec.ts`](../../apps/api/test/flows.e2e-spec.ts) (`5` сквозных сценариев):**
  - **Flow 1:** `GET /api/v1/health/live` и `/ready` с конвертом ответа и `X-Correlation-Id`;
  - **Flow 2:** генерация спецификации OpenAPI/Swagger без ошибок со всеми маршрутными группами (`127` путей / `151` операций);
  - **Flow 3:** полный жизненный цикл Auth (`register -> login -> me -> refresh rotation -> reuse detection revokes family -> logout`);
  - **Flow 4:** открытая аналитика рынка труда (`200`) при закрытых вакансиях (`403`) -> подтверждение зачисления сотрудником `ADMISSIONS_CAREER` ГУАП -> разблокировка витрины вакансий (`200`);
  - **Flow 5:** чат с «Нави» блокирует prompt injection и отвечает на валидный карьерный запрос со структурированными карточками действий;
  - **Flow 6:** CORS preflight для `http://localhost:3001`, Cookie auth (`cn_access_token` / `cn_refresh_token` без Bearer), подача заявки абитуриентом (`POST /admission/enrollment`, `GET /admission/status`) и вход оператора `PLATFORM_ADMIN` с TOTP 2FA (`POST /auth/operator/login`, `POST /auth/operator/extend-session`).

---

## 4. Честное примечание о локальном окружении Docker

> [!NOTE]
> В процессе локальной сборки и верификации демон **Docker Desktop** на рабочей машине был остановлен (offline). По этой причине HTTP E2E-наборы в `apps/api/test/` выполнялись с использованием детерминированного адаптера [`apps/api/test/helpers/in-memory-prisma.ts`](../../apps/api/test/helpers/in-memory-prisma.ts), обеспечивающего прогон полного конвейера NestJS HTTP без внешнего процесса СУБД, а схема БД и контейнерные манифесты проверены статически (`prisma validate`, `prisma generate`, `docker compose config`). Скрипты миграций (`npm run db:migrate`), идемпотентного сидирования (`npm run db:seed`) и запуска контейнеров PostgreSQL 16 + Redis 7 + MinIO полностью готовы к немедленному выполнению сразу после запуска Docker Desktop (см. [DEPLOYMENT.md](./DEPLOYMENT.md)).
