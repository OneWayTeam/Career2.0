# Полный реестр REST API (`/api/v1/*`) — Career Navigator 2.0 (Карьерный навигатор ГУАП)

> **Источник истины:** программно верифицировано по живой OpenAPI/Swagger спецификации NestJS (`/api/docs-json`, [`apps/api/src/main.ts`](../../apps/api/src/main.ts)) и всем 21 контроллерам в [`apps/api/src/`](../../apps/api/src/)  
> **Объём API:** **165 HTTP-операций** (базовый реестр 1–151 + расширение веб-кабинетов организации и родителя 152–165) под глобальным префиксом `/api/v1`  
> **Интерактивная документация:** `http://localhost:3000/api/docs` (OpenAPI JSON: `http://localhost:3000/api/docs-json`)  
> **Связанные документы:** [ARCHITECTURE.md](./ARCHITECTURE.md), [AUTH_AND_RBAC.md](./AUTH_AND_RBAC.md), [DATABASE_TABLES.md](./DATABASE_TABLES.md), [SECURITY.md](./SECURITY.md).

---

## 1. Единые соглашения протокола HTTP API

### 1.1 Конверт успешного ответа (`TransformResponseInterceptor`)

Все JSON-ответы (кроме потоковых SSE-маршрутов `/api/v1/ai/chat/stream`) автоматически оборачиваются глобальным интерцептором [`TransformResponseInterceptor`](../../apps/api/src/common/interceptors/transform-response.interceptor.ts) и сопровождаются HTTP-заголовком `X-Correlation-Id`:

```json
{
  "success": true,
  "data": {
    "id": "a1b2c3d4-0000-4000-8000-000000000001"
  },
  "meta": {
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  },
  "correlationId": "2d9f8c1a-7e5b-4a3c-9f12-08a7e5c31b90"
}
```

### 1.2 Единый конверт ошибки (`GlobalExceptionFilter`)

