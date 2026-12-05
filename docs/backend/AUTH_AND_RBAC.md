# Authentication, Session Security, RBAC & ABAC — Career Navigator 2.0

> **Статус:** Authoritative Security Specification (Wave B1)  
> **Связанные документы:** [ARCHITECTURE.md](./ARCHITECTURE.md), [DATABASE_DESIGN.md](./DATABASE_DESIGN.md), [ADR-B03](./ADR/ADR-B03-auth-jwt-rotation-rbac-abac.md), [USER_ROLES.md](../USER_ROLES.md).

---

## 1. Модель аутентификации и управления сессиями

### 1.1 Токены и сроки жизни (TTL)
| Артефакт | Формат | TTL | Хранение на сервере | Хранение на клиенте |
| --- | --- | --- | --- | --- |
| **Access Token** | JWT (HS256 / RS256, `sub`, `email`, `role`, `sid`, `iat`, `exp`) | **15 минут** | Stateless (проверка подписи) | Mobile: `Expo SecureStore`; Web: `HttpOnly; SameSite=Lax` cookie (`cn_access_token`) + опциональный `Authorization: Bearer` |
| **Refresh Token** | Криптостойкая строка 48 байт (`crypto.randomBytes(48).toString('base64url')`) | **30 дней** (для `PLATFORM_ADMIN` — **30 минут** `ADMIN_SESSION_TTL_MINUTES`, продлевается через `POST /api/v1/auth/operator/extend-session`) | **Только SHA-256 хэш** в `sessions.refresh_token_hash` (открытый токен в БД никогда не хранится) | Mobile: `Expo SecureStore`; Web: `HttpOnly; SameSite=Lax` cookie (`cn_refresh_token`, `Secure` в production) |
| **Operator 2FA** | RFC 6238 TOTP (6 цифр, шаг 30с, окно ±1; детерминированный dev-код `123456` при `NODE_ENV !== 'production'`) | 30 секунд | `user_mfa_secrets` (секрет зашифрован AES-256-GCM) | Authenticator app |

### 1.2 Ротация Refresh-токенов и обнаружение компрометации (Reuse Detection)
Каждый успешный `POST /api/v1/auth/refresh` выполняется внутри PostgreSQL-транзакции:
1. Вычисляется `hash = sha256(refreshToken)`.
2. Ищется запись в `sessions` по `refresh_token_hash`.
3. **Ветка A (Reuse Detection):** если запись найдена, но `revoked_at IS NOT NULL` ИЛИ `replaced_by_session_id IS NOT NULL` — это **повторное использование скомпрометированного токена**. Сервер:
   - Немедленно отзывает **всю семью токенов** (`UPDATE sessions SET revoked_at = now(), revoke_reason = 'TOKEN_REUSE_DETECTED' WHERE token_family_id = $1 AND revoked_at IS NULL`);
   - Записывает событие `CRITICAL` (`REFRESH_TOKEN_REUSE_DETECTED`) в `audit_logs`;
   - Возвращает `401 SESSION_EXPIRED`.
4. **Ветка B (Нормальная ротация):** если `revoked_at IS NULL`, `replaced_by_session_id IS NULL` и `expires_at > now()`:
   - Создаётся новая запись `sessions` с тем же `token_family_id`, `parent_session_id = old.id`, новым `refresh_token_hash` и свежим `expires_at`;
   - В старой записи выставляется `replaced_by_session_id = new.id`, `revoked_at = now()`, `revoke_reason = 'ROTATED'`;
   - Выпускается новая пара `{ accessToken, refreshToken }`.

### 1.3 Хэширование паролей, Brute-Force Lockout и Rate Limiting
- **Хэширование паролей:** `argon2id` (`memoryCost: 65536` (64 MiB), `timeCost: 3`, `parallelism: 1`) либо нативный `node:crypto.scrypt` (`N=16384, r=8, p=1`, 16-байтовая соль, `timingSafeEqual` при проверке) — в зависимости от наличия нативных бинарников на целевой платформе (см. [ADR-B03](./ADR/ADR-B03-auth-jwt-rotation-rbac-abac.md)).
- **Защита от перебора (Brute-Force Lockout):**
  - При 5 неудачных попытках входа подряд (`users.failed_login_attempts >= 5`) аккаунт временно блокируется на 15 минут (`users.locked_until = now() + 15m`), пишется `WARNING` в `audit_logs`.
  - Успешный вход сбрасывает `failed_login_attempts = 0` и `locked_until = NULL`.
  - Ответ при неверном email или пароле всегда одинаковый (`401 UNAUTHORIZED: Неверный адрес электронной почты или пароль`) — без раскрытия существования email (anti-enumeration).
