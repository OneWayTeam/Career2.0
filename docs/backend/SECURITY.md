# Информационная безопасность, защита API и технические меры 152-ФЗ — Career Navigator 2.0

> **Реализация:** [`apps/api/src/common/guards/`](../../apps/api/src/common/guards/), [`apps/api/src/modules/auth/`](../../apps/api/src/modules/auth/), [`apps/api/src/modules/audit/`](../../apps/api/src/modules/audit/), [`apps/api/src/modules/ai/ai-safety.service.ts`](../../apps/api/src/modules/ai/ai-safety.service.ts), [`apps/api/src/storage/`](../../apps/api/src/storage/)  
> **Верификация:** E2E-набор [`apps/api/test/security.e2e-spec.ts`](../../apps/api/test/security.e2e-spec.ts) (10 автотестов по всем 9 обязательным сценариям безопасности)  
> **Связанные документы:** [AUTH_AND_RBAC.md](./AUTH_AND_RBAC.md), [AI_MODULE.md](./AI_MODULE.md), [STORAGE.md](./STORAGE.md), [ADR-B03](./ADR/ADR-B03-auth-jwt-rotation-rbac-abac.md).

---

## 1. Карта соответствия OWASP API Security Top 10 (2023)

| Категория OWASP API Top 10 | Угроза в домене Career Navigator 2.0 | Реализованная серверная мера защиты | Подтверждение в коде и тестах |
| --- | --- | --- | --- |
| **API1:2023 — Broken Object Level Authorization (IDOR)** | Чтение чужой попытки диагностики, чужой сдачи задания, чужого файла, непривязанного ребёнка или другой организации | `ParentChildGuard`, `OrgMembershipGuard`, проверки `ownerUserId === user.id` / `studentId === user.id` во всех сервисах | `security.e2e-spec.ts` (тесты №1, №2, №3, №8) |
| **API2:2023 — Broken Authentication** | Перебор паролей, кража refresh-токена, отсутствие отзыва сессий | `scrypt` + `timingSafeEqual`, блокировка аккаунта на 15 мин после 5 ошибок входа, SHA-256 хэши refresh-токенов, ротация и отзыв всей семьи токенов при повторном предъявлении (`Reuse Detection`) | `auth.service.ts`, `auth-rbac.spec.ts`, `flows.e2e-spec.ts` (Flow 3) |
| **API3:2023 — Broken Object Property Level Authorization (Mass Assignment)** | Попытка клиента передать `role: 'PLATFORM_ADMIN'`, `enrollmentStatus: 'ENROLLED'`, `xp: 99999` или `verificationStatus: 'APPROVED'` в JSON body | Глобальный `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })` + строгие Zod-схемы `.strict()` (`updateMeSchema`, `updateStudentProfileSchema`, `updateOrganizationSchema`), запрет саморегистрации `PLATFORM_ADMIN` (`403`) | `users.dto.ts`, `student.dto.ts`, `auth.service.ts` |
| **API4:2023 — Unrestricted Resource Consumption** | Флуд запросов к API, исчерпание бюджета токенов LLM, загрузка гигантских файлов | `@nestjs/throttler` (`120 req/min`), суточные лимиты ИИ (`AI_DAILY_REQUEST_LIMIT`, `AI_DAILY_TOKEN_LIMIT`), лимиты размера файлов `5 МБ` (аватар) / `20 МБ` (вложение), верхние границы `limit` в пагинации (`≤100..200`) | `app.module.ts`, `ai-safety.service.ts`, `storage.dto.ts` |
| **API5:2023 — Broken Function Level Authorization** | Вызов `PLATFORM_ADMIN` эндпоинта методистом, оценка работ куратором, управление ролями проверяющим, доступ к вакансиям без статуса `ENROLLED` | Глобальные `JwtAuthGuard` + `RolesGuard`, декоратор `@OrgSubRoles(...)` в `OrgMembershipGuard`, серверный гейт `EnrolledStudentGuard` | `security.e2e-spec.ts` (тесты №4, №5, №6, №7) |
| **API6:2023 — Unrestricted Access to Sensitive Business Flows** | Повторное начисление XP при дублировании запроса, многократное погашение одноразового кода родителя | Уникальный индекс `xp_transactions (student_id, source_type, source_id)`, идемпотентность `Idempotency-Key` на сдаче работ, атомарное погашение `parent_access_codes` в транзакции | `security.e2e-spec.ts` (тест №9), `core-business.spec.ts` |
| **API7:2023 — Server Side Request Forgery (SSRF) / Unsafe URLs** | Генерация ИИ вредоносных/внешних ссылок, загрузка активного HTML/SVG в хранилище | Строгий allowlist внутренних маршрутов `isAllowedAppRoute()` в `AiToolsService`, блокировка `://`, `..`, `javascript:`; запрет HTML/SVG и исполняемых заголовков по magic bytes | `ai-tools.service.ts`, `storage.dto.ts` |
| **API8:2023 — Security Misconfiguration** | Отсутствие защитных HTTP-заголовков, слабые секреты в production, открытые порты БД, утечка stack trace | `helmet()` в `main.ts`, `GlobalExceptionFilter` без stack trace, проверка длины JWT-секретов `≥32` символов в `env.config.ts` при `NODE_ENV=production`, `read_only: true` и закрытые порты в `docker-compose.prod.yml` | `main.ts`, `env.config.ts`, `docker-compose.prod.yml` |
| **API9:2023 — Improper Inventory Management** | Неконтролируемые теневые маршруты, устаревшие версии промптов и документов | Единый префикс `/api/v1`, автогенерация OpenAPI `/api/docs-json`, отключение Swagger в production (`SWAGGER_ENABLED=false`), частичные уникальные индексы активных версий | `main.ts`, `migration.sql` |
| **API10:2023 — Unsafe Consumption of APIs (LLM & `hh.ru`)** | Доверие завышенному баллу или битому JSON от LLM, утечка API-ключей в ошибках, падение при сбое `hh.ru` | Проверка каждого критерия рубрики `0 <= score <= maxScore` и пересчёт суммы на сервере (`AiGradingService`), `sanitizeProviderError()`, таймауты и fallback на срез PostgreSQL в `HhAdapter` | `ai-grading.service.ts`, `hh.adapter.ts`, `ai.spec.ts` |