Любые исключения HTTP, ошибки схем валидации `ZodError` и известные ошибки БД `PrismaClientKnownRequestError` (`P2002 -> 409 CONFLICT`, `P2025 -> 404 NOT_FOUND`, `P2003 -> 400 BAD_REQUEST`) приводятся глобальным фильтром [`GlobalExceptionFilter`](../../apps/api/src/common/filters/global-exception.filter.ts) к единому виду без утечки stack trace:

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "Insufficient organization sub-role permissions"
  },
  "correlationId": "2d9f8c1a-7e5b-4a3c-9f12-08a7e5c31b90"
}
```

### 1.3 Заголовки безопасности, трассировки и идемпотентности

| Заголовок | Направление | Назначение |
| --- | --- | --- |
| `Authorization: Bearer <JWT>` / `Cookie: cn_access_token=<JWT>` | Request | JWT Access Token (TTL 15 минут, подпись `JWT_ACCESS_SECRET`). Обязателен на всех маршрутах без декоратора `@Public()` (Bearer или `HttpOnly` cookie `cn_access_token`). |
| `X-Correlation-Id` | Request / Response | Сквозной идентификатор трассировки запроса (прокидывается в логи, конверт ответа и `audit_logs.correlation_id`). |
| `Idempotency-Key` | Request | Ключ идемпотентности мутаций (отправка заданий, офлайн-очередь мобильного клиента). |

---

## 2. Сводный реестр HTTP-операций (`/api/v1/*`)

| # | Метод | Полный маршрут | Operation ID | Доступ / Роли | Краткое назначение |
| --- | --- | --- | --- | --- | --- |
| 1 | `GET` | `/api/v1/health` | `HealthController_getHealth` | Публичный (`@Public()`) | Базовая проверка доступности HTTP-шлюза API (health probe для Docker и балансировщика). |
| 2 | `GET` | `/api/v1/health/live` | `HealthController_getLiveness` | Публичный (`@Public()`) | Liveness-проба процесса Node. |
| 3 | `GET` | `/api/v1/health/ready` | `HealthController_getReadiness` | Публичный (`@Public()`) | Readiness-проба готовности сервера принимать трафик с проверкой соединения с PostgreSQL (`SELECT 1`). |
| 4 | `POST` | `/api/v1/auth/register` | `AuthController_register` | Публичный (`@Public()`). Саморегистрация `PLATFORM_ADMIN` жёстко запрещена (`403`). | Регистрация новой учётной записи (`STUDENT`, `PARENT` с опциональным кодом ребёнка или `ORG_MEMBER` с профилем новой организации в статусе `PENDING`) и выпуск пары `accessToken` + `refreshToken`. |
| 5 | `POST` | `/api/v1/auth/login` | `AuthController_login` | Публичный (`@Public()`) | Аутентификация пользователя по email и паролю с защитой от перебора (блокировка аккаунта после 5 неудачных попыток) и выпуском новой сессии. |
| 6 | `POST` | `/api/v1/auth/refresh` | `AuthController_refresh` | Публичный (`@Public()`, аутентификация по валидному `refreshToken`). | Ротация пары `accessToken` + `refreshToken` с серверным обнаружением повторного использования скомпрометированного токена (Reuse Detection). |
| 7 | `POST` | `/api/v1/auth/logout` | `AuthController_logout` | Авторизованный пользователь любой роли (`STUDENT`, `PARENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`). | Завершение текущей пользовательской сессии и отзыв refresh-токена. |
| 8 | `POST` | `/api/v1/auth/logout-all` | `AuthController_logoutAll` | Авторизованный пользователь любой роли. | Принудительное завершение всех активных сессий текущего пользователя на всех устройствах. |
| 9 | `POST` | `/api/v1/auth/forgot-password` | `AuthController_forgotPassword` | Публичный (`@Public()`) | Инициация сброса пароля с генерацией одноразового токена `PASSWORD_RESET` (без раскрытия факта регистрации email). |
| 10 | `POST` | `/api/v1/auth/reset-password` | `AuthController_resetPassword` | Публичный (`@Public()`) | Установка нового пароля по одноразовому токену `PASSWORD_RESET` с одновременным отзывом всех старых сессий. |
| 11 | `POST` | `/api/v1/auth/verify-email` | `AuthController_verifyEmail` | Публичный (`@Public()`) | Подтверждение адреса электронной почты по одноразовому токену `EMAIL_VERIFY`. |
| 12 | `GET` | `/api/v1/me` | `UsersController_getMe` | Любая авторизованная роль (`STUDENT`, `PARENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`). | Получение базовых учётных данных текущего авторизованного пользователя и его членств в организациях. |
| 13 | `PATCH` | `/api/v1/me` | `UsersController_updateMe` | Любая авторизованная роль. | Частичное обновление разрешённых полей собственного профиля (`fullName`, `phone`, `avatarFileId`) с защитой от Mass Assignment. |
| 14 | `GET` | `/api/v1/legal/documents` | `LegalController_getActiveDocuments` | Публичный (`@Public()`) | Получение действующих (`isCurrent = true`) версий нормативных документов платформы (политика ПДн, пользовательское соглашение, согласие представителя несовершеннолетнего, уведомление об ИИ). |
| 15 | `GET` | `/api/v1/student/profile` | `StudentController_getProfile` | Роль `STUDENT`. | Получение собственного расширенного профиля студента (`educationStage`, `isMinor`, `gpaOrExamScore`, `enrollmentStatus`, `xp`, `level`). |
| 16 | `PATCH` | `/api/v1/student/profile` | `StudentController_updateProfile` | Роль `STUDENT`. | Обновление анкеты и прохождение онбординга студента с серверным расчётом признака несовершеннолетнего (`isMinor`) по дате рождения. |
| 17 | `POST` | `/api/v1/student/parent-invite` | `StudentController_createParentInvite` | Роль `STUDENT`. | Генерация одноразового кода привязки родителя со сроком действия 24 часа и настраиваемой областью видимости данных. |
| 18 | `POST` | `/api/v1/parent/link-child` | `ParentController_linkChild` | Роль `PARENT`. | Привязка аккаунта родителя к аккаунту ребёнка по одноразовому коду доступа. |
| 19 | `GET` | `/api/v1/parent/children` | `ParentController_getChildren` | Роли `PARENT`, `PLATFORM_ADMIN`. | Получение списка всех привязанных детей текущего родителя. |
| 20 | `GET` | `/api/v1/parent/children/{studentId}/overview` | `ParentController_getChildOverview` | Роль `PARENT` (только при активной связи с `:studentId`) или `PLATFORM_ADMIN`. | Получение сводного образовательного обзора ребёнка (прогресс профпроб, дорожная карта, уровень) с учётом гранулярных разрешений видимости. |
| 21 | `GET` | `/api/v1/parent/children/{studentId}/diagnostic-report` | `ParentController_getChildDiagnosticReport` | Роль `PARENT` (активная связь + `canViewDiagnostics = true`) или `PLATFORM_ADMIN`. | Просмотр родителем отчёта профориентационной диагностики и рекомендованных специальностей привязанного ребёнка. |
| 22 | `GET` | `/api/v1/parent/consents` | `ParentController_getConsents` | Роли `PARENT`, `PLATFORM_ADMIN`. | Получение реестра юридических согласий (включая согласие законного представителя несовершеннолетнего), связанных с родителем и его детьми. |
| 23 | `POST` | `/api/v1/parent/consents/{id}/sign` | `ParentController_signConsent` | Роль `PARENT`. | Юридически значимое подписание согласия законным представителем с фиксацией версии документа, времени, хэша IP и `User-Agent`. |
| 24 | `POST` | `/api/v1/parent/consents/{id}/revoke` | `ParentController_revokeConsent` | Роль `PARENT`. | Отзыв ранее подписанного согласия законным представителем с указанием причины. |
| 25 | `GET` | `/api/v1/diagnostics` | `DiagnosticsController_listDiagnostics` | Публичный (`@Public()`) | Получение списка активных диагностических методик платформы. |
| 26 | `GET` | `/api/v1/diagnostics/questions` | `DiagnosticsController_listQuestions` | Публичный (`@Public()`) | Получение опубликованных вопросов и вариантов ответов диагностики (банк 104 вопросов) с пагинацией и фильтрацией по категории. |
| 27 | `POST` | `/api/v1/diagnostics/attempts` | `DiagnosticsController_createAttempt` | Роль `STUDENT`. | Старт новой или возобновление незавершённой (`IN_PROGRESS` / `PAUSED`) попытки прохождения диагностики. |
| 28 | `GET` | `/api/v1/diagnostics/attempts/{id}` | `DiagnosticsController_getAttempt` | Роль `STUDENT` (только владелец попытки) или `PLATFORM_ADMIN`. | Получение состояния конкретной попытки диагностики и сохранённых ответов. |
| 29 | `POST` | `/api/v1/diagnostics/attempts/{id}/answer` | `DiagnosticsController_submitAnswer` | Роль `STUDENT` (владелец попытки). | Идемпотентное сохранение ответа студента на вопрос в рамках активной попытки диагностики. |
| 30 | `POST` | `/api/v1/diagnostics/attempts/{id}/complete` | `DiagnosticsController_completeAttempt` | Роль `STUDENT` (владелец попытки). | Завершение попытки диагностики с детерминированным серверным расчётом профиля `HARD`/`SOFT` компетенций по матрице весов БД, подбором специальностей/профпроб ГУАП и начислением XP. |
| 31 | `GET` | `/api/v1/diagnostics/results/latest` | `DiagnosticsController_getLatestResult` | Роль `STUDENT`. | Получение последнего рассчитанного результата диагностики текущего студента. |
| 32 | `GET` | `/api/v1/diagnostics/results/{id}` | `DiagnosticsController_getResultById` | Роль `STUDENT` (только собственный результат) или `PLATFORM_ADMIN`. | Получение результата диагностики по его UUID. |
| 33 | `GET` | `/api/v1/roadmap` | `RoadmapController_getRoadmap` | Роль `STUDENT`. | Получение (или ленивая инициализация при первом входе) персональной карьерной дорожной карты студента со списком этапов. |
| 34 | `GET` | `/api/v1/roadmap/progress` | `RoadmapController_getProgress` | Роль `STUDENT`. | Получение агрегированной сводки прогресса выполнения дорожной карты студента. |
| 35 | `GET` | `/api/v1/roadmap/nodes/{id}` | `RoadmapController_getNode` | Роль `STUDENT` (только владелец дорожной карты). | Получение детальной информации об отдельном этапе дорожной карты. |
| 36 | `POST` | `/api/v1/roadmap/nodes/{id}/complete` | `RoadmapController_completeNode` | Роль `STUDENT` (владелец дорожной карты). | Идемпотентное завершение этапа дорожной карты с разблокировкой следующего узла и однократным начислением XP. |
| 37 | `GET` | `/api/v1/gamification/me` | `GamificationController_getMyGamification` | Роль `STUDENT`. | Получение полного геймификационного профиля текущего студента: XP, уровень, серия дней активности, разблокированные достижения, сертификаты и последние транзакции XP. |
| 38 | `GET` | `/api/v1/directions` | `SpecialtiesController_listDirections` | Публичный (`@Public()`) | Получение сгруппированного перечня укрупнённых направлений подготовки и институтов ГУАП. |
| 39 | `GET` | `/api/v1/specialties` | `SpecialtiesController_listSpecialties` | Публичный (`@Public()`) | Поиск и фильтрация каталога специальностей СПО/ВО с историей проходных баллов 9/11 класса (`BUDGET` / `PAID`). |
| 40 | `GET` | `/api/v1/specialties/{code}` | `SpecialtiesController_getSpecialty` | Публичный (`@Public()`) | Получение карточки конкретной специальности по коду ФГОС (например, `09. |
| 41 | `GET` | `/api/v1/org/{orgId}/specialties` | `SpecialtiesController_listOrgSpecialties` | `ORG_MEMBER` организации `:orgId` с подролью `ORG_ADMIN` или `ADMISSIONS_CAREER` (при `verificationStatus = APPROVED`), либо `PLATFORM_ADMIN`. | Получение списка специальностей конкретной образовательной организации для управления проходными баллами. |
| 42 | `PATCH` | `/api/v1/org/{orgId}/specialties/{id}/passing-scores` | `SpecialtiesController_updateOrgPassingScores` | `ORG_MEMBER` (`ORG_ADMIN` или `ADMISSIONS_CAREER`) верифицированной организации `:orgId`, либо `PLATFORM_ADMIN`. | Обновление проходных баллов, числа мест и стоимости обучения по специальности организации (раздельно для 9/11 классов и бюджета/платного). |
| 43 | `GET` | `/api/v1/specialties/{code}/admission-chance` | `AdmissionController_getAdmissionChance` | Публичный (`@Public()`, при наличии JWT дополнительно сохраняет срез интереса в память студента). | Расчёт шансов поступления на специальность СПО (9/11 класс, средний балл аттестата `3.00–5.00`, бюджет/платно). |
| 44 | `POST` | `/api/v1/org/{orgId}/admissions/confirm` | `AdmissionController_confirmEnrollment` | `ORG_MEMBER` (`ADMISSIONS_CAREER` или `ORG_ADMIN`) верифицированной организации `:orgId`, либо `PLATFORM_ADMIN`. | Подтверждение или отклонение зачисления абитуриента сотрудником приёмной комиссии (`ADMISSIONS_CAREER` / `ORG_ADMIN`), атомарно переводящее профиль студента в статус `ENROLLED` (или `REJECTED`). |
| 45 | `GET` | `/api/v1/trials` | `LearningStudentController_listTrials` | Публичный (`@Public()`) | Публичный каталог опубликованных профпроб и курсов с фильтрацией по уровню образования, специальности и поиску. |
| 46 | `GET` | `/api/v1/trials/{id}` | `LearningStudentController_getTrial` | Публичный (`@Public()`) | Детальная карточка опубликованной профпробы со структурой уроков и привязанных специальностей. |
| 47 | `POST` | `/api/v1/trials/{id}/enroll` | `LearningStudentController_enrollInTrial` | Роль `STUDENT`. | Идемпотентная запись студента на прохождение опубликованной профпробы или курса. |
| 48 | `GET` | `/api/v1/trials/{id}/progress` | `LearningStudentController_getTrialProgress` | Роль `STUDENT`. | Получение личного прогресса студента по профпробе/курсу, пройденных уроков и сертификата. |
| 49 | `GET` | `/api/v1/courses/{id}` | `LearningStudentController_getCourse` | Публичный (`@Public()`) | Получение карточки опубликованного образовательного курса по UUID. |
| 50 | `GET` | `/api/v1/courses/{id}/modules` | `LearningStudentController_getCourseModules` | Публичный (`@Public()`) | Получение иерархии учебных модулей и уроков опубликованного курса. |
| 51 | `GET` | `/api/v1/lessons/{id}` | `LearningStudentController_getLesson` | Роли `STUDENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`. | Получение полного содержимого урока (теория Markdown, видео, чек-лист, задание и активная рубрика). |
| 52 | `POST` | `/api/v1/lessons/{id}/complete` | `LearningStudentController_completeLesson` | Роль `STUDENT`. | Отметка прохождения урока студентом с пересчётом прогресса курса, начислением XP и автоматическим выпуском сертификата при 100% завершении. |
| 53 | `POST` | `/api/v1/assignments/{id}/submit` | `LearningStudentController_submitAssignment` | Роль `STUDENT`. | Отправка выполненного задания: синхронная серверная автопроверка (`AUTO`), постановка в очередь ИИ-рубрики (`AI_RUBRIC`) или передача в очередь преподавателя (`MANUAL`) с защитой по `Idempotency-Key`. |
| 54 | `GET` | `/api/v1/submissions/{id}` | `LearningStudentController_getSubmission` | `STUDENT` (только автор работы), `ORG_MEMBER` (сотрудник организации курса) или `PLATFORM_ADMIN`. | Получение детального статуса, баллов по критериям рубрики и обратной связи по сданной работе. |
| 55 | `GET` | `/api/v1/submissions/{id}/comments` | `LearningStudentController_listSubmissionComments` | `STUDENT` (автор работы), `ORG_MEMBER` (той же организации) или `PLATFORM_ADMIN`. | Получение ленты комментариев (чата по работе) между студентом и проверяющим преподавателем. |
| 56 | `POST` | `/api/v1/submissions/{id}/comments` | `LearningStudentController_addSubmissionComment` | `STUDENT` (автор работы), `ORG_MEMBER` (той же организации) или `PLATFORM_ADMIN`. | Отправка комментария студентом или проверяющим в обсуждение конкретной работы. |
| 57 | `POST` | `/api/v1/submissions/{id}/appeal` | `LearningStudentController_appealSubmission` | Роль `STUDENT` (только автор работы). | Подача апелляции студентом на результат ИИ-проверки с переводом работы в очередь ручной проверки преподавателем (`TEACHER_REVIEWER`). |
| 58 | `GET` | `/api/v1/org/{orgId}/courses` | `LearningOrgController_listOrgCourses` | `ORG_MEMBER` (`METHODIST` или `ORG_ADMIN`) верифицированной организации `:orgId`, либо `PLATFORM_ADMIN`. | Получение всех курсов и профпроб организации (включая черновики `DRAFT` и архив `ARCHIVED`). |
| 59 | `GET` | `/api/v1/org/{orgId}/courses/{id}` | `LearningOrgController_getOrgCourse` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Получение полной структуры курса организации (включая черновики, тесты с ответами и рубрики) для редактирования методистом. |
| 60 | `POST` | `/api/v1/org/{orgId}/courses` | `LearningOrgController_createOrgCourse` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Создание нового курса или профпробы в статусе `DRAFT` с привязкой специальностей. |
| 61 | `PATCH` | `/api/v1/org/{orgId}/courses/{id}` | `LearningOrgController_updateOrgCourse` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Частичное обновление метаданных и привязанных специальностей курса организации. |
| 62 | `DELETE` | `/api/v1/org/{orgId}/courses/{id}` | `LearningOrgController_deleteOrgCourse` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Мягкое удаление (`deleted_at = now()`, `status = 'ARCHIVED'`) курса организации с сохранением ранее выданных сертификатов. |
| 63 | `POST` | `/api/v1/org/{orgId}/courses/{id}/publish` | `LearningOrgController_publishOrgCourse` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) верифицированной организации `:orgId`, либо `PLATFORM_ADMIN`. | Публикация курса/профпробы в публичный каталог после проверки полноты уроков и верификации организации (`APPROVED`). |
| 64 | `GET` | `/api/v1/org/{orgId}/courses/{id}/modules` | `LearningOrgController_listCourseModules` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Получение списка модулей и уроков курса организации для конструктора методиста. |
| 65 | `POST` | `/api/v1/org/{orgId}/courses/{id}/modules` | `LearningOrgController_createOrRenameModule` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Создание или переименование учебного модуля внутри курса организации. |
| 66 | `PATCH` | `/api/v1/org/{orgId}/courses/{id}/modules/{moduleOrder}` | `LearningOrgController_updateCourseModule` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Переименование существующего модуля курса по его порядковому номеру `moduleOrder`. |
| 67 | `DELETE` | `/api/v1/org/{orgId}/courses/{id}/modules/{moduleOrder}` | `LearningOrgController_deleteCourseModule` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Мягкое удаление всех уроков указанного модуля курса. |
| 68 | `POST` | `/api/v1/org/{orgId}/courses/{id}/lessons` | `LearningOrgController_createLesson` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Создание нового урока (`THEORY`, `VIDEO`, `CHECKLIST`, `ASSIGNMENT`) в курсе организации. |
| 69 | `PATCH` | `/api/v1/org/{orgId}/lessons/{id}` | `LearningOrgController_updateLesson` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Редактирование содержимого и параметров урока организации. |
| 70 | `DELETE` | `/api/v1/org/{orgId}/lessons/{id}` | `LearningOrgController_deleteLesson` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Мягкое удаление урока организации (`deleted_at = now()`). |
| 71 | `POST` | `/api/v1/org/{orgId}/courses/{id}/assignments` | `LearningOrgController_createAssignment` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Создание практического или тестового задания к уроку курса вместе со схемой автотеста или версией рубрики критериев. |
| 72 | `PATCH` | `/api/v1/org/{orgId}/assignments/{id}` | `LearningOrgController_updateAssignment` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Обновление задания и выпуск новой версии рубрики критериального оценивания. |
| 73 | `DELETE` | `/api/v1/org/{orgId}/assignments/{id}` | `LearningOrgController_deleteAssignment` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Мягкое удаление задания организации (`deleted_at = now()`). |
| 74 | `POST` | `/api/v1/org/{orgId}/assignments/{id}/test-ai-grading` | `OrgAiGradingController_testAiGrading` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Тестовый прогон (dry-run) ИИ-оценивания эталонного ответа методиста по активной рубрике задания без сохранения фейковой сдачи в таблицу работ студентов. |
| 75 | `GET` | `/api/v1/org/{orgId}/submissions` | `LearningOrgController_listSubmissions` | `ORG_MEMBER` (`TEACHER_REVIEWER` или `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Очередь работ студентов на проверку преподавателем организации с фильтрацией по статусу, курсу и заданию. |
| 76 | `GET` | `/api/v1/org/{orgId}/submissions/{id}` | `LearningOrgController_getSubmission` | `ORG_MEMBER` (`TEACHER_REVIEWER`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Получение полной карточки сданной работы студента, текста/вложений, рубрики и предварительной ИИ-оценки для ревью преподавателем. |
| 77 | `POST` | `/api/v1/org/{orgId}/submissions/{id}/evaluate` | `LearningOrgController_evaluateSubmission` | `ORG_MEMBER` (`TEACHER_REVIEWER`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Вынесение финального решения преподавателем-проверяющим (`ACCEPTED` или `REVISION_REQUIRED`) с выставлением баллов по критериям рубрики, начислением XP и отправкой уведомления студенту. |
| 78 | `POST` | `/api/v1/org/{orgId}/submissions/{id}/comments` | `LearningOrgController_addReviewerComment` | `ORG_MEMBER` (`TEACHER_REVIEWER`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Отправка комментария преподавателем-проверяющим в чат по работе студента. |
| 79 | `GET` | `/api/v1/org/{orgId}` | `OrganizationsController_getOrganization` | `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Получение карточки реквизитов и статуса верификации образовательной организации. |
| 80 | `PATCH` | `/api/v1/org/{orgId}` | `OrganizationsController_updateOrganization` | `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Обновление реквизитов организации и прикрепление файла подтверждения полномочий (`authorityFileId`). |
| 81 | `GET` | `/api/v1/org/{orgId}/members` | `OrganizationsController_listMembers` | `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Получение списка сотрудников организации и их назначенных подролей (`OrgSubRole[]`). |
| 82 | `POST` | `/api/v1/org/{orgId}/invites` | `OrganizationsController_createInvite` | `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Генерация защищённого одноразового приглашения для нового сотрудника организации с заданным набором подролей. |
| 83 | `PATCH` | `/api/v1/org/{orgId}/members/{memberId}/approve` | `OrganizationsController_approveMember` | `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Активация приглашённого сотрудника организации (`status = 'ACTIVE'`). |
| 84 | `PATCH` | `/api/v1/org/{orgId}/members/{memberId}/roles` | `OrganizationsController_updateMemberRoles` | `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Назначение и изменение подролей (`ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER`) сотрудника организации. |
| 85 | `DELETE` | `/api/v1/org/{orgId}/members/{memberId}` | `OrganizationsController_removeMember` | `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Деактивация сотрудника организации (`status = 'DEACTIVATED'`). |
| 86 | `GET` | `/api/v1/org/{orgId}/analytics/overview` | `OrganizationsController_getAnalyticsOverview` | `ORG_MEMBER` любой активной подроли (`ORG_ADMIN`, `METHODIST`, `CURATOR`, `ADMISSIONS_CAREER`, `TEACHER_REVIEWER`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Сводный аналитический дашборд организации: число опубликованных курсов, записей студентов, ожидающих проверок работ, заявок на поступление и учебных групп. |
| 87 | `GET` | `/api/v1/org/{orgId}/groups` | `OrganizationsController_listGroups` | `ORG_MEMBER` (`CURATOR` или `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Список учебных и профориентационных групп студентов организации. |
| 88 | `POST` | `/api/v1/org/{orgId}/groups` | `OrganizationsController_createGroup` | `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Создание новой учебной группы студентов с автоматической генерацией уникального инвайт-кода. |
| 89 | `GET` | `/api/v1/org/{orgId}/groups/{id}` | `OrganizationsController_getGroup` | `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Получение детальной карточки учебной группы организации. |
| 90 | `PATCH` | `/api/v1/org/{orgId}/groups/{id}` | `OrganizationsController_updateGroup` | `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Переименование учебной группы или смена закреплённого куратора. |
| 91 | `DELETE` | `/api/v1/org/{orgId}/groups/{id}` | `OrganizationsController_deleteGroup` | `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Мягкое удаление учебной группы (`deleted_at = now()`). |
| 92 | `POST` | `/api/v1/org/{orgId}/groups/{id}/invite-code` | `OrganizationsController_regenerateGroupInviteCode` | `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Перевыпуск (ротация) инвайт-кода учебной группы куратором. |
| 93 | `GET` | `/api/v1/org/{orgId}/groups/{id}/students` | `OrganizationsController_listGroupStudents` | `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Получение списка студентов учебной группы и их агрегированных показателей прогресса. |
| 94 | `GET` | `/api/v1/org/{orgId}/students/{studentId}/progress` | `OrganizationsController_getStudentProgress` | `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Детальная карточка образовательного прогресса студента для куратора организации (диагностика, записи на курсы организации, сдачи работ и заметки куратора). |
| 95 | `POST` | `/api/v1/org/{orgId}/students/{studentId}/notes` | `OrganizationsController_addStudentNote` | `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`. | Добавление педагогической заметки куратора по студенту учебной группы. |
| 100 | `GET` | `/api/v1/market/career-outlook` | `LaborMarketController_getCareerOutlook` | Публичный (`@Public()`). | Предпоступленческая аналитика рынка труда (зарплаты Junior/Middle, индекс спроса, востребованные навыки по специальности и региону) — открыта ВСЕМ школьникам и абитуриентам. |
| 101 | `POST` | `/api/v1/market/sync` | `LaborMarketController_triggerSync` | Только `PLATFORM_ADMIN`. | Ручной запуск оператором платформы синхронизации агрегированной аналитики рынка с официальным публичным API `hh.ru`. |
| 102 | `GET` | `/api/v1/ai/conversations` | `AiController_listConversations` | Роли `STUDENT`, `PLATFORM_ADMIN`. | Получение списка активных диалогов студента с ИИ-навигатором «Нави». |
| 103 | `POST` | `/api/v1/ai/conversations` | `AiController_createConversation` | Роли `STUDENT`, `PLATFORM_ADMIN`. | Создание нового диалога с ИИ-навигатором «Нави». |
| 104 | `GET` | `/api/v1/ai/conversations/{id}` | `AiController_getConversation` | `STUDENT` (только владелец диалога) или `PLATFORM_ADMIN`. | Получение истории сообщений и вызванных инструментов (`toolCalls`) конкретного диалога. |
| 105 | `DELETE` | `/api/v1/ai/conversations/{id}` | `AiController_deleteConversation` | `STUDENT` (владелец диалога) или `PLATFORM_ADMIN`. | Очистка сообщений и мягкое удаление диалога студента с ИИ. |
| 106 | `POST` | `/api/v1/ai/chat` | `AiController_chat` | Роли `STUDENT`, `PLATFORM_ADMIN`. | Отправка сообщения ИИ-навигатору «Нави» с фильтрацией безопасности, очисткой ПДн, вызовом серверных инструментов ГУАП и возвратом карточек действий (`actions`). |
| 107 | `GET` | `/api/v1/ai/chat/stream` | `AiController_streamChatGet` | Роли `STUDENT`, `PLATFORM_ADMIN`. | Потоковая генерация ответа «Нави» по протоколу Server-Sent Events (`text/event-stream`, GET-вариант для `EventSource`). |
| 108 | `POST` | `/api/v1/ai/chat/stream` | `AiController_streamChatPost` | Роли `STUDENT`, `PLATFORM_ADMIN`. | Потоковая генерация ответа «Нави» по протоколу Server-Sent Events (`POST`-вариант для длинных сообщений в JSON body без передачи текста в URL). |
| 109 | `GET` | `/api/v1/ai/skill-plan` | `AiController_getSkillPlan` | Роли `STUDENT`, `PLATFORM_ADMIN`. | Генерация структурированного 4-недельного плана развития навыков на базе профиля компетенций, дорожной карты и рекомендованных профпроб ГУАП. |
| 110 | `GET` | `/api/v1/ai/usage` | `AiController_getUsage` | Роли `STUDENT`, `PLATFORM_ADMIN`. | Получение статистики использования ИИ текущим пользователем за сегодня и за всё время (запросы, токены, последние вызовы). |
| 111 | `GET` | `/api/v1/ai/memory` | `AiController_getMemory` | Роли `STUDENT`, `PLATFORM_ADMIN`. | Просмотр студентом всех сохранённых фактов управляемой памяти ИИ о его предпочтениях и целях. |
| 112 | `DELETE` | `/api/v1/ai/memory/{factId}` | `AiController_deleteMemory` | `STUDENT` (только владелец записи памяти) или `PLATFORM_ADMIN`. | Удаление студентом конкретного факта из памяти ИИ-ассистента. |
| 113 | `GET` | `/api/v1/notifications` | `NotificationsController_listNotifications` | Любая авторизованная роль (`STUDENT`, `PARENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`). | Получение пагинированного списка уведомлений текущего пользователя и счётчика непрочитанных. |
| 114 | `PATCH` | `/api/v1/notifications/{id}/read` | `NotificationsController_markAsRead` | Владелец уведомления (любая роль). | Отметка конкретного уведомления как прочитанного (`status = 'READ'`, `readAt = now()`). |
| 115 | `POST` | `/api/v1/notifications/read-all` | `NotificationsController_markAllAsRead` | Любая авторизованная роль. | Массовая отметка всех непрочитанных уведомлений текущего пользователя как прочитанных. |
| 116 | `GET` | `/api/v1/notifications/preferences` | `NotificationsController_getPreferences` | Любая авторизованная роль. | Получение пользовательских настроек категорий и каналов доставки уведомлений. |
| 117 | `PATCH` | `/api/v1/notifications/preferences` | `NotificationsController_updatePreferences` | Любая авторизованная роль. | Обновление настроек категорий и каналов доставки уведомлений (Push, Email). |
| 118 | `POST` | `/api/v1/notifications/push-subscriptions` | `NotificationsController_registerPushSubscription` | Любая авторизованная роль. | Регистрация или обновление Push-токена мобильного/веб устройства (`IOS`, `ANDROID`, `WEB`). |
| 119 | `POST` | `/api/v1/notifications/telegram/connect` | `NotificationsController_connectTelegram` | Любая авторизованная роль. | Привязка Telegram-чата пользователя для получения дублирующих уведомлений через `TelegramAdapter`. |
| 120 | `POST` | `/api/v1/storage/upload-url` | `StorageController_createUploadUrl` | Любая авторизованная роль (`LEGAL_DOCUMENT` — только `PLATFORM_ADMIN`). | Проверка ограничений размера, MIME-типа и magic-bytes заголовка и выпуск короткоживущего Presigned PUT URL (10 мин) для прямой загрузки файла в S3/MinIO. |
| 121 | `POST` | `/api/v1/storage/files/{id}/confirm` | `StorageController_confirmUpload` | Владелец файла (`ownerUserId === user.id`) или `PLATFORM_ADMIN`. | Подтверждение завершения загрузки файла в S3/MinIO владельцем и запуск фоновой проверки сигнатур в очереди `file-processing`. |
| 122 | `GET` | `/api/v1/storage/files/{id}/download-url` | `StorageController_getDownloadUrl` | Владелец файла (`ownerUserId`), активный `ORG_MEMBER` той же `asset.organizationId` или `PLATFORM_ADMIN`. | Выпуск одноразового короткоживущего Presigned GET URL (5 мин) на скачивание приватного файла после проверки прав доступа. |
| 123 | `DELETE` | `/api/v1/storage/files/{id}` | `StorageController_deleteFile` | Только владелец файла (`ownerUserId === user.id`) или `PLATFORM_ADMIN`. | Мягкое удаление записи `file_assets` (`status = 'DELETED'`, `deleted_at = now()`) и удаление физического объекта в S3/MinIO. |
| 124 | `GET` | `/api/v1/admin/organizations/pending` | `AdminController_listPendingOrganizations` | Строго `PLATFORM_ADMIN`. | Получение очереди образовательных организаций в статусе `PENDING`, ожидающих верификации оператором платформы. |
| 125 | `PATCH` | `/api/v1/admin/organizations/{id}/verify` | `AdminController_verifyOrganization` | Строго `PLATFORM_ADMIN`. | Принятие решения оператором по верификации или блокировке образовательной организации (`APPROVED`, `REJECTED`, `SUSPENDED`). |
| 126 | `GET` | `/api/v1/admin/diagnostic-questions` | `AdminController_listDiagnosticQuestions` | Строго `PLATFORM_ADMIN`. | Просмотр полного банка вопросов диагностики вместе с вариантами ответов и весами компетенций. |
| 127 | `POST` | `/api/v1/admin/diagnostic-questions` | `AdminController_createDiagnosticQuestion` | Строго `PLATFORM_ADMIN`. | Создание нового вопроса диагностики вместе с вариантами ответов и матрицей весов компетенций. |
| 128 | `PATCH` | `/api/v1/admin/diagnostic-questions/{id}` | `AdminController_updateDiagnosticQuestion` | Строго `PLATFORM_ADMIN`. | Редактирование вопроса диагностики и управление его публикацией (`isPublished`). |
| 129 | `DELETE` | `/api/v1/admin/diagnostic-questions/{id}` | `AdminController_deleteDiagnosticQuestion` | Строго `PLATFORM_ADMIN`. | Удаление неопубликованного/ошибочного вопроса диагностики (блокируется `RESTRICT`, если по вопросу уже есть ответы студентов). |
| 130 | `POST` | `/api/v1/admin/diagnostic-questions/import` | `AdminController_importDiagnosticQuestions` | Строго `PLATFORM_ADMIN`. | Пакетный транзакционный импорт вопросов диагностики (до 500 вопросов за вызов) с опциями и весами. |
| 131 | `GET` | `/api/v1/admin/legal-documents` | `AdminController_listLegalDocuments` | Строго `PLATFORM_ADMIN`. | Просмотр всех исторических и текущих версий юридических документов платформы. |
| 132 | `POST` | `/api/v1/admin/legal-documents` | `AdminController_createLegalDocument` | Строго `PLATFORM_ADMIN`. | Публикация новой версии юридического документа платформы с атомарным переключением флага `isCurrent`. |
| 133 | `PATCH` | `/api/v1/admin/legal-documents/{id}` | `AdminController_updateLegalDocument` | Строго `PLATFORM_ADMIN`. | Обновление текста или статуса актуальности версии юридического документа. |
| 134 | `DELETE` | `/api/v1/admin/legal-documents/{id}` | `AdminController_deleteLegalDocument` | Строго `PLATFORM_ADMIN`. | Удаление черновой версии юридического документа, на которую ещё нет подписанных согласий (`ON DELETE RESTRICT`). |
| 135 | `GET` | `/api/v1/admin/audit-logs` | `AdminController_listAuditLogs` | Строго `PLATFORM_ADMIN`. | Фильтрация и пагинированный просмотр централизованного журнала информационной безопасности и аудита действий. |
| 136 | `GET` | `/api/v1/admin/metrics/system` | `AdminController_getSystemMetrics` | Строго `PLATFORM_ADMIN`. | Получение оперативных системных метрик платформы (распределение пользователей по ролям, очередь организаций, опубликованные вопросы, активные сессии и число событий аудита за 24ч). |
| 137 | `POST` | `/api/v1/auth/operator/login` | `AuthController_operatorLogin` | Публичный (`@Public()`), но допускает только `PLATFORM_ADMIN`. | Вход оператора платформы по email/паролю + обязательный TOTP 2FA с выдачей JWT и HttpOnly cookies (`cn_access_token`, `cn_refresh_token`). |
| 138 | `POST` | `/api/v1/auth/operator/extend-session` | `AuthController_extendOperatorSession` | Строго `PLATFORM_ADMIN`. | Продление операторской сессии с ротацией Refresh-токена (body или cookie `cn_refresh_token`) и обновлением HttpOnly cookies. |
| 139 | `POST` | `/api/v1/admission/enrollment` | `AdmissionController_submitEnrollment` | Строго `STUDENT`. | Подача заявки абитуриента на поступление в выбранную организацию/специальность СПО со средним баллом аттестата (`3.00–5.00`). |
| 140 | `GET` | `/api/v1/admission/status` | `AdmissionController_getEnrollmentStatus` | Строго `STUDENT`. | Получение текущего статуса заявки (и списка поданных заявок) абитуриента на поступление. |
| 141 | `GET` | `/api/v1/org/{orgId}/admissions` | `AdmissionController_listOrgAdmissions` | `ORG_MEMBER` (`ADMISSIONS_CAREER`, `ORG_ADMIN`) или `PLATFORM_ADMIN`. | Реестр заявок на зачисление в организацию (`listOrgAdmissionsQuerySchema`: `status` из `PENDING \| CONFIRMED \| REJECTED`, `page`, `limit` `1..100`). |
| 142 | `PATCH` | `/api/v1/org/{orgId}/specialties/{specialtyId}/quota` | `SpecialtiesController_updateOrgSpecialtyQuota` | `ORG_MEMBER` (`ADMISSIONS_CAREER`, `ORG_ADMIN`) или `PLATFORM_ADMIN`. | Точечное обновление бюджетных/платных квот мест и года приёма для специальности СПО. |
| 143 | `POST` | `/api/v1/org/invites/{token}/accept` | `OrgInvitesController_acceptInvite` | Любая авторизованная роль. | Принятие приглашения сотрудника в организацию по токену с созданием `OrgMembership` и назначением подролей. |
| 144 | `POST` | `/api/v1/student/groups/join` | `StudentController_joinGroup` | Строго `STUDENT`. | Вступление студента в учебную группу организации по коду приглашения (`inviteCode`). |
| 145 | `GET` | `/api/v1/student/consents` | `StudentController_listConsents` | Строго `STUDENT`. | Просмотр зафиксированных согласий пользователя на обработку персональных данных. |
| 146 | `POST` | `/api/v1/student/consents` | `StudentController_signConsent` | Строго `STUDENT`. | Подписание или отзыв согласия пользователя по документу/типу согласия. |
| 147 | `GET` | `/api/v1/admin/organizations` | `AdminController_listOrganizations` | Строго `PLATFORM_ADMIN`. | Реестр всех организаций платформы с фильтрацией по `status` и `search`. |
| 148 | `GET` | `/api/v1/admin/consents` | `AdminController_listConsents` | Строго `PLATFORM_ADMIN`. | Просмотр журнала согласий пользователей (`userId`, `documentType`, `granted`). |
| 149 | `GET` | `/api/v1/admin/ai/requests` | `AdminController_listAiRequests` | Строго `PLATFORM_ADMIN`. | Аудит ИИ-запросов и срабатываний `AiSafetyService` по платформе. |
| 150 | `GET` | `/api/v1/admin/feature-flags` | `AdminController_listFeatureFlags` | Строго `PLATFORM_ADMIN`. | Получение списка feature flags платформы. |
| 151 | `PATCH` | `/api/v1/admin/feature-flags/{key}` | `AdminController_updateFeatureFlag` | Строго `PLATFORM_ADMIN`. | Изменение состояния или конфигурации feature flag по ключу `key`. |
| 152 | `GET` | `/api/v1/org/{orgId}/dashboard` | `OrganizationsController_getDashboard` | `ORG_MEMBER` (любая активная подроль) или `PLATFORM_ADMIN`. | Сводные KPI дашборда организации (активные школьники, проверки, опубликованные профпробы, активные заявки). |
| 153 | `PATCH` | `/api/v1/org/{orgId}/me/active-role` | `OrganizationsController_setActiveSubRole` | `ORG_MEMBER` организации `:orgId`. | Переключение активной подроли мульти-ролевого сотрудника организации. |
| 154 | `GET` | `/api/v1/org/{orgId}/analytics` | `OrganizationsController_getSchoolAnalytics` | `ORG_MEMBER` (`ORG_ADMIN`, `ADMISSIONS_CAREER`) или `PLATFORM_ADMIN`. | Аналитика профориентации и приёма за период (`MONTH | QUARTER | YEAR`, календарь МСК). |
| 155 | `POST` | `/api/v1/org/{orgId}/members/invitations` | `OrganizationsController_createInvitation` | `ORG_MEMBER` (`ORG_ADMIN`) или `PLATFORM_ADMIN`. | Алиас создания приглашения сотрудника с email, ФИО и набором подролей. |
| 156 | `POST` | `/api/v1/org/invites/preview` | `OrgInvitesController_previewInvite` | Публичный (`@Public()`). | Предпросмотр метаданных приглашения сотрудника организации по токену до входа/принятия. |
| 157 | `POST` | `/api/v1/org/invites/accept` | `OrgInvitesController_acceptInviteBody` | Любая авторизованная роль. | Принятие приглашения сотрудника в организацию по токену в теле JSON. |
| 158 | `POST` | `/api/v1/org/{orgId}/courses/{id}/unpublish` | `LearningOrgController_unpublishOrgCourse` | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) или `PLATFORM_ADMIN`. | Снятие профпробы/курса с публикации (перевод обратно в `DRAFT`). |
| 159 | `GET` | `/api/v1/org/{orgId}/reviews` | `LearningOrgController_listReviews` | `ORG_MEMBER` (`TEACHER_REVIEWER`, `ORG_ADMIN`) или `PLATFORM_ADMIN`. | Веб-очередь работ по профпробам с приоритетом апелляций, вкладками статусов и счётчиком проверок за день. |
| 160 | `PATCH` | `/api/v1/org/{orgId}/students/{studentId}/notes` | `OrganizationsController_updateStudentNote` | `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) или `PLATFORM_ADMIN`. | Редактирование собственной педагогической заметки куратора по студенту группы. |
| 161 | `GET` | `/api/v1/org/{orgId}/applications` | `AdmissionController_listApplications` | `ORG_MEMBER` (`ADMISSIONS_CAREER`, `ORG_ADMIN`) или `PLATFORM_ADMIN`. | Отдельный обработчик пагинированной веб-очереди заявок (`listApplicationsSchema`: `status` из `PENDING \| IN_REVIEW \| RECOMMENDED \| REJECTED \| CONFIRMED`, `specialtyId`, `search`, `page`). |
| 162 | `PATCH` | `/api/v1/org/{orgId}/applications/{id}` | `AdmissionController_updateApplication` | `ORG_MEMBER` (`ADMISSIONS_CAREER`, `ORG_ADMIN`) или `PLATFORM_ADMIN`. | Оптимистичное обновление статуса заявки (`status` и `expectedStatus` из `PENDING`, `IN_REVIEW`, `RECOMMENDED`, `REJECTED` — `CONFIRMED` исключён из обоих полей; обязательный `comment`; финальное подтверждение выполняется через `POST /api/v1/org/{orgId}/admissions/confirm`). |
| 163 | `PATCH` | `/api/v1/org/{orgId}/specialties/{specialtyId}/admission` | `SpecialtiesController_updateOrgSpecialtyQuota` | `ORG_MEMBER` (`ADMISSIONS_CAREER`, `ORG_ADMIN`) или `PLATFORM_ADMIN`. | Веб-алиас обновления квот и проходных баллов СПО для приёмной комиссии. |
| 164 | `POST` | `/api/v1/parent/children/link` | `ParentController_linkChildAlias` | Роль `PARENT`. | Алиас привязки ребёнка к аккаунту родителя по одноразовому коду доступа (`GUAP26`). |
| 165 | `PATCH` | `/api/v1/parent/active-child` | `ParentController_setActiveChild` | Роль `PARENT`. | Сохранение выбранного активного ребёнка в профиле родителя. |

---

## 3. Детальная спецификация всех 147 эндпоинтов

### 1. Health & Readiness (`HealthController`)

#### 1. `GET /api/v1/health`

- **Контроллер / метод:** `HealthController_getHealth`
- **Назначение:** Базовая проверка доступности HTTP-шлюза API (health probe для Docker и балансировщика).
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard` (`JwtAuthGuard` пропускает по `@Public()`)
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `429 TOO_MANY_REQUESTS`
- **Таблицы PostgreSQL:** Не обращается к БД.
- **Бизнес-логика и проверки безопасности:** Мгновенно возвращает статус процесса и ISO-метку времени; оборачивается в стандартный конверт `TransformResponseInterceptor` с заголовком `X-Correlation-Id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "timestamp": "2026-12-04T10:00:00.000Z"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 2. `GET /api/v1/health/live`

- **Контроллер / метод:** `HealthController_getLiveness`
- **Назначение:** Liveness-проба процесса Node.js с возвратом времени непрерывной работы (`uptimeSeconds`).
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `429 TOO_MANY_REQUESTS`
- **Таблицы PostgreSQL:** Не обращается к БД.
- **Бизнес-логика и проверки безопасности:** Возвращает `Math.floor(process.uptime())` без обращения к внешним зависимостям.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "status": "alive",
    "uptimeSeconds": 3640,
    "timestamp": "2026-12-04T10:00:00.000Z"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 3. `GET /api/v1/health/ready`

- **Контроллер / метод:** `HealthController_getReadiness`
- **Назначение:** Readiness-проба готовности сервера принимать трафик с проверкой соединения с PostgreSQL (`SELECT 1`).
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `503 SERVICE_UNAVAILABLE` (при недоступности PostgreSQL), `429 TOO_MANY_REQUESTS`
- **Таблицы PostgreSQL:** Системный запрос `SELECT 1` через `PrismaService`.
- **Бизнес-логика и проверки безопасности:** Выполняет `$queryRaw\`SELECT 1\``; при ошибке выбрасывает `503 SERVICE_UNAVAILABLE` без утечки строки подключения.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "status": "ready",
    "checks": {
      "database": "up"
    },
    "timestamp": "2026-12-04T10:00:00.000Z"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 2. Аутентификация и сессии (`AuthController`)

#### 4. `POST /api/v1/auth/register`

- **Контроллер / метод:** `AuthController_register`
- **Назначение:** Регистрация новой учётной записи (`STUDENT`, `PARENT` с опциональным кодом ребёнка или `ORG_MEMBER` с профилем новой организации в статусе `PENDING`) и выпуск пары `accessToken` + `refreshToken`.
- **Доступ (роли и подроли):** Публичный (`@Public()`). Саморегистрация `PLATFORM_ADMIN` жёстко запрещена (`403`).
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`registerSchema`):** `email` (string, email, ≤255), `password` (string, 8–128), `fullName` (string, 2–160), `phone?` (string, 5–32), `role` (`'STUDENT' | 'PARENT' | 'ORG_MEMBER'`, по умолчанию `'STUDENT'`), `childLinkCode?` (string, 4–32), `organization?` (`{ shortName, fullName, inn (10|12 цифр), ogrn? (13|15 цифр), city }`).
- **Коды ошибок:** `400 VALIDATION_ERROR / BAD_REQUEST` (невалидный/просроченный `childLinkCode`), `403 FORBIDDEN` (попытка передать `PLATFORM_ADMIN`), `409 CONFLICT` (email занят), `429 TOO_MANY_REQUESTS`
- **Таблицы PostgreSQL:** `users`, `sessions`, `student_profiles`, `parent_profiles`, `parent_access_codes`, `parent_child_links`, `organizations`, `org_members`, `org_verifications`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Атомарная транзакция PostgreSQL: хэширование пароля (`scrypt` с солью), создание `users` и профильной таблицы, одноразовое погашение `parent_access_codes` (если передан), создание сессии с `sha256(refreshToken)` и `token_family_id`, запись в `audit_logs`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "opaque_48_bytes_token",
    "expiresIn": 900,
    "user": {
      "id": "uuid",
      "email": "student@guap.ru",
      "fullName": "Алексей Соколов",
      "role": "STUDENT"
    }
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 5. `POST /api/v1/auth/login`

- **Контроллер / метод:** `AuthController_login`
- **Назначение:** Аутентификация пользователя по email и паролю с защитой от перебора (блокировка аккаунта после 5 неудачных попыток) и выпуском новой сессии.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`loginSchema`):** `email` (string, email), `password` (string, 1–128), `totpCode?` (6 цифр, обязателен для `PLATFORM_ADMIN`), `deviceInfo?` (string, ≤255). Устанавливает `HttpOnly` cookies `cn_access_token` и `cn_refresh_token`.
- **Дополнительные операторские маршруты `AuthController`:**
  - `POST /api/v1/auth/operator/login` (`operatorLoginSchema`: `email`, `password`, `totpCode`, `deviceInfo?`) — вход `PLATFORM_ADMIN` с обязательным RFC 6238 TOTP 2FA и установкой 30-минутной сессии (`mfaVerified: true`).
  - `POST /api/v1/auth/operator/extend-session` (`@Roles('PLATFORM_ADMIN')`) — продление 30-минутной операторской сессии с перевыпуском access-токена и обновлением cookie.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` (неверные учётные данные — единый текст без раскрытия существования email), `403 FORBIDDEN` (аккаунт `SUSPENDED` или временно заблокирован `lockedUntil`), `429 TOO_MANY_REQUESTS`
- **Таблицы PostgreSQL:** `users`, `sessions`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Проверяет `timingSafeEqual` хэша пароля, сбрасывает `failed_login_attempts` при успехе или инкрементирует и выставляет `locked_until` (+15 мин) при 5 ошибках подряд; сохраняет `sha256(ip)` и `user_agent` в `sessions`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "opaque_48_bytes_token",
    "expiresIn": 900,
    "user": {
      "id": "uuid",
      "email": "student@guap-demo.ru",
      "fullName": "Алексей Соколов",
      "role": "STUDENT"
    }
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 6. `POST /api/v1/auth/refresh`

- **Контроллер / метод:** `AuthController_refresh`
- **Назначение:** Ротация пары `accessToken` + `refreshToken` с серверным обнаружением повторного использования скомпрометированного токена (Reuse Detection).
- **Доступ (роли и подроли):** Публичный (`@Public()`, аутентификация по валидному `refreshToken`).
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`refreshTokenSchema`):** `refreshToken` (string, 16–256).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` (токен не найден, истёк или обнаружен повторный вызов уже ротированного токена), `429 TOO_MANY_REQUESTS`
- **Таблицы PostgreSQL:** `sessions`, `users`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Ищет сессию по `sha256(refreshToken)`. Если `revoked_at IS NOT NULL` или `replaced_by_session_id IS NOT NULL` — немедленно отзывает **всё семейство** `token_family_id`, пишет `CRITICAL` событие в `audit_logs` и возвращает `401`. Иначе создаёт дочернюю сессию и помечает старую как ротированную.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "new_rotated_refresh_token",
    "expiresIn": 900,
    "user": {
      "id": "uuid",
      "email": "student@guap-demo.ru",
      "fullName": "Алексей Соколов",
      "role": "STUDENT"
    }
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 7. `POST /api/v1/auth/logout`

- **Контроллер / метод:** `AuthController_logout`
- **Назначение:** Завершение текущей пользовательской сессии и отзыв refresh-токена.
- **Доступ (роли и подроли):** Авторизованный пользователь любой роли (`STUDENT`, `PARENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`).
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Headers:** `Authorization: Bearer <accessToken>`. **Body (`logoutSchema`):** `refreshToken?` (string, 16–256).
- **Коды ошибок:** `401 UNAUTHORIZED`
- **Таблицы PostgreSQL:** `sessions`
- **Бизнес-логика и проверки безопасности:** Отзывает текущую сессию `user.sessionId` (и переданный `refreshToken`, если принадлежит `user.id`), устанавливая `revoked_at = now()`, `revoke_reason = 'USER_LOGOUT'`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "loggedOut": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 8. `POST /api/v1/auth/logout-all`

- **Контроллер / метод:** `AuthController_logoutAll`
- **Назначение:** Принудительное завершение всех активных сессий текущего пользователя на всех устройствах.
- **Доступ (роли и подроли):** Авторизованный пользователь любой роли.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Headers:** `Authorization: Bearer <accessToken>`.
- **Коды ошибок:** `401 UNAUTHORIZED`
- **Таблицы PostgreSQL:** `sessions`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Массово обновляет все неотменённые записи `sessions` пользователя (`userId = user.id`, `revokedAt = null`) и фиксирует событие безопасности в `audit_logs`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "revokedCount": 3
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 9. `POST /api/v1/auth/forgot-password`

- **Контроллер / метод:** `AuthController_forgotPassword`
- **Назначение:** Инициация сброса пароля с генерацией одноразового токена `PASSWORD_RESET` (без раскрытия факта регистрации email).
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`forgotPasswordSchema`):** `email` (string, email, ≤255).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `429 TOO_MANY_REQUESTS`
- **Таблицы PostgreSQL:** `users`, `verification_tokens`
- **Бизнес-логика и проверки безопасности:** Anti-enumeration: всегда возвращает одинаковый `200 OK`; если активный пользователь найден, сохраняет `sha256(token)` в `verification_tokens` с TTL.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "accepted": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 10. `POST /api/v1/auth/reset-password`

- **Контроллер / метод:** `AuthController_resetPassword`
- **Назначение:** Установка нового пароля по одноразовому токену `PASSWORD_RESET` с одновременным отзывом всех старых сессий.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`resetPasswordSchema`):** `token` (string, 16–256), `newPassword` (string, 8–128).
- **Коды ошибок:** `400 BAD_REQUEST / VALIDATION_ERROR` (токен недействителен, истёк или уже использован)
- **Таблицы PostgreSQL:** `verification_tokens`, `users`, `sessions`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** В одной транзакции помечает `verification_tokens.consumed_at`, обновляет `users.password_hash`, сбрасывает блокировки входа, отзывает все активные `sessions` пользователя и пишет запись в `audit_logs`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "reset": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 11. `POST /api/v1/auth/verify-email`

- **Контроллер / метод:** `AuthController_verifyEmail`
- **Назначение:** Подтверждение адреса электронной почты по одноразовому токену `EMAIL_VERIFY`.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`verifyEmailSchema`):** `token` (string, 16–256).
- **Коды ошибок:** `400 BAD_REQUEST / VALIDATION_ERROR`
- **Таблицы PostgreSQL:** `verification_tokens`, `users`
- **Бизнес-логика и проверки безопасности:** Проверяет `sha256(token)` типа `EMAIL_VERIFY`, не истёкший и не погашенный, проставляет `consumed_at` и `users.email_verified_at = now()`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "verified": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 3. Профиль текущего пользователя (`UsersController`)

#### 12. `GET /api/v1/me`

- **Контроллер / метод:** `UsersController_getMe`
- **Назначение:** Получение базовых учётных данных текущего авторизованного пользователя и его членств в организациях.
- **Доступ (роли и подроли):** Любая авторизованная роль (`STUDENT`, `PARENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`).
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Headers:** `Authorization: Bearer <accessToken>`.
- **Коды ошибок:** `401 UNAUTHORIZED`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `users`, `org_members`, `student_profiles`, `parent_profiles`
- **Бизнес-логика и проверки безопасности:** Читает профиль строго по `user.id` из проверенного JWT; исключает `passwordHash` из проекции ответа.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "student@guap-demo.ru",
    "fullName": "Алексей Соколов",
    "phone": "+79110000001",
    "avatarFileId": null,
    "role": "STUDENT",
    "status": "ACTIVE"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 13. `PATCH /api/v1/me`

- **Контроллер / метод:** `UsersController_updateMe`
- **Назначение:** Частичное обновление разрешённых полей собственного профиля (`fullName`, `phone`, `avatarFileId`) с защитой от Mass Assignment.
- **Доступ (роли и подроли):** Любая авторизованная роль.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`updateMeSchema`, `.strict()`):** `fullName?` (string, 2–160), `phone?` (string | null, 5–32), `avatarFileId?` (uuid | null).
- **Коды ошибок:** `400 VALIDATION_ERROR` (при передаче запрещённых полей `role`, `status`, `emailVerifiedAt` срабатывает `.strict()`), `401 UNAUTHORIZED`
- **Таблицы PostgreSQL:** `users`
- **Бизнес-логика и проверки безопасности:** Строгий белый список полей Zod (`.strict()`) блокирует любые попытки повышения привилегий через тело запроса.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "fullName": "Алексей Соколов",
    "phone": "+79110000001",
    "role": "STUDENT"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 4. Юридические документы платформы (`LegalController`)

#### 14. `GET /api/v1/legal/documents`

- **Контроллер / метод:** `LegalController_getActiveDocuments`
- **Назначение:** Получение действующих (`isCurrent = true`) версий нормативных документов платформы (политика ПДн, пользовательское соглашение, согласие представителя несовершеннолетнего, уведомление об ИИ).
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Query (`legalQuerySchema`):** `type?` (`'PRIVACY_POLICY' | 'TERMS_OF_USE' | 'MINOR_DATA_CONSENT' | 'AI_PROCESSING_NOTICE'`).
- **Коды ошибок:** `400 VALIDATION_ERROR`
- **Таблицы PostgreSQL:** `legal_documents`
- **Бизнес-логика и проверки безопасности:** Возвращает только актуальные опубликованные версии документов (`is_current = true`), отсортированные по типу.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "type": "PRIVACY_POLICY",
      "version": "1.0.0",
      "title": "Политика обработки персональных данных",
      "isCurrent": true
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 5. Контур школьника / абитуриента / студента (`StudentController`)

#### 15. `GET /api/v1/student/profile`

- **Контроллер / метод:** `StudentController_getProfile`
- **Назначение:** Получение собственного расширенного профиля студента (`educationStage`, `isMinor`, `gpaOrExamScore`, `enrollmentStatus`, `xp`, `level`).
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров (идентификатор берётся исключительно из `user.id` JWT).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `student_profiles`, `users`
- **Бизнес-логика и проверки безопасности:** Исключает IDOR по дизайну: маршрут не принимает `:studentId` и возвращает только профиль текущего `user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "userId": "uuid",
    "isMinor": true,
    "educationStage": "SCHOOL_10_11",
    "gradeOrCourse": "11 класс",
    "city": "Санкт-Петербург",
    "gpaOrExamScore": 248,
    "enrollmentStatus": "NOT_APPLIED",
    "xp": 250,
    "level": 2
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 16. `PATCH /api/v1/student/profile`

- **Контроллер / метод:** `StudentController_updateProfile`
- **Назначение:** Обновление анкеты и прохождение онбординга студента с серверным расчётом признака несовершеннолетнего (`isMinor`) по дате рождения.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`updateStudentProfileSchema`, `.strict()`):** `birthDate?` (`YYYY-MM-DD` | null), `educationStage?`, `gradeOrCourse?`, `city?`, `region?`, `gpaOrExamScore?` (0–400), `interests?` (string[], ≤20), `onboardingCompleted?` (boolean).
- **Коды ошибок:** `400 VALIDATION_ERROR` (попытка передать `enrollmentStatus`, `xp` или `level` отклоняется `.strict()`), `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `student_profiles`, `xp_transactions`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Автоматически пересчитывает `is_minor` (< 18 лет), защищает `enrollment_status` и `xp` от клиентской подмены, идемпотентно начисляет стартовый XP при первом завершении онбординга.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "userId": "uuid",
    "isMinor": true,
    "onboardingCompleted": true,
    "enrollmentStatus": "NOT_APPLIED"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 17. `POST /api/v1/student/parent-invite`

- **Контроллер / метод:** `StudentController_createParentInvite`
- **Назначение:** Генерация одноразового кода привязки родителя со сроком действия 24 часа и настраиваемой областью видимости данных.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`createParentInviteSchema`, `.strict()`):** `canViewDiagnostics` (bool, default `true`), `canViewTrials` (bool, default `true`), `canViewRoadmap` (bool, default `true`).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `parent_access_codes`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Отзывает предыдущие неиспользованные коды студента, генерирует криптостойкий код с `expires_at = now() + 24h` и логирует выпуск в `audit_logs`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "code": "A7K9M2P4",
    "expiresAt": "2026-12-05T10:00:00.000Z",
    "visibilityScope": {
      "canViewDiagnostics": true,
      "canViewTrials": true,
      "canViewRoadmap": true
    }
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 6. Родительский контур и согласия (`ParentController`)

#### 18. `POST /api/v1/parent/link-child`

- **Контроллер / метод:** `ParentController_linkChild`
- **Назначение:** Привязка аккаунта родителя к аккаунту ребёнка по одноразовому коду доступа.
- **Доступ (роли и подроли):** Роль `PARENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PARENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`linkChildSchema`, `.strict()`):** `code` (string, 6–24, поддерживается формат с префиксом `NAVI-` и дефисами).
- **Коды ошибок:** `400 BAD_REQUEST` (код не найден, истёк, отозван или уже погашен), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `429 TOO_MANY_REQUESTS`
- **Таблицы PostgreSQL:** `parent_access_codes`, `parent_profiles`, `parent_child_links`, `consents`, `legal_documents`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** В транзакции атомарно проверяет и погашает `parent_access_codes` (`used_at IS NULL AND revoked_at IS NULL AND expires_at > now()`), создаёт/активирует `parent_child_links` с правами из `visibility_scope` и инициализирует ожидающие согласия для несовершеннолетнего.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "parentId": "uuid",
    "studentId": "uuid",
    "status": "ACTIVE",
    "canViewDiagnostics": true,
    "canViewTrials": true,
    "canViewRoadmap": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 19. `GET /api/v1/parent/children`

- **Контроллер / метод:** `ParentController_getChildren`
- **Назначение:** Получение списка всех привязанных детей текущего родителя.
- **Доступ (роли и подроли):** Роли `PARENT`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `parent_child_links`, `student_profiles`, `users`
- **Бизнес-логика и проверки безопасности:** Фильтрует связи строго по `parentId = user.id` и `status = 'ACTIVE'`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "studentId": "uuid",
      "fullName": "Алексей Соколов",
      "educationStage": "SCHOOL_10_11",
      "status": "ACTIVE"
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 20. `GET /api/v1/parent/children/{studentId}/overview`

- **Контроллер / метод:** `ParentController_getChildOverview`
- **Назначение:** Получение сводного образовательного обзора ребёнка (прогресс профпроб, дорожная карта, уровень) с учётом гранулярных разрешений видимости.
- **Доступ (роли и подроли):** Роль `PARENT` (только при активной связи с `:studentId`) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `ParentChildGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `studentId` (UUID).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (`No active parent-child link found`), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `parent_child_links`, `student_profiles`, `course_enrollments`, `courses`, `career_roadmaps`, `certificates`
- **Бизнес-логика и проверки безопасности:** `ParentChildGuard` проверяет активную запись в `parent_child_links` до входа в сервис; сервис маскирует разделы, отключённые флагами `can_view_trials` / `can_view_roadmap`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "student": {
      "id": "uuid",
      "fullName": "Алексей Соколов",
      "level": 2,
      "xp": 250
    },
    "trials": [],
    "roadmap": {
      "completionPercent": 40
    }
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 21. `GET /api/v1/parent/children/{studentId}/diagnostic-report`

- **Контроллер / метод:** `ParentController_getChildDiagnosticReport`
- **Назначение:** Просмотр родителем отчёта профориентационной диагностики и рекомендованных специальностей привязанного ребёнка.
- **Доступ (роли и подроли):** Роль `PARENT` (активная связь + `canViewDiagnostics = true`) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `ParentChildGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `studentId` (UUID).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (нет привязки или запрещён просмотр диагностики), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `parent_child_links`, `diagnostic_results`, `student_skill_profiles`, `specialties`
- **Бизнес-логика и проверки безопасности:** Проверяет как наличие активной связи в `ParentChildGuard`, так и флаг `can_view_diagnostics` в сервисе.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "studentId": "uuid",
    "latestResult": {
      "summary": "Выраженный инженерно-программный профиль",
      "dominantTracks": [
        "Программная инженерия"
      ]
    },
    "skillProfile": {
      "hardSkills": {},
      "softSkills": {}
    }
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 22. `GET /api/v1/parent/consents`

- **Контроллер / метод:** `ParentController_getConsents`
- **Назначение:** Получение реестра юридических согласий (включая согласие законного представителя несовершеннолетнего), связанных с родителем и его детьми.
- **Доступ (роли и подроли):** Роли `PARENT`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `consents`, `legal_documents`, `parent_child_links`
- **Бизнес-логика и проверки безопасности:** Возвращает только согласия, где `signerUserId = user.id` либо `subjectUserId` входит в список активно привязанных детей родителя.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "documentType": "MINOR_DATA_CONSENT",
      "documentVersion": "1.0.0",
      "subjectUserId": "uuid",
      "status": "SIGNED"
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 23. `POST /api/v1/parent/consents/{id}/sign`

- **Контроллер / метод:** `ParentController_signConsent`
- **Назначение:** Юридически значимое подписание согласия законным представителем с фиксацией версии документа, времени, хэша IP и `User-Agent`.
- **Доступ (роли и подроли):** Роль `PARENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PARENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID согласия или юридического документа). **Body (`signParentConsentSchema`):** `studentId?` (UUID привязанного ребёнка).
- **Коды ошибок:** `400 BAD_REQUEST`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (попытка подписать согласие за непривязанного ребёнка — IDOR заблокирован), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `consents`, `legal_documents`, `parent_child_links`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Проверяет активную связь `parent_child_links` с субъектом согласия, сохраняет `ip_hash = sha256(ip)`, `user_agent`, `signed_at = now()` и создаёт запись в `audit_logs`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "SIGNED",
    "signedAt": "2026-12-04T10:05:00.000Z"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 24. `POST /api/v1/parent/consents/{id}/revoke`

- **Контроллер / метод:** `ParentController_revokeConsent`
- **Назначение:** Отзыв ранее подписанного согласия законным представителем с указанием причины.
- **Доступ (роли и подроли):** Роль `PARENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PARENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID согласия). **Body (`revokeParentConsentSchema`):** `reason?` (string, 3–500).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR-защита владения согласием), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `consents`, `parent_child_links`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность согласия родителю/его ребёнку, переводит статус в `WITHDRAWN`, фиксирует `withdrawn_at`, `withdrawal_reason` и событие `WARNING` в `audit_logs`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "WITHDRAWN",
    "withdrawnAt": "2026-12-04T10:10:00.000Z"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 7. Профориентационная диагностика 100+ вопросов (`DiagnosticsController`)

#### 25. `GET /api/v1/diagnostics`

- **Контроллер / метод:** `DiagnosticsController_listDiagnostics`
- **Назначение:** Получение списка активных диагностических методик платформы.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `429 TOO_MANY_REQUESTS`
- **Таблицы PostgreSQL:** `diagnostics`
- **Бизнес-логика и проверки безопасности:** Возвращает активные методики (`is_active = true`) без закрытой матрицы весов (`diagnostic_weight_matrix` никогда не отдаётся клиенту).

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "slug": "guap-career-diagnostic",
      "title": "Комплексная профориентационная диагностика ГУАП",
      "estimatedMinutes": 25,
      "version": "2.2.0"
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 26. `GET /api/v1/diagnostics/questions`

- **Контроллер / метод:** `DiagnosticsController_listQuestions`
- **Назначение:** Получение опубликованных вопросов и вариантов ответов диагностики (банк 104 вопросов) с пагинацией и фильтрацией по категории.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Query (`listQuestionsQuerySchema`):** `diagnosticId?` (UUID), `slug?` (string), `version?` (string), `category?` (`'CORE' | 'CROSS' | 'SPECIALTY_DEEP' | 'SOFT_SKILL'`), `page?` (int ≥1), `limit?` (int 1–200).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `diagnostics`, `diagnostic_questions`, `diagnostic_options`
- **Бизнес-логика и проверки безопасности:** Отдаёт только `is_published = true` вопросы и `options` без скрытых коэффициентов `diagnostic_weight_matrix`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "orderIndex": 1,
      "category": "CORE",
      "type": "SINGLE",
      "prompt": "Какая инженерная задача вам ближе?",
      "options": []
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 27. `POST /api/v1/diagnostics/attempts`

- **Контроллер / метод:** `DiagnosticsController_createAttempt`
- **Назначение:** Старт новой или возобновление незавершённой (`IN_PROGRESS` / `PAUSED`) попытки прохождения диагностики.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`createAttemptSchema`):** `diagnosticId?` (UUID, по умолчанию активная методика), `resumeExisting` (boolean, default `true`).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `diagnostics`, `diagnostic_attempts`, `diagnostic_answers`
- **Бизнес-логика и проверки безопасности:** Если `resumeExisting = true` и у студента есть активная попытка, возвращает её вместе с уже сохранёнными ответами; иначе создаёт новую запись `diagnostic_attempts`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "diagnosticId": "uuid",
    "studentId": "uuid",
    "status": "IN_PROGRESS",
    "currentQuestionIndex": 0
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 28. `GET /api/v1/diagnostics/attempts/{id}`

- **Контроллер / метод:** `DiagnosticsController_getAttempt`
- **Назначение:** Получение состояния конкретной попытки диагностики и сохранённых ответов.
- **Доступ (роли и подроли):** Роль `STUDENT` (только владелец попытки) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID попытки).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR при запросе чужой попытки), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `diagnostic_attempts`, `diagnostic_answers`
- **Бизнес-логика и проверки безопасности:** Строго сверяет `attempt.studentId === user.id` (кроме `PLATFORM_ADMIN`).

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "IN_PROGRESS",
    "currentQuestionIndex": 12,
    "answers": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 29. `POST /api/v1/diagnostics/attempts/{id}/answer`

- **Контроллер / метод:** `DiagnosticsController_submitAnswer`
- **Назначение:** Идемпотентное сохранение ответа студента на вопрос в рамках активной попытки диагностики.
- **Доступ (роли и подроли):** Роль `STUDENT` (владелец попытки).
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID попытки). **Body (`submitAnswerSchema`):** `questionId` (UUID), `selectedOptionIds?` (UUID[], ≤20), `scaleValue?` (int 0–100).
- **Коды ошибок:** `400 BAD_REQUEST` (попытка уже `COMPLETED` или вопрос не принадлежит методике), `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `diagnostic_attempts`, `diagnostic_questions`, `diagnostic_options`, `diagnostic_answers`
- **Бизнес-логика и проверки безопасности:** Запрещает изменение ответов после завершения попытки (`status === 'COMPLETED'`); выполняет `upsert` по составному ключу `(attempt_id, question_id)`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "attemptId": "uuid",
    "questionId": "uuid",
    "saved": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 30. `POST /api/v1/diagnostics/attempts/{id}/complete`

- **Контроллер / метод:** `DiagnosticsController_completeAttempt`
- **Назначение:** Завершение попытки диагностики с детерминированным серверным расчётом профиля `HARD`/`SOFT` компетенций по матрице весов БД, подбором специальностей/профпроб ГУАП и начислением XP.
- **Доступ (роли и подроли):** Роль `STUDENT` (владелец попытки).
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID попытки).
- **Коды ошибок:** `400 BAD_REQUEST`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `diagnostic_attempts`, `diagnostic_answers`, `diagnostic_weight_matrix`, `skills`, `diagnostic_results`, `student_skill_profiles`, `specialties`, `courses`, `xp_transactions`, `student_profiles`, `student_streaks`, `student_achievements`
- **Бизнес-логика и проверки безопасности:** Суммирует веса выбранных опций и шкал по `diagnostic_weight_matrix`, сохраняет `diagnostic_results` и `student_skill_profiles`, начисляет XP идемпотентно по `sourceId = attempt.id` и ставит задачу пересчёта рекомендаций в очередь `recommendations`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "attemptId": "uuid",
    "summary": "Сильный профиль в программной инженерии и алгоритмическом мышлении.",
    "dominantTracks": [
      "Программная инженерия",
      "Информационная безопасность"
    ],
    "recommendedSpecialtyIds": [
      "uuid"
    ],
    "recommendedTrialIds": [
      "uuid"
    ]
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 31. `GET /api/v1/diagnostics/results/latest`

- **Контроллер / метод:** `DiagnosticsController_getLatestResult`
- **Назначение:** Получение последнего рассчитанного результата диагностики текущего студента.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND` (если диагностика ещё не пройдена)
- **Таблицы PostgreSQL:** `diagnostic_results`, `student_skill_profiles`
- **Бизнес-логика и проверки безопасности:** Выбирает запись `diagnostic_results` с `studentId = user.id` по индексу `(student_id, calculated_at DESC)`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "attemptId": "uuid",
    "summary": "...",
    "dominantTracks": [
      "Программная инженерия"
    ]
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 32. `GET /api/v1/diagnostics/results/{id}`

- **Контроллер / метод:** `DiagnosticsController_getResultById`
- **Назначение:** Получение результата диагностики по его UUID.
- **Доступ (роли и подроли):** Роль `STUDENT` (только собственный результат) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID результата).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR при запросе чужого результата), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `diagnostic_results`
- **Бизнес-логика и проверки безопасности:** Строго проверяет `result.studentId === user.id` для роли `STUDENT`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "studentId": "uuid",
    "scoresSnapshot": {},
    "dominantTracks": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 8. Карьерная дорожная карта (`RoadmapController`)

#### 33. `GET /api/v1/roadmap`

- **Контроллер / метод:** `RoadmapController_getRoadmap`
- **Назначение:** Получение (или ленивая инициализация при первом входе) персональной карьерной дорожной карты студента со списком этапов.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `career_roadmaps`, `roadmap_steps`, `specialties`
- **Бизнес-логика и проверки безопасности:** Возвращает дорожную карту текущего `user.id`; если ещё не создана — формирует базовый граф шагов (`DIAGNOSTIC -> SPECIALTY -> TRIAL -> ADMISSION -> CAREER`).

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "currentGoalTitle": "Поступление и старт в ИТ ГУАП",
    "completionPercent": 20,
    "nodes": [
      {
        "id": "uuid",
        "orderIndex": 1,
        "title": "Пройти диагностику",
        "status": "ACTIVE",
        "xpReward": 50
      }
    ]
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 34. `GET /api/v1/roadmap/progress`

- **Контроллер / метод:** `RoadmapController_getProgress`
- **Назначение:** Получение агрегированной сводки прогресса выполнения дорожной карты студента.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `career_roadmaps`, `roadmap_steps`
- **Бизнес-логика и проверки безопасности:** Считает число завершённых и активных узлов для `studentId = user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "completionPercent": 40,
    "completedNodes": 2,
    "totalNodes": 5
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 35. `GET /api/v1/roadmap/nodes/{id}`

- **Контроллер / метод:** `RoadmapController_getNode`
- **Назначение:** Получение детальной информации об отдельном этапе дорожной карты.
- **Доступ (роли и подроли):** Роль `STUDENT` (только владелец дорожной карты).
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID шага `roadmap_steps`).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR при обращении к узлу чужой карты), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `roadmap_steps`, `career_roadmaps`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность `step.roadmap.studentId === user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Пройти первую профпробу ГУАП",
    "category": "TRIAL",
    "status": "ACTIVE",
    "xpReward": 100
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 36. `POST /api/v1/roadmap/nodes/{id}/complete`

- **Контроллер / метод:** `RoadmapController_completeNode`
- **Назначение:** Идемпотентное завершение этапа дорожной карты с разблокировкой следующего узла и однократным начислением XP.
- **Доступ (роли и подроли):** Роль `STUDENT` (владелец дорожной карты).
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID шага `roadmap_steps`).
- **Коды ошибок:** `400 BAD_REQUEST` (шаг в статусе `LOCKED`), `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `roadmap_steps`, `career_roadmaps`, `xp_transactions`, `student_profiles`, `student_streaks`, `student_achievements`
- **Бизнес-логика и проверки безопасности:** При повторном вызове для уже завершённого шага возвращает `xpAwarded: false, xpAdded: 0` благодаря уникальному ограничению `UNIQUE(student_id, source_type, source_id)` в `xp_transactions`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "nodeId": "uuid",
    "status": "COMPLETED",
    "xpAwarded": true,
    "xpAdded": 50,
    "totalXp": 300
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 9. Геймификация, XP, стрики и достижения (`GamificationController`)

#### 37. `GET /api/v1/gamification/me`

- **Контроллер / метод:** `GamificationController_getMyGamification`
- **Назначение:** Получение полного геймификационного профиля текущего студента: XP, уровень, серия дней активности, разблокированные достижения, сертификаты и последние транзакции XP.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `student_profiles`, `student_streaks`, `achievements`, `student_achievements`, `certificates`, `xp_transactions`
- **Бизнес-логика и проверки безопасности:** Агрегирует прогресс геймификации строго для `user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "xp": 250,
    "level": 2,
    "streak": {
      "currentStreakDays": 3,
      "longestStreakDays": 7
    },
    "achievements": [],
    "certificates": [],
    "recentTransactions": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 10. Направления и специальности СПО/ВО (`SpecialtiesController`)

#### 38. `GET /api/v1/directions`

- **Контроллер / метод:** `SpecialtiesController_listDirections`
- **Назначение:** Получение сгруппированного перечня укрупнённых направлений подготовки и институтов ГУАП.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `429 TOO_MANY_REQUESTS`
- **Таблицы PostgreSQL:** `specialties`
- **Бизнес-логика и проверки безопасности:** Группирует активные неудалённые специальности (`is_active = true`, `deleted_at IS NULL`) по `direction_name`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "directionName": "Информатика и вычислительная техника",
      "specialtiesCount": 3
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 39. `GET /api/v1/specialties`

- **Контроллер / метод:** `SpecialtiesController_listSpecialties`
- **Назначение:** Поиск и фильтрация каталога специальностей СПО/ВО с историей проходных баллов 9/11 класса (`BUDGET` / `PAID`).
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Query (`listSpecialtiesQuerySchema`):** `level?` (`'SPO' | 'VO_BACHELOR' | 'VO_SPECIALIST'`), `direction?`, `organizationId?` (UUID), `search?`, `baseGrade?` (`'GRADE_9' | 'GRADE_11'`), `fundingType?` (`'BUDGET' | 'PAID'`), `page?`, `limit?` (1–100).
- **Коды ошибок:** `400 VALIDATION_ERROR`
- **Таблицы PostgreSQL:** `specialties`, `specialty_passing_scores`, `organizations`
- **Бизнес-логика и проверки безопасности:** Возвращает пагинированный список специальностей с актуальными проходными баллами и `meta` пагинации.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "code": "09.03.04",
      "title": "Программная инженерия",
      "level": "VO_BACHELOR",
      "passingScores": []
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 40. `GET /api/v1/specialties/{code}`

- **Контроллер / метод:** `SpecialtiesController_getSpecialty`
- **Назначение:** Получение карточки конкретной специальности по коду ФГОС (например, `09.03.04`) или UUID.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `code` (код специальности, например `09.03.04`, или UUID).
- **Коды ошибок:** `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `specialties`, `specialty_passing_scores`, `organizations`, `course_specialties`, `courses`
- **Бизнес-логика и проверки безопасности:** Поддерживает поиск как по UUID, так и по коду специальности ФГОС, подгружая связанные профпробы и историю проходных баллов по годам.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "code": "09.03.04",
    "title": "Программная инженерия",
    "instituteName": "Институт информационных технологий и программирования ГУАП",
    "requiredExams": [
      "Математика",
      "Информатика",
      "Русский язык"
    ],
    "passingScores": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 41. `GET /api/v1/org/{orgId}/specialties`

- **Контроллер / метод:** `SpecialtiesController_listOrgSpecialties`
- **Назначение:** Получение списка специальностей конкретной образовательной организации для управления проходными баллами.
- **Доступ (роли и подроли):** `ORG_MEMBER` организации `:orgId` с подролью `ORG_ADMIN` или `ADMISSIONS_CAREER` (при `verificationStatus = APPROVED`), либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID организации).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (чужая организация, нет подроли или организация не `APPROVED`)
- **Таблицы PostgreSQL:** `specialties`, `specialty_passing_scores`, `org_members`, `organizations`
- **Бизнес-логика и проверки безопасности:** Изоляция тенанта через `OrgMembershipGuard` и фильтр `organizationId = orgId`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "code": "09.03.04",
      "title": "Программная инженерия",
      "passingScores": []
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 42. `PATCH /api/v1/org/{orgId}/specialties/{id}/passing-scores`

- **Контроллер / метод:** `SpecialtiesController_updateOrgPassingScores`
- **Назначение:** Обновление проходных баллов, числа мест и стоимости обучения по специальности организации (раздельно для 9/11 классов и бюджета/платного).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`ORG_ADMIN` или `ADMISSIONS_CAREER`) верифицированной организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID специальности). **Body (`updatePassingScoresSchema`, `.strict()`):** `passingScores` — массив `{ year (2020–2035), baseGrade ('GRADE_9'|'GRADE_11'), fundingType ('BUDGET'|'PAID'), studyForm ('FULL_TIME'|'PART_TIME'|'EXTRAMURAL'), passingScore (0–400), placesCount (0–5000), tuitionPerYearRub? }`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (чужая организация или нет подроли), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `specialties`, `specialty_passing_scores`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность специальности `orgId`, выполняет атомарный `upsert` записей `specialty_passing_scores` по ключу `(specialty_id, year, base_grade, funding_type, study_form)` и пишет запись в `audit_logs`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "specialtyId": "uuid",
    "updatedCount": 2,
    "passingScores": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 11. Калькулятор поступления и подтверждение зачисления (`AdmissionController`)

#### 43. `GET /api/v1/specialties/{code}/admission-chance`

- **Контроллер / метод:** `AdmissionController_getAdmissionChance`
- **Назначение:** Расчёт шансов поступления в Колледж ГУАП (СПО) по среднему баллу аттестата (`3.00–5.00`, 9 или 11 класс) отдельно для `BUDGET` и `PAID`.
- **Доступ (роли и подроли):** Публичный (`@Public()`, при наличии JWT дополнительно сохраняет срез интереса в память студента).
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `code` (код ФГОС или UUID специальности). **Query (`admissionChanceQuerySchema`):** `baseGrade?` (`'GRADE_9' | 'GRADE_11'`), `fundingType` (`'BUDGET' | 'PAID'`, default `'BUDGET'`), `studyForm` (default `'FULL_TIME'`), `gpa?` (3.00–5.00), `honorsCertificate?` (boolean, `+0.05` к GPA, максимум `5.00`), `year?`.
- **Коды ошибок:** `400 VALIDATION_ERROR / BAD_REQUEST`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `specialties`, `specialty_passing_scores`, `ai_user_memory`
- **Бизнес-логика и проверки безопасности:** Использует исключительно шкалу среднего балла аттестата (`3.00–5.00`) для 9 и 11 классов, сопоставляя `min(5.00, gpa + (honorsCertificate ? 0.05 : 0))` с таблицей `specialty_passing_scores`.

> **Новые маршруты `AdmissionController`, `SpecialtiesController`, `OrganizationsController`, `StudentController`, `AdminController`:**
> - `POST /api/v1/admission/enrollment` (`STUDENT`) — подача заявки на поступление по GPA (`3.00–5.00`).
> - `GET /api/v1/admission/status` (`STUDENT`) — статус последней заявки на поступление.
> - `GET /api/v1/org/{orgId}/admissions` (`ADMISSIONS_CAREER | ORG_ADMIN`) — реестр заявок организации.
> - `PATCH /api/v1/org/{orgId}/specialties/{specialtyId}/quota` (`ADMISSIONS_CAREER | ORG_ADMIN`) — обновление квоты мест и порога аттестата.
> - `POST /api/v1/org/invites/{token}/accept` (любая авторизованная роль) — принятие приглашения сотрудника организации.
> - `POST /api/v1/student/groups/join` (`STUDENT`) — вступление в учебную группу по `inviteCode`.
> - `GET /api/v1/student/consents`, `POST /api/v1/student/consents` (`STUDENT`) — просмотр и подписание согласий (кроме `MINOR_DATA_CONSENT` для несовершеннолетних).
> - `GET /api/v1/admin/organizations`, `GET /api/v1/admin/consents`, `GET /api/v1/admin/ai/requests`, `GET /api/v1/admin/feature-flags`, `PATCH /api/v1/admin/feature-flags/{key}` (`PLATFORM_ADMIN`).

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "specialtyCode": "09.02.07",
    "specialtyTitle": "Информационные системы и программирование",
    "baseGrade": "GRADE_9",
    "fundingType": "BUDGET",
    "studentScore": 4.75,
    "cutoffScore": 4.55,
    "delta": 0.2,
    "band": "HIGH"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 44. `POST /api/v1/org/{orgId}/admissions/confirm`

- **Контроллер / метод:** `AdmissionController_confirmEnrollment`
- **Назначение:** Подтверждение или отклонение зачисления абитуриента сотрудником приёмной комиссии (`ADMISSIONS_CAREER` / `ORG_ADMIN`), атомарно переводящее профиль студента в статус `ENROLLED` (или `REJECTED`).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`ADMISSIONS_CAREER` или `ORG_ADMIN`) верифицированной организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID). **Body (`confirmEnrollmentSchema`, `.strict()`):** `enrollmentRequestId?` (UUID), `studentId?` (UUID), `specialtyId?` (UUID), `decision?` (`'CONFIRMED' | 'REJECTED'`), `baseGrade?` (`'GRADE_9' | 'GRADE_11'`), `fundingType` (default `'BUDGET'`), `gpa?` (2–5), `examScore?` (2–5), `documentFileId?` (UUID | null), `comment?` (≤1000).
- **Коды ошибок:** `400 VALIDATION_ERROR / BAD_REQUEST`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (нет подроли `ADMISSIONS_CAREER`/`ORG_ADMIN` или чужая организация), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `enrollment_requests`, `student_profiles`, `specialties`, `notifications`, `xp_transactions`, `student_achievements`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** В транзакции переводит `enrollment_requests.status = 'CONFIRMED'` и `student_profiles.enrollment_status = 'ENROLLED'`, начисляет достижение `GUAP_ENROLLED`, отправляет уведомление студенту и пишет запись в `audit_logs`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "enrollmentRequest": {
      "id": "uuid",
      "status": "CONFIRMED"
    },
    "studentProfile": {
      "userId": "uuid",
      "enrollmentStatus": "ENROLLED",
      "enrolledOrganizationId": "uuid"
    }
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 12. Профпробы, курсы и сдача работ — контур студента (`LearningStudentController`)

#### 45. `GET /api/v1/trials`

- **Контроллер / метод:** `LearningStudentController_listTrials`
- **Назначение:** Публичный каталог опубликованных профпроб и курсов с фильтрацией по уровню образования, специальности и поиску.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Query (`listTrialsQuerySchema`):** `level?`, `specialtyId?` (UUID), `isProTrial?` (`'true' | 'false'`), `search?`, `page?`, `limit?`.
- **Коды ошибок:** `400 VALIDATION_ERROR`
- **Таблицы PostgreSQL:** `courses`, `organizations`, `course_specialties`
- **Бизнес-логика и проверки безопасности:** Возвращает исключительно курсы со статусом `PUBLISHED` и `deleted_at IS NULL` верифицированных организаций.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "title": "Профпроба ГУАП: Backend-разработка облачных сервисов",
      "status": "PUBLISHED",
      "isProTrial": true
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 46. `GET /api/v1/trials/{id}`

- **Контроллер / метод:** `LearningStudentController_getTrial`
- **Назначение:** Детальная карточка опубликованной профпробы со структурой уроков и привязанных специальностей.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID курса/профпробы).
- **Коды ошибок:** `400 BAD_REQUEST` (невалидный UUID), `404 NOT_FOUND` (курс не найден или не опубликован)
- **Таблицы PostgreSQL:** `courses`, `lessons`, `assignments`, `course_specialties`, `specialties`
- **Бизнес-логика и проверки безопасности:** Скрывает правильные ответы автотестов (`correctOption`) в публичной выдаче заданий.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Профпроба ГУАП: Backend-разработка",
    "lessons": [],
    "specialties": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 47. `POST /api/v1/trials/{id}/enroll`

- **Контроллер / метод:** `LearningStudentController_enrollInTrial`
- **Назначение:** Идемпотентная запись студента на прохождение опубликованной профпробы или курса.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID курса/профпробы).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`, `course_enrollments`
- **Бизнес-логика и проверки безопасности:** Выполняет `upsert` по уникальному ключу `(student_id, course_id)` — повторный вызов возвращает существующую запись без дублирования.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "studentId": "uuid",
    "courseId": "uuid",
    "status": "IN_PROGRESS",
    "progressPercent": 0
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 48. `GET /api/v1/trials/{id}/progress`

- **Контроллер / метод:** `LearningStudentController_getTrialProgress`
- **Назначение:** Получение личного прогресса студента по профпробе/курсу, пройденных уроков и сертификата.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID курса/профпробы).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `course_enrollments`, `lesson_completions`, `lessons`, `certificates`
- **Бизнес-логика и проверки безопасности:** Возвращает прогресс строго для текущего `user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "courseId": "uuid",
    "status": "IN_PROGRESS",
    "progressPercent": 50,
    "completedLessonIds": [
      "uuid"
    ],
    "certificate": null
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 49. `GET /api/v1/courses/{id}`

- **Контроллер / метод:** `LearningStudentController_getCourse`
- **Назначение:** Получение карточки опубликованного образовательного курса по UUID.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID курса).
- **Коды ошибок:** `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`, `lessons`, `assignments`, `course_specialties`
- **Бизнес-логика и проверки безопасности:** Возвращает опубликованный курс (`status = 'PUBLISHED'`, `deleted_at IS NULL`) со списком уроков без правильных ответов тестов.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Введение в аэрокосмические системы ГУАП",
    "status": "PUBLISHED",
    "lessons": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 50. `GET /api/v1/courses/{id}/modules`

- **Контроллер / метод:** `LearningStudentController_getCourseModules`
- **Назначение:** Получение иерархии учебных модулей и уроков опубликованного курса.
- **Доступ (роли и подроли):** Публичный (`@Public()`)
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID курса).
- **Коды ошибок:** `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`, `lessons`
- **Бизнес-логика и проверки безопасности:** Группирует активные уроки курса по `module_order` и сортирует по `order_index`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "moduleOrder": 1,
      "moduleTitle": "Модуль 1. Архитектура",
      "lessons": []
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 51. `GET /api/v1/lessons/{id}`

- **Контроллер / метод:** `LearningStudentController_getLesson`
- **Назначение:** Получение полного содержимого урока (теория Markdown, видео, чек-лист, задание и активная рубрика).
- **Доступ (роли и подроли):** Роли `STUDENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID урока).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (неопубликованный курс чужой организации), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `lessons`, `courses`, `assignments`, `rubrics`, `rubric_criteria`
- **Бизнес-логика и проверки безопасности:** Для `STUDENT` проверяет, что курс опубликован; для `ORG_MEMBER` — принадлежность `course.organizationId` членству сотрудника; скрывает `correctOption` в `autoTestSchema` от студентов.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Урок 1",
    "type": "THEORY",
    "theoryMarkdown": "# Конспект...",
    "assignment": null
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 52. `POST /api/v1/lessons/{id}/complete`

- **Контроллер / метод:** `LearningStudentController_completeLesson`
- **Назначение:** Отметка прохождения урока студентом с пересчётом прогресса курса, начислением XP и автоматическим выпуском сертификата при 100% завершении.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID урока). **Body (`completeLessonSchema`):** `checklistState?` (`Record<string, boolean>`).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `lessons`, `course_enrollments`, `lesson_completions`, `xp_transactions`, `student_profiles`, `certificates`
- **Бизнес-логика и проверки безопасности:** Автоматически создаёт запись зачисления на курс при необходимости, сохраняет `lesson_completions` (`upsert`), пересчитывает `progress_percent`, начисляет XP один раз и при достижении 100% создаёт `certificates` и ставит генерацию PDF в очередь `certificates`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "lessonId": "uuid",
    "progressPercent": 100,
    "courseCompleted": true,
    "certificateId": "uuid"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 53. `POST /api/v1/assignments/{id}/submit`

- **Контроллер / метод:** `LearningStudentController_submitAssignment`
- **Назначение:** Отправка выполненного задания: синхронная серверная автопроверка (`AUTO`), постановка в очередь ИИ-рубрики (`AI_RUBRIC`) или передача в очередь преподавателя (`MANUAL`) с защитой по `Idempotency-Key`.
- **Доступ (роли и подроли):** Роль `STUDENT`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID задания). **Headers:** `Idempotency-Key?` (string). **Body (`submitAssignmentSchema`, `.strict()`):** `idempotencyKey?` (string, ≤128), `textAnswer?` (string, ≤20000), `autoTestAnswers?` (объект или массив ответов), `attachmentFileIds` (UUID[], ≤10).
- **Коды ошибок:** `400 BAD_REQUEST / VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (чужие `attachmentFileIds`), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignments`, `rubrics`, `assignment_submissions`, `ai_grading_jobs`, `file_assets`, `xp_transactions`, `student_profiles`
- **Бизнес-логика и проверки безопасности:** При повторном запросе с тем же `Idempotency-Key` возвращает ранее созданную попытку без повторного начисления XP (проверяется индексом `assignment_submissions_idempotency_uq`). Проверяет владение всеми `attachmentFileIds`. Для `AI_RUBRIC` выставляет `status = 'AI_PENDING'` и ставит задачу в очередь `ai-grading`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "assignmentId": "uuid",
    "attemptNumber": 1,
    "status": "ACCEPTED",
    "totalScore": 100
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 54. `GET /api/v1/submissions/{id}`

- **Контроллер / метод:** `LearningStudentController_getSubmission`
- **Назначение:** Получение детального статуса, баллов по критериям рубрики и обратной связи по сданной работе.
- **Доступ (роли и подроли):** `STUDENT` (только автор работы), `ORG_MEMBER` (сотрудник организации курса) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID сданной работы `assignment_submissions`).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR при запросе чужой сдачи), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignment_submissions`, `submission_rubric_scores`, `ai_grading_jobs`
- **Бизнес-логика и проверки безопасности:** Жёсткая объектная авторизация: `submission.studentId === user.id` для студента или совпадение `submission.organizationId` с активным членством сотрудника.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "AI_SCORED",
    "totalScore": 85,
    "rubricScores": [],
    "feedbackComment": "..."
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 55. `GET /api/v1/submissions/{id}/comments`

- **Контроллер / метод:** `LearningStudentController_listSubmissionComments`
- **Назначение:** Получение ленты комментариев (чата по работе) между студентом и проверяющим преподавателем.
- **Доступ (роли и подроли):** `STUDENT` (автор работы), `ORG_MEMBER` (той же организации) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID работы).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignment_submissions`, `submission_messages`, `users`
- **Бизнес-логика и проверки безопасности:** Проверяет права доступа к `submission` перед чтением `submission_messages`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "senderRole": "TEACHER_REVIEWER",
      "body": "Отличное решение!",
      "createdAt": "2026-12-04T10:20:00.000Z"
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 56. `POST /api/v1/submissions/{id}/comments`

- **Контроллер / метод:** `LearningStudentController_addSubmissionComment`
- **Назначение:** Отправка комментария студентом или проверяющим в обсуждение конкретной работы.
- **Доступ (роли и подроли):** `STUDENT` (автор работы), `ORG_MEMBER` (той же организации) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID работы). **Body (`submissionCommentSchema`):** `body` (string, 1–4000).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignment_submissions`, `submission_messages`
- **Бизнес-логика и проверки безопасности:** Проверяет владение работой или членство в организации курса, сохраняет комментарий в `submission_messages`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "submissionId": "uuid",
    "senderUserId": "uuid",
    "body": "Уточнил расчёт в п.2"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 57. `POST /api/v1/submissions/{id}/appeal`

- **Контроллер / метод:** `LearningStudentController_appealSubmission`
- **Назначение:** Подача апелляции студентом на результат ИИ-проверки с переводом работы в очередь ручной проверки преподавателем (`TEACHER_REVIEWER`).
- **Доступ (роли и подроли):** Роль `STUDENT` (только автор работы).
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('STUDENT')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID работы). **Body (`appealSubmissionSchema`):** `reason` (string, 5–2000).
- **Коды ошибок:** `400 BAD_REQUEST` (работа не в статусе `AI_SCORED`/`REVISION_REQUIRED`), `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignment_submissions`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Проверяет `submission.studentId === user.id`, переводит работу в очередь ручной проверки организации с сохранением причины апелляции.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "APPEALED",
    "appealReason": "Прошу проверить альтернативный алгоритм решения"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 13. Конструктор курсов и проверка работ — организация (`LearningOrgController`, `OrgAiGradingController`)

#### 58. `GET /api/v1/org/{orgId}/courses`

- **Контроллер / метод:** `LearningOrgController_listOrgCourses`
- **Назначение:** Получение всех курсов и профпроб организации (включая черновики `DRAFT` и архив `ARCHIVED`).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST` или `ORG_ADMIN`) верифицированной организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID организации).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (чужая организация или нет подроли)
- **Таблицы PostgreSQL:** `courses`, `lessons`, `assignments`
- **Бизнес-логика и проверки безопасности:** Строго фильтрует `courses` по `organizationId = orgId` и `deletedAt = null`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "title": "Профпроба ГУАП: Backend-разработка",
      "status": "PUBLISHED"
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 59. `GET /api/v1/org/{orgId}/courses/{id}`

- **Контроллер / метод:** `LearningOrgController_getOrgCourse`
- **Назначение:** Получение полной структуры курса организации (включая черновики, тесты с ответами и рубрики) для редактирования методистом.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID курса).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`, `lessons`, `assignments`, `rubrics`, `rubric_criteria`, `course_specialties`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность курса `organizationId = orgId`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "organizationId": "uuid",
    "title": "...",
    "status": "DRAFT",
    "lessons": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 60. `POST /api/v1/org/{orgId}/courses`

- **Контроллер / метод:** `LearningOrgController_createOrgCourse`
- **Назначение:** Создание нового курса или профпробы в статусе `DRAFT` с привязкой специальностей.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID). **Body (`createCourseSchema`, `.strict()`):** `title` (3–255), `shortDescription` (10–4000), `level` (`EducationStage`), `durationHours` (0.5–500), `skillTags` (string[]), `hasCertificate` (bool), `isProTrial` (bool), `specialtyIds?` (UUID[]).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `courses`, `course_specialties`
- **Бизнес-логика и проверки безопасности:** Создаёт курс с `organizationId = orgId`, `createdByUserId = user.id`, `status = 'DRAFT'` и связывает переданные `specialtyIds`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "organizationId": "uuid",
    "title": "Новая профпроба",
    "status": "DRAFT"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 61. `PATCH /api/v1/org/{orgId}/courses/{id}`

- **Контроллер / метод:** `LearningOrgController_updateOrgCourse`
- **Назначение:** Частичное обновление метаданных и привязанных специальностей курса организации.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID курса). **Body (`updateCourseSchema`, `.strict()`):** частичные поля `createCourseSchema`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`, `course_specialties`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность `course.organizationId === orgId` перед обновлением.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Обновлённое название",
    "status": "DRAFT"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 62. `DELETE /api/v1/org/{orgId}/courses/{id}`

- **Контроллер / метод:** `LearningOrgController_deleteOrgCourse`
- **Назначение:** Мягкое удаление (`deleted_at = now()`, `status = 'ARCHIVED'`) курса организации с сохранением ранее выданных сертификатов.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID курса).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`
- **Бизнес-логика и проверки безопасности:** Выполняет soft delete (`deletedAt = new Date()`, `status = 'ARCHIVED'`) только внутри своего тенанта `orgId`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": "uuid"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 63. `POST /api/v1/org/{orgId}/courses/{id}/publish`

- **Контроллер / метод:** `LearningOrgController_publishOrgCourse`
- **Назначение:** Публикация курса/профпробы в публичный каталог после проверки полноты уроков и верификации организации (`APPROVED`).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) верифицированной организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID курса).
- **Коды ошибок:** `400 BAD_REQUEST` (в курсе нет ни одного урока), `401 UNAUTHORIZED`, `403 FORBIDDEN` (организация не `APPROVED`), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`, `lessons`, `organizations`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Проверяет наличие хотя бы одного активного урока и статус организации `APPROVED`, переводит курс в `PUBLISHED`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "PUBLISHED",
    "publishedAt": "2026-12-04T10:30:00.000Z"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 64. `GET /api/v1/org/{orgId}/courses/{id}/modules`

- **Контроллер / метод:** `LearningOrgController_listCourseModules`
- **Назначение:** Получение списка модулей и уроков курса организации для конструктора методиста.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID курса).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`, `lessons`
- **Бизнес-логика и проверки безопасности:** Группирует уроки курса тенанта `orgId` по `moduleOrder`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "moduleOrder": 1,
      "moduleTitle": "Модуль 1",
      "lessons": []
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 65. `POST /api/v1/org/{orgId}/courses/{id}/modules`

- **Контроллер / метод:** `LearningOrgController_createOrRenameModule`
- **Назначение:** Создание или переименование учебного модуля внутри курса организации.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID курса). **Body (`upsertModuleSchema`):** `moduleOrder` (int 1–100), `moduleTitle` (string 2–255).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`, `lessons`
- **Бизнес-логика и проверки безопасности:** Обновляет `module_title` у всех уроков указанного `module_order` данного курса `orgId`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "courseId": "uuid",
    "moduleOrder": 1,
    "moduleTitle": "Модуль 1. Основы"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 66. `PATCH /api/v1/org/{orgId}/courses/{id}/modules/{moduleOrder}`

- **Контроллер / метод:** `LearningOrgController_updateCourseModule`
- **Назначение:** Переименование существующего модуля курса по его порядковому номеру `moduleOrder`.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID курса), `moduleOrder` (int). **Body (`upsertModuleSchema`):** `moduleOrder`, `moduleTitle`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`, `lessons`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность курса `orgId` и синхронизирует заголовок модуля.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "courseId": "uuid",
    "moduleOrder": 1,
    "moduleTitle": "Обновлённый модуль"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 67. `DELETE /api/v1/org/{orgId}/courses/{id}/modules/{moduleOrder}`

- **Контроллер / метод:** `LearningOrgController_deleteCourseModule`
- **Назначение:** Мягкое удаление всех уроков указанного модуля курса.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID курса), `moduleOrder` (int).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `courses`, `lessons`
- **Бизнес-логика и проверки безопасности:** Проставляет `deleted_at = now()` урокам модуля внутри проверенного курса организации.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "moduleOrder": 1
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 68. `POST /api/v1/org/{orgId}/courses/{id}/lessons`

- **Контроллер / метод:** `LearningOrgController_createLesson`
- **Назначение:** Создание нового урока (`THEORY`, `VIDEO`, `CHECKLIST`, `ASSIGNMENT`) в курсе организации.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID курса). **Body (`createLessonSchema`, `.strict()`):** `moduleOrder` (1–100), `moduleTitle?`, `orderIndex` (1–500), `title` (2–255), `type` (`LessonType`), `durationMinutes` (1–600), `description?`, `theoryMarkdown?`, `videoUrl?`, `videoTranscript?`, `checklistItems?`, `imageUrls?` (string[], до 20), `attachments?` (`{ id?, fileId?, name, url, mimeType?, sizeBytes? }[]`).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (дубль `orderIndex`)
- **Таблицы PostgreSQL:** `courses`, `lessons`
- **Бизнес-логика и проверки безопасности:** Проверяет владение курсом `orgId` и создаёт запись в `lessons`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "courseId": "uuid",
    "title": "Урок 1",
    "type": "THEORY",
    "orderIndex": 1
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 69. `PATCH /api/v1/org/{orgId}/lessons/{id}`

- **Контроллер / метод:** `LearningOrgController_updateLesson`
- **Назначение:** Редактирование содержимого и параметров урока организации.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID урока). **Body (`updateLessonSchema`, `.strict()`):** частичные поля `createLessonSchema`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `lessons`, `courses`
- **Бизнес-логика и проверки безопасности:** Сверяет `lesson.course.organizationId === orgId` перед обновлением.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Обновлённый урок"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 70. `DELETE /api/v1/org/{orgId}/lessons/{id}`

- **Контроллер / метод:** `LearningOrgController_deleteLesson`
- **Назначение:** Мягкое удаление урока организации (`deleted_at = now()`).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID урока).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `lessons`, `courses`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность урока тенанту `orgId` и помечает `deleted_at`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": "uuid"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 71. `POST /api/v1/org/{orgId}/courses/{id}/assignments`

- **Контроллер / метод:** `LearningOrgController_createAssignment`
- **Назначение:** Создание практического или тестового задания к уроку курса вместе со схемой автотеста или версией рубрики критериев.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID курса). **Body (`createAssignmentSchema`, `.strict()`):** `lessonId` (UUID), `title`, `instructions`, `evaluationMode` (`'AUTO'|'AI_RUBRIC'|'MANUAL'`), `maxScore`, `passingScore`, `allowFileUpload`, `autoTestSchema?`, `rubric?` (`{ aiSystemPrompt?, criteria[] }`).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`
- **Таблицы PostgreSQL:** `courses`, `lessons`, `assignments`, `rubrics`, `rubric_criteria`
- **Бизнес-логика и проверки безопасности:** В транзакции создаёт `assignments` и (если передана `rubric`) первую активную версию `rubrics` + `rubric_criteria`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "lessonId": "uuid",
    "evaluationMode": "AI_RUBRIC",
    "maxScore": 100
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 72. `PATCH /api/v1/org/{orgId}/assignments/{id}`

- **Контроллер / метод:** `LearningOrgController_updateAssignment`
- **Назначение:** Обновление задания и выпуск новой версии рубрики критериального оценивания.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID задания). **Body (`updateAssignmentSchema`, `.strict()`):** частичные поля задания и `rubric?`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignments`, `courses`, `rubrics`, `rubric_criteria`
- **Бизнес-логика и проверки безопасности:** При передаче новой `rubric` деактивирует предыдущую версию (`is_active = false`) и создаёт новую запись `rubrics (version + 1)` без повреждения исторических оценок.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "evaluationMode": "AI_RUBRIC",
    "maxScore": 100
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 73. `DELETE /api/v1/org/{orgId}/assignments/{id}`

- **Контроллер / метод:** `LearningOrgController_deleteAssignment`
- **Назначение:** Мягкое удаление задания организации (`deleted_at = now()`).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID задания).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignments`, `courses`
- **Бизнес-логика и проверки безопасности:** Проверяет `assignment.course.organizationId === orgId` и выставляет `deleted_at`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": "uuid"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 74. `POST /api/v1/org/{orgId}/assignments/{id}/test-ai-grading`

- **Контроллер / метод:** `OrgAiGradingController_testAiGrading`
- **Назначение:** Тестовый прогон (dry-run) ИИ-оценивания эталонного ответа методиста по активной рубрике задания без сохранения фейковой сдачи в таблицу работ студентов.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID задания). **Body (`testAiGradingSchema`):** `sampleAnswer` (string, 1–15000), `customSystemPrompt?` (string, ≤4000), `preferredProvider?` (`'openai'|'gemini'|'gigachat'|'mock'`).
- **Коды ошибок:** `400 BAD_REQUEST` (нет активной рубрики или невалидный ответ LLM), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignments`, `rubrics`, `rubric_criteria`, `ai_prompt_templates`, `ai_usage_logs`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность задания `orgId`, прогоняет ответ через `AiGradingService` со строгой серверной проверкой диапазонов `[0, maxScore]` каждого критерия и логирует расход токенов.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "dryRun": true,
    "assignmentId": "uuid",
    "rubricVersion": 1,
    "totalScore": 85,
    "maxPossibleScore": 100,
    "passed": true,
    "scores": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 75. `GET /api/v1/org/{orgId}/submissions`

- **Контроллер / метод:** `LearningOrgController_listSubmissions`
- **Назначение:** Очередь работ студентов на проверку преподавателем организации с фильтрацией по статусу, курсу и заданию.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`TEACHER_REVIEWER` или `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID). **Query (`listOrgSubmissionsQuerySchema`):** `status?`, `courseId?` (UUID), `assignmentId?` (UUID), `page?`, `limit?`.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (роль `CURATOR`/`METHODIST` или чужая организация получают `403`)
- **Таблицы PostgreSQL:** `assignment_submissions`, `assignments`, `courses`, `student_profiles`, `users`
- **Бизнес-логика и проверки безопасности:** Строго изолирует очередь проверок по `submission.organizationId = orgId`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "status": "MANUAL_PENDING",
      "studentId": "uuid",
      "submittedAt": "2026-12-04T10:00:00.000Z"
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 76. `GET /api/v1/org/{orgId}/submissions/{id}`

- **Контроллер / метод:** `LearningOrgController_getSubmission`
- **Назначение:** Получение полной карточки сданной работы студента, текста/вложений, рубрики и предварительной ИИ-оценки для ревью преподавателем.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`TEACHER_REVIEWER`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID работы).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignment_submissions`, `submission_rubric_scores`, `submission_messages`, `assignments`, `rubrics`, `rubric_criteria`
- **Бизнес-логика и проверки безопасности:** Проверяет `submission.organizationId === orgId`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "organizationId": "uuid",
    "textAnswer": "...",
    "rubricScores": [],
    "messages": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 77. `POST /api/v1/org/{orgId}/submissions/{id}/evaluate`

- **Контроллер / метод:** `LearningOrgController_evaluateSubmission`
- **Назначение:** Вынесение финального решения преподавателем-проверяющим (`ACCEPTED` или `REVISION_REQUIRED`) с выставлением баллов по критериям рубрики, начислением XP и отправкой уведомления студенту.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`TEACHER_REVIEWER`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID работы). **Body (`evaluateSubmissionSchema`, `.strict()`):** `decision` (`'ACCEPTED' | 'REVISION_REQUIRED'`), `totalScore?` (0–1000), `feedbackComment` (2–5000), `rubricScores?` (`Array<{ criterionId, score, comment }>`).
- **Коды ошибок:** `400 BAD_REQUEST` (балл критерия превышает `criterion.maxScore`), `401 UNAUTHORIZED`, `403 FORBIDDEN` (`CURATOR` заблокирован `403`), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignment_submissions`, `submission_rubric_scores`, `rubric_criteria`, `xp_transactions`, `student_profiles`, `notifications`, `certificates`
- **Бизнес-логика и проверки безопасности:** Сервер валидирует `0 <= score <= criterion.maxScore` по каждому критерию, пересчитывает сумму, сохраняет `scored_by_type = 'TEACHER'`, идемпотентно начисляет XP при `ACCEPTED` и уведомляет студента.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "ACCEPTED",
    "totalScore": 92,
    "reviewerUserId": "uuid"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 78. `POST /api/v1/org/{orgId}/submissions/{id}/comments`

- **Контроллер / метод:** `LearningOrgController_addReviewerComment`
- **Назначение:** Отправка комментария преподавателем-проверяющим в чат по работе студента.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`TEACHER_REVIEWER`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID работы). **Body (`submissionCommentSchema`):** `body` (string, 1–4000).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `assignment_submissions`, `submission_messages`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность работы `orgId` и записывает комментарий ревьюера.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "submissionId": "uuid",
    "senderRole": "ORG_MEMBER",
    "body": "Обратите внимание на критерий 2"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 14. Управление организацией, штатом и учебными группами (`OrganizationsController`)

#### 79. `GET /api/v1/org/{orgId}`

- **Контроллер / метод:** `OrganizationsController_getOrganization`
- **Назначение:** Получение карточки реквизитов и статуса верификации образовательной организации.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID организации).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `organizations`, `org_verifications`
- **Бизнес-логика и проверки безопасности:** Изоляция тенанта гарантирована `OrgMembershipGuard`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "shortName": "ГУАП",
    "inn": "7812003110",
    "verificationStatus": "APPROVED"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 80. `PATCH /api/v1/org/{orgId}`

- **Контроллер / метод:** `OrganizationsController_updateOrganization`
- **Назначение:** Обновление реквизитов организации и прикрепление файла подтверждения полномочий (`authorityFileId`).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID). **Body (`updateOrganizationSchema`, `.strict()`):** `shortName?`, `fullName?`, `city?`, `ogrn?`, `authorityFileId?` (UUID).
- **Коды ошибок:** `400 VALIDATION_ERROR` (нельзя подменить `verificationStatus` через `.strict()`), `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `organizations`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Обновляет только разрешённые поля профиля организации и пишет событие в `audit_logs`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "shortName": "ГУАП",
    "city": "Санкт-Петербург"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 81. `GET /api/v1/org/{orgId}/members`

- **Контроллер / метод:** `OrganizationsController_listMembers`
- **Назначение:** Получение списка сотрудников организации и их назначенных подролей (`OrgSubRole[]`).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `org_members`, `users`
- **Бизнес-логика и проверки безопасности:** Возвращает сотрудников строго по `organizationId = orgId`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "userId": "uuid",
      "subRoles": [
        "METHODIST"
      ],
      "status": "ACTIVE"
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 82. `POST /api/v1/org/{orgId}/invites`

- **Контроллер / метод:** `OrganizationsController_createInvite`
- **Назначение:** Генерация защищённого одноразового приглашения для нового сотрудника организации с заданным набором подролей.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID). **Body (`createOrgInviteSchema`, `.strict()`):** `subRoles` (`OrgSubRole[]`, 1–5), `expiresInHours` (int 1–720, default `72`).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `org_invites`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** В БД сохраняется только `sha256(inviteToken)` (`token_hash`); сырой токен возвращается администратору один раз при выпуске.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "inviteId": "uuid",
    "inviteToken": "opaque_token",
    "expiresAt": "2026-12-07T10:00:00.000Z"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 83. `PATCH /api/v1/org/{orgId}/members/{memberId}/approve`

- **Контроллер / метод:** `OrganizationsController_approveMember`
- **Назначение:** Активация приглашённого сотрудника организации (`status = 'ACTIVE'`).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `memberId` (UUID записи `org_members`).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `org_members`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Проверяет `member.organizationId === orgId`, переводит статус в `ACTIVE` и пишет аудит.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "ACTIVE"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 84. `PATCH /api/v1/org/{orgId}/members/{memberId}/roles`

- **Контроллер / метод:** `OrganizationsController_updateMemberRoles`
- **Назначение:** Назначение и изменение подролей (`ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER`) сотрудника организации.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `memberId` (UUID). **Body (`updateMemberRolesSchema`, `.strict()`):** `subRoles` (`OrgSubRole[]`, 1–5), `activeSubRole?` (`OrgSubRole`).
- **Коды ошибок:** `400 BAD_REQUEST` (нельзя снять роль последнего `ORG_ADMIN`), `401 UNAUTHORIZED`, `403 FORBIDDEN` (`TEACHER_REVIEWER` получает `403`), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `org_members`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Защищает от потери последнего активного `ORG_ADMIN` организации и фиксирует смену полномочий в `audit_logs`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "subRoles": [
      "METHODIST",
      "TEACHER_REVIEWER"
    ]
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 85. `DELETE /api/v1/org/{orgId}/members/{memberId}`

- **Контроллер / метод:** `OrganizationsController_removeMember`
- **Назначение:** Деактивация сотрудника организации (`status = 'DEACTIVATED'`).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `memberId` (UUID).
- **Коды ошибок:** `400 BAD_REQUEST` (нельзя деактивировать единственного `ORG_ADMIN`), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `org_members`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Деактивирует доступ сотрудника к контуру организации без удаления исторических проверок и курсов.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "DEACTIVATED"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 86. `GET /api/v1/org/{orgId}/analytics/overview`

- **Контроллер / метод:** `OrganizationsController_getAnalyticsOverview`
- **Назначение:** Сводный аналитический дашборд организации: число опубликованных курсов, записей студентов, ожидающих проверок работ, заявок на поступление и учебных групп.
- **Доступ (роли и подроли):** `ORG_MEMBER` любой активной подроли (`ORG_ADMIN`, `METHODIST`, `CURATOR`, `ADMISSIONS_CAREER`, `TEACHER_REVIEWER`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (межтенантный доступ из другой организации блокируется `403`)
- **Таблицы PostgreSQL:** `courses`, `course_enrollments`, `assignment_submissions`, `enrollment_requests`, `student_groups`, `certificates`
- **Бизнес-логика и проверки безопасности:** Выполняет параллельные агрегирующие запросы строго по `organizationId = orgId`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "organizationId": "uuid",
    "publishedCoursesCount": 4,
    "pendingSubmissionsCount": 2,
    "pendingEnrollmentsCount": 5,
    "groupsCount": 3
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 87. `GET /api/v1/org/{orgId}/groups`

- **Контроллер / метод:** `OrganizationsController_listGroups`
- **Назначение:** Список учебных и профориентационных групп студентов организации.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`CURATOR` или `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `student_groups`, `group_memberships`
- **Бизнес-логика и проверки безопасности:** Возвращает активные (`deletedAt = null`) группы организации `orgId`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Абитуриенты ИТ ГУАП 2026",
      "inviteCode": "GUAP26IT",
      "studentsCount": 18
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 88. `POST /api/v1/org/{orgId}/groups`

- **Контроллер / метод:** `OrganizationsController_createGroup`
- **Назначение:** Создание новой учебной группы студентов с автоматической генерацией уникального инвайт-кода.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID). **Body (`createStudentGroupSchema`, `.strict()`):** `name` (string, 2–160), `curatorUserId?` (UUID).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `student_groups`
- **Бизнес-логика и проверки безопасности:** Назначает куратором `dto.curatorUserId ?? user.id` и генерирует уникальный `invite_code`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Группа 11-А Инженерия",
    "inviteCode": "GRP84K2M"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 89. `GET /api/v1/org/{orgId}/groups/{id}`

- **Контроллер / метод:** `OrganizationsController_getGroup`
- **Назначение:** Получение детальной карточки учебной группы организации.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID группы).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `student_groups`, `group_memberships`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность группы `organizationId = orgId` и `deletedAt = null`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "organizationId": "uuid",
    "name": "Абитуриенты ИТ ГУАП 2026",
    "inviteCode": "GUAP26IT"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 90. `PATCH /api/v1/org/{orgId}/groups/{id}`

- **Контроллер / метод:** `OrganizationsController_updateGroup`
- **Назначение:** Переименование учебной группы или смена закреплённого куратора.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID группы). **Body (`updateStudentGroupSchema`, `.strict()`):** `name?`, `curatorUserId?`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `student_groups`
- **Бизнес-логика и проверки безопасности:** Проверяет тенант `orgId` перед изменением записи группы.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Обновлённое название группы"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 91. `DELETE /api/v1/org/{orgId}/groups/{id}`

- **Контроллер / метод:** `OrganizationsController_deleteGroup`
- **Назначение:** Мягкое удаление учебной группы (`deleted_at = now()`).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID группы).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `student_groups`
- **Бизнес-логика и проверки безопасности:** Помечает `deleted_at = now()`; частичный индекс `student_groups_invite_code_active_uq` освобождает инвайт-код.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": "uuid"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 92. `POST /api/v1/org/{orgId}/groups/{id}/invite-code`

- **Контроллер / метод:** `OrganizationsController_regenerateGroupInviteCode`
- **Назначение:** Перевыпуск (ротация) инвайт-кода учебной группы куратором.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID группы).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `student_groups`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Генерирует новый случайный код группы внутри `orgId` и логирует действие в `audit_logs`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "inviteCode": "NEW92X4Q"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 93. `GET /api/v1/org/{orgId}/groups/{id}/students`

- **Контроллер / метод:** `OrganizationsController_listGroupStudents`
- **Назначение:** Получение списка студентов учебной группы и их агрегированных показателей прогресса.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `id` (UUID группы).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `student_groups`, `group_memberships`, `student_profiles`, `users`
- **Бизнес-логика и проверки безопасности:** Проверяет принадлежность группы `orgId` и возвращает профили участников без приватных полей аутентификации.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "studentId": "uuid",
      "fullName": "Алексей Соколов",
      "xp": 250,
      "level": 2
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 94. `GET /api/v1/org/{orgId}/students/{studentId}/progress`

- **Контроллер / метод:** `OrganizationsController_getStudentProgress`
- **Назначение:** Детальная карточка образовательного прогресса студента для куратора организации (диагностика, записи на курсы организации, сдачи работ и заметки куратора).
- **Доступ (роли и подроли):** `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `studentId` (UUID студента).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (студент не состоит в группах/курсах данной организации), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `group_memberships`, `student_groups`, `course_enrollments`, `assignment_submissions`, `diagnostic_results`, `curator_notes`
- **Бизнес-логика и проверки безопасности:** Проверяет связь студента с организацией `:orgId` (через группу или запись на курс организации) для защиты от произвольного просмотра чужих студентов.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "studentId": "uuid",
    "enrollments": [],
    "latestDiagnostic": {},
    "curatorNotes": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 95. `POST /api/v1/org/{orgId}/students/{studentId}/notes`

- **Контроллер / метод:** `OrganizationsController_addStudentNote`
- **Назначение:** Добавление педагогической заметки куратора по студенту учебной группы.
- **Доступ (роли и подроли):** `ORG_MEMBER` (`CURATOR`, `ORG_ADMIN`) организации `:orgId`, либо `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `OrgMembershipGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `orgId` (UUID), `studentId` (UUID). **Body (`createCuratorNoteSchema`, `.strict()`):** `groupId?` (UUID), `content` (string, 2–4000).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `student_groups`, `group_memberships`, `curator_notes`
- **Бизнес-логика и проверки безопасности:** Проверяет членство студента в группе организации `orgId` и сохраняет заметку с `author_user_id = user.id`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "organizationId": "uuid",
    "studentId": "uuid",
    "content": "Рекомендована профпроба по ИБ"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 16. Аналитика рынка труда `hh.ru` (`LaborMarketController`)

#### 100. `GET /api/v1/market/career-outlook`

- **Контроллер / метод:** `LaborMarketController_getCareerOutlook`
- **Назначение:** Предпоступленческая аналитика рынка труда (зарплаты Junior/Middle, индекс спроса, востребованные навыки по специальности и региону) — открыта ВСЕМ школьникам и абитуриентам.
- **Доступ (роли и подроли):** Публичный (`@Public()`).
- **Цепочка Guards:** `ThrottlerGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Query (`careerOutlookQuerySchema`):** `specialtyCode?` (string, ≤24), `region` (string, default `'Санкт-Петербург'`).
- **Коды ошибок:** `400 VALIDATION_ERROR`
- **Таблицы PostgreSQL:** `market_analytics_snapshots`, `specialties`
- **Бизнес-логика и проверки безопасности:** Использует Redis-кэш + `HhAdapter.fetchMarketDataWithFallback()`, автоматически переключаясь на последний валидный срез `market_analytics_snapshots` в PostgreSQL при недоступности `api.hh.ru` (платформа не содержит каталога вакансий работодателей).

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "region": "Санкт-Петербург",
    "juniorSalaryRub": 130000,
    "middleSalaryRub": 230000,
    "demandIndex": 94,
    "topDemandTracks": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 101. `POST /api/v1/market/sync`

- **Контроллер / метод:** `LaborMarketController_triggerSync`
- **Назначение:** Ручной запуск оператором платформы синхронизации агрегированной аналитики рынка с официальным публичным API `hh.ru`.
- **Доступ (роли и подроли):** Только `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`triggerMarketSyncSchema`):** `region` (default `'Санкт-Петербург'`), `specialtyCode?`, `searchText?`.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `market_analytics_snapshots`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Запрашивает `api.hh.ru/vacancies` с корректным заголовком `HH-User-Agent`, нормализует зарплаты RUR/RUB и навыки в памяти и обновляет агрегатный срез `market_analytics_snapshots`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "region": "Санкт-Петербург",
    "sampledOffersCount": 20,
    "source": "HH_RU_LIVE"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 17. ИИ-ассистент «Нави» (`AiController`)

#### 102. `GET /api/v1/ai/conversations`

- **Контроллер / метод:** `AiController_listConversations`
- **Назначение:** Получение списка активных диалогов студента с ИИ-навигатором «Нави».
- **Доступ (роли и подроли):** Роли `STUDENT`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `ai_conversations`
- **Бизнес-логика и проверки безопасности:** Возвращает только не удалённые (`deleted_at IS NULL`) треды текущего `user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "title": "Выбор специальности ИТ ГУАП",
      "messageCount": 4
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 103. `POST /api/v1/ai/conversations`

- **Контроллер / метод:** `AiController_createConversation`
- **Назначение:** Создание нового диалога с ИИ-навигатором «Нави».
- **Доступ (роли и подроли):** Роли `STUDENT`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`createConversationSchema`):** `title?` (string, 1–255).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `ai_conversations`
- **Бизнес-логика и проверки безопасности:** Создаёт пустой тред, привязанный к `studentId = user.id`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Новый диалог с Нави",
    "messageCount": 0
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 104. `GET /api/v1/ai/conversations/{id}`

- **Контроллер / метод:** `AiController_getConversation`
- **Назначение:** Получение истории сообщений и вызванных инструментов (`toolCalls`) конкретного диалога.
- **Доступ (роли и подроли):** `STUDENT` (только владелец диалога) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID диалога).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR при чтении чужого диалога), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `ai_conversations`, `ai_messages`, `ai_tool_calls`
- **Бизнес-логика и проверки безопасности:** Строго проверяет `conversation.studentId === user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Поступление в ГУАП",
    "messages": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 105. `DELETE /api/v1/ai/conversations/{id}`

- **Контроллер / метод:** `AiController_deleteConversation`
- **Назначение:** Очистка сообщений и мягкое удаление диалога студента с ИИ.
- **Доступ (роли и подроли):** `STUDENT` (владелец диалога) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID диалога).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `ai_conversations`, `ai_messages`
- **Бизнес-логика и проверки безопасности:** В транзакции удаляет `ai_messages` треда и проставляет `ai_conversations.deleted_at = now()`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "conversationId": "uuid"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 106. `POST /api/v1/ai/chat`

- **Контроллер / метод:** `AiController_chat`
- **Назначение:** Отправка сообщения ИИ-навигатору «Нави» с фильтрацией безопасности, очисткой ПДн, вызовом серверных инструментов ГУАП и возвратом карточек действий (`actions`).
- **Доступ (роли и подроли):** Роли `STUDENT`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`chatRequestSchema`):** `conversationId?` (UUID), `message` (string, 1–4000), `preferredProvider?` (`'openai'|'gemini'|'gigachat'|'mock'`).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (чужой `conversationId`), `404 NOT_FOUND`, `429 AI_DAILY_QUOTA_EXCEEDED`
- **Таблицы PostgreSQL:** `ai_conversations`, `ai_messages`, `ai_tool_calls`, `ai_usage_logs`, `ai_safety_events`, `ai_prompt_templates`, `ai_user_memory`, `student_profiles`
- **Бизнес-логика и проверки безопасности:** Проверяет вход через `AiSafetyService` (инъекции, эксфильтрация промпта, правила несовершеннолетних), проверяет суточный бюджет токенов/запросов, собирает обезличенный контекст через `StudentContextBuilder` (без email/телефона/паспорта/даты рождения), выполняет двухпроходный tool-calling (до 8 инструментов с проверкой маршрутов по белому списку) и логирует расход в `ai_usage_logs`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "conversationId": "uuid",
    "userMessageId": "uuid",
    "assistantMessageId": "uuid",
    "reply": "Я проверил твои шансы поступления в ГУАП...",
    "actions": [
      {
        "type": "ADMISSION_CHECK",
        "title": "Калькулятор поступления ГУАП",
        "route": "/admission/calculator"
      }
    ],
    "blocked": false,
    "provider": "mock",
    "model": "navi-mock-guap-v1",
    "isMock": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 107. `GET /api/v1/ai/chat/stream`

- **Контроллер / метод:** `AiController_streamChatGet`
- **Назначение:** Потоковая генерация ответа «Нави» по протоколу Server-Sent Events (`text/event-stream`, GET-вариант для `EventSource`).
- **Доступ (роли и подроли):** Роли `STUDENT`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Query (`streamChatQuerySchema`):** `conversationId?` (UUID), `message` (string, 1–4000), `preferredProvider?`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `429 AI_DAILY_QUOTA_EXCEEDED`
- **Таблицы PostgreSQL:** `ai_conversations`, `ai_messages`, `ai_tool_calls`, `ai_usage_logs`, `ai_safety_events`
- **Бизнес-логика и проверки безопасности:** Стримит последовательность SSE-событий `meta` -> `delta` -> `actions` -> `done` с тем же конвейером безопасности и квот, что и `POST /ai/chat`.

**Успешный ответ (`200 OK (`text/event-stream`)`):**

```text
event: meta
data: {"conversationId":"a1b2c3d4-0000-4000-8000-000000000001","provider":"mock","model":"navi-mock-guap-v1","isMock":true,"blocked":false}

event: delta
data: {"delta":"Привет! "}

event: done
data: {"conversationId":"a1b2c3d4-0000-4000-8000-000000000001","usage":{"promptTokens":210,"completionTokens":65,"totalTokens":275}}
```

---

#### 108. `POST /api/v1/ai/chat/stream`

- **Контроллер / метод:** `AiController_streamChatPost`
- **Назначение:** Потоковая генерация ответа «Нави» по протоколу Server-Sent Events (`POST`-вариант для длинных сообщений в JSON body без передачи текста в URL).
- **Доступ (роли и подроли):** Роли `STUDENT`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`chatRequestSchema`):** `conversationId?` (UUID), `message` (string, 1–4000), `preferredProvider?`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `429 AI_DAILY_QUOTA_EXCEEDED`
- **Таблицы PostgreSQL:** `ai_conversations`, `ai_messages`, `ai_tool_calls`, `ai_usage_logs`, `ai_safety_events`
- **Бизнес-логика и проверки безопасности:** Устанавливает заголовки `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform` и потоково отправляет кадры SSE.

**Успешный ответ (`201 Created (`text/event-stream; charset=utf-8`)`):**

```text
event: meta
data: {"conversationId":"a1b2c3d4-0000-4000-8000-000000000001","provider":"mock","model":"navi-mock-guap-v1","isMock":true,"blocked":false}

event: delta
data: {"delta":"Привет! "}

event: done
data: {"conversationId":"a1b2c3d4-0000-4000-8000-000000000001","usage":{"promptTokens":210,"completionTokens":65,"totalTokens":275}}
```

---

#### 109. `GET /api/v1/ai/skill-plan`

- **Контроллер / метод:** `AiController_getSkillPlan`
- **Назначение:** Генерация структурированного 4-недельного плана развития навыков на базе профиля компетенций, дорожной карты и рекомендованных профпроб ГУАП.
- **Доступ (роли и подроли):** Роли `STUDENT`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `student_skill_profiles`, `career_roadmaps`, `roadmap_steps`, `courses`, `specialties`
- **Бизнес-логика и проверки безопасности:** Вызывает серверный инструмент `build_skill_plan` для `user.id` с проверенными внутренними маршрутами приложения.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "plan": {
      "dominantTracks": [
        "Программная инженерия"
      ],
      "steps": []
    },
    "actions": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 110. `GET /api/v1/ai/usage`

- **Контроллер / метод:** `AiController_getUsage`
- **Назначение:** Получение статистики использования ИИ текущим пользователем за сегодня и за всё время (запросы, токены, последние вызовы).
- **Доступ (роли и подроли):** Роли `STUDENT`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `ai_usage_logs`
- **Бизнес-логика и проверки безопасности:** Агрегирует `ai_usage_logs` строго по `userId = user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "today": {
      "requests": 2,
      "promptTokens": 540,
      "completionTokens": 180,
      "totalTokens": 720
    },
    "allTime": {
      "requests": 14,
      "promptTokens": 3800,
      "completionTokens": 1200,
      "totalTokens": 5000
    },
    "recentLogs": []
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 111. `GET /api/v1/ai/memory`

- **Контроллер / метод:** `AiController_getMemory`
- **Назначение:** Просмотр студентом всех сохранённых фактов управляемой памяти ИИ о его предпочтениях и целях.
- **Доступ (роли и подроли):** Роли `STUDENT`, `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `ai_user_memory`
- **Бизнес-логика и проверки безопасности:** Обеспечивает прозрачность ИИ: возвращает все записи `ai_user_memory` для `studentId = user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "memoryKey": "preferred_track",
      "memoryValue": "Программная инженерия 09.03.04",
      "confidence": "0.95"
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 112. `DELETE /api/v1/ai/memory/{factId}`

- **Контроллер / метод:** `AiController_deleteMemory`
- **Назначение:** Удаление студентом конкретного факта из памяти ИИ-ассистента.
- **Доступ (роли и подроли):** `STUDENT` (только владелец записи памяти) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `factId` (UUID записи `ai_user_memory`).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR при удалении чужого факта), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `ai_user_memory`
- **Бизнес-логика и проверки безопасности:** Проверяет `fact.studentId === user.id` перед физическим удалением факта.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "factId": "uuid"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 18. Центр уведомлений и внешние каналы (`NotificationsController`)

#### 113. `GET /api/v1/notifications`

- **Контроллер / метод:** `NotificationsController_listNotifications`
- **Назначение:** Получение пагинированного списка уведомлений текущего пользователя и счётчика непрочитанных.
- **Доступ (роли и подроли):** Любая авторизованная роль (`STUDENT`, `PARENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`).
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Query (`listNotificationsQuerySchema`):** `page` (default 1), `limit` (1–100, default 20), `status?` (`'UNREAD'|'READ'|'ACTION_REQUIRED'`), `category?` (`'LEARNING'|'ADMISSION'|'PARENT_CONSENT'|'SYSTEM'`).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`
- **Таблицы PostgreSQL:** `notifications`
- **Бизнес-логика и проверки безопасности:** Выбирает уведомления строго по `userId = user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "items": [],
    "unreadCount": 2,
    "pagination": {
      "total": 2,
      "page": 1,
      "limit": 20,
      "totalPages": 1
    }
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 114. `PATCH /api/v1/notifications/{id}/read`

- **Контроллер / метод:** `NotificationsController_markAsRead`
- **Назначение:** Отметка конкретного уведомления как прочитанного (`status = 'READ'`, `readAt = now()`).
- **Доступ (роли и подроли):** Владелец уведомления (любая роль).
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID уведомления).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR при попытке пометить чужое уведомление), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `notifications`
- **Бизнес-логика и проверки безопасности:** Проверяет `notification.userId === user.id`; идемпотентен для уже прочитанных уведомлений.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "READ",
    "readAt": "2026-12-04T10:35:00.000Z"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 115. `POST /api/v1/notifications/read-all`

- **Контроллер / метод:** `NotificationsController_markAllAsRead`
- **Назначение:** Массовая отметка всех непрочитанных уведомлений текущего пользователя как прочитанных.
- **Доступ (роли и подроли):** Любая авторизованная роль.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`
- **Таблицы PostgreSQL:** `notifications`
- **Бизнес-логика и проверки безопасности:** Обновляет только записи `where: { userId: user.id, status: { in: ['UNREAD', 'ACTION_REQUIRED'] } }`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "updatedCount": 4
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 116. `GET /api/v1/notifications/preferences`

- **Контроллер / метод:** `NotificationsController_getPreferences`
- **Назначение:** Получение пользовательских настроек категорий и каналов доставки уведомлений.
- **Доступ (роли и подроли):** Любая авторизованная роль.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`
- **Таблицы PostgreSQL:** `notification_preferences`
- **Бизнес-логика и проверки безопасности:** Ленивый `upsert` настроек по умолчанию для `user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "userId": "uuid",
    "learning": true,
    "admission": true,
    "parentConsent": true,
    "system": true,
    "pushEnabled": true,
    "emailEnabled": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 117. `PATCH /api/v1/notifications/preferences`

- **Контроллер / метод:** `NotificationsController_updatePreferences`
- **Назначение:** Обновление настроек категорий и каналов доставки уведомлений (Push, Email).
- **Доступ (роли и подроли):** Любая авторизованная роль.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`updateNotificationPreferencesSchema`):** булевы флаги `learning?`, `admission?`, `parentConsent?`, `system?`, `pushEnabled?`, `emailEnabled?`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`
- **Таблицы PostgreSQL:** `notification_preferences`
- **Бизнес-логика и проверки безопасности:** Обновляет `notification_preferences` строго для `userId = user.id`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "userId": "uuid",
    "pushEnabled": true,
    "emailEnabled": false
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 118. `POST /api/v1/notifications/push-subscriptions`

- **Контроллер / метод:** `NotificationsController_registerPushSubscription`
- **Назначение:** Регистрация или обновление Push-токена мобильного/веб устройства (`IOS`, `ANDROID`, `WEB`).
- **Доступ (роли и подроли):** Любая авторизованная роль.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`registerPushSubscriptionSchema`):** `token` (string, 8–512), `platform` (`'IOS' | 'ANDROID' | 'WEB'`).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`
- **Таблицы PostgreSQL:** `device_tokens`
- **Бизнес-логика и проверки безопасности:** Идемпотентный `upsert` по составному ключу `(user_id, token)`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "platform": "ANDROID",
    "registeredAt": "2026-12-04T10:00:00.000Z"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 119. `POST /api/v1/notifications/telegram/connect`

- **Контроллер / метод:** `NotificationsController_connectTelegram`
- **Назначение:** Привязка Telegram-чата пользователя для получения дублирующих уведомлений через `TelegramAdapter`.
- **Доступ (роли и подроли):** Любая авторизованная роль.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`connectTelegramSchema`):** `chatId` (числовой идентификатор чата Telegram), `username?` (string, ≤64).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`
- **Таблицы PostgreSQL:** `device_tokens`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Сохраняет привязку `tg:<chatId>` в `device_tokens`, отправляет приветственное сообщение через `TelegramAdapter` (с безопасным `noop-fallback`, если `TELEGRAM_BOT_TOKEN` не задан) и пишет запись в `audit_logs`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "connectionId": "uuid",
    "chatId": "123456789",
    "connected": true,
    "deliveryProvider": "noop-fallback"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 19. Файловое хранилище S3 / MinIO (`StorageController`)

#### 120. `POST /api/v1/storage/upload-url`

- **Контроллер / метод:** `StorageController_createUploadUrl`
- **Назначение:** Проверка ограничений размера, MIME-типа и magic-bytes заголовка и выпуск короткоживущего Presigned PUT URL (10 мин) для прямой загрузки файла в S3/MinIO.
- **Доступ (роли и подроли):** Любая авторизованная роль (`LEGAL_DOCUMENT` — только `PLATFORM_ADMIN`).
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`createUploadUrlSchema`):** `filename` (1–255), `mimeType`, `sizeBytes` (≤5 МБ для `AVATAR`, ≤20 МБ для вложений), `purpose` (`'AVATAR'|'ASSIGNMENT_ATTACHMENT'|'ADMISSION_DOCUMENT'|'ORG_AUTHORITY_DOCUMENT'|'CERTIFICATE'|'LEGAL_DOCUMENT'`), `sha256Checksum?` (64 hex), `organizationId?` (UUID), `headerBytesBase64?`.
- **Коды ошибок:** `400 BAD_REQUEST` (запрещённый MIME, превышен лимит 5MB/20MB, замаскированный `.exe`/ELF/HTML/SVG по magic bytes), `401 UNAUTHORIZED`, `403 FORBIDDEN` (чужой `organizationId` или `LEGAL_DOCUMENT` не от админа)
- **Таблицы PostgreSQL:** `file_assets`, `org_members`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Очищает имя файла от path traversal, выбирает изолированный бакет, подписывает `PutObjectCommand` и создаёт метаданные в `file_assets` со статусом `PENDING`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "fileId": "uuid",
    "bucket": "career-nav-uploads",
    "objectKey": "assignment_attachment/user-uuid/file-uuid-solution.pdf",
    "uploadUrl": "http://localhost:9000/career-nav-uploads/...",
    "expiresInSeconds": 600
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 121. `POST /api/v1/storage/files/{id}/confirm`

- **Контроллер / метод:** `StorageController_confirmUpload`
- **Назначение:** Подтверждение завершения загрузки файла в S3/MinIO владельцем и запуск фоновой проверки сигнатур в очереди `file-processing`.
- **Доступ (роли и подроли):** Владелец файла (`ownerUserId === user.id`) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID файла). **Body (`confirmUploadSchema`):** `sha256Checksum?` (64 hex), `headerBytesBase64?`.
- **Коды ошибок:** `400 BAD_REQUEST` (несовпадение magic bytes — файл немедленно карантинится в `DELETED`), `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `file_assets`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Повторно проверяет сигнатуру при наличии `headerBytesBase64`, переводит `status = 'UPLOADED'` и ставит задачу `FileProcessingProcessor` (проверка первых 64 байт объекта из S3 по Range-запросу).

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "UPLOADED",
    "mimeType": "application/pdf",
    "sizeBytes": 245760
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 122. `GET /api/v1/storage/files/{id}/download-url`

- **Контроллер / метод:** `StorageController_getDownloadUrl`
- **Назначение:** Выпуск одноразового короткоживущего Presigned GET URL (5 мин) на скачивание приватного файла после проверки прав доступа.
- **Доступ (роли и подроли):** Владелец файла (`ownerUserId`), активный `ORG_MEMBER` той же `asset.organizationId` или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID записи `file_assets`).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (`Access denied: you do not own this private file asset`), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `file_assets`, `org_members`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Защищает от подстановки чужого UUID файла (IDOR), выставляет `ResponseContentDisposition: attachment` против inline-XSS и фиксирует выдачу ссылки в `audit_logs`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "fileId": "uuid",
    "downloadUrl": "http://localhost:9000/career-nav-uploads/...",
    "expiresInSeconds": 300,
    "filename": "solution.pdf",
    "mimeType": "application/pdf"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 123. `DELETE /api/v1/storage/files/{id}`

- **Контроллер / метод:** `StorageController_deleteFile`
- **Назначение:** Мягкое удаление записи `file_assets` (`status = 'DELETED'`, `deleted_at = now()`) и удаление физического объекта в S3/MinIO.
- **Доступ (роли и подроли):** Только владелец файла (`ownerUserId === user.id`) или `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID файла).
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (IDOR), `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `file_assets`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Проверяет владение файлом, помечает запись удалённой в PostgreSQL, отправляет `DeleteObjectCommand` в S3 и пишет событие `STORAGE_FILE_DELETED` в `audit_logs`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "deleted": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 20. Контур оператора платформы (`AdminController`)

#### 124. `GET /api/v1/admin/organizations/pending`

- **Контроллер / метод:** `AdminController_listPendingOrganizations`
- **Назначение:** Получение очереди образовательных организаций в статусе `PENDING`, ожидающих верификации оператором платформы.
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN` (любая роль кроме `PLATFORM_ADMIN` получает `403`)
- **Таблицы PostgreSQL:** `organizations`, `org_verifications`, `org_members`
- **Бизнес-логика и проверки безопасности:** Возвращает заявки организаций со статусом `PENDING` по возрастанию даты подачи.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "shortName": "Новый ВУЗ",
      "inn": "7802654321",
      "verificationStatus": "PENDING"
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 125. `PATCH /api/v1/admin/organizations/{id}/verify`

- **Контроллер / метод:** `AdminController_verifyOrganization`
- **Назначение:** Принятие решения оператором по верификации или блокировке образовательной организации (`APPROVED`, `REJECTED`, `SUSPENDED`).
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID организации). **Body (`verifyOrganizationSchema`):** `decision` (`'APPROVED' | 'REJECTED' | 'SUSPENDED'`), `comment?` (string, ≤1000).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `organizations`, `org_verifications`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** В транзакции обновляет статус `organizations` и последнюю запись `org_verifications`, записывает действие `ADMIN_ORGANIZATION_VERIFY` в `audit_logs`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "shortName": "ГУАП",
    "verificationStatus": "APPROVED",
    "verifiedAt": "2026-12-04T10:40:00.000Z"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 126. `GET /api/v1/admin/diagnostic-questions`

- **Контроллер / метод:** `AdminController_listDiagnosticQuestions`
- **Назначение:** Просмотр полного банка вопросов диагностики вместе с вариантами ответов и весами компетенций.
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Query (`listDiagnosticQuestionsQuerySchema`):** `diagnosticId?`, `category?`, `isPublished?` (`'true'|'false'`), `page?`, `limit?`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `diagnostic_questions`, `diagnostic_options`, `diagnostic_weight_matrix`
- **Бизнес-логика и проверки безопасности:** Возвращает пагинированный список вопросов с полными весами матрицы (доступными только администратору).

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "orderIndex": 1,
      "category": "CORE",
      "options": []
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 127. `POST /api/v1/admin/diagnostic-questions`

- **Контроллер / метод:** `AdminController_createDiagnosticQuestion`
- **Назначение:** Создание нового вопроса диагностики вместе с вариантами ответов и матрицей весов компетенций.
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`createDiagnosticQuestionSchema`):** `diagnosticId` (UUID), `orderIndex`, `category`, `type`, `prompt`, `caseContext?`, `scaleMin?`, `scaleMax?`, `primarySkillId?`, `isPublished`, `options?` (`Array<{ orderIndex, label, description?, weights?: Array<{ skillId, weight }> }>`).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `409 CONFLICT`
- **Таблицы PostgreSQL:** `diagnostic_questions`, `diagnostic_options`, `diagnostic_weight_matrix`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Создаёт вложенное дерево вопроса, опций и весов и фиксирует `ADMIN_DIAGNOSTIC_QUESTION_CREATE` в `audit_logs`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "orderIndex": 105,
    "category": "SPECIALTY_DEEP"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 128. `PATCH /api/v1/admin/diagnostic-questions/{id}`

- **Контроллер / метод:** `AdminController_updateDiagnosticQuestion`
- **Назначение:** Редактирование вопроса диагностики и управление его публикацией (`isPublished`).
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID вопроса). **Body (`updateDiagnosticQuestionSchema`):** частичные поля вопроса.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `diagnostic_questions`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Обновляет параметры вопроса и пишет аудит `ADMIN_DIAGNOSTIC_QUESTION_UPDATE`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "isPublished": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 129. `DELETE /api/v1/admin/diagnostic-questions/{id}`

- **Контроллер / метод:** `AdminController_deleteDiagnosticQuestion`
- **Назначение:** Удаление неопубликованного/ошибочного вопроса диагностики (блокируется `RESTRICT`, если по вопросу уже есть ответы студентов).
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID вопроса).
- **Коды ошибок:** `400 BAD_REQUEST` (ссылочное ограничение `diagnostic_answers`), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `diagnostic_questions`, `diagnostic_options`, `diagnostic_weight_matrix`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Удаляет вопрос и пишет событие `WARNING` (`ADMIN_DIAGNOSTIC_QUESTION_DELETE`) в `audit_logs`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": "uuid"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 130. `POST /api/v1/admin/diagnostic-questions/import`

- **Контроллер / метод:** `AdminController_importDiagnosticQuestions`
- **Назначение:** Пакетный транзакционный импорт вопросов диагностики (до 500 вопросов за вызов) с опциями и весами.
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`importDiagnosticQuestionsSchema`):** `diagnosticId` (UUID), `questions` (массив 1–500 вопросов).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`
- **Таблицы PostgreSQL:** `diagnostics`, `diagnostic_questions`, `diagnostic_options`, `diagnostic_weight_matrix`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Импортирует весь пакет в единой транзакции PostgreSQL (при ошибке любого элемента откатывается целиком) и пишет запись в `audit_logs`.

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "importedCount": 20,
    "questionIds": [
      "uuid"
    ]
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 131. `GET /api/v1/admin/legal-documents`

- **Контроллер / метод:** `AdminController_listLegalDocuments`
- **Назначение:** Просмотр всех исторических и текущих версий юридических документов платформы.
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `legal_documents`
- **Бизнес-логика и проверки безопасности:** Возвращает полный версионированный реестр `legal_documents`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "type": "PRIVACY_POLICY",
      "version": "1.0.0",
      "isCurrent": true
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 132. `POST /api/v1/admin/legal-documents`

- **Контроллер / метод:** `AdminController_createLegalDocument`
- **Назначение:** Публикация новой версии юридического документа платформы с атомарным переключением флага `isCurrent`.
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Body (`createLegalDocumentSchema`):** `type` (`LegalDocType`), `version` (1–32), `title` (2–255), `contentMarkdown` (≥10), `effectiveFrom` (Date), `isCurrent` (boolean).
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `409 CONFLICT` (дубль `(type, version)`)
- **Таблицы PostgreSQL:** `legal_documents`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** При `isCurrent = true` в одной транзакции снимает `is_current` со старой версии того же типа (соблюдая частичный уникальный индекс `legal_documents_type_current_uq`).

**Успешный ответ (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "type": "PRIVACY_POLICY",
    "version": "1.1.0",
    "isCurrent": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 133. `PATCH /api/v1/admin/legal-documents/{id}`

- **Контроллер / метод:** `AdminController_updateLegalDocument`
- **Назначение:** Обновление текста или статуса актуальности версии юридического документа.
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID документа). **Body (`updateLegalDocumentSchema`):** `title?`, `contentMarkdown?`, `effectiveFrom?`, `isCurrent?`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `legal_documents`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Атомарно переключает `is_current` внутри типа документа и записывает аудит `ADMIN_LEGAL_DOCUMENT_UPDATE`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "isCurrent": true
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 134. `DELETE /api/v1/admin/legal-documents/{id}`

- **Контроллер / метод:** `AdminController_deleteLegalDocument`
- **Назначение:** Удаление черновой версии юридического документа, на которую ещё нет подписанных согласий (`ON DELETE RESTRICT`).
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Path:** `id` (UUID документа).
- **Коды ошибок:** `400 BAD_REQUEST` (нельзя удалить документ с подписанными согласиями в `consents`), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Таблицы PostgreSQL:** `legal_documents`, `consents`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Гарантирует неизменность юридического архива подписанных версий за счёт `ON DELETE RESTRICT` со стороны таблицы `consents`.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": "uuid"
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 135. `GET /api/v1/admin/audit-logs`

- **Контроллер / метод:** `AdminController_listAuditLogs`
- **Назначение:** Фильтрация и пагинированный просмотр централизованного журнала информационной безопасности и аудита действий.
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** **Query (`listAuditLogsQuerySchema`):** `action?`, `severity?` (`'INFO'|'WARNING'|'CRITICAL'`), `actorUserId?` (UUID), `entityType?`, `organizationId?` (UUID), `from?` (Date), `to?` (Date), `page?`, `limit?`.
- **Коды ошибок:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `audit_logs`, `users`
- **Бизнес-логика и проверки безопасности:** Выполняет индексированную выборку по `audit_logs` с подгрузкой кратких сведений об актёре.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "action": "ADMIN_ORGANIZATION_VERIFY",
      "severity": "INFO",
      "createdAt": "2026-12-04T10:40:00.000Z"
    }
  ],
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

#### 136. `GET /api/v1/admin/metrics/system`

- **Контроллер / метод:** `AdminController_getSystemMetrics`
- **Назначение:** Получение оперативных системных метрик платформы (распределение пользователей по ролям, очередь организаций, опубликованные вопросы, активные сессии и число событий аудита за 24ч).
- **Доступ (роли и подроли):** Строго `PLATFORM_ADMIN`.
- **Цепочка Guards:** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (`@Roles('PLATFORM_ADMIN')`)
- **Параметры запроса (Path / Query / Headers / Body):** Без параметров.
- **Коды ошибок:** `401 UNAUTHORIZED`, `403 FORBIDDEN`
- **Таблицы PostgreSQL:** `users`, `organizations`, `diagnostic_questions`, `sessions`, `audit_logs`
- **Бизнес-логика и проверки безопасности:** Параллельно агрегирует ключевые показатели здоровья и безопасности платформы.

**Успешный ответ (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "users": {
      "total": 9,
      "byRole": {
        "STUDENT": 1,
        "PARENT": 1,
        "ORG_MEMBER": 6,
        "PLATFORM_ADMIN": 1
      }
    },
    "organizations": {
      "pending": 0,
      "approved": 2
    },
    "diagnostics": {
      "publishedQuestions": 104
    },
    "security": {
      "activeSessions": 4,
      "auditEventsLast24h": 18
    }
  },
  "correlationId": "c0ffee00-1111-4000-8000-000000000136"
}
```

---

### 19. Расширение API для веб-клиента, СПО-поступления и администрирования (операции 137–151)

- **137. `POST /api/v1/auth/operator/login`** (`AuthController_operatorLogin`, `@Public()`) — вход `PLATFORM_ADMIN` с обязательным 6-значным `totpCode`; при успехе выдаёт JSON `{ accessToken, refreshToken, expiresIn, user }` и устанавливает `HttpOnly; SameSite=Lax; Path=/` cookies `cn_access_token` и `cn_refresh_token`.
- **138. `POST /api/v1/auth/operator/extend-session`** (`AuthController_extendOperatorSession`, `PLATFORM_ADMIN`) — продление операторской сессии с ротацией Refresh-токена (принимает `refreshToken` из тела или cookie `cn_refresh_token`) и обновлением cookies.
- **139–141. Поступление СПО по среднему баллу аттестата (`3.00–5.00`)**:
  - `POST /api/v1/admission/enrollment` (`STUDENT`) — подача заявки (`organizationId`, `specialtyId`, `baseGrade`: `GRADE_9 | GRADE_11`, `fundingType`: `BUDGET | PAID`, `gpa`, `honorsCertificate?`, `comment?`);
  - `GET /api/v1/admission/status` (`STUDENT`) — статус последней заявки и список всех заявок студента;
  - `GET /api/v1/org/{orgId}/admissions` (`ORG_MEMBER`: `ADMISSIONS_CAREER` | `ORG_ADMIN` или `PLATFORM_ADMIN`) — список заявок в приёмную комиссию организации (`listOrgAdmissionsQuerySchema`: `status` из `PENDING | CONFIRMED | REJECTED`, `page`, `limit` `1..100`).
- **142. `PATCH /api/v1/org/{orgId}/specialties/{specialtyId}/quota`** (`ORG_MEMBER`: `ADMISSIONS_CAREER` | `ORG_ADMIN` или `PLATFORM_ADMIN`) — обновление `budgetSeats`, `paidSeats`, опционального `year` (`SpecialtyPassingScore`) и квотных параметров.
- **143. `POST /api/v1/org/invites/{token}/accept`** (JWT) — принятие приглашения сотрудника в организацию по токену с созданием `OrgMembership` и привязкой подролей.
- **144–146. Группы и согласия студента (`STUDENT`)**:
  - `POST /api/v1/student/groups/join` — вступление в учебную группу по `inviteCode`;
  - `GET /api/v1/student/consents` — список подписанных согласий текущего пользователя;
  - `POST /api/v1/student/consents` — фиксация или отзыв согласия (`legalDocumentId` / `documentType`, `granted`).
- **147–151. Расширенная админка (`PLATFORM_ADMIN`)**:
  - `GET /api/v1/admin/organizations` — все организации с фильтрацией по `status` и `search`;
  - `GET /api/v1/admin/consents` — журнал согласий пользователей;
  - `GET /api/v1/admin/ai/requests` — лог ИИ-запросов и срабатываний защиты;
  - `GET /api/v1/admin/feature-flags`, `PATCH /api/v1/admin/feature-flags/{key}` — просмотр и обновление feature flags платформы.

---

### 20. Расширение API для веб-кабинетов организации (Группа 2) и родителя (Группа 3) (операции 152–165)

- **152–157. Организация, приглашения и аналитика (`OrganizationsController`, `OrgInvitesController`):**
  - `GET /api/v1/org/{orgId}/dashboard` — сводные KPI карточки дашборда организации (`activeStudents`, `pendingReviews`, `publishedTrials`, `admissionApplications`);
  - `PATCH /api/v1/org/{orgId}/me/active-role` — переключение `activeSubRole` сотрудника;
  - `GET /api/v1/org/{orgId}/analytics?period=MONTH|QUARTER|YEAR` — срез профориентации и конверсии в заявки по календарю МСК (`UTC+3`);
  - `POST /api/v1/org/{orgId}/members/invitations`, `POST /api/v1/org/invites/preview`, `POST /api/v1/org/invites/accept` — полный цикл приглашения сотрудников с проверкой email и защитой от повторного принятия.
- **158–160. Профпробы, проверка работ и кураторство (`LearningOrgController`, `OrganizationsController`):**
  - `POST /api/v1/org/{orgId}/courses/{id}/unpublish` — снятие профпробы с публикации;
  - `GET /api/v1/org/{orgId}/reviews` — очередь работ профпроб (`group=all|reviewing|appeals|ai|accepted|revision`, приоритет апелляций, `preliminaryAiScore`, `stats.checkedToday`);
  - `PATCH /api/v1/org/{orgId}/students/{studentId}/notes` — редактирование заметки куратора.
- **161–163. Приёмная комиссия и квоты СПО (`AdmissionController`, `SpecialtiesController`):**
  - `GET /api/v1/org/{orgId}/applications` — отдельный обработчик веб-очереди заявок (`listApplicationsSchema`: фильтры `status` из `PENDING | IN_REVIEW | RECOMMENDED | REJECTED | CONFIRMED`, `specialtyId`, `search`, `page`);
  - `PATCH /api/v1/org/{orgId}/applications/{id}` — оптимистичная смена статуса (`updateApplicationSchema`: `status` и `expectedStatus` из `PENDING`, `IN_REVIEW`, `RECOMMENDED`, `REJECTED` — статус `CONFIRMED` исключён из обоих полей; обязательный `comment`; сериализуемая транзакция, уведомление студенту и запись в `audit_logs`; финальное подтверждение `CONFIRMED` выполняется через `POST /api/v1/org/{orgId}/admissions/confirm`);
  - `PATCH /api/v1/org/{orgId}/specialties/{specialtyId}/admission` — алиас обновления квот и проходных баллов СПО.
- **164–167. Кабинет родителя (`ParentController`, в `main` — 3.1 и 3.2):**
  - `POST /api/v1/parent/children/link` и `PATCH /api/v1/parent/active-child` — привязка ребёнка по коду (`GUAP26`) и сохранение активного ребёнка;
  - `GET /api/v1/parent/children/:id/report` — сводный отчёт ребёнка (диагностика, профпробы, квоты СПО, напоминания по согласиям);
  - `POST /api/v1/parent/consents/:id/withdraw` — отзыв согласия (алиас `/revoke`, контроль актуальной редакции документа и со-подписанта).
- **168–171. Консоль оператора (`AdminController`, в `main` — 3.3):**
  - `GET /api/v1/admin/dashboard` — сводные KPI платформы;
  - `POST /api/v1/admin/organizations/:id/approve` и `POST /api/v1/admin/organizations/:id/reject` — одобрение и отклонение заявки организации с обязательной причиной и аудит-логом;
  - `GET /api/v1/admin/users` и `PATCH /api/v1/admin/users/:id/status` — пагинированный реестр пользователей, блокировка/разблокировка с мгновенным отзывом JWT-сессий и защитой от самоблокировки.
- **Контракты Подгруппы 3.4 (PR #18):**
  - `GET / POST /api/v1/admin/legal-versions` — реестр редакций правовых документов и публикация новой актуальной версии;
  - `GET /api/v1/admin/ai/monitor` — телеметрия ИИ-провайдеров без утечки секретов и API-ключей.

---
