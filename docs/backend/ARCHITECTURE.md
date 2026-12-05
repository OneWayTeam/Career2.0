# Backend Architecture — Career Navigator 2.0 (Карьерный навигатор ГУАП)

> **Статус:** Authoritative Design (Wave B1)  
> **Область действия:** `apps/api` (NestJS Modular Monolith), PostgreSQL 16 + Prisma, Redis + BullMQ, S3/MinIO, мульти-провайдерный AI-модуль, интеграция hh.ru.  
> **Связанные документы:** [DATABASE_DESIGN.md](./DATABASE_DESIGN.md), [AUTH_AND_RBAC.md](./AUTH_AND_RBAC.md), [ADR-B01](./ADR/ADR-B01-nestjs-modular-monolith.md), [ADR-B02](./ADR/ADR-B02-postgresql-prisma-schema.md), [ADR-B03](./ADR/ADR-B03-auth-jwt-rotation-rbac-abac.md), [ADR-B04](./ADR/ADR-B04-multi-provider-ai-module.md), [ADR-B05](./ADR/ADR-B05-queues-storage-integrations.md).

---

## 1. Обзор системы и мультиканальность (Mobile + Web)

`apps/api` — единый REST API (`/api/v1/*`) для мобильного приложения `apps/mobile` (Expo React Native) и будущего веб-приложения `apps/web` (Next.js App Router). Обе клиентские платформы и бэкенд разделяют общие пакеты монорепозитория (`@career-nav/shared-types`, `@career-nav/shared-validation`, `@career-nav/api-contracts`, `@career-nav/domain`).

```mermaid
flowchart TB
    Mobile["apps/mobile (Expo RN)<br/>SecureStore JWT"] -->|"HTTPS /api/v1/*"| Gateway["apps/api (NestJS Modular Monolith)<br/>CorrelationId + Validation + RBAC/ABAC"]
    Web["apps/web (Next.js App Router)<br/>HttpOnly Cookie / Bearer"] -->|"HTTPS /api/v1/*"| Gateway

    Gateway --> PG[("PostgreSQL 16<br/>Prisma ORM")]
    Gateway --> Redis[("Redis 7<br/>RateLimit + Cache + BullMQ")]
    Gateway --> S3[("S3 / MinIO<br/>Certificates, Uploads, Docs")]

    Redis --> Workers["BullMQ Workers (in-process / separate worker entrypoint)<br/>ai-grading, notifications, vacancy-sync, analytics"]
    Workers --> PG
    Workers --> AI["Multi-Provider AI Layer<br/>OpenAI / Anthropic / GigaChat / Mock"]
    Workers --> HH["hh.ru Public API<br/>Vacancies & Market Sync"]
    Workers --> Push["Expo Push / FCM / SMTP"]
```

**Принципы мультиканальности:**
- **Единый контракт `/api/v1`:** никаких отдельных «мобильных» или «веб» эндпоинтов с дублирующей бизнес-логикой. Различия клиентов ограничиваются способом доставки токенов (Mobile: `Authorization: Bearer` + body refresh; Web: поддержка `HttpOnly; Secure; SameSite=Lax` cookie или Bearer) и пагинацией/фильтрами.
- **Общий `@career-nav/*` слой:** схемы валидации Zod (`@career-nav/shared-validation`), доменные правила расчёта поступления/скоринга (`@career-nav/domain`) и контракты DTO (`@career-nav/api-contracts`) используются на бэкенде и клиентах без расхождения бизнес-логики.
- **Сервер — единственный источник истины по правам и гейтам:** клиентский RBAC используется только для UX-навигации; все проверки ролей, подролей, владения ресурсом (IDOR), мультитенантности (`organizationId`) и гейта поступления (`ENROLLED`) выполняются на сервере.

---

## 2. Таблица соответствия Frontend ↔ Backend

Покрывает все 51 реализованный экран `apps/mobile` (см. [SCREEN_IMPLEMENTATION_MATRIX.md](../SCREEN_IMPLEMENTATION_MATRIX.md)) и все 10 репозиториев из `@career-nav/api-contracts`.

