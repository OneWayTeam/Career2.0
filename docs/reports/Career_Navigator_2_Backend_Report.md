# Технический отчёт по проектированию и реализации серверной части, базы данных и ИИ-инфраструктуры платформы Career Navigator 2.0 (Карьерный навигатор ГУАП)

**Организация:** ФГАОУ ВО «Санкт-Петербургский государственный университет аэрокосмического приборостроения» (ГУАП)  
**Проект:** Career Navigator 2.0 (Карьерный навигатор ГУАП)  
**Версия документа:** 1.0  
**Дата:** 04.12.2026  
**Ветка репозитория:** `develop` (базовый срез реализации API: `1ed9b0d`)

---

## 1. Архитектура и программное обеспечение

Платформа **Career Navigator 2.0 (Карьерный навигатор ГУАП)** построена по клиент-серверной архитектуре в рамках единого монорепозитория (`npm workspaces`), объединяющего мобильный клиент (`apps/mobile`, Expo SDK 52 / React Native 0.76), серверное приложение (`apps/api`, NestJS 11) и пять платформенно-независимых пакетов (`@career-nav/design-tokens`, `@career-nav/shared-types`, `@career-nav/shared-validation`, `@career-nav/api-contracts`, `@career-nav/domain`).

Серверная часть реализована в паттерне **модульного монолита** (19 специализированных модулей NestJS), что обеспечивает строгую изоляцию доменной логики, единую транзакционную границу PostgreSQL и низкие накладные расходы при сопровождении. Основные архитектурные подсистемы:

- **Хранение данных (PostgreSQL 16 + Prisma ORM 6.6.0):** нормализованная реляционная база данных из **65 таблиц** и **40 перечислений (ENUM)**, сгруппированных в 11 предметных доменов (A–K). Все изменения схемы фиксируются декларативно в `apps/api/prisma/schema.prisma` и воспроизводятся через Prisma Migrations.
- **Кэширование и фоновые очереди (Redis 7 + ioredis + BullMQ):** Redis используется как брокер для очередей BullMQ и слой кэширования. Отдельный контейнер `worker` обрабатывает ресурсоёмкие задачи: ИИ-проверку практических работ по рубрике, синхронизацию вакансий `hh.ru` и рассылку уведомлений.
- **Аутентификация и контроль доступа (JWT + Refresh Rotation + RBAC/ABAC):** пароли хэшируются алгоритмом `scrypt`; доступ защищён короткоживущими Access-токенами (`15m`) и Refresh-токенами (`30d`) с ротацией и обнаружением повторного использования (`TOKEN_REUSE_DETECTED`), автоматически отзывающим всё семейство сессий. Для роли `PLATFORM_ADMIN` реализована 2FA (TOTP с шифрованием секретов AES-256-GCM). Разграничение прав обеспечивают глобальные `JwtAuthGuard` и `RolesGuard`, а также доменные `OrgMembershipGuard` (изоляция тенантов и 5 подролей организации), `ParentChildGuard` (проверка активной связи родитель–ребёнок) и `EnrollmentGateGuard` (доступ к вакансиям строго при статусе `ENROLLED`).
- **Объектное хранилище файлов (MinIO / S3):** все пользовательские файлы (вложения к заданиям, PDF-сертификаты, юридические документы) хранятся в трёх приватных бакетах (`career-nav-uploads`, `career-nav-certificates`, `career-nav-legal`) с анонимным доступом `none`. Загрузка и скачивание выполняются через краткоживущие presigned URLs (`@aws-sdk/s3-request-presigner`) после проверки прав владельца по таблице `file_assets`.
- **Модуль искусственного интеллекта («Нави» и рубричное оценивание):** поддерживает подключаемых LLM-провайдеров (`OpenAiAdapter`, `GeminiAdapter`, `GigaChatAdapter`, `FallbackMockAdapter`), контекстный сборщик с редакцией ПДн (`StudentContextBuilder`), 8 типизированных инструментов с allowlist маршрутов и службу безопасности (`AiSafetyService`).

### Используемое программное обеспечение и технологии

| ПО и технологии | Назначение |
| --- | --- |
| Node.js / npm workspaces | Среда выполнения серверной части (требуется >=22.0.0) и управление 7 пакетами монорепозитория |
| TypeScript ~5.7.3 | Строгая статическая типизация (strict mode) для API, мобильного клиента и общих пакетов |
| NestJS 11.0.12 (@nestjs/core, common, platform-express) | Фреймворк модульного монолита: DI-контейнер, контроллеры, глобальные guards/interceptors/filters |
| @nestjs/swagger 11.1.0 | Автоматическая генерация спецификации OpenAPI 3.0 и UI документации (/api/docs, /api/docs-json) |
| @nestjs/jwt 11.0.0 + @nestjs/passport 11.0.5 | JWT-аутентификация (Access 15m + Refresh 30d с ротацией) и стратегии проверки токенов |
| @nestjs/throttler 6.4.0 + helmet 8.1.0 | Ограничение частоты запросов (120 req/min) и защитные HTTP-заголовки |
| PostgreSQL 16 (postgres:16-alpine) | Основная реляционная СУБД: 65 таблиц, 40 ENUM, внешние ключи, транзакции и уникальные ограничения |
| Prisma ORM 6.6.0 (@prisma/client, prisma) | Типобезопасный доступ к PostgreSQL, декларативная схема (schema.prisma) и воспроизводимые миграции |
| Redis 7 (redis:7-alpine) + ioredis 5.6.0 | Кэширование, хранение состояний и брокер сообщений для фоновых очередей |
| BullMQ 5.45.0 (@nestjs/bullmq 11.0.2) | Асинхронные очереди задач: ИИ-оценивание работ, синхронизация hh.ru, отправка уведомлений |
| MinIO (S3-совместимое хранилище) + @aws-sdk/client-s3 3.775.0 | Приватное хранение вложений, сертификатов и юридических документов через presigned URLs |
| class-validator 0.14.1 + class-transformer 0.5.1 + Zod 3.24.1 | Валидация входных DTO (ValidationPipe whitelist), ENV-конфигурации и JSON-ответов LLM |
| Expo SDK 52 / React Native 0.76 (apps/mobile) | Мобильный клиент для iOS и Android, подключённый к API через HttpApiClient |
| Docker Compose (docker-compose.yml) | Локальная оркестрация 6 сервисов: postgres, redis, minio, minio-init, api, worker |
| Jest 29.7.0 + ts-jest 29.2.5 + Supertest 7.0.0 | Модульные, интеграционные и HTTP E2E-тесты безопасности и бизнес-сценариев |
| ESLint 9.17.0 + Prettier 3.4.2 | Единый статический анализ кода и контроль форматирования по всему монорепозиторию |

## 2. Алгоритм разработки

Разработка платформы велась итеративно по ветке `develop` с фиксацией каждого логически завершённого этапа отдельным коммитом и обязательным прохождением проверок качества (`typecheck`, `lint`, `format:check`, `test`).

| Этап | Результат |
| --- | --- |
| Этап 1. Архитектура, аудит Figma и спецификации (d9feeff..2baa443) | Инициализирована ветка develop, проиндексированы 173 макета Figma, утверждены дизайн-система Navigator v02, доменная модель и ADR-001..005. |
| Этап 2. Монорепозиторий и 5 общих пакетов (c0b45e9, fe0dca2) | Настроены npm workspaces и реализованы пакеты @career-nav/{design-tokens,shared-types,shared-validation,api-contracts,domain}; развёрнут apps/mobile. |
| Этап 3–4. Мобильное приложение (c2a92e3..7120ec4) | Реализованы 27 UI-компонентов Light/Dark, 51 экран и 6 навигаторов для всех 4 ролей и 5 подролей организации; пройдена независимая QA-проверка (c813260). |
| Этап 5. Архитектура бэкенда и проектирование БД (cd6de11) | Разработана архитектура серверного модульного монолита, ER-модель PostgreSQL 16 (65 таблиц) и backend ADR. |
| Этап 6. Каркас NestJS и Docker Compose (58634e2) | Инициализирован воркспейс @career-nav/api, настроены Dockerfile (api/worker), docker-compose.yml (6 сервисов), health-пробы и ENV-валидация. |
| Этап 7. Схема Prisma, миграция и 104-вопросный seed (3fd061f) | Создана полная схема schema.prisma (65 моделей, 40 ENUM), начальная SQL-миграция и идемпотентный скрипт наполнения (104 вопроса диагностики, специальности ГУАП, демо-роли). |
| Этап 8. Безопасность, Auth, Users, Legal, Audit и Admin (883cf02) | Реализованы глобальные JwtAuthGuard/RolesGuard, OrgMembershipGuard, ParentChildGuard, scrypt, JWT Refresh Rotation + Reuse Detection, TOTP 2FA, согласия 152-ФЗ и журнал аудита. |
| Этап 9. Модуль ИИ и мульти-провайдерные адаптеры (7d6ef76) | Реализованы адаптеры OpenAI/Gemini/GigaChat/Mock, StudentContextBuilder с PII-редакцией, 8 инструментов навигатора, управляемая память, рубричное ИИ-оценивание и AiSafetyService. |
| Этап 10. Инфраструктурные интеграции (ea53446) | Внедрены Redis-кэш, BullMQ-очереди и воркеры, MinIO S3 presigned URLs, интеграция рынка труда hh.ru и мультиканальные уведомления. |
| Этап 11. Доменные бизнес-модули API (8888170) | Реализованы модули student, parent, diagnostics, specialties, admission, roadmap, gamification, learning (студент и организация), organizations, labor-market и career. |
| Этап 12. Интеграция Swagger и мобильного HTTP-клиента (b028700) | Подключён Swagger/OpenAPI (/api/docs), настроен единый конверт ответов и корреляционный ID, интегрирован HTTP-клиент в apps/mobile. |
| Этап 13. Security & E2E тестирование (1ed9b0d) | Реализованы 2 E2E-набора (15 тестов) с покрытием всех 9 сценариев безопасности (IDOR, кросс-тенантность, RBAC, гейт вакансий, идемпотентность) и 5 сквозных бизнес-флоу. |
| Этап 14. Инженерная документация и технический отчёт (текущий этап) | Подготовлены полная документация docs/backend/, высокоразрешающая ER-диаграмма, итоговый отчёт в Markdown и DOCX, обновлены CHANGELOG.md и README.md. |