---

## 2. Ключевые механизмы защиты серверной части

### 2.1 Защита от SQL-инъекций (SQLi)
Все обращения к PostgreSQL выполняются через параметризованный клиент **Prisma ORM** (`PrismaService`). Единственный низкоуровневый запрос готовности в `HealthController` использует безопасный шаблонный литерал Prisma ``this.prisma.$queryRaw`SELECT 1` `` без пользовательских параметров. Динамическая склейка SQL-строк в проекте отсутствует.

### 2.2 Хэширование паролей, защита от перебора и ротация сессий
- **Пароли:** хэшируются функцией `hashPassword()` (`node:crypto.scrypt` со случайной 16-байтовой солью) и сверяются через `crypto.timingSafeEqual()`, исключая атаки по времени (timing attacks).
- **Brute-Force Lockout и Anti-Enumeration:** после `LOGIN_MAX_FAILED_ATTEMPTS` (`5`) неудачных попыток аккаунт блокируется на `LOGIN_LOCKOUT_MINUTES` (`15` минут, поле `users.locked_until`), а в `audit_logs` пишется событие `WARNING`. При входе и сбросе пароля сервер возвращает идентичные ответы для существующих и несуществующих email.
- **Ротация Refresh-токенов и Reuse Detection:** в таблице `sessions` хранится только `sha256(refreshToken)`. Каждый вызов `POST /api/v1/auth/refresh` выпускает новую сессию в том же `token_family_id` и помечает старую как ротированную (`replaced_by_session_id`). Повторное предъявление уже ротированного или отозванного токена расценивается как компрометация и мгновенно отзывает **все сессии данного `token_family_id`** с записью `CRITICAL` события в `audit_logs`.

### 2.3 Заголовки безопасности, CORS и Rate Limiting
- **HTTP Headers:** middleware `helmet()` в [`main.ts`](../../apps/api/src/main.ts) устанавливает `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy` и скрывает `X-Powered-By`.
- **CORS:** настраивается списком разрешённых источников `CORS_ORIGINS` (включая `http://localhost:3001,http://127.0.0.1:3001` для `apps/web`; обязателен в `docker-compose.prod.yml`).
- **Rate Limiting:** глобальный `ThrottlerGuard` (`@nestjs/throttler`) ограничивает частоту запросов (`120` запросов в минуту), дополняясь прикладными суточными лимитами модуля ИИ.

### 2.4 Безопасность ИИ и редактирование секретов в логах
- **Prompt Injection & Minor Safety:** `AiSafetyService` блокирует попытки переопределения системной роли, эксфильтрации системного промпта, jailbreak-конструкции и контент, запрещённый для несовершеннолетних (`is_minor = true`), сохраняя редактированный след в `ai_safety_events`.
- **Редактирование секретов и ПДн:**
  - `sanitizeProviderError()` маскирует заголовки `Bearer`, `Basic`, `key=` и ключи `sk-*` в ошибках внешних провайдеров;
  - `stripSensitivePiiText()` вырезает email, телефоны и паспортные серии/номера перед отправкой контекста в LLM;
  - на мобильном клиенте `logger.redact` рекурсивно заменяет значения ключей `password|token|secret|authorization|cookie|totp|accesscode|inn|birthdate` на `[REDACTED]`;
  - IP-адреса пользователей нигде не хранятся в открытом виде — в `sessions`, `consents` и `audit_logs` сохраняется только односторонний хэш `ip_hash = sha256(ip)`.