| Frontend-функция | Требуемый API | Backend-модуль | Сущности БД | Статус |
| --- | --- | --- | --- | --- |
| **Auth:** Вход, регистрация (`Student`, `Parent`, `Org`), операторский 2FA вход, продление сессии, refresh rotation, logout, сброс пароля, подтверждение email | `POST /api/v1/auth/login`, `POST /api/v1/auth/operator/login`, `POST /api/v1/auth/operator/extend-session`, `POST /api/v1/auth/register`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `POST /api/v1/auth/verify-email`, `GET /api/v1/me` | `AuthModule` | `users`, `sessions`, `verification_tokens`, `user_mfa_secrets`, `organizations`, `org_members`, `parent_access_codes`, `parent_child_links`, `consents`, `audit_logs` | Implemented |
| **Student Profile & Onboarding:** Профиль, онбординг, расчёт `isMinor`, генерация кода родителя, вступление в группу, согласия | `GET/PATCH /api/v1/student/profile`, `POST /api/v1/student/parent-invite`, `POST /api/v1/student/groups/join`, `GET/POST /api/v1/student/consents` | `StudentModule`, `LegalModule` | `student_profiles`, `parent_access_codes`, `parent_child_links`, `group_memberships`, `legal_documents`, `consents`, `xp_transactions` | Implemented |
| **Roadmap & Gamification:** Личная траектория (`S42–S44`), отметка этапов, XP, уровни, стрики, сертификаты и достижения | `GET /api/v1/student/roadmap`, `POST /api/v1/student/roadmap/steps/:stepId/complete`, `GET /api/v1/student/achievements`, `GET /api/v1/student/gamification` | `RoadmapModule`, `GamificationModule` | `career_roadmaps`, `roadmap_steps`, `xp_transactions`, `student_streaks`, `achievements`, `student_achievements`, `certificates` | Planned (B3) |
| **Diagnostics:** Центр диагностики, движок прохождения 100+ вопросов (`S09–S22`), пауза/сохранение, расчёт профиля навыков и рекомендаций | `GET /api/v1/diagnostics/active`, `GET /api/v1/diagnostics/attempts/current`, `POST /api/v1/diagnostics/attempts`, `PUT /api/v1/diagnostics/attempts/:id`, `POST /api/v1/diagnostics/attempts/:id/submit`, `GET /api/v1/diagnostics/results/latest`, `GET /api/v1/diagnostics/results/:id` | `DiagnosticsModule` | `diagnostics`, `skills`, `diagnostic_questions`, `diagnostic_options`, `diagnostic_weight_matrix`, `diagnostic_attempts`, `diagnostic_answers`, `diagnostic_results`, `student_skill_profiles` | Planned (B3) |
| **Education / Trials / Courses:** Каталог профпроб и курсов (`S23–S31`), запись, уроки (теория, видео, чек-лист), автотесты | `GET /api/v1/trials`, `GET /api/v1/trials/:id`, `POST /api/v1/trials/:id/enroll`, `POST /api/v1/trials/:id/lessons/:lessonId/complete`, `GET /api/v1/assignments/:id`, `POST /api/v1/assignments/:id/auto-submit` | `EducationModule` | `courses`, `course_specialties`, `lessons`, `course_enrollments`, `lesson_completions`, `assignments`, `rubrics`, `rubric_criteria`, `assignment_submissions`, `certificates` | Planned (B4) |
| **Assignments, AI Grading & Appeals:** Отправка практических работ (`S32–S40`), ИИ-оценка по рубрике, апелляции, чат с проверяющим | `POST /api/v1/assignments/:id/submissions`, `GET /api/v1/submissions/:id`, `POST /api/v1/submissions/:id/appeal`, `GET /api/v1/submissions/:id/messages`, `POST /api/v1/submissions/:id/messages` | `EducationModule`, `AiModule` | `assignment_submissions`, `submission_rubric_scores`, `submission_messages`, `ai_grading_jobs`, `file_assets` | Planned (B4/B5) |
| **Career, Specialties & Admission:** Каталог специальностей Колледжа ГУАП (СПО), калькулятор 9/11 кл. (средний балл аттестата 3.00–5.00, бюджет/платно), заявка и статус зачисления | `GET /api/v1/specialties`, `GET /api/v1/specialties/:code`, `GET /api/v1/specialties/:code/admission-chance`, `POST /api/v1/admission/enrollment`, `GET /api/v1/admission/status` | `SpecialtiesModule`, `AdmissionModule` | `specialties`, `specialty_passing_scores`, `enrollment_requests`, `student_profiles` | Implemented |
| **Labor Market & Vacancies (ENROLLED Gate):** Аналитика рынка труда, витрина стажировок/вакансий hh.ru (строгий `403` без `ENROLLED`), избранное | `GET /api/v1/career/market`, `GET /api/v1/career/vacancies`, `GET /api/v1/career/vacancies/:id`, `POST /api/v1/career/vacancies/:id/save` | `CareerModule`, `LaborMarketModule` | `vacancy_cache`, `saved_vacancies`, `market_analytics_snapshots`, `student_profiles` | Planned (B4/B5) |
| **AI Assistant «Нави»:** Диалоги, отправка сообщений, структурированные планы, память контекста, safety/usage лимиты | `GET /api/v1/ai/threads`, `GET /api/v1/ai/threads/:id/messages`, `POST /api/v1/ai/threads/messages`, `DELETE /api/v1/ai/threads/:id` | `AiModule` | `ai_conversations`, `ai_messages`, `ai_user_memory`, `ai_prompt_templates`, `ai_tool_calls`, `ai_usage_logs`, `ai_safety_events` | Planned (B5) |
| **Parent Contour:** Список детей, привязка по коду (`P01`, `P08`), отчёт и профпробы ребёнка (`P02–P03`), согласия 152-ФЗ (`P04–P06`) | `GET /api/v1/parent/children`, `POST /api/v1/parent/children/link`, `GET /api/v1/parent/children/:childId/report`, `GET /api/v1/parent/children/:childId/trials`, `GET /api/v1/parent/consents`, `POST /api/v1/parent/consents/:id/sign`, `POST /api/v1/parent/consents/:id/withdraw` | `ParentModule`, `LegalModule` | `parent_profiles`, `parent_child_links`, `parent_access_codes`, `consents`, `legal_documents`, `audit_logs` | Planned (B3) |
| **Organization — ORG_ADMIN:** Дашборд организации, реквизиты, сотрудники, назначение подролей, инвайт-ссылки (`O01–O07`) | `GET /api/v1/org/dashboard`, `PATCH /api/v1/org/settings`, `GET /api/v1/org/staff`, `PATCH /api/v1/org/staff/:memberId/roles`, `POST /api/v1/org/invites`, `POST /api/v1/org/invites/:token/accept` | `OrganizationModule` | `organizations`, `org_members`, `org_invites`, `org_verifications`, `audit_logs` | Planned (B4) |
| **Organization — METHODIST:** Конструктор курсов, уроков, заданий, ИИ-рубрик, публикация и привязка специальностей (`O08–O15`) | `GET /api/v1/org/courses`, `POST /api/v1/org/courses`, `PATCH /api/v1/org/courses/:id`, `POST /api/v1/org/courses/:id/publish`, `PUT /api/v1/org/courses/:id/lessons`, `PUT /api/v1/org/assignments/:id/rubric` | `OrganizationModule`, `EducationModule` | `courses`, `course_specialties`, `lessons`, `assignments`, `rubrics`, `rubric_criteria` | Planned (B4) |
| **Organization — TEACHER_REVIEWER:** Очередь работ на проверку, рубрика, принятие/возврат, чат со студентом (`O16–O20`) | `GET /api/v1/org/reviews`, `GET /api/v1/org/reviews/:submissionId`, `POST /api/v1/org/reviews/:submissionId/decision` | `OrganizationModule`, `EducationModule` | `assignment_submissions`, `submission_rubric_scores`, `submission_messages`, `notifications` | Planned (B4) |
| **Organization — CURATOR:** Учебные группы, состав, прогресс студентов, инвайт-коды групп, заметки куратора (`O21–O24`) | `GET /api/v1/org/groups`, `POST /api/v1/org/groups`, `GET /api/v1/org/groups/:id`, `POST /api/v1/org/groups/:id/invite-code/regenerate`, `POST /api/v1/org/groups/:id/notes` | `OrganizationModule` | `student_groups`, `group_memberships`, `curator_notes` | Planned (B4) |
| **Organization — ADMISSIONS_CAREER:** Реестр заявок на зачисление, подтверждение/отклонение, проходные баллы и квоты мест (`O25–O30`) | `GET /api/v1/org/:orgId/admissions`, `POST /api/v1/org/:orgId/admissions/confirm`, `GET /api/v1/org/:orgId/specialties`, `PATCH /api/v1/org/:orgId/specialties/:id/passing-scores`, `PATCH /api/v1/org/:orgId/specialties/:specialtyId/quota` | `OrganizationsModule`, `AdmissionModule`, `SpecialtiesModule` | `enrollment_requests`, `student_profiles`, `specialties`, `specialty_passing_scores`, `notifications`, `audit_logs` | Implemented |
| **Platform Admin:** KPI/SLA дашборд, организации, верификация, банк вопросов, юр. документы и реестр согласий, AI-монитор, аудит, feature flags | `GET /api/v1/admin/metrics/system`, `GET /api/v1/admin/organizations`, `GET /api/v1/admin/organizations/pending`, `PATCH /api/v1/admin/organizations/:id/verify`, `GET/POST/PATCH/DELETE /api/v1/admin/diagnostic-questions`, `GET/POST/PATCH/DELETE /api/v1/admin/legal-documents`, `GET /api/v1/admin/consents`, `GET /api/v1/admin/ai/requests`, `GET /api/v1/admin/audit-logs`, `GET/PATCH /api/v1/admin/feature-flags` | `AdminModule` | `organizations`, `org_verifications`, `diagnostic_questions`, `legal_documents`, `consents`, `ai_usage_logs`, `ai_safety_events`, `audit_logs`, `feature_flags`, `system_settings` | Implemented |
| **Notifications:** Центр уведомлений, настройки каналов, регистрация push-токенов устройств | `GET /api/v1/notifications`, `POST /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`, `GET/PUT /api/v1/notifications/preferences`, `POST /api/v1/notifications/devices` | `NotificationsModule` | `notifications`, `notification_preferences`, `device_tokens` | Planned (B3/B5) |
| **Storage / Files:** Загрузка вложений заданий, документов поступления, документов полномочий организаций, скачивание сертификатов | `POST /api/v1/storage/presign-upload`, `POST /api/v1/storage/confirm`, `GET /api/v1/storage/:fileId/download-url`, `DELETE /api/v1/storage/:fileId` | `StorageModule` | `file_assets` | Planned (B2/B5) |