- **Rate Limiting (`@nestjs/throttler` + Redis):**
  - `POST /api/v1/auth/login`, `POST /api/v1/auth/operator/login`, `POST /api/v1/auth/operator/extend-session`: глобальный лимит + строгий контроль перебора.
  - `POST /api/v1/auth/register`: лимитируется `ThrottlerGuard`.
  - `POST /api/v1/parent/children/link` (подбор кода доступа): `5 req / 15 min` по userId + IP.
  - `POST /api/v1/ai/threads/messages`: `20 req / 1 min` + дневная квота из `system_settings`.
  - Глобальный лимит API: `120 req / 1 min` на пользователя/IP.

---

## 2. Иерархия ролей (4 верхнеуровневых роли + 5 подролей)

### 2.1 Инварианты ролевой модели
1. В PostgreSQL существуют **ровно 4 роли (`UserRole`)**:
   - `STUDENT` — школьник, абитуриент, студент СПО/ВО.
   - `PARENT` — родитель / законный представитель.
   - `ORG_MEMBER` — сотрудник верифицированной (или ожидающей верификации) образовательной организации.
   - `PLATFORM_ADMIN` — оператор платформы (вход только через `/api/v1/auth/operator/login` с обязательным TOTP 2FA).
2. **Роль `EMPLOYER` навсегда исключена** из домена и не может быть добавлена.
3. **Запрет самоназначения ролей:** клиент никогда не передаёт `role` в теле регистрации или обновления профиля. Роль жёстко определяется выделенным эндпоинтом:
   - `POST /api/v1/auth/register/student` → всегда `STUDENT`.
   - `POST /api/v1/auth/register/parent` → всегда `PARENT` (требует валидный `childAccessCode`).
   - `POST /api/v1/auth/register/organization` → всегда `ORG_MEMBER` + `['ORG_ADMIN']` для новой организации со статусом `PENDING`.
   - Принятие инвайта `POST /api/v1/org/invites/:token/accept` → `ORG_MEMBER` с подролями из `org_invites.sub_roles`.
   - `PLATFORM_ADMIN` создаётся исключительно через CLI/seed или существующим оператором; саморегистрация невозможна.

### 2.2 Пять подролей `ORG_MEMBER` (`OrgSubRole`)
Сотрудник в `org_members` может иметь массив `sub_roles: OrgSubRole[]`. Каждое действие в `/api/v1/org/*` проверяет наличие конкретной требуемой подроли в БД/JWT:

| Подроль | Разрешённые эндпоинты `/api/v1/org/*` | Запрещено |
| --- | --- | --- |
| `ORG_ADMIN` | Dashboard, настройки организации, список/роли сотрудников, инвайты; чтение дашбордов курсов/групп/приёма | Не может обходить верификацию `PLATFORM_ADMIN` или видеть другие организации |
| `METHODIST` | CRUD курсов/профпроб, уроков, заданий, рубрик, публикация, привязка специальностей | Управление сотрудниками, проверка работ, подтверждение зачисления |
| `TEACHER_REVIEWER` | Очередь проверок организации, оценка по рубрике (`ACCEPTED` / `REVISION_REQUIRED`), чат по работе | Редактирование курсов/рубрик, управление группами/приёмом |
| `CURATOR` | CRUD учебных групп, состав, прогресс студентов группы, регенерация инвайт-кода группы, заметки куратора | Проверка работ, публикация курсов, подтверждение зачисления |
| `ADMISSIONS_CAREER` | Дашборд приёма, реестр заявок на зачисление, `CONFIRMED`/`REJECTED`, редактирование проходных баллов 9/11 кл. | Управление сотрудниками, курсами, группами |

---

## 3. Архитектура Guards & Policies (RBAC + ABAC)

Гварды NestJS применяются в строгом детерминированном порядке на каждом защищённом маршруте:

```mermaid
flowchart LR
    Req["HTTP Request"] --> Throttler["1. ThrottlerGuard<br/>(Redis Rate Limit)"]
    Throttler --> Jwt["2. JwtAuthGuard<br/>(Verify JWT, Session active,<br/>Admin 30m idle + MFA)"]
    Jwt --> Roles["3. RolesGuard<br/>(@Roles check)"]
    Roles --> Abac["4. Domain ABAC Guard<br/>(OrgMembershipGuard /<br/>ParentChildGuard /<br/>EnrolledStudentGuard)"]
    Abac --> Service["5. Service IDOR Check<br/>(ownerUserId / orgId / scope)"]
```

### 3.1 Спецификация каждого Guard
1. **`JwtAuthGuard` (глобальный, отключается только через `@Public()`):**
   - Извлекает `Authorization: Bearer <token>` либо (при отсутствии заголовка) `HttpOnly` cookie `cn_access_token` из `Cookie`, проверяет подпись и `exp`.
   - Для `ORG_MEMBER` загружает активные членства из `org_members`.
   - Помещает типизированный `AuthUser` (`id`, `email`, `role`, `sessionId`, `memberships`) в `request.user`.
2. **`RolesGuard` (`@Roles(...)`):**
   - Проверяет `request.user.role` против разрешённых ролей маршрута. При несовпадении возвращает `403 FORBIDDEN`.
3. **`OrgMembershipGuard` (`@OrgSubRoles(...)`):**
   - Проверяет, что `user.role === 'ORG_MEMBER'`, запись в `org_members` имеет `status === 'ACTIVE'`, организация не `SUSPENDED`, и пересечение `org_members.sub_roles` с `@OrgSubRoles(...)` непусто.
   - Для мутаций публикации курсов и подтверждения зачисления дополнительно проверяет `organization.verification_status === 'APPROVED'` (организация в `PENDING` может редактировать черновики и профиль, но не публиковать контент для студентов).
   - Пробрасывает подтверждённый `organizationId` в контекст запроса — клиент **никогда** не передаёт `organizationId` в теле/query для доступа к чужому тенанту.
4. **`ParentChildGuard`:**
   - Применяется на всех маршрутах `/api/v1/parent/children/:childId/*` и `/api/v1/parent/consents/:id/*`.
   - Проверяет наличие записи `parent_child_links (parent_id = currentUser.id, student_id = childId, status = 'ACTIVE')`.
   - Проверяет гранулярный `visibilityScope` (`can_view_diagnostics`, `can_view_trials`, `can_view_roadmap`) перед отдачей данных. При отсутствии связи возвращает `403 FORBIDDEN`.
5. **`EnrolledStudentGuard` (Серверный гейт вакансий):**
   - Применяется на **всех** маршрутах `/api/v1/career/vacancies*` (`GET /vacancies`, `GET /vacancies/:id`, `POST /vacancies/:id/save`).
   - Читает актуальный `student_profiles.enrollment_status` из PostgreSQL (не из JWT, чтобы исключить устаревшие токены после отзыва/подтверждения).
   - Если `enrollment_status !== 'ENROLLED'`, немедленно возвращает **`403 FORBIDDEN`** с кодом `FORBIDDEN` и сообщением: *«Каталог вакансий и стажировок доступен после подтверждения статуса зачисления в вуз или колледж»*.

### 3.2 Защита от IDOR (Object-Level Authorization)
Каждый сервис при работе с ресурсом по `:id` обязан включать предикат владения прямо в SQL/Prisma `where`:
- **Student:** `where: { id, studentId: user.userId }` (попытки диагностики, сдачи работ, сообщения по работам, треды ИИ, уведомления, сохранённые вакансии, файлы).
- **Org Member:** `where: { id, organizationId: orgContext.organizationId }` (курсы, очередь проверок, группы, заявки на зачисление, инвайты, заметки куратора).
- **Teacher Reviewer чат (`submission_messages`):** доступ разрешён только студенту-автору `submission.studentId === user.userId` ИЛИ сотруднику `TEACHER_REVIEWER` той же `submission.organizationId`.
- **Storage download (`GET /storage/:fileId/download-url`):** проверяется `ownerUserId === user.userId`, либо совпадение `organizationId` (для ревьюера/приёмной комиссии), либо роль `PLATFORM_ADMIN`.