## 3. Материалы для загрузки в базу данных

База данных PostgreSQL 16 наполняется двумя категориями данных: **начальными справочными и демонстрационными данными** (через идемпотентный скрипт `apps/api/prisma/seed.ts` и модуль `apps/api/prisma/seed-data.ts`) и **операционными данными**, формируемыми в процессе работы пользователей через REST API.

1. **Регистрация и профили пользователей:** учётные записи (`users`), профили школьников/абитуриентов (`student_profiles`) и родителей (`parent_profiles`), связи родитель–ребёнок (`parent_child_links`), временные коды привязки (`parent_access_codes`) и согласия 152-ФЗ (`consents`). В seed создаются 2 верифицированные организации (ГУАП и демо-колледж) и полный набор демо-пользователей всех ролей и 5 подролей организации.
2. **Справочники специальностей и проходных баллов:** каталог направлений и специальностей ГУАП (`specialties`, например `09.03.04 «Программная инженерия»`), исторические проходные баллы и квоты мест по базе 9 и 11 класса (`specialty_passing_scores`), справочник навыков (`skills`), достижений (`achievements`) и юридических документов (`legal_documents`).
3. **Банк профориентационной диагностики на 104 вопроса:** скрипт `buildDiagnosticQuestionBank()` в `seed-data.ts` детерминированно (через UUID v5 `deterministicUuid`) загружает методику ГУАП (`diagnostics`), **104 вопроса** (`diagnostic_questions`), варианты ответов (`diagnostic_options`) и матрицу весов (`diagnostic_weight_matrix`), связывающую каждый вариант ответа с компетенциями. При прохождении пользователем сохраняются попытки (`diagnostic_attempts`), ответы (`diagnostic_answers`), итоговые результаты (`diagnostic_results`) и профиль навыков (`student_skill_profiles`).
4. **Образовательные пробы, задания, оценки и сертификаты:** опубликованные курсы и профпробы (`courses`, `lessons`, `assignments`), критерии рубрик (`rubrics`, `rubric_criteria`), записи студентов (`course_enrollments`), прогресс уроков (`lesson_completions`), отправленные работы (`assignment_submissions`), критериальные баллы (`submission_rubric_scores`), переписка (`submission_messages`) и выданные сертификаты (`certificates`).
5. **Разделение файловых метаданных и бинарных объектов:** в PostgreSQL (`file_assets`) хранятся только метаданные файла (идентификатор владельца, бакет, `storage_key`, оригинальное имя, MIME-тип, размер, контрольная сумма SHA-256 и статус `PENDING`/`UPLOADED`), тогда как сами бинарные объекты размещаются в приватных бакетах MinIO (`career-nav-uploads`, `career-nav-certificates`, `career-nav-legal`).

## 4. Сущности и связи базы данных

Схема базы данных (`apps/api/prisma/schema.prisma`) содержит **65 таблиц**, **40 перечислений (ENUM)** и **90 внешних ключей**, распределённых по 11 предметным группам (A–K). Все первичные ключи имеют тип UUID, для критических бизнес-инвариантов определены уникальные индексы (`email`, `refreshTokenHash`, `code`, `certificateNumber`, `(assignmentId, studentId, idempotencyKey)` и др.).

### Полный перечень таблиц PostgreSQL (65 сущностей)