---

## 3. Журнал расхождений (Discrepancy Log: Mobile Mock/Types ↔ Backend v2.2 Spec)

Во время аудита `packages/shared-types`, `packages/shared-validation`, `packages/api-contracts`, `packages/domain` и `apps/mobile/src/services/mock/*` выявлено **14 расхождений** между текущими мобильными моками и целевой спецификацией Backend v2.2. Ниже зафиксировано архитектурное решение по каждому пункту:

| # | Область | Текущее состояние (Mobile Mock / Shared Types) | Требование Backend v2.2 Spec | Архитектурное решение |
| --- | --- | --- | --- | --- |
| **D-01** | **Роль организации** | `UserRole` включает `'ORGANIZATION'` и `'GUEST'` (`packages/shared-types/src/auth.ts`). | В БД строго 4 роли: `STUDENT`, `PARENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`. Роль `EMPLOYER` запрещена; `GUEST` не хранится в БД. | В PostgreSQL/Prisma канонический enum `UserRole = STUDENT \| PARENT \| ORG_MEMBER \| PLATFORM_ADMIN`. В Wave B2/B6 обновляем `@career-nav/shared-types` (добавляем `ORG_MEMBER` как канонический, `GUEST` остаётся клиентским состоянием без сессии) и обеспечиваем синхронное обновление `apps/mobile` в Wave B6. |
| **D-02** | **Гейт вакансий (`ENROLLED` vs `CONFIRMED`)** | `StudentProfile.enrollmentStatus` имеет значения `NOT_APPLIED \| PENDING \| CONFIRMED \| REJECTED`; `canAccessVacancies()` проверяет `'CONFIRMED'`. | Серверный `EnrolledStudentGuard` возвращает `403 FORBIDDEN` на `/api/v1/career/vacancies*`, если статус студента не подтверждён сервером как `ENROLLED`. | В `student_profiles.enrollment_status` используем `NOT_APPLIED \| PENDING \| ENROLLED \| REJECTED`. Подтверждение заявки в `enrollment_requests` (`status = CONFIRMED`) атомарно переводит `student_profiles.enrollment_status` в `ENROLLED`. В Wave B6 выравниваем `canAccessVacancies()` в `@career-nav/domain` на `'ENROLLED'`. |
| **D-03** | **Единый конверт ответа API** | `ApiSuccessResponse<T>` содержит `{ data, meta: { requestId, timestamp } }`; `ApiErrorEnvelope` — `{ error: { ... } }` (без `success` и `correlationId`). | Унифицированный конверт `{ success: true, data, meta, correlationId }` и `{ success: false, error, correlationId }`. | `TransformResponseInterceptor` и `GlobalExceptionFilter` в NestJS всегда возвращают `success`, `correlationId` (дублируется в заголовке `X-Correlation-Id`), `meta` (`requestId`, `timestamp`). Контракт `@career-nav/api-contracts` расширяется обратно-совместимо в Wave B2. |
| **D-04** | **Проходные баллы 9/11 кл. + бюджет/платно** | `Specialty` хранит одно поле `cutoffScoreLastYear: number`. | Поддержка 9 и 11 класса (средний балл аттестата СПО `3.00–5.00`), разделение `BUDGET` / `PAID` и истории по годам. | Нормализованная таблица `specialty_passing_scores` (`year`, `baseGrade: GRADE_9 \| GRADE_11`, `fundingType: BUDGET \| PAID`, `studyForm`, `passingScore`, `placesCount`). В DTO `Specialty` сохраняем вычисляемое поле `cutoffScoreLastYear` для совместимости и добавляем массив `passingScores`. |
| **D-05** | **Режимы проверки заданий** | `AssignmentCheckMode = 'AUTO_TEST' \| 'AI_RUBRIC' \| 'MANUAL_REVIEW'`; мок проверяет `AI_RUBRIC` синхронно. | Режимы `AUTO`, `AI_RUBRIC`, `MANUAL`; `AI_RUBRIC` выполняется асинхронно через очередь BullMQ с идемпотентностью и возможностью апелляции. | В PostgreSQL enum `AssignmentEvaluationMode = AUTO \| AI_RUBRIC \| MANUAL`. При отправке `AI_RUBRIC` сервер создаёт `assignment_submissions (status = AI_PENDING)` и ставит задачу в очередь `ai-grading` (BullMQ), возвращая `202 Accepted` с текущим объектом submission. |
| **D-06** | **Код привязки родителя (формат, TTL, одноразовость)** | `DATA_MODEL.md` упоминает `NAVI-XXXX-XXXX`, `shared-validation` — `^[A-Z0-9]{6,8}$`; мок `parentRepo.ts` не запрещает повторное использование кода (`usedAt` не проверяется!). | TTL 24 часа, строгая одноразовость, отзыв студентом, защита от перебора (rate limit). | В БД `parent_access_codes` хранит нормализованный код (6–8 символов, при вводе удаляются дефисы и префикс `NAVI-`), `expires_at = now() + 24h`, `used_at`, `revoked_at`. Погашение выполняется атомарным `UPDATE ... WHERE used_at IS NULL AND revoked_at IS NULL AND expires_at > now()`. |
| **D-07** | **Ротация Refresh-токенов и Reuse Detection** | Мок `authRepo.ts` просто удаляет ключ из map без отслеживания семейства токенов; `logout()` не отзывает токен на сервере. | JWT Access 15m + Refresh 30d (SHA-256 hash в `sessions`), ротация при каждом refresh, при повторном использовании (reuse) — отзыв всей семьи токенов. | Таблица `sessions` содержит `token_family_id`, `refresh_token_hash`, `replaced_by_session_id`, `revoked_at`, `revoke_reason`. Повторное предъявление отозванного/заменённого токена мгновенно отзывает все сессии данного `token_family_id` и пишет `CRITICAL` событие в `audit_logs`. |
| **D-08** | **IDOR в согласиях родителя и 152-ФЗ** | В моке `parentRepo.signConsent` / `withdrawConsent` ищут согласие только по `consentId` без проверки связи родитель↔ребёнок. | Строгая проверка владения (`ParentChildGuard`), аудит IP/User-Agent и версии документа при подписании/отзыве. | Сервер проверяет активный `parent_child_links` перед любым действием родителя с согласием или отчётом ребёнка. В `consents` фиксируются `document_version`, `signer_user_id`, `ip_hash`, `user_agent`, `signed_at`, `withdrawn_at`. |
| **D-09** | **Банк вопросов диагностики (100+ вопросов)** | В моке ~10 вопросов, веса зашиты в JSON `weightMap` внутри варианта ответа. | Банк 100+ вопросов, нормализованная матрица весов, версионирование, детерминированный серверный скоринг. | Таблицы `diagnostics`, `skills`, `diagnostic_questions`, `diagnostic_options`, `diagnostic_weight_matrix`, `diagnostic_attempts`, `diagnostic_answers`, `diagnostic_results`. Запрет изменения опубликованных ответов завершённой попытки. |
| **D-10** | **Защита от двойного начисления XP и стриков** | В моке `profile.xp += reward` вызывается напрямую, без журнала транзакций и защиты от дублей. | Идемпотентное начисление XP, расчёт уровней и стриков без гонок и дублей. | Таблица `xp_transactions` с уникальным ключом `UNIQUE(student_id, source_type, source_id)` + `student_streaks` + атомарное обновление `student_profiles.xp` в одной PostgreSQL-транзакции. |
| **D-11** | **Мультитенантность организаций и очередь проверок** | В моке `listReviewQueue` возвращает работы всех организаций без фильтра `organizationId`; `createInviteLink` не сохраняет инвайт в БД. | Жёсткая изоляция арендатора (`organizationId`) во всех запросах организации; персистентные инвайты и заметки куратора. | `OrgMembershipGuard` извлекает `organizationId` из подтверждённого `org_members`, все запросы курсов/проверок/групп/заявок фильтруются по `organization_id`. Добавлены таблицы `org_invites`, `group_memberships`, `curator_notes`. |
| **D-12** | **Операторский 2FA (`PLATFORM_ADMIN`)** | В моке захардкожен `DEMO_TOTP_CODE = '123456'`. | Настоящий RFC 6238 TOTP с зашифрованным секретом, 30-мин сессия, аудит каждого действия. | Таблица `user_mfa_secrets` (AES-256-GCM зашифрованный секрет + хэши backup-кодов), проверка TOTP с окном ±1 шаг (30с) и защитой от повтора использованного кода (Redis). |
| **D-13** | **Загрузка файлов и вложений** | Клиент передаёт произвольные URL (`attachmentUrls`, `documentUrl`) без загрузки на сервер. | Безопасная загрузка в S3/MinIO через presigned URLs, проверка MIME/размера, контроль доступа. | `StorageModule` + таблица `file_assets`: клиент запрашивает presigned PUT URL -> загружает в S3/MinIO -> вызывает `POST /storage/confirm` -> привязывает `fileAssetId` к сущности. |
| **D-14** | **Рынок труда и hh.ru** | В моке статический массив вакансий и рыночной аналитики. | Периодическая синхронизация с hh.ru API, кэширование в PostgreSQL (`vacancy_cache`), fallback при недоступности внешнего API. | `LaborMarketModule` + BullMQ cron job `vacancy-sync` обновляют `vacancy_cache` и `market_analytics_snapshots`; API всегда читает из БД/Redis с нулевой зависимостью latency от hh.ru. |

