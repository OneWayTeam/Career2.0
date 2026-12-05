# API Contracts & Repository Abstraction — Career Navigator 2.0

> **Назначение:** Типизированные контракты REST API, стандартные конверты ошибок и пагинации, а также паттерн `Repository` (`@career-nav/api-contracts`), позволяющий бесшовно переключить приложение с **Mock Repositories** (реалистичные данные ГУАП) на реальный backend API без единого изменения в UI-экранах и TanStack Query хуках.  
> **Связанный ADR:** [ADR-005-mock-repository-and-api-layer.md](./DECISIONS/ADR-005-mock-repository-and-api-layer.md).

---

## 1. Стандартные конверты (Response, Pagination, Error)

Все эндпоинты REST API (`/api/v1/*`) и все Mock Repositories возвращают строго типизированные структуры:

```ts
export interface ApiMeta {
  requestId?: string;
  timestamp?: string; // ISO-8601
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  [key: string]: unknown;
}

export interface ApiSuccessResponse<T> {
  success?: true;
  data: T;
  meta?: ApiMeta;
  correlationId?: string;
}

export interface PaginationParams {
  page: number; // 1-based
  pageSize: number; // default 20, max 100
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'MFA_REQUIRED'
  | 'SESSION_EXPIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'NETWORK_OFFLINE'
  | 'INTERNAL_ERROR';

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorEnvelope {
  success?: false;
  error: {
    code: ApiErrorCode;
    message: string; // понятное сообщение на русском для UI
    details?: unknown;
    fieldErrors?: ApiFieldError[];
    requestId?: string;
    retryable?: boolean;
  };
  correlationId?: string;
}
```

---

## 2. Паттерн Repository и бесшовный переход Mock -> Real API

UI-слой **никогда** не обращается к `fetch` или моковым массивам напрямую. Компоненты и TanStack Query хуки получают зависимости через `useRepositories()` из `RepositoryProvider`:

```mermaid
flowchart LR
    Screen["Feature Screen / Hook (TanStack Query)"] --> Iface["Repository Interface (@career-nav/api-contracts)"]
    Iface -. "EXPO_PUBLIC_DATA_SOURCE=mock" .-> Mock["MockRepository (In-Memory Stateful GUAP Seed)"]
    Iface -. "EXPO_PUBLIC_DATA_SOURCE=api" .-> Http["HttpRepository (HttpClient + Zod Parse)"]
    Http --> Backend["Career Navigator REST API (/api/v1/*)"]
```

**Гарантии паритета Mock и HTTP:**
1. Mock-репозитории реализуют **те же TypeScript-интерфейсы** и возвращают **те же DTO**, проходя через те же Zod-схемы валидации.
2. Mock-репозитории **состоятельны (stateful in-memory)**: сохранение ответа диагностики, отправка работы на проверку, подписание согласия родителем или одобрение организации оператором реально изменяют состояние и отражаются в последующих запросах.
3. Mock-репозитории поддерживают управляемую задержку (например, `150–350ms`) и dev-переключатель симуляции ошибок/пустых состояний для тестирования всех 5 UI-состояний (`Loading`, `Populated`, `Empty`, `Error`, `Offline`).

---

## 3. Контракты REST API и интерфейсы репозиториев

### 3.1 `AuthRepository`
| Метод репозитория | HTTP Endpoint | Назначение |
| --- | --- | --- |
| `login(dto)` | `POST /api/v1/auth/login` | Вход (Student / Parent / Organization; при наличии `totpCode` поддерживает `PLATFORM_ADMIN`) |
| `operatorLogin(dto)` | `POST /api/v1/auth/operator/login` | Изолированный вход `PLATFORM_ADMIN` (email + password + `totpCode`) |
| `extendOperatorSession()` | `POST /api/v1/auth/operator/extend-session` | Скользящее продление 30-минутной сессии оператора |
| `registerStudent/Parent/Organization(dto)` | `POST /api/v1/auth/register` | Регистрация (включая `childLinkCode` или заявку организации) |
| `refreshSession(refreshToken)` | `POST /api/v1/auth/refresh` | Обновление токенов (очередь 401 retry + `HttpOnly` cookie `cn_refresh_token`) |
| `requestPasswordReset(email)` | `POST /api/v1/auth/forgot-password` | Письмо для восстановления пароля |
| `verifyEmail(token)` | `POST /api/v1/auth/verify-email` | Подтверждение почты |
| `logout()` | `POST /api/v1/auth/logout` | Завершение сессии и очистка `cn_access_token` / `cn_refresh_token` cookies |

### 3.2 `StudentRepository` (Траектория, Диагностика, Профиль)
| Метод репозитория | HTTP Endpoint | Назначение |
| --- | --- | --- |
| `getProfile()` / `updateProfile(dto)` | `GET/PATCH /api/v1/student/profile` | Профиль, онбординг (`S01–S08`), интересы |
| `getRoadmap()` | `GET /api/v1/student/roadmap` | Личная траектория и шаги (`S42–S44`) |
| `getDiagnostic()` | `GET /api/v1/diagnostics/active` | Метаданные и вопросы диагностики (`S09–S16`) |
| `saveDiagnosticAttempt(attempt)` | `PUT /api/v1/diagnostics/attempts/:id` | Сохранение прогресса / пауза (`S14`, `S17`) |
| `submitDiagnosticAttempt(id)` | `POST /api/v1/diagnostics/attempts/:id/submit` | Завершение и расчёт результатов (`S19–S22`) |
| `getAchievements()` | `GET /api/v1/student/achievements` | Сертификаты и награды |
| `generateParentAccessCode(scope)` | `POST /api/v1/student/parent-code` | Код привязки родителя (`SE\|parentLinkCode`) |