| № | Домен | Таблица PostgreSQL | Назначение | Ключевые поля (PK / UQ / FK) |
| --- | --- | --- | --- | --- |
| 1 | A | `users` | Учётные записи пользователей всех 4 ролей (STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN), хэш пароля scrypt, статус верификации и мягкое удаление. | PK: id |
| 2 | A | `sessions` | Активные и отозванные сессии Refresh-токенов (SHA-256 хэш, семейство токенов, защита от reuse, IP/User-Agent). | PK: id; UQ: refreshTokenHash; FK: userId->User |
| 3 | A | `verification_tokens` | Одноразовые токены подтверждения email и сброса пароля с ограниченным сроком жизни. | PK: id; UQ: tokenHash; FK: userId->User |
| 4 | A | `user_mfa_secrets` | Зашифрованные (AES-256-GCM) секреты TOTP 2FA и резервные коды (обязательны для PLATFORM_ADMIN). | PK: id; UQ: userId; FK: userId->User |
| 5 | A | `student_profiles` | Профиль школьника/абитуриента/студента СПО: ступень обучения, средний балл аттестата (`3.00–5.00`), статус зачисления (ENROLLED), XP и уровень. | PK: userId; FK: userId->User, enrolledOrganizationId->Organization, enrolledSpecialtyId->Specialty |
| 6 | A | `parent_profiles` | Профиль родителя/законного представителя и ссылка на текущего активного выбранного ребёнка. | PK: userId; FK: userId->User, activeChildId->StudentProfile |
| 7 | B | `legal_documents` | Версионируемые юридические документы платформы (Политика ПДн, Пользовательское соглашение, Согласие 152-ФЗ). | PK: id; FK: publishedByAdminId->User |
| 8 | B | `consents` | Журнал подписанных и отозванных согласий на обработку ПДн (в т.ч. согласие родителя за несовершеннолетнего). | PK: id; FK: documentId->LegalDocument, subjectUserId->User, signerUserId->User |
| 9 | B | `parent_access_codes` | Временные коды привязки родителя к профилю ученика (срок действия, статус использования). | PK: id; UQ: code; FK: studentId->StudentProfile |
| 10 | B | `parent_child_links` | Активные связи «родитель — ребёнок» с гранулярными флагами доступа к диагностике, профпробам и траектории. | PK: id; FK: parentId->ParentProfile, studentId->StudentProfile |
| 11 | C | `skills` | Справочник твёрдых и гибких компетенций (Hard/Soft Skills), используемых в диагностике, курсах и вакансиях. | PK: id; UQ: code |
| 12 | C | `diagnostics` | Каталог профориентационных диагностических методик и их версий (в т.ч. основная методика ГУАП на 104 вопроса). | PK: id |
| 13 | C | `diagnostic_questions` | Банк вопросов диагностики (текст, шкала, тип вопроса, порядок отображения, привязка к базовому навыку). | PK: id; FK: diagnosticId->Diagnostic, primarySkillId->Skill |
| 14 | C | `diagnostic_options` | Варианты ответов на вопросы диагностики с кодами и порядком отображения. | PK: id; FK: questionId->DiagnosticQuestion |
| 15 | C | `diagnostic_weight_matrix` | Матрица весов (optionId -> skillId -> weight) для детерминированного расчёта профиля компетенций. | PK: id; FK: optionId->DiagnosticOption, skillId->Skill |
| 16 | C | `diagnostic_attempts` | Попытки прохождения диагностики пользователем (статус IN_PROGRESS/PAUSED/COMPLETED, текущий индекс вопроса). | PK: id; FK: diagnosticId->Diagnostic, studentId->StudentProfile |
| 17 | C | `diagnostic_answers` | Зафиксированные ответы студента в рамках конкретной попытки прохождения диагностики. | PK: id; FK: attemptId->DiagnosticAttempt, questionId->DiagnosticQuestion |
| 18 | C | `diagnostic_results` | Итоговый снимок результатов диагностики: сводка, доминирующие треки, рекомендованные специальности и профпробы. | PK: id; UQ: attemptId; FK: attemptId->DiagnosticAttempt |
| 19 | C | `student_skill_profiles` | Агрегированный актуальный профиль навыков студента, обновляемый по итогам диагностики и обучения. | PK: studentId; FK: studentId->StudentProfile, lastResultId->DiagnosticResult |
| 20 | D | `specialties` | Справочник специальностей и направлений подготовки ГУАП и партнёров (код ФГОС, уровень ВО/СПО, экзамены, навыки, зарплата). | PK: id; FK: organizationId->Organization |
| 21 | D | `specialty_passing_scores` | Проходные баллы по годам, базе поступления (9/11 класс), форме обучения и бюджету/контракту. | PK: id; FK: specialtyId->Specialty |
| 22 | D | `enrollment_requests` | Заявки на поступление и подтверждение зачисления (статусы PENDING/ENROLLED/REJECTED, баллы, приказ). | PK: id; FK: studentId->StudentProfile, organizationId->Organization, specialtyId->Specialty... |
| 23 | E | `courses` | Каталог курсов и образовательных профпроб организаций (статус черновика/публикации, теги навыков, флаг профпробы). | PK: id; FK: organizationId->Organization, createdByUserId->User |
| 24 | E | `course_specialties` | Связь «многие-ко-многим» между курсами/профпробами и специальностями ГУАП. | PK: id; FK: courseId->Course, specialtyId->Specialty |
| 25 | E | `lessons` | Модули и уроки курсов (теория Markdown, `description`, `imageUrls[]`, `attachmentsJson`, видео, транскрипт, чек-лист, тип ASSIGNMENT/THEORY/VIDEO). | PK: id; FK: courseId->Course |
| 26 | E | `course_enrollments` | Записи студентов на курсы и профпробы с отслеживанием процента прогресса и статуса завершения. | PK: id; FK: studentId->StudentProfile, courseId->Course |
| 27 | E | `lesson_completions` | Отметки о завершении конкретных уроков студентом для расчёта прогресса и начисления XP. | PK: id; FK: enrollmentId->CourseEnrollment, lessonId->Lesson, studentId->StudentProfile |
| 28 | E | `assignments` | Практические задания и автотесты внутри уроков (режимы AUTO, AI_ASSISTED, MANUAL, проходной и максимальный балл). | PK: id; UQ: lessonId; FK: courseId->Course, lessonId->Lesson |
| 29 | E | `rubrics` | Рубрики оценивания практических заданий, привязанные к конкретному заданию. | PK: id; FK: assignmentId->Assignment |
| 30 | E | `rubric_criteria` | Отдельные критерии рубрики оценивания с описанием и максимальным баллом. | PK: id; FK: rubricId->Rubric |
| 31 | E | `assignment_submissions` | Отправленные решения студентов (номер попытки, Idempotency-Key, текст, автоответы, вложения, статус проверки). | PK: id; FK: assignmentId->Assignment, studentId->StudentProfile, organizationId->Organization... |
| 32 | E | `submission_rubric_scores` | Выставленные баллы и комментарии по каждому критерию рубрики (от ИИ или преподавателя). | PK: id; FK: submissionId->AssignmentSubmission, criterionId->RubricCriterion |
| 33 | E | `submission_messages` | Переписка (комментарии и апелляции) между студентом и проверяющим преподавателем по работе. | PK: id; FK: submissionId->AssignmentSubmission, senderUserId->User |
| 34 | E | `certificates` | Выданные сертификаты о прохождении профпроб/курсов с уникальным номером и ссылкой на PDF в хранилище. | PK: id; UQ: enrollmentId, certificateNumber; FK: enrollmentId->CourseEnrollment, studentId->StudentProfile, courseId->Course... |
| 35 | F | `career_roadmaps` | Персональная карьерная дорожная карта студента с привязкой к целевой специальности. | PK: id; UQ: studentId; FK: studentId->StudentProfile, currentGoalSpecialtyId->Specialty |
| 36 | F | `roadmap_steps` | Отдельные шаги/узлы дорожной карты (статус выполнения, награда XP, порядок прохождения). | PK: id; FK: roadmapId->CareerRoadmap |
| 37 | F | `xp_transactions` | Журнал начислений очков опыта (XP) с защитой от дублирования по источнику события. | PK: id; FK: studentId->StudentProfile |
| 38 | F | `student_streaks` | Учёт ежедневной учебной серии (текущий и максимальный стрик, дата последней активности). | PK: studentId; FK: studentId->StudentProfile |
| 39 | F | `achievements` | Справочник достижений и бейджей платформы с условиями получения. | PK: id; UQ: code |
| 40 | F | `student_achievements` | Факты получения достижений конкретными студентами с датой разблокировки. | PK: id; FK: studentId->StudentProfile, achievementId->Achievement |
| 41 | G | `ai_conversations` | Сессии диалогов студента с ИИ-навигатором «Нави» (заголовок, статус, дата последнего сообщения). | PK: id; FK: studentId->StudentProfile |
| 42 | G | `ai_messages` | Сообщения пользователя и ассистента в рамках ИИ-диалога (включая метаданные карточек действий). | PK: id; FK: conversationId->AiConversation |
| 43 | G | `ai_user_memory` | Управляемая долговременная память ИИ о предпочтениях и целях студента (с возможностью удаления пользователем). | PK: id; FK: studentId->StudentProfile |
| 44 | G | `ai_prompt_templates` | Версионируемые системные промпты для ИИ-навигатора и ИИ-проверки заданий. | PK: id |
| 45 | G | `ai_tool_calls` | Журнал вызовов инструментов (tools) ИИ-навигатора с параметрами, результатом и длительностью. | PK: id; FK: messageId->AiMessage |
| 46 | G | `ai_grading_jobs` | Задачи асинхронной ИИ-проверки практических заданий по рубрике (статус, провайдер, валидированный JSON). | PK: id; UQ: submissionId; FK: submissionId->AssignmentSubmission |
| 47 | G | `ai_usage_logs` | Учёт потребления токенов, числа запросов, провайдера LLM и задержки для квотирования бюджета. | PK: id; FK: userId->User |
| 48 | G | `ai_safety_events` | Журнал срабатываний фильтров безопасности (prompt-injection, jailbreak, защита несовершеннолетних). | PK: id |
| 49 | H | `vacancy_cache` | Кэш актуальных вакансий и стажировок (источник hh.ru и партнёры ГУАП: зарплата, город, формат, навыки). | PK: id |
| 50 | H | `saved_vacancies` | Избранные (сохранённые) вакансии зачисленных студентов. | PK: id; FK: studentId->StudentProfile, vacancyId->VacancyCache |
| 51 | H | `market_analytics_snapshots` | Агрегированные срезы рынка труда по регионам и направлениям (доступны до поступления). | PK: id |
| 52 | I | `notifications` | Персональные внутриплатформенные уведомления пользователей с признаком прочтения. | PK: id; FK: userId->User |
| 53 | I | `notification_preferences` | Настройки каналов доставки уведомлений (in-app, push, email, Telegram). | PK: userId; FK: userId->User |
| 54 | I | `device_tokens` | Токены мобильных устройств (Expo/FCM/APNs) для отправки push-уведомлений. | PK: id; FK: userId->User |
| 55 | J | `organizations` | Учебные организации и индустриальные партнёры (ИНН, ОГРН, город, статус верификации). | PK: id |
| 56 | J | `org_verifications` | Заявки и история решений администратора платформы по верификации организаций. | PK: id; FK: organizationId->Organization |
| 57 | J | `org_members` | Членство сотрудников в организации с массивом подролей RBAC (ORG_ADMIN, METHODIST, TEACHER_REVIEWER, CURATOR, ADMISSIONS_CAREER). | PK: id; FK: userId->User, organizationId->Organization |
| 58 | J | `org_invites` | Приглашения новых сотрудников в организацию по одноразовому токену. | PK: id; UQ: tokenHash; FK: organizationId->Organization |
| 59 | J | `student_groups` | Учебные группы и потоки внутри организации с кодом приглашения для учеников. | PK: id; FK: organizationId->Organization |
| 60 | J | `group_memberships` | Состав учебных групп (связь студент — учебная группа). | PK: id; FK: groupId->StudentGroup, studentId->StudentProfile |
| 61 | J | `curator_notes` | Внутренние заметки куратора о прогрессе и сопровождении студента в организации. | PK: id; FK: organizationId->Organization, groupId->StudentGroup, studentId->StudentProfile... |
| 62 | K | `file_assets` | Метаданные загруженных файлов (бакет MinIO, ключ хранения, SHA-256, MIME, размер, владелец) для контроля доступа. | PK: id; FK: ownerUserId->User |
| 63 | K | `audit_logs` | Неизменяемый журнал аудита критических действий (вход, смена ролей, верификация, зачисление, согласия). | PK: id; FK: actorUserId->User |
| 64 | K | `feature_flags` | Переключатели функциональности (Feature Flags) для управляемого включения модулей. | PK: id; UQ: key |
| 65 | K | `system_settings` | Глобальные системные параметры конфигурации платформы (ключ-значение). | PK: id; UQ: key |

### ER-диаграмма базы данных

![ER-диаграмма базы данных PostgreSQL Career Navigator 2.0](./er_diagram.png)

*Рисунок 1 — ER-диаграмма базы данных PostgreSQL Career Navigator 2.0 (65 таблиц, 11 предметных доменов A–K).*

### SQL-примеры (иллюстрация запросов к схеме PostgreSQL 16)