---

## 4. Структура модульного монолита NestJS (`apps/api`)

```text
apps/api/
├── prisma/
│   ├── schema.prisma              # Полная схема PostgreSQL 16
│   ├── migrations/                # Иммутабельные SQL-миграции
│   └── seed.ts                    # Идемпотентный сидер (ГУАП, 100+ вопросов, 4 роли, 5 подролей)
├── src/
│   ├── main.ts                    # Bootstrap, Helmet, CORS, Validation, Swagger, Shutdown hooks
│   ├── app.module.ts              # Корневой модуль
│   ├── common/
│   │   ├── config/                # Zod-валидируемый ConfigService (env schema)
│   │   ├── decorators/            # @CurrentUser, @Roles, @OrgSubRoles, @Public, @Idempotent
│   │   ├── filters/               # GlobalExceptionFilter (единый ApiErrorEnvelope + Prisma error mapping)
│   │   ├── guards/                # JwtAuthGuard, RolesGuard, OrgMembershipGuard, ParentChildGuard, EnrolledStudentGuard
│   │   ├── interceptors/          # CorrelationIdInterceptor, TransformResponseInterceptor, IdempotencyInterceptor, AuditInterceptor
│   │   ├── logger/                # Pino structured logger с redaction PII/токенов/паролей
│   │   ├── pipes/                 # ZodValidationPipe + class-validator ValidationPipe
│   │   └── prisma/                # PrismaModule, PrismaService (soft-delete helper, $transaction helper)
│   ├── infrastructure/
│   │   ├── redis/                 # RedisModule (rate limit store, cache, locks, TOTP replay guard)
│   │   ├── queues/                # BullMQModule (ai-grading, notifications, vacancy-sync, analytics)
│   │   ├── storage/               # StorageModule (S3/MinIO client, presigned URLs, file_assets)
│   │   └── hh/                    # HhClientModule (hh.ru HTTP client с retry/circuit breaker)
│   └── modules/
│       ├── health/                # GET /api/v1/health (liveness) & /ready (DB + Redis + S3 checks)
│       ├── auth/                  # AuthController -> AuthService -> SessionRepository
│       ├── users/                 # UsersService (базовые операции профиля, смена пароля)
│       ├── legal/                 # LegalController/Service (документы 152-ФЗ, согласия)
│       ├── student/               # StudentController/Service (профиль, онбординг, код родителя)
│       ├── diagnostics/           # DiagnosticsController/Service (банк 100+, попытки, скоринг)
│       ├── roadmap/               # RoadmapController/Service (траектория, автопродвижение)
│       ├── gamification/          # GamificationService (XP ledger, уровни, стрики, ачивки)
│       ├── education/             # Trials/Courses/Lessons/Assignments/Submissions/Rubrics/Certificates
│       ├── career/                # Specialties, PassingScores, AdmissionCalculator, Enrollment, Vacancies, Market
│       ├── ai/                    # Multi-provider LLM gateway, Navi Chat, Memory, PromptTemplates, Grading Worker, Safety
│       ├── parent/                # ParentController/Service (дети, отчёты, согласия)
│       ├── organization/          # 5 подролей: Staff, Invites, Courses, Reviews, Groups, CuratorNotes, Admissions
│       ├── notifications/         # In-app, Push (Expo/FCM), Email (SMTP), Preferences, DeviceTokens
│       └── admin/                 # Platform Admin: KPI, Orgs verification, Question bank, Legal, AI Monitor, Audit, Flags
├── test/
│   ├── unit/                      # Unit-тесты сервисов и гвардов
│   └── e2e/                       # Интеграционные тесты с реальным PostgreSQL (Supertest)
├── package.json
└── tsconfig.json
```

