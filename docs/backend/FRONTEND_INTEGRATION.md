# Интеграция клиентских приложений с REST API (`apps/mobile` и будущий `apps/web`) — Career Navigator 2.0

> **Реализация клиента:** [`apps/mobile/src/services/api.ts`](../../apps/mobile/src/services/api.ts), [`apps/mobile/src/services/http/apiClient.ts`](../../apps/mobile/src/services/http/apiClient.ts), [`apps/mobile/src/services/http/offlineQueue.ts`](../../apps/mobile/src/services/http/offlineQueue.ts), [`apps/mobile/src/services/http/httpRepositories.ts`](../../apps/mobile/src/services/http/httpRepositories.ts)  
> **Общие контракты монорепозитория:** [`packages/api-contracts`](../../packages/api-contracts), [`packages/shared-types`](../../packages/shared-types), [`packages/shared-validation`](../../packages/shared-validation), [`packages/domain`](../../packages/domain)  
> **Связанные документы:** [API_REFERENCE.md](./API_REFERENCE.md), [AUTH_AND_RBAC.md](./AUTH_AND_RBAC.md), [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## 1. Переключение режима данных (`IS_MOCK_MODE` vs Live HTTP API)

Все 51 экран мобильного приложения `apps/mobile` обращаются к данным исключительно через абстракцию контейнера `repositories: Repositories` (`@career-nav/api-contracts`), не завися напрямую от транспорта. Выбор реализации выполняется функцией [`resolveDataSourceMode()`](../../apps/mobile/src/services/api.ts):

1. Если `EXPO_PUBLIC_USE_MOCKS === 'true'` → выбирается `'mock'` (`mockRepositories`).
2. Если `EXPO_PUBLIC_DATA_SOURCE === 'api'` → выбирается `'api'` (`httpRepositories`).
3. Если `NODE_ENV === 'test'` (прогон UI-тестов Jest) → по умолчанию используется `'mock'`.
4. Если задан непустой `EXPO_PUBLIC_API_URL` (например, `http://10.0.2.2:3000/api/v1` для Android-эмулятора или `http://localhost:3000/api/v1`) → автоматически включается живой режим `'api'` (`IS_MOCK_MODE === false`).

Для интеграционных тестов и runtime-переключения также экспортируются `configureRepositories()`, `resetRepositoriesToMock()` и `resetRepositoriesToHttp()`.

---

## 2. HTTP-клиент `apiClient`, Bearer JWT и Single-Flight Refresh Rotation

Транспортный уровень сосредоточен в [`apps/mobile/src/services/http/apiClient.ts`](../../apps/mobile/src/services/http/apiClient.ts):

### 2.1 Автоматические заголовки и распаковка конверта ответа

При каждом вызове `apiClient.get / post / patch / put / delete`:
- генерируется сквозной `X-Correlation-Id` (`mob-<timestamp36>-<random>`) и пробрасывается в `ApiError.requestId`;
- для всех мутаций (`POST`, `PATCH`, `PUT`, `DELETE`) автоматически генерируется заголовок **`Idempotency-Key`** (`idem-...`), если вызывающий код не передал собственный ключ;
- из `Expo SecureStore` (`secureStorage.loadSession()`) читается текущая сессия и подставляется заголовок `Authorization: Bearer <accessToken>` (кроме маршрутов с `skipAuth: true`);
- успешный ответ `{ success: true, data, meta, correlationId }` автоматически распаковывается, а ошибки `{ success: false, error: { code, message, details } }` преобразуются в типизированный экземпляр `ApiError` с русскоязычной локализацией и массивом ошибок полей `fieldErrors`;
- каноническая серверная роль сотрудника организации `ORG_MEMBER` прозрачно сопоставляется с клиентским типом `ORGANIZATION` (`mapBackendRole`).

### 2.2 Single-Flight обновление токена при `401 Unauthorized`

```mermaid
sequenceDiagram
    participant Q1 as Parallel Request A
    participant Q2 as Parallel Request B
    participant Client as apiClient (activeRefreshPromise)
    participant Store as Expo SecureStore
    participant API as POST /api/v1/auth/refresh

    Q1->>Client: GET /student/profile -> 401
    Q2->>Client: GET /roadmap -> 401
    Note over Client: Создаётся ЕДИНЫЙ промис performSingleFlightRefresh()
    Client->>Store: loadSession() -> refreshToken
    Client->>API: POST /auth/refresh { refreshToken }
    API-->>Client: 200 { accessToken', refreshToken' }
    Client->>Store: saveSession(rotatedSession)
    Client-->>Q1: Повтор GET /student/profile с новым Bearer (1 раз)
    Client-->>Q2: Повтор GET /roadmap с новым Bearer (1 раз)
```

Поскольку сервер использует одноразовую ротацию refresh-токенов с детекцией повторного использования (`Reuse Detection`), параллельная отправка двух `/auth/refresh` со старым токеном привела бы к блокировке всей семьи сессий! Переменная `activeRefreshPromise` в `performSingleFlightRefresh()` гарантирует **строго единичный (single-flight)** запрос обновления: все параллельные запросы, получившие `401`, ожидают один общий промис ротации, после чего однократно повторяются (`hasRetriedAfterRefresh = true`) с новым `accessToken`. При истечении или отзыве refresh-токена `apiClient` очищает `SecureStore` и вызывает `sessionExpiredHandler()` для перевода приложения на экран входа.

---

## 3. Офлайн-очередь мутаций (`offlineQueue`)

В [`apps/mobile/src/services/http/offlineQueue.ts`](../../apps/mobile/src/services/http/offlineQueue.ts) реализована персистентная очередь отложенных мутаций поверх `AsyncStorage` (`@career-nav/offline-mutation-queue-v1`, с резервной копией в памяти):

- `enqueueOfflineMutation({ method, path, body, idempotencyKey? })` — сохраняет мутацию и дедуплицирует повторные нажатия с тем же `idempotencyKey`.
- `flushOfflineQueue()` — при восстановлении сети последовательно (FIFO) отправляет накопленные мутации через `apiClient.request`, **сохраняя исходный `Idempotency-Key`** каждой записи, чтобы сервер идемпотентно отклонил дубликаты, если предыдущий ответ потерялся в пути.
- При повторном сетевом обрыве (`NETWORK_OFFLINE` / `statusCode === 0` / `5xx`) очередь останавливает отправку и сохраняет оставшиеся элементы с увеличенным счётчиком `attempts`. Неповторяемые клиентские ошибки `4xx` отбрасываются и учитываются в счётчике `failed`, не блокируя последующие действия пользователя.

---

## 4. Десять HTTP-репозиториев (`httpRepositories`)

Файл [`apps/mobile/src/services/http/httpRepositories.ts`](../../apps/mobile/src/services/http/httpRepositories.ts) реализует полный контракт `Repositories` из `@career-nav/api-contracts`:

| # | Ключ в `repositories` | Реализация | Основные вызываемые маршруты `/api/v1/*` |
| --- | --- | --- | --- |
| 1 | `auth` | `httpAuthRepository` | `POST /auth/login`, `POST /auth/register`, `POST /auth/refresh`, `POST /auth/forgot-password`, `POST /auth/verify-email`, `POST /auth/logout` |
| 2 | `student` | `httpStudentRepository` | `GET/PATCH /student/profile`, `GET /roadmap`, `GET /gamification/me`, `POST /student/parent-invite` |
| 3 | `diagnostics` | `httpDiagnosticsRepository` | `GET /diagnostics`, `POST /diagnostics/attempts`, `POST /diagnostics/attempts/:id/answer`, `POST /diagnostics/attempts/:id/complete`, `GET /diagnostics/results/latest` |
| 4 | `education` | `httpEducationRepository` | `GET /trials`, `GET /trials/:id`, `POST /lessons/:id/complete`, `POST /assignments/:id/submit`, `POST /submissions/:id/appeal`, `GET/POST /submissions/:id/comments` |
| 5 | `career` | `httpCareerRepository` | `GET /specialties`, `GET /specialties/:code`, `GET /specialties/:code/admission-chance`, `GET /market/career-outlook`, `GET /career/vacancies`, `POST /career/vacancies/:id/save` |
| 6 | `parent` | `httpParentRepository` | `GET /parent/children`, `POST /parent/link-child`, `GET /parent/children/:id/diagnostic-report`, `GET /parent/children/:id/overview`, `GET /parent/consents`, `POST /parent/consents/:id/{sign,revoke}` |
| 7 | `organization` | `httpOrganizationRepository` | `GET /org/:orgId/analytics/overview`, `GET /org/:orgId/members`, `PATCH /org/:orgId/members/:id/roles`, `POST /org/:orgId/invites`, `GET/POST/PATCH /org/:orgId/courses`, `POST /org/:orgId/courses/:id/publish`, `GET /org/:orgId/submissions`, `POST /org/:orgId/submissions/:id/evaluate`, `GET /org/:orgId/groups`, `POST /org/:orgId/groups/:id/invite-code`, `POST /org/:orgId/admissions/confirm`, `PATCH /org/:orgId/specialties/:id/passing-scores` |
| 8 | `admin` | `httpAdminRepository` | `GET /admin/metrics/system`, `GET /admin/organizations/pending`, `PATCH /admin/organizations/:id/verify`, `GET/POST/PATCH /admin/diagnostic-questions`, `GET/POST /admin/legal-documents`, `GET /admin/audit-logs` |
| 9 | `notifications` | `httpNotificationsRepository` | `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`, `GET/PATCH /notifications/preferences`, `POST /notifications/push-subscriptions` |
| 10 | `aiAssistant` | `httpAiAssistantRepository` | `GET /ai/conversations`, `GET /ai/conversations/:id`, `POST /ai/chat` |

---

## 5. Готовность к подключению веб-платформы (`apps/web`)

Архитектура монорепозитория изначально спроектирована как мультиканальная (`Mobile + Web`):
- будущий веб-клиент `apps/web` (Next.js App Router) подключается к **тому же самому API `/api/v1/*`** без дублирования контроллеров или бизнес-логики;
- пакеты `@career-nav/shared-types`, `@career-nav/shared-validation`, `@career-nav/api-contracts` и `@career-nav/domain` платформо-независимы (не импортируют модули React Native) и переиспользуются в `apps/web` напрямую;
- на стороне сервера `CORS_ORIGINS` (включая `http://localhost:3001` / `http://127.0.0.1:3001`), Cookie + Bearer аутентификация (`cn_access_token` / `cn_refresh_token` HttpOnly cookies + `Authorization: Bearer`), операторский 2FA (`POST /api/v1/auth/operator/login`, `/operator/extend-session`) и SSE-поток `/api/v1/ai/chat/stream` уже поддерживают браузерные клиенты.