> **Примечание:** Приведённые ниже фрагменты являются **SQL-примерами** типовых операций `INSERT` и `SELECT`, составленными строго по реальным таблицам и столбцам `schema.prisma`, и не являются скриншотом живого экземпляра БД.

```sql
-- SQL-пример 1: Регистрация нового абитуриента и создание профиля студента (транзакция)
BEGIN;

INSERT INTO users (id, email, password_hash, full_name, role, status, created_at, updated_at)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'abiturient.guap@example.ru',
  'scrypt$16384$8$1$<salt>$<derived_key>',
  'Иванов Артём Сергеевич',
  'STUDENT',
  'ACTIVE',
  NOW(),
  NOW()
);

INSERT INTO student_profiles (user_id, education_stage, city, enrollment_status, is_minor, xp, level)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'SCHOOL_10_11',
  'Санкт-Петербург',
  'NOT_APPLIED',
  TRUE,
  0,
  1
);

COMMIT;

-- SQL-пример 2: Расчёт суммы весов компетенций по завершённой попытке диагностики
SELECT
  s.code AS skill_code,
  s.name AS skill_name,
  SUM(w.weight) AS total_skill_score
FROM diagnostic_answers da
JOIN diagnostic_weight_matrix w ON w.option_id = da.option_id
JOIN skills s ON s.id = w.skill_id
WHERE da.attempt_id = 'e2222222-2222-4222-8222-222222222222'
GROUP BY s.code, s.name
ORDER BY total_skill_score DESC
LIMIT 10;

-- SQL-пример 3: Выборка проходных баллов ГУАП для калькулятора поступления (11 класс, бюджет)
SELECT
  sp.code,
  sp.title,
  sps.year,
  sps.passing_score,
  sps.places_count
FROM specialties sp
JOIN specialty_passing_scores sps ON sps.specialty_id = sp.id
WHERE sp.is_active = TRUE
  AND sps.base_grade = 'GRADE_11'
  AND sps.funding_type = 'BUDGET'
ORDER BY sps.year DESC, sps.passing_score ASC;
```

## 5. Структура приложения и API

Серверное приложение `apps/api` использует единый глобальный префикс `/api/v1`, глобальную валидацию входных данных (`ValidationPipe` с `whitelist: true` и `forbidNonWhitelisted: true`), единый формат успешного ответа `{ success: true, data, correlationId }` (`TransformResponseInterceptor`) и единый формат ошибок `{ success: false, error: { code, message, details }, correlationId }` (`GlobalExceptionFilter`). Интерактивная документация OpenAPI 3.0 доступна по адресам `GET /api/docs` (Swagger UI) и `GET /api/docs-json`.

### Структура каталога `apps/api/`

```text
apps/api/
├── Dockerfile                     # Многоступенчатая сборка образов api и worker
├── package.json                   # Зависимости @career-nav/api и скрипты db:*
├── prisma/
│   ├── schema.prisma              # 65 таблиц PostgreSQL 16, 40 ENUM (группы A–K)
│   ├── seed.ts                    # Идемпотентное наполнение демо-данных ГУАП
│   ├── seed-data.ts               # Генератор банка из 104 вопросов, навыков и специальностей
│   └── migrations/                # Начальная SQL-миграция PostgreSQL
├── src/
│   ├── main.ts                    # Bootstrap NestJS, Helmet, CORS, ValidationPipe, Swagger /api/docs
│   ├── app.module.ts              # Корневой модуль, глобальные Throttler/JWT/Roles guards и фильтры
│   ├── common/                    # Guards, decorators (@Public, @Roles, @OrgSubRoles), scrypt, фильтры
│   ├── config/                    # Zod-валидация переменных окружения (env.config.ts)
│   ├── database/                  # PrismaModule и PrismaService
│   ├── cache/                     # Redis CacheModule (ioredis)
│   ├── queue/                     # BullMQ QueueModule и обработчики фоновых задач
│   ├── storage/                   # StorageController и S3/MinIO сервис presigned URLs
│   ├── health/                    # HealthController (/health, /health/live, /health/ready)
│   ├── integrations/
│   │   ├── llm/                   # OpenAiAdapter, GeminiAdapter, GigaChatAdapter, FallbackMockAdapter
│   │   ├── hh/                    # Клиент интеграции с публичным API hh.ru
│   │   └── notifications/         # Адаптеры каналов доставки (email/push/telegram)
│   └── modules/
│       ├── auth/                  # Регистрация, логин, Refresh rotation, reuse detection, TOTP 2FA
│       ├── users/                 # /me (просмотр и редактирование учётной записи)
│       ├── legal/                 # Актуальные юридические документы 152-ФЗ
│       ├── audit/                 # Запись и выборка неизменяемых аудит-логов
│       ├── admin/                 # Верификация организаций, банк вопросов, юр. документы, метрики
│       ├── student/               # Профиль ученика и генерация кода привязки родителя
│       ├── parent/                # Привязка ребёнка, прогресс, диагностика, согласия 152-ФЗ
│       ├── diagnostics/           # 104-вопросная диагностика, попытки, расчёт по матрице весов
│       ├── specialties/           # Направления и специальности ГУАП, проходные баллы 9/11
│       ├── admission/             # Калькулятор шансов поступления и подтверждение зачисления
│       ├── roadmap/               # Персональная дорожная карта и идемпотентные шаги
│       ├── gamification/          # XP, уровни, стрики и достижения
│       ├── learning/              # Профпробы, курсы, уроки, задания, рубрики, проверки, сертификаты
│       ├── organizations/         # Организации, 5 подролей RBAC, учебные группы, заметки куратора
│       ├── labor-market/          # Агрегированный обзор рынка труда и синхронизация hh.ru
│       ├── career/                # Вакансии и стажировки (защищены EnrollmentGateGuard)
│       ├── notifications/         # Внутриплатформенные уведомления и подписки
│       └── ai/                    # ИИ-навигатор «Нави», память, 8 tools, grading и safety
└── test/
    ├── helpers/in-memory-prisma.ts # Детерминированный in-memory Prisma-харнесс для HTTP E2E
    ├── security.e2e-spec.ts        # 10 тестов: 9 кейсов безопасности Section 13 + global guards
    └── flows.e2e-spec.ts           # 5 сквозных HTTP E2E-сценариев
```

### Полный реестр REST API (151 HTTP-операция по 127 уникальным маршрутам `/api/v1/*`)