### 4.1 Слои внутри каждого модуля (`Controller -> Service -> Repository/Prisma`)
1. **Controller:** только маршрутизация, парсинг параметров/DTO (Zod / `class-validator`), декларация гвардов (`@Roles`, `@OrgSubRoles`) и Swagger-метаданные. Никаких прямых вызовов Prisma в контроллерах.
2. **Service:** бизнес-логика, проверка ABAC/владения ресурсом, оркестрация транзакций (`prisma.$transaction`), вызов доменных функций из `@career-nav/domain`, постановка фоновых задач в BullMQ и запись `AuditLog`.
3. **Repository / Prisma Layer:** инкапсуляция сложных запросов, строгое соблюдение фильтров `deletedAt: null` и `organizationId`, маппинг доменных ошибок БД (`P2002` -> `CONFLICT`, `P2025` -> `NOT_FOUND`).

---

## 5. Сквозные инженерные стандарты

### 5.1 Версионирование и конверты ответов (`/api/v1`)
- Все бизнес-маршруты префиксируются `/api/v1/`.
- **Успешный ответ:**
```json
{
  "success": true,
  "data": { "...": "..." },
  "meta": {
    "requestId": "req_01J...",
    "timestamp": "2026-12-04T11:30:00.000Z"
  },
  "correlationId": "corr_01J..."
}
```
- **Ответ с ошибкой:**
```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "Каталог вакансий доступен после подтверждения статуса зачисления",
    "fieldErrors": [],
    "retryable": false
  },
  "meta": {
    "requestId": "req_01J...",
    "timestamp": "2026-12-04T11:30:00.000Z"
  },
  "correlationId": "corr_01J..."
}
```
- Заголовок `X-Correlation-Id` принимается от клиента (если валидный UUID/nanoid) или генерируется сервером, прокидывается в AsyncLocalStorage, Pino-логи, BullMQ job metadata и `audit_logs`.