### 3.3 `TrialsRepository` (Профпробы, Уроки, Задания)
| Метод репозитория | HTTP Endpoint | Назначение |
| --- | --- | --- |
| `listTrials(filters)` | `GET /api/v1/trials` | Каталог профпроб с пагинацией и фильтрами (`S23`) |
| `getTrialDetail(id)` | `GET /api/v1/trials/:id` | Карточка профпробы и программа уроков (`S24–S25`) |
| `completeLesson(trialId, lessonId)` | `POST /api/v1/trials/:id/lessons/:lessonId/complete` | Отметка прохождения урока/чек-листа (`S27–S29`) |
| `submitAutoTest(assignmentId, answers)` | `POST /api/v1/assignments/:id/auto-submit` | Проверка автотеста (`S30–S31`) |
| `submitAssignment(assignmentId, dto)` | `POST /api/v1/assignments/:id/submissions` | Отправка на ИИ- или ручную проверку (`S32`, `S36`, `S40`) |
| `appealAiResult(submissionId, reason)` | `POST /api/v1/submissions/:id/appeal` | Апелляция на ИИ-проверку (`S35`) |
| `getSubmissionMessages(submissionId)` / `sendMessage(...)` | `GET/POST /api/v1/submissions/:id/messages` | Чат с преподавателем (`S39`, `O20`) |

### 3.4 `CareerRepository` (Специальности СПО, Калькулятор аттестата, Поступление, Карьерная аналитика)
| Метод репозитория | HTTP Endpoint | Назначение |
| --- | --- | --- |
| `listSpecialties(filters)` | `GET /api/v1/specialties` | Каталог специальностей СПО с процентом совпадения |
| `getSpecialtyDetail(id)` | `GET /api/v1/specialties/:id` | Детали специальности |
| `calculateAdmission(dto)` | `GET /api/v1/specialties/:code/admission-chance` | Расчёт шансов по среднему баллу аттестата `3.00–5.00` (`HIGH` / `BORDERLINE` / `BELOW`) |
| `submitEnrollmentRequest(dto)` / `getEnrollmentStatus()` | `POST /api/v1/admission/enrollment`, `GET /api/v1/admission/status` | Заявка и статус подтверждения поступления |
| `getCareerMarketOverview()` | `GET /api/v1/market/career-outlook` | Аналитика рынка профессий СПО |
| `listVacancies(filters)` / `toggleSaveVacancy(id)` | `GET /api/v1/career/vacancies`, `POST .../save` | Стажировки и избранное (с серверной проверкой гейта; скрыты из основного маршрута ученика) |

### 3.5 `AiNavigatorRepository` (ИИ-навигатор «Нави»)
| Метод репозитория | HTTP Endpoint | Назначение |
| --- | --- | --- |
| `listThreads()` | `GET /api/v1/ai/threads` | История диалогов (`SE\|aiHistory`) |
| `getThreadMessages(threadId)` | `GET /api/v1/ai/threads/:id/messages` | Сообщения диалога |
| `sendMessage(threadId, prompt)` | `POST /api/v1/ai/threads/:id/messages` | Отправка сообщения и получение структурированного плана |

### 3.6 `ParentRepository`
| Метод репозитория | HTTP Endpoint | Назначение |
| --- | --- | --- |
| `listChildren()` / `linkChildByCode(code)` | `GET/POST /api/v1/parent/children` | Список детей и привязка по коду (`P01`, `P08`) |
| `getChildReport(childId)` | `GET /api/v1/parent/children/:id/report` | Отчёт диагностики и навыков ребёнка (`P02`) |
| `listChildTrials(childId, filters)` | `GET /api/v1/parent/children/:id/trials` | Профпробы ребёнка (`P03`) |
| `listConsents()` / `signConsent(id)` / `withdrawConsent(id, reason)` | `GET/POST /api/v1/parent/consents/*` | Юридические согласия (`P04–P06`) |

### 3.7 `OrganizationRepository` (5 подролей)
- **ORG_ADMIN:** `getDashboard`, `listStaff`, `updateStaffRoles`, `createInviteLink` (`/api/v1/org/:orgId/*`, `POST /api/v1/org/invites/:token/accept`).
- **METHODIST:** `listCourses`, `upsertCourse`, `getCourseEditorBundle`, `saveCourseConstructor` (уроки с `description`, `imageUrls`, `attachments` и задания с рубриками), `publishCourse` (`/api/v1/org/:orgId/courses/*`).
- **TEACHER_REVIEWER:** `listReviewQueue`, `submitReviewDecision` (`/api/v1/org/:orgId/submissions/*`).
- **CURATOR:** `listGroups`, `regenerateGroupInviteCode` (`/api/v1/org/:orgId/groups/*`, `POST /api/v1/student/groups/join`).
- **ADMISSIONS_CAREER:** `listEnrollmentRequests` / `getOrgAdmissions`, `decideEnrollmentRequest`, `updateSpecialtyCutoff`, `updateSpecialtyQuota` (`/api/v1/org/:orgId/admissions*`, `PATCH /api/v1/org/:orgId/specialties/:specialtyId/quota`).

### 3.8 `AdminRepository` & `NotificationRepository`
- **Admin:** `getPlatformDashboard`, `getSystemAnalytics`, `listOrganizations`, `decideOrganizationVerification`, `listDiagnosticQuestions`, `upsertDiagnosticQuestion`, `triggerImportExport`, `listLegalDocuments`, `publishLegalVersion`, `listConsentRegistry`, `listAiRequests`, `getAiRequestDetail`, `listAuditLogs` (`/api/v1/admin/*`).
- **Notifications:** `listNotifications`, `markAsRead`, `getChannelPreferences`, `updateChannelPreferences`, `registerDeviceToken` (`/api/v1/notifications/*`).