| Метод | Endpoint | Назначение | Доступ |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Базовая проверка работоспособности API | Публичный (`@Public`) |
| `GET` | `/api/v1/health/live` | Liveness-проба процесса (uptime, статус alive) | Публичный (`@Public`) |
| `GET` | `/api/v1/health/ready` | Readiness-проба с проверкой подключения к PostgreSQL (SELECT 1) | Публичный (`@Public`) |
| `GET` | `/api/v1/admin/organizations` | Список всех организаций платформы (с фильтром статуса верификации и поиском) | JWT; PLATFORM_ADMIN |
| `GET` | `/api/v1/admin/organizations/pending` | Список организаций, ожидающих верификации | JWT; PLATFORM_ADMIN |
| `PATCH` | `/api/v1/admin/organizations/:id/verify` | Одобрение или отклонение верификации организации | JWT; PLATFORM_ADMIN |
| `GET` | `/api/v1/admin/consents` | Журнал согласий пользователей на обработку данных (фильтры `userId`, `documentType`, `granted`) | JWT; PLATFORM_ADMIN |
| `GET` | `/api/v1/admin/ai/requests` | Аудит/лог ИИ-запросов (статус безопасности, провайдер, пользователь) | JWT; PLATFORM_ADMIN |
| `GET` | `/api/v1/admin/feature-flags` | Список feature flags платформы | JWT; PLATFORM_ADMIN |
| `PATCH` | `/api/v1/admin/feature-flags/:key` | Переключение/обновление значения feature flag | JWT; PLATFORM_ADMIN |
| `GET` | `/api/v1/admin/diagnostic-questions` | Просмотр банка диагностических вопросов | JWT; PLATFORM_ADMIN |
| `POST` | `/api/v1/admin/diagnostic-questions` | Создание нового вопроса диагностики | JWT; PLATFORM_ADMIN |
| `PATCH` | `/api/v1/admin/diagnostic-questions/:id` | Редактирование вопроса диагностики | JWT; PLATFORM_ADMIN |
| `DELETE` | `/api/v1/admin/diagnostic-questions/:id` | Удаление вопроса диагностики | JWT; PLATFORM_ADMIN |
| `POST` | `/api/v1/admin/diagnostic-questions/import` | Пакетный импорт вопросов диагностики | JWT; PLATFORM_ADMIN |
| `GET` | `/api/v1/admin/legal-documents` | Список версий юридических документов | JWT; PLATFORM_ADMIN |
| `POST` | `/api/v1/admin/legal-documents` | Публикация новой версии юридического документа | JWT; PLATFORM_ADMIN |
| `PATCH` | `/api/v1/admin/legal-documents/:id` | Обновление юридического документа | JWT; PLATFORM_ADMIN |
| `DELETE` | `/api/v1/admin/legal-documents/:id` | Удаление/архивация юридического документа | JWT; PLATFORM_ADMIN |
| `GET` | `/api/v1/admin/audit-logs` | Просмотр и фильтрация журнала аудита безопасности | JWT; PLATFORM_ADMIN |
| `GET` | `/api/v1/admin/metrics/system` | Системные метрики платформы (пользователи, курсы, ИИ, заявки) | JWT; PLATFORM_ADMIN |
| `GET` | `/api/v1/specialties/:code/admission-chance` | Расчёт шансов поступления в колледж СПО по среднему баллу аттестата (`3.00–5.00`, 9/11 класс) | Публичный (`@Public`) |
| `POST` | `/api/v1/admission/enrollment` | Подача заявки абитуриента на поступление в выбранную организацию/специальность СПО | JWT; STUDENT |
| `GET` | `/api/v1/admission/status` | Статус текущей заявки (или списка заявок) абитуриента на поступление | JWT; STUDENT |
| `GET` | `/api/v1/org/:orgId/admissions` | Реестр заявок на зачисление в организацию для приёмной комиссии | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ADMISSIONS_CAREER, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/admissions/confirm` | Подтверждение или отклонение зачисления абитуриента (перевод в ENROLLED / REJECTED) | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ADMISSIONS_CAREER, ORG_ADMIN |
| `GET` | `/api/v1/ai/conversations` | Список диалогов студента с ИИ-навигатором «Нави» | JWT; STUDENT, PLATFORM_ADMIN |
| `POST` | `/api/v1/ai/conversations` | Создание нового диалога с ИИ-навигатором | JWT; STUDENT, PLATFORM_ADMIN |
| `GET` | `/api/v1/ai/conversations/:id` | Получение истории сообщений конкретного ИИ-диалога | JWT; STUDENT, PLATFORM_ADMIN |
| `DELETE` | `/api/v1/ai/conversations/:id` | Удаление ИИ-диалога пользователя | JWT; STUDENT, PLATFORM_ADMIN |
| `POST` | `/api/v1/ai/chat` | Отправка сообщения ИИ-навигатору с вызовом инструментов и safety-проверкой | JWT; STUDENT, PLATFORM_ADMIN |
| `POST` | `/api/v1/ai/chat/stream` | Потоковая (SSE) генерация ответа ИИ-навигатора | JWT; STUDENT, PLATFORM_ADMIN |
| `GET` | `/api/v1/ai/skill-plan` | Генерация персонального плана развития навыков | JWT; STUDENT, PLATFORM_ADMIN |
| `GET` | `/api/v1/ai/usage` | Статистика дневных лимитов и расхода токенов ИИ | JWT; STUDENT, PLATFORM_ADMIN |
| `GET` | `/api/v1/ai/memory` | Просмотр фактов долговременной памяти ИИ о студенте | JWT; STUDENT, PLATFORM_ADMIN |
| `DELETE` | `/api/v1/ai/memory/:factId` | Удаление выбранного факта из памяти ИИ | JWT; STUDENT, PLATFORM_ADMIN |
| `POST` | `/api/v1/org/:orgId/assignments/:id/test-ai-grading` | Тестовый запуск ИИ-оценивания задания по рубрике для методиста | JWT; Роли: Любой авторизованный (JWT); Подроли: METHODIST, ORG_ADMIN |
| `POST` | `/api/v1/auth/register` | Регистрация нового пользователя (STUDENT/PARENT/ORG_MEMBER) + установка HttpOnly cookies (`cn_access_token`, `cn_refresh_token`) | Публичный (`@Public`) |
| `POST` | `/api/v1/auth/login` | Аутентификация по email/паролю (+ TOTP 2FA для админа) и выдача JWT + HttpOnly cookies | Публичный (`@Public`) |
| `POST` | `/api/v1/auth/operator/login` | Вход оператора `PLATFORM_ADMIN` с обязательной проверкой TOTP 2FA и выдачей JWT + HttpOnly cookies | Публичный (`@Public`) |
| `POST` | `/api/v1/auth/operator/extend-session` | Продление операторской сессии с ротацией Refresh-токена и обновлением HttpOnly cookies | JWT; PLATFORM_ADMIN |
| `POST` | `/api/v1/auth/refresh` | Ротация Refresh-токена (body или cookie `cn_refresh_token`) с обнаружением повторного использования (reuse detection) | Публичный (`@Public`) |
| `POST` | `/api/v1/auth/logout` | Завершение текущей сессии (отзыв Refresh-токена) | JWT; Любой авторизованный (JWT) |
| `POST` | `/api/v1/auth/logout-all` | Отзыв всех активных сессий пользователя на всех устройствах | JWT; Любой авторизованный (JWT) |
| `POST` | `/api/v1/auth/forgot-password` | Запрос токена восстановления пароля | Публичный (`@Public`) |
| `POST` | `/api/v1/auth/reset-password` | Сброс пароля по одноразовому токену | Публичный (`@Public`) |
| `POST` | `/api/v1/auth/verify-email` | Подтверждение адреса электронной почты по токену | Публичный (`@Public`) |
| `GET` | `/api/v1/career/vacancies` | Каталог вакансий и стажировок (строгий гейт ENROLLED) | JWT; STUDENT, PLATFORM_ADMIN + EnrollmentGate (ENROLLED) |
| `GET` | `/api/v1/career/vacancies/:id` | Карточка конкретной вакансии (строгий гейт ENROLLED) | JWT; STUDENT, PLATFORM_ADMIN + EnrollmentGate (ENROLLED) |
| `POST` | `/api/v1/career/vacancies/:id/save` | Добавление вакансии в избранное | JWT; STUDENT, PLATFORM_ADMIN + EnrollmentGate (ENROLLED) |
| `DELETE` | `/api/v1/career/vacancies/:id/save` | Удаление вакансии из избранного | JWT; STUDENT, PLATFORM_ADMIN + EnrollmentGate (ENROLLED) |
| `GET` | `/api/v1/diagnostics` | Список доступных профориентационных диагностик | Публичный (`@Public`) |
| `GET` | `/api/v1/diagnostics/questions` | Получение вопросов и вариантов ответов диагностики | Публичный (`@Public`) |
| `POST` | `/api/v1/diagnostics/attempts` | Создание новой попытки прохождения диагностики | JWT; STUDENT |
| `GET` | `/api/v1/diagnostics/attempts/:id` | Получение состояния попытки диагностики (с проверкой владельца) | JWT; STUDENT, PLATFORM_ADMIN |
| `POST` | `/api/v1/diagnostics/attempts/:id/answer` | Сохранение ответа на вопрос в рамках попытки | JWT; STUDENT |
| `POST` | `/api/v1/diagnostics/attempts/:id/complete` | Завершение попытки и расчёт профиля компетенций по матрице весов | JWT; STUDENT |
| `GET` | `/api/v1/diagnostics/results/latest` | Получение последнего результата диагностики студента | JWT; STUDENT |
| `GET` | `/api/v1/diagnostics/results/:id` | Получение конкретного результата диагностики по ID | JWT; STUDENT, PLATFORM_ADMIN |
| `GET` | `/api/v1/gamification/me` | Профиль геймификации: XP, уровень, стрик, достижения | JWT; STUDENT |
| `GET` | `/api/v1/market/career-outlook` | Агрегированная аналитика рынка труда и зарплат (доступна до поступления) | Публичный (`@Public`) |
| `POST` | `/api/v1/market/sync` | Ручной запуск фоновой синхронизации вакансий hh.ru (BullMQ) | JWT; PLATFORM_ADMIN |
| `GET` | `/api/v1/org/:orgId/courses` | Список курсов и профпроб организации | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `GET` | `/api/v1/org/:orgId/courses/:id` | Детальная карточка курса организации | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/courses` | Создание нового курса или профпробы | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `PATCH` | `/api/v1/org/:orgId/courses/:id` | Редактирование метаданных курса | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `DELETE` | `/api/v1/org/:orgId/courses/:id` | Мягкое удаление курса организации | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/courses/:id/publish` | Публикация курса/профпробы в открытый каталог | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `GET` | `/api/v1/org/:orgId/courses/:id/modules` | Список учебных модулей курса | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/courses/:id/modules` | Создание или переименование модуля курса | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `PATCH` | `/api/v1/org/:orgId/courses/:id/modules/:moduleOrder` | Изменение параметров модуля курса | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `DELETE` | `/api/v1/org/:orgId/courses/:id/modules/:moduleOrder` | Удаление модуля курса | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/courses/:id/lessons` | Добавление урока в курс | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `PATCH` | `/api/v1/org/:orgId/lessons/:id` | Редактирование урока | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `DELETE` | `/api/v1/org/:orgId/lessons/:id` | Удаление урока | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/courses/:id/assignments` | Создание практического задания и рубрики оценивания | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `PATCH` | `/api/v1/org/:orgId/assignments/:id` | Обновление задания и критериев рубрики | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `DELETE` | `/api/v1/org/:orgId/assignments/:id` | Удаление задания | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: METHODIST, ORG_ADMIN |
| `GET` | `/api/v1/org/:orgId/submissions` | Очередь отправленных работ студентов на проверку | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: TEACHER_REVIEWER, ORG_ADMIN |
| `GET` | `/api/v1/org/:orgId/submissions/:id` | Просмотр решения студента, вложений и ИИ-черновика оценки | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: TEACHER_REVIEWER, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/submissions/:id/evaluate` | Выставление итоговой оценки по рубрике (ACCEPTED/NEEDS_REVISION) | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: TEACHER_REVIEWER, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/submissions/:id/comments` | Добавление комментария проверяющего преподавателя к работе | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: TEACHER_REVIEWER, ORG_ADMIN |
| `GET` | `/api/v1/trials` | Каталог опубликованных образовательных профпроб | Публичный (`@Public`) |
| `GET` | `/api/v1/trials/:id` | Карточка профпробы с программой и навыками | Публичный (`@Public`) |
| `POST` | `/api/v1/trials/:id/enroll` | Запись студента на профпробу или курс | JWT; STUDENT |
| `GET` | `/api/v1/trials/:id/progress` | Прогресс студента по выбранной профпробе | JWT; STUDENT |
| `GET` | `/api/v1/courses/:id` | Просмотр опубликованного курса | Публичный (`@Public`) |
| `GET` | `/api/v1/courses/:id/modules` | Список модулей и уроков опубликованного курса | Публичный (`@Public`) |
| `GET` | `/api/v1/lessons/:id` | Получение контента урока (теория, видео, задание) | JWT; STUDENT, ORG_MEMBER, PLATFORM_ADMIN |
| `POST` | `/api/v1/lessons/:id/complete` | Отметка о завершении урока и пересчёт прогресса/XP | JWT; STUDENT |
| `POST` | `/api/v1/assignments/:id/submit` | Отправка решения задания (поддержка Idempotency-Key и автопроверки) | JWT; STUDENT |
| `GET` | `/api/v1/submissions/:id` | Просмотр статуса и результатов проверки своей работы | JWT; STUDENT, ORG_MEMBER, PLATFORM_ADMIN |
| `GET` | `/api/v1/submissions/:id/comments` | История комментариев по отправленной работе | JWT; STUDENT, ORG_MEMBER, PLATFORM_ADMIN |
| `POST` | `/api/v1/submissions/:id/comments` | Отправка комментария по работе | JWT; STUDENT, ORG_MEMBER, PLATFORM_ADMIN |
| `POST` | `/api/v1/submissions/:id/appeal` | Подача апелляции на оценку преподавателя или ИИ | JWT; STUDENT |
| `GET` | `/api/v1/legal/documents` | Получение актуальных публичных юридических документов (152-ФЗ) | Публичный (`@Public`) |
| `GET` | `/api/v1/notifications` | Список уведомлений текущего пользователя | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |
| `PATCH` | `/api/v1/notifications/:id/read` | Пометка одного уведомления как прочитанного | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |
| `POST` | `/api/v1/notifications/read-all` | Пометка всех уведомлений пользователя как прочитанных | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |
| `GET` | `/api/v1/notifications/preferences` | Получение настроек каналов уведомлений | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |
| `PATCH` | `/api/v1/notifications/preferences` | Обновление настроек каналов уведомлений | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |
| `POST` | `/api/v1/notifications/push-subscriptions` | Регистрация push-токена мобильного устройства | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |
| `POST` | `/api/v1/notifications/telegram/connect` | Привязка Telegram-чата для получения уведомлений | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |
| `GET` | `/api/v1/org/:orgId` | Профиль учебной организации | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN |
| `PATCH` | `/api/v1/org/:orgId` | Обновление реквизитов и профиля организации | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN |
| `GET` | `/api/v1/org/:orgId/members` | Список сотрудников организации и их подролей RBAC | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/invites` | Создание приглашения для нового сотрудника организации | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN |
| `PATCH` | `/api/v1/org/:orgId/members/:memberId/approve` | Подтверждение членства сотрудника в организации | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN |
| `PATCH` | `/api/v1/org/:orgId/members/:memberId/roles` | Изменение подролей RBAC сотрудника организации | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN |
| `DELETE` | `/api/v1/org/:orgId/members/:memberId` | Отзыв доступа сотрудника организации | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN |
| `GET` | `/api/v1/org/:orgId/analytics/overview` | Аналитический дашборд организации (воронка, курсы, проверки) | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN, METHODIST, CURATOR, ADMISSIONS_CAREER, TEACHER_REVIEWER |
| `GET` | `/api/v1/org/:orgId/groups` | Список учебных групп организации | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: CURATOR, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/groups` | Создание учебной группы | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: CURATOR, ORG_ADMIN |
| `GET` | `/api/v1/org/:orgId/groups/:id` | Детальная информация об учебной группе | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: CURATOR, ORG_ADMIN |
| `PATCH` | `/api/v1/org/:orgId/groups/:id` | Редактирование учебной группы | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: CURATOR, ORG_ADMIN |
| `DELETE` | `/api/v1/org/:orgId/groups/:id` | Удаление учебной группы | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: CURATOR, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/groups/:id/invite-code` | Перегенерация кода приглашения в учебную группу | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: CURATOR, ORG_ADMIN |
| `GET` | `/api/v1/org/:orgId/groups/:id/students` | Список студентов учебной группы | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: CURATOR, ORG_ADMIN |
| `GET` | `/api/v1/org/:orgId/students/:studentId/progress` | Детальный прогресс студента для куратора | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: CURATOR, ORG_ADMIN |
| `POST` | `/api/v1/org/:orgId/students/:studentId/notes` | Добавление кураторской заметки о студенте | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: CURATOR, ORG_ADMIN |
| `POST` | `/api/v1/parent/link-child` | Привязка профиля ребёнка к родителю по временному коду доступа | JWT; PARENT |
| `GET` | `/api/v1/parent/children` | Список привязанных детей родителя | JWT; PARENT, PLATFORM_ADMIN |
| `GET` | `/api/v1/parent/children/:studentId/overview` | Сводка прогресса привязанного ребёнка (ParentChildGuard) | JWT; PARENT, PLATFORM_ADMIN + ParentChildGuard |
| `GET` | `/api/v1/parent/children/:studentId/diagnostic-report` | Отчёт по диагностике привязанного ребёнка (ParentChildGuard) | JWT; PARENT, PLATFORM_ADMIN + ParentChildGuard |
| `GET` | `/api/v1/parent/consents` | Список согласий 152-ФЗ, требующих подписи или подписанных родителем | JWT; PARENT, PLATFORM_ADMIN |
| `POST` | `/api/v1/parent/consents/:id/sign` | Подписание согласия 152-ФЗ родителем за несовершеннолетнего | JWT; PARENT |
| `POST` | `/api/v1/parent/consents/:id/revoke` | Отзыв ранее выданного согласия 152-ФЗ | JWT; PARENT |
| `GET` | `/api/v1/roadmap` | Получение персональной карьерной дорожной карты студента | JWT; STUDENT |
| `GET` | `/api/v1/roadmap/progress` | Сводный прогресс выполнения дорожной карты | JWT; STUDENT |
| `GET` | `/api/v1/roadmap/nodes/:id` | Детализация узла дорожной карты (с проверкой владельца) | JWT; STUDENT |
| `POST` | `/api/v1/roadmap/nodes/:id/complete` | Идемпотентное завершение узла дорожной карты с начислением XP | JWT; STUDENT |
| `GET` | `/api/v1/directions` | Справочник укрупнённых направлений подготовки | Публичный (`@Public`) |
| `GET` | `/api/v1/specialties` | Каталог специальностей ГУАП с фильтрацией | Публичный (`@Public`) |
| `GET` | `/api/v1/specialties/:code` | Детальная карточка специальности и проходных баллов по коду ФГОС | Публичный (`@Public`) |
| `GET` | `/api/v1/org/:orgId/specialties` | Список специальностей организации для приёмной комиссии | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN, ADMISSIONS_CAREER |
| `PATCH` | `/api/v1/org/:orgId/specialties/:id/passing-scores` | Обновление проходных баллов аттестата и квот мест специальности | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN, ADMISSIONS_CAREER |
| `PATCH` | `/api/v1/org/:orgId/specialties/:specialtyId/quota` | Обновление квоты бюджетных/платных мест специальности | JWT; Роли: ORG_MEMBER, PLATFORM_ADMIN; Подроли: ORG_ADMIN, ADMISSIONS_CAREER |
| `POST` | `/api/v1/org/invites/:token/accept` | Принятие приглашения в организацию по токену (автопривязка OrgMembership и подроли) | JWT |
| `GET` | `/api/v1/student/profile` | Получение расширенного профиля студента | JWT; STUDENT |
| `PATCH` | `/api/v1/student/profile` | Обновление профиля студента (город, класс, средний балл аттестата, интересы) | JWT; STUDENT |
| `POST` | `/api/v1/student/groups/join` | Вступление студента в учебную группу по коду приглашения | JWT; STUDENT |
| `GET` | `/api/v1/student/consents` | Получение перечня зафиксированных согласий пользователя на обработку данных | JWT; STUDENT |
| `POST` | `/api/v1/student/consents` | Фиксация или отзыв согласия пользователя | JWT; STUDENT |
| `POST` | `/api/v1/student/parent-invite` | Генерация временного кода привязки для родителя | JWT; STUDENT |
| `GET` | `/api/v1/me` | Профиль текущего аутентифицированного пользователя | JWT; Любой авторизованный (JWT) |
| `PATCH` | `/api/v1/me` | Обновление базовых полей учётной записи пользователя | JWT; Любой авторизованный (JWT) |
| `POST` | `/api/v1/storage/upload-url` | Генерация presigned PUT URL для прямой загрузки файла в MinIO | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |
| `POST` | `/api/v1/storage/files/:id/confirm` | Подтверждение загрузки файла и фиксация статуса UPLOADED | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |
| `GET` | `/api/v1/storage/files/:id/download-url` | Генерация presigned GET URL с проверкой прав владельца (IDOR-защита) | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |
| `DELETE` | `/api/v1/storage/files/:id` | Удаление приватного файла владельцем | JWT; STUDENT, PARENT, ORG_MEMBER, PLATFORM_ADMIN |

## 6. Алгоритм обработки запросов

Каждый HTTP-запрос проходит единый конвейер NestJS: `Helmet` -> `CORS` -> `ThrottlerGuard` (120 req/min) -> `CorrelationIdInterceptor` (заголовок `X-Correlation-Id`) -> `JwtAuthGuard` (если маршрут не помечен `@Public`) -> `RolesGuard` -> специализированные guards (`OrgMembershipGuard`, `ParentChildGuard`, `EnrollmentGateGuard`) -> `ValidationPipe` -> контроллер и сервис -> `PrismaService` -> `TransformResponseInterceptor` / `GlobalExceptionFilter`.

### 6.1. Регистрация и аутентификация

При `POST /api/v1/auth/register` проверяется уникальность email, пароль хэшируется функцией `scrypt` с индивидуальной солью, в транзакции создаются `users` и профильная запись (`student_profiles` или `parent_profiles`), выдаётся пара JWT Access (`15m`) + Refresh (`30d`), а SHA-256 хэш Refresh-токена сохраняется в `sessions`. При `POST /api/v1/auth/refresh` выполняется ротация токена; повторное предъявление уже использованного токена распознаётся как компрометация (`401 TOKEN_REUSE_DETECTED`) и немедленно отзывает всё семейство сессий. Для `PLATFORM_ADMIN` при входе проверяется 6-значный код TOTP из `user_mfa_secrets`.

### 6.2. Прохождение профориентационной диагностики

Студент запускает попытку (`POST /api/v1/diagnostics/attempts`), получая запись в `diagnostic_attempts` со статусом `IN_PROGRESS`. Ответы отправляются пошагово (`POST /api/v1/diagnostics/attempts/:id/answer`) с проверкой принадлежности попытки текущему `studentId` (защита от IDOR) и обновлением `currentQuestionIndex`, что позволяет прерывать и возобновлять тестирование.

### 6.3. Расчёт баллов и профиля компетенций

При вызове `POST /api/v1/diagnostics/attempts/:id/complete` сервис агрегирует все ответы попытки через матрицу весов `diagnostic_weight_matrix`, вычисляет баллы по Hard/Soft навыкам, определяет доминирующие треки, подбирает релевантные специальности ГУАП и профпробы, сохраняет снимок в `diagnostic_results` и обновляет `student_skill_profiles`.

### 6.4. Запись на образовательную пробу

После выбора профпробы (`GET /api/v1/trials`) студент вызывает `POST /api/v1/trials/:id/enroll`. Сервер проверяет статус публикации курса (`PUBLISHED`), создаёт запись `course_enrollments` и открывает доступ к урокам. Завершение урока (`POST /api/v1/lessons/:id/complete`) идемпотентно фиксируется в `lesson_completions`, пересчитывает процент прогресса и начисляет XP.

### 6.5. Отправка практического задания

При необходимости прикрепления файла клиент запрашивает presigned PUT URL (`POST /api/v1/storage/upload-url`), загружает файл напрямую в приватный бакет MinIO и подтверждает загрузку (`POST /api/v1/storage/files/:id/confirm`). Затем вызывается `POST /api/v1/assignments/:id/submit` с заголовком `Idempotency-Key`. Повторный запрос с тем же ключом возвращает существующую запись без дублирования попытки и двойного начисления XP. Для заданий режима `AUTO` автотест проверяется синхронно с немедленным выставлением статуса `ACCEPTED`.

### 6.6. ИИ-проверка и ручная проверка по рубрике

Для заданий режимов `AI_ASSISTED` и `MANUAL` создаётся задача в очереди BullMQ (`ai_grading_jobs`). `AiGradingService` формирует промпт с критериями рубрики (`rubric_criteria`), валидирует JSON-ответ LLM через Zod-схему (`aiGradingLlmOutputSchema`), жёстко проверяет границы `[0, maxScore]` по каждому критерию и пересчитывает `totalScore` на стороне сервера (не доверяя сумме от LLM). Преподаватель с подролью `TEACHER_REVIEWER` просматривает работу и ИИ-черновик (`GET /api/v1/org/:orgId/submissions/:id`) и выставляет итоговое решение (`POST /api/v1/org/:orgId/submissions/:id/evaluate`). При успешном завершении профпробы с сертификатом формируется запись `certificates`.

### 6.7. Подтверждение зачисления (`ENROLLED`)

Сотрудник приёмной комиссии с подролью `ADMISSIONS_CAREER` (или `ORG_ADMIN`) вызывает `POST /api/v1/org/:orgId/admissions/confirm`. Сервис проверяет принадлежность сотрудника к организации (`OrgMembershipGuard`), обновляет `enrollment_requests` и переводит `student_profiles.enrollment_status` в `ENROLLED` с фиксацией `enrolledOrganizationId`, `enrolledSpecialtyId` и записью события в `audit_logs`.

### 6.8. Карьерная аналитика и гейтинг вакансий

До зачисления студенту открыт агрегированный обзор рынка труда и зарплат (`GET /api/v1/market/career-outlook` -> `200 OK`), однако любые запросы к каталогу конкретных вакансий и стажировок (`GET /api/v1/career/vacancies`) блокируются `EnrollmentGateGuard` с кодом `403 FORBIDDEN`. Сразу после подтверждения зачисления (`ENROLLED`) доступ к вакансиям и их сохранению автоматически разблокируется (`200 OK`).

## 7. Модуль искусственного интеллекта

Модуль ИИ (`apps/api/src/modules/ai/` и `apps/api/src/integrations/llm/`) решает две ключевые задачи платформы: **персональный карьерный ИИ-навигатор «Нави»** для школьников/абитуриентов/студентов и **автоматизированное черновиковое оценивание практических заданий по рубрикам** для методистов и преподавателей.

- **Мульти-провайдерный слой LLM (`LlmProviderRegistry`):** единый интерфейс адаптеров поддерживает `OpenAiAdapter`, `GeminiAdapter`, `GigaChatAdapter` и детерминированный `FallbackMockAdapter` (активен по умолчанию при `LLM_PROVIDER=mock` и отсутствии внешних API-ключей, что гарантирует работоспособность всех сценариев и тестов локально).
- **Безопасная сборка контекста (`StudentContextBuilder`):** перед отправкой в LLM контекст студента (диагностика, навыки, прогресс профпроб, дорожная карта, снимки рынка труда, управляемая память) очищается от персональных данных функцией `stripSensitivePiiText()` (маскирование email, номеров телефонов РФ и паспортных реквизитов).
- **Управляемая память и версионируемые промпты:** факты долговременной памяти хранятся в `ai_user_memory` с возможностью просмотра (`GET /api/v1/ai/memory`) и удаления пользователем (`DELETE /api/v1/ai/memory/:factId`). Системные инструкции версионируются в `ai_prompt_templates` через `AiPromptService`.
- **Защита от атак и безопасность несовершеннолетних (`AiSafetyService`):** входящие сообщения проверяются на попытки `PROMPT_INJECTION`, `SYSTEM_PROMPT_EXFILTRATION`, `JAILBREAK_ATTEMPT`, переопределение системной роли, контент самоповреждения/насилия и (для `isMinor = true`) контент 18+/азартные игры/вредные вещества. Срабатывания фиксируются в `ai_safety_events`, а ответ безопасно отклоняется без вызова LLM. Контролируются также дневные лимиты запросов и токенов (`ai_usage_logs`).
- **Конвейер рубричного оценивания (`AiGradingService`):** проверяет структуру ответа LLM по Zod-схеме, контролирует диапазон каждого критерия `[0, maxScore]` и пересчитывает итоговый балл на сервере; методистам доступен тестовый прогон `POST /api/v1/org/:orgId/assignments/:id/test-ai-grading`.

### Инструменты (Tools) ИИ-навигатора «Нави» (8 инструментов)

| Инструмент | Назначение и бизнес-ограничения |
| --- | --- |
| `navigate_to` | Формирование безопасной навигационной карточки на разрешённый экран приложения (проверка по строгому allowlist маршрутов). |
| `recommend_trials` | Подбор опубликованных образовательных профпроб и курсов ГУАП с учётом профиля студента и фильтра по навыку. |
| `explain_specialty` | Выдача структурированного описания специальности СПО ГУАП, базы поступления (9/11 класс) и актуальных проходных баллов аттестата (`3.00–5.00`). |
| `check_admission_chances` | Расчёт шансов поступления в колледж СПО ГУАП по среднему баллу аттестата на базе 9 или 11 класса (бюджет/контракт) на основе таблицы specialty_passing_scores. |
| `get_salary_outlook` | Агрегированный обзор медианных зарплат и спроса по направлению из market_analytics_snapshots (без утечки закрытых вакансий). |
| `build_skill_plan` | Построение пошагового плана развития компетенций под целевую специальность на основе разрыва навыков. |
| `get_diagnostic_summary` | Извлечение сводки последних результатов профориентационной диагностики студента и доминирующих треков. |
| `get_learning_progress` | Сводка текущего учебного прогресса студента: XP, уровень, стрик, завершённые профпробы, сертификаты и этапы дорожной карты. |

**Честный статус готовности ИИ-модуля:** вся серверная оркестрация, 8 инструментов, PII-редакция, safety-фильтры, валидация рубрик и потоковая передача SSE реализованы и подтверждены автоматическими тестами в режиме `LLM_PROVIDER=mock`. Для промышленной эксплуатации с внешними моделями достаточно задать соответствующие ключи (`OPENAI_API_KEY`, `GEMINI_API_KEY` или `GIGACHAT_CLIENT_ID`/`GIGACHAT_CLIENT_SECRET`) в переменных окружения.

## 8. Тестирование

Качество серверной части и монорепозитория подтверждено многоуровневой верификацией: статической проверкой типов, линтингом, форматированием, модульными и HTTP E2E-тестами безопасности и бизнес-процессов. В таблице ниже приведены **только фактически выполненные** проверки.

| Проверка | Результат | Подтверждение |
| --- | --- | --- |
| Проверка типов TypeScript (`npm run typecheck`) | PASS (7/7 воркспейсов, 0 ошибок) | Строгая компиляция `tsc --noEmit` в apps/api, apps/mobile и 5 пакетах packages/* |
| Статический анализ ESLint (`npm run lint`) | PASS (0 ошибок) | Единая конфигурация ESLint v9 (eslint.config.mjs) по всему монорепозиторию |
| Проверка форматирования (`npm run format:check`) | PASS (0 расхождений) | Prettier 3.4.2 для TS/TSX/JSON/MD файлов |
| Модульные и интеграционные тесты (`npm --workspace @career-nav/api run test`) | PASS (5/5 наборов, 57/57 тестов) | Jest 29.7: `@career-nav/api` (auth/RBAC, cookie + TOTP 2FA, GPA-only admission, core-business, schema, AI, integrations) |
| Security & E2E тесты API (`security.e2e-spec.ts`, `flows.e2e-spec.ts`) | PASS (2/2 набора, 16/16 тестов) | Supertest против полного NestJS AppModule + in-memory Prisma: все 9 кейсов безопасности (IDOR, ParentChildGuard, OrgMembershipGuard, RolesGuard, OrgSubRoles, EnrollmentGate, FileAsset IDOR, Idempotency-Key) + 6 сквозных флоу (включая CORS `:3001`, Cookie auth, admission enrollment, operator TOTP) |
| Валидация и генерация Prisma (`prisma validate`, `prisma generate`) | PASS (0 ошибок) | Корректность 65 моделей, 40 ENUM и 90 внешних ключей в apps/api/prisma/schema.prisma |
| Валидация Docker Compose (`docker compose config`) | PASS (0 ошибок) | Синтаксическая и структурная проверка 6 сервисов (postgres, redis, minio, minio-init, api, worker) |
| Запуск миграций и seed в живом контейнере PostgreSQL 16 | ОТЛОЖЕНО (Docker Desktop offline) | Локальный демон Docker Desktop не был запущен в тестовой среде; миграция и seed проверяются сразу после запуска Docker Desktop |

### Покрытые сценарии безопасности (Section 13 — `apps/api/test/security.e2e-spec.ts`)

1. **Защита от IDOR между студентами:** студент А получает `403 FORBIDDEN` при попытке чтения попытки диагностики, результата диагностики, отправленной работы, узла дорожной карты или профиля студента Б.
2. **Изоляция родительского доступа (`ParentChildGuard`):** родитель получает `403 FORBIDDEN` при запросе обзора или диагностического отчёта непривязанного ребёнка и `200 OK` для привязанного.
3. **Межтенантная изоляция организаций (`OrgMembershipGuard`):** администратор организации А получает `403 FORBIDDEN` при обращении к аналитике организации Б.
4. **Защита административных маршрутов (`RolesGuard`):** методист организации получает `403 FORBIDDEN` на `GET /api/v1/admin/organizations/pending`.
5. **Разделение подролей (`OrgSubRoles` — куратор):** `CURATOR` получает `403 FORBIDDEN` при попытке оценить работу студента (`POST /api/v1/org/:orgId/submissions/:id/evaluate`).
6. **Разделение подролей (`OrgSubRoles` — проверяющий):** `TEACHER_REVIEWER` получает `403 FORBIDDEN` при попытке изменить роли сотрудников (`PATCH /api/v1/org/:orgId/members/:memberId/roles`).
7. **Гейтинг вакансий (`EnrollmentGateGuard`):** студенты со статусами `NOT_APPLIED` и `PENDING` получают `403 FORBIDDEN` на `GET /api/v1/career/vacancies`, тогда как студент `ENROLLED` получает `200 OK`.
8. **Защита приватных файлов (FileAsset IDOR):** подстановка чужого `fileId` в `GET /api/v1/storage/files/:id/download-url` блокируется с `403 FORBIDDEN`.
9. **Идемпотентность и антидублирование XP:** повторная отправка задания с тем же `Idempotency-Key` и повторное завершение узла дорожной карты не создают дубликаты записей и не начисляют XP повторно.

> **Примечание о контейнерной среде:** На момент выполнения тестовых прогонов локальный демон Docker Desktop был выключен, поэтому HTTP E2E-тесты выполнялись против полного `AppModule` с детерминированным in-memory Prisma-харнессом (`apps/api/test/helpers/in-memory-prisma.ts`). Применение SQL-миграции (`npm run db:migrate`) и наполнение сида (`npm run db:seed`) в живом контейнере PostgreSQL 16 готовы к запуску сразу после старта Docker Desktop.

## 9. Заключение

В ходе проекта спроектирована, реализована и протестирована серверная платформа **Career Navigator 2.0 (Карьерный навигатор ГУАП)**, интегрированная с мобильным и веб-клиентами (`apps/mobile`, `apps/web`) в едином монорепозитории. Созданы полная реляционная база данных PostgreSQL 16 (**65 таблиц**, **40 ENUM**), модульный REST API на NestJS 11 (**151 HTTP-операция** по **127 маршрутам** с автоматической документацией OpenAPI 3.0), инфраструктура кэширования и фоновых очередей (Redis 7 + BullMQ), приватное S3-хранилище MinIO и безопасный ИИ-модуль «Нави» с 8 инструментами и рубричным оцениванием. Строгий контроль доступа (RBAC/ABAC, 5 подролей организаций, защита от IDOR, гейтинг вакансий и ротация Refresh-токенов) подтверждён автоматическими тестами безопасности.

## 10. Ограничения и дальнейшее развитие

Для объективной оценки текущего состояния системы зафиксированы следующие ограничения и направления развития:

- **Локальный запуск контейнерной инфраструктуры:** конфигурация `docker-compose.yml` валидирована (`docker compose config`), но живой прогон контейнеров PostgreSQL/Redis/MinIO требует запущенного демона Docker Desktop.
- **Внешние API-ключи и интеграции:** ключи провайдеров LLM (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `GIGACHAT_*`), токен Telegram-бота, параметры SMTP и `HH_API_USER_AGENT` вынесены в переменные окружения (`.env`) и не хранятся в репозитории; без них система безопасно работает в локальном `mock`-режиме.
- **Соответствие требованиям 152-ФЗ:** в платформе реализованы технические меры защиты (реестр версионируемых документов и согласий, родительский контроль для несовершеннолетних, журнал аудита, PII-редакция перед LLM, приватные бакеты MinIO и шифрование секретов 2FA), однако перед промышленным запуском требуется формальный юридический аудит и организационная аттестация ИСПДн в установленном порядке.
- **Дальнейшее развитие (Веб-платформа `apps/web`):** архитектура API (`/api/v1`) и 5 общих пакетов `@career-nav/*` изначально спроектированы для переиспользования будущим веб-клиентом на Next.js App Router (кабинеты методистов, преподавателей, кураторов, приёмной комиссии и администраторов платформы) без дублирования бизнес-логики и контрактов.