### 5.2 Транзакции, Идемпотентность и Логирование
- **PostgreSQL-транзакции (`$transaction`):** обязательны для многошаговых мутаций (регистрация + создание профиля + roadmap + согласие; подтверждение зачисления + обновление `student_profiles.enrollment_status` + уведомление + аудит; завершение урока + начисление XP + выдача сертификата; погашение кода родителя + создание `ChildLink`).
- **Idempotency Keys:** для критичных POST-мутаций (`POST /assignments/:id/submissions`, `POST /diagnostics/attempts/:id/submit`, `POST /admission/enrollment`, `POST /ai/threads/messages`) поддерживается заголовок `Idempotency-Key` (хранится в Redis с TTL 24h по ключу `idem:{userId}:{route}:{key}`) плюс уникальные ограничения в PostgreSQL.
- **Логирование без PII и секретов:** Pino redaction-список жестко маскирует `authorization`, `cookie`, `password`, `refreshToken`, `accessToken`, `totpCode`, `secret`, `inn`, `birthDate`, `phone`, `email` (в production email маскируется как `a***@guap.ru` в info-логах).

---

## 6. Дорожная карта реализации (Waves B2–B6)

| Волна | Область реализации | Зависимости | Ключевые артефакты и критерии готовности |
| --- | --- | --- | --- |
| **Wave B1 (Текущая)** | Архитектура, аудит, PostgreSQL ER-схема, Auth/RBAC, 5 ADR | — | `docs/backend/*`, утверждённый список таблиц и контрактов |
| **Wave B2** | Каркас `apps/api`, `docker-compose.yml` (PG 16, Redis 7, MinIO), полная Prisma-схема + миграции + сидер ГУАП (100+ вопросов), `AuthModule`, `StorageModule`, `HealthModule`, расширение `@career-nav/api-contracts` | B1 | Поднимающийся стек, проходящие миграции/seed, JWT rotation + reuse detection + TOTP 2FA + RBAC/ABAC гварды, unit/e2e тесты Auth |
| **Wave B3** | `StudentModule`, `LegalModule`, `DiagnosticsModule`, `RoadmapModule`, `GamificationModule`, `ParentModule`, `NotificationsModule` (базовый in-app + preferences + devices) | B2 | Полный цикл студента и родителя, 100+ вопросов диагностики с серверным скорингом, идемпотентный XP, 152-ФЗ согласия |
| **Wave B4** | `EducationModule` (Courses, Trials, Lessons, Assignments, Rubrics, AutoTest, Submissions, Appeals, Certificates), `CareerModule` + `AdmissionModule` (9/11 PassingScores, Calculator, EnrollmentRequest, `EnrolledStudentGuard` 403), `OrganizationModule` (все 5 подролей) | B2, B3 | Полный учебный и приёмный цикл, мультитенантная изоляция организаций, 403 на вакансиях без `ENROLLED` |
| **Wave B5** | `AiModule` (multi-provider LLM gateway, Navi Chat, Memory, PromptTemplates, BullMQ `ai-grading` worker, Safety/Usage), `LaborMarketModule` (hh.ru sync worker + `vacancy_cache`), `AdminModule` (верификация, банк вопросов, юр. доки, AI-монитор, аудит, feature flags), Push/Email workers | B2, B3, B4 | Полный ИИ-контур с fallback/mock провайдером, фоновые очереди BullMQ, операторская панель |
| **Wave B6** | Интеграция `apps/mobile` (`HttpRepositoryContainer` для `EXPO_PUBLIC_DATA_SOURCE=api`), выравнивание `ORG_MEMBER` / `ENROLLED` в `@career-nav/*`, E2E smoke-тесты Mobile↔API, Swagger/OpenAPI экспорт, финализация QA | B2–B5 | Переключение `mock -> api` без правки UI-экранов, 100% green `typecheck`, `lint`, `test` по всему монорепозиторию |