---

## 3. Технические меры по ФЗ-152 «О персональных данных»

В архитектуре бэкенда реализованы следующие **программно-технические механизмы** поддержки требований законодательства РФ о персональных данных и защите несовершеннолетних:

1. **Версионированный реестр документов и юридически значимый журнал согласий:** таблицы `legal_documents` (`PRIVACY_POLICY`, `TERMS_OF_USE`, `MINOR_DATA_CONSENT`, `AI_PROCESSING_NOTICE`) и `consents` фиксируют конкретную версию документа, субъекта (`subject_user_id`), подписанта (`signer_user_id`), `signed_at`, `withdrawn_at`, причину отзыва, `ip_hash` и `user_agent`.
2. **Контур законного представителя несовершеннолетнего:** серверный расчёт `student_profiles.is_minor` по дате рождения, одноразовый код привязки родителя с TTL 24 часа (`parent_access_codes`), гранулярная область видимости (`can_view_diagnostics`, `can_view_trials`, `can_view_roadmap`) и подписание/отзыв `MINOR_DATA_CONSENT` родителем.
3. **Минимизация и обезличивание ПДн при обращении к ИИ:** `StudentContextBuilder` не передаёт ФИО, email, телефон и дату рождения во внешние LLM; поддерживается отечественный провайдер `GigaChatAdapter` и полностью локальный контур Docker (PostgreSQL 16 + Redis 7 + MinIO на российских серверах).
4. **Право на удаление управляемых данных:** мягкое удаление аккаунтов/файлов/диалогов и прямое удаление фактов памяти ИИ (`DELETE /api/v1/ai/memory/:factId`).

> [!IMPORTANT]
> **Важное правовое разграничение:** перечисленные выше механизмы представляют собой **техническую реализацию прикладных контролей безопасности и учёта согласий в коде платформы**. Сама по себе программная реализация **не заменяет** организационно-распорядительные меры оператора ПДн, формальную юридическую экспертизу текстов документов, подачу уведомления в Роскомнадзор, моделирование угроз и аттестацию информационной системы персональных данных (ИСПДн) в соответствии с ФЗ-152 и приказами ФСТЭК/ФСБ России перед промышленным вводом в эксплуатацию.

---

## 4. События централизованного журнала аудита (`audit_logs`)

Сервис [`AuditService`](../../apps/api/src/modules/audit/audit.service.ts) сохраняет неизменяемые записи с полями `actor_user_id`, `actor_role`, `organization_id`, `action`, `target_type`, `target_id`, `severity` (`INFO | WARNING | CRITICAL`), `ip_hash`, `correlation_id` и `metadata`:

| Домен | Примеры кодов `action` | Уровень `severity` |
| --- | --- | --- |
| Аутентификация и сессии | `AUTH_REGISTER`, `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_LOCKED`, `AUTH_LOGOUT_ALL`, `AUTH_PASSWORD_RESET`, `REFRESH_TOKEN_REUSE_DETECTED` | `INFO` / `WARNING` / `CRITICAL` |
| Родители и согласия 152-ФЗ | `PARENT_INVITE_CREATED`, `PARENT_CHILD_LINKED`, `PARENT_CONSENT_SIGNED`, `PARENT_CONSENT_REVOKED` | `INFO` / `WARNING` |
| Организации и приём | `ORG_UPDATED`, `ORG_INVITE_CREATED`, `ORG_MEMBER_ROLES_UPDATED`, `ADMISSION_ENROLLMENT_CONFIRMED` | `INFO` |
| Оператор `PLATFORM_ADMIN` | `ADMIN_ORGANIZATION_VERIFY`, `ADMIN_DIAGNOSTIC_QUESTION_CREATE/UPDATE/DELETE/IMPORT`, `ADMIN_LEGAL_DOCUMENT_CREATE/UPDATE/DELETE` | `INFO` / `WARNING` |
| Хранилище и уведомления | `STORAGE_UPLOAD_URL_ISSUED`, `STORAGE_DOWNLOAD_URL_ISSUED`, `STORAGE_FILE_DELETED`, `TELEGRAM_CHANNEL_CONNECTED`, `NOTIFICATION_CHANNELS_DELIVERED` | `INFO` |
| Очереди `BackgroundJobLog` | `BACKGROUND_JOB_ENQUEUED`, `BACKGROUND_JOB_DEDUPLICATED`, `BACKGROUND_JOB_PROCESSING`, `BACKGROUND_JOB_COMPLETED`, `BACKGROUND_JOB_FAILED`, `BACKGROUND_JOB_MOVED_TO_DLQ` | `INFO` / `WARNING` |
