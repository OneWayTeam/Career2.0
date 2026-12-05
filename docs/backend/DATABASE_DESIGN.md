# PostgreSQL 16 + Prisma Database Design — Career Navigator 2.0

> **СУБД:** PostgreSQL 16 (с расширением `pgcrypto` для `gen_random_uuid()` / UUIDv7 на уровне приложения и `pg_trgm` для поиска)  
> **ORM:** Prisma ORM (`apps/api/prisma/schema.prisma`)  
> **Всего таблиц:** **65** (11 доменных групп `A–K`), без пустых или неиспользуемых таблиц.

---

## 1. Общие соглашения схемы БД

1. **Первичные ключи:** везде `id uuid PRIMARY KEY DEFAULT gen_random_uuid()` (поддерживается генерация UUIDv7 на уровне сервиса для хронологической сортируемости B-Tree индексов).
2. **Временные метки:** везде `timestamptz NOT NULL DEFAULT now()` (`created_at`, `updated_at`). Даты без времени (`birth_date`) — `date`.
3. **Денежные и дробные величины:** зарплаты/оценки/веса — `numeric(10,2)` (для среднего балла аттестата `3.00–5.00` — `numeric(6,2)`, для стоимости AI-вызовов — `numeric(12,6)`). Никаких `float` для баллов или денег.
4. **Мягкое удаление (Soft Delete):** применяется `deleted_at timestamptz NULL` для бизнес-сущностей, на которые ссылаются аудит, история обучения и юридические согласия (`users`, `organizations`, `courses`, `lessons`, `assignments`, `specialties`, `student_groups`, `ai_conversations`, `file_assets`). Частичные уникальные индексы (`WHERE deleted_at IS NULL`) позволяют пересоздавать сущности после мягкого удаления.
5. **Правила удаления (Referential Integrity):**
   - `ON DELETE RESTRICT` — по умолчанию для всех критичных связей (организация с курсами/заявками, пользователь с согласиями/аудитом, специальность с заявками).
   - `ON DELETE CASCADE` — только для строго подчинённых дочерних записей-частей агрегата (`sessions`, `verification_tokens`, `diagnostic_options`, `diagnostic_answers`, `rubric_criteria`, `submission_rubric_scores`, `roadmap_steps`, `ai_messages`, `saved_vacancies`, `device_tokens`).
   - `ON DELETE SET NULL` — для опциональных ссылок на проверяющего/куратора/файл при деактивации.
6. **Мультитенантность:** все сущности контура организации (`org_members`, `org_invites`, `courses`, `specialties`, `student_groups`, `enrollment_requests`, `curator_notes`) содержат индексированный `organization_id uuid NOT NULL REFERENCES organizations(id)`.

---

## 2. Сводная ER-диаграмма (Mermaid)

```mermaid
erDiagram
    users ||--o{ sessions : owns
    users ||--o| user_mfa_secrets : secures
    users ||--o| student_profiles : extends
    users ||--o| parent_profiles : extends
    users ||--o{ org_members : participates
    users ||--o{ consents : signs_or_subject
    users ||--o{ notifications : receives
    users ||--o{ file_assets : uploads
    users ||--o{ audit_logs : performs

    organizations ||--o{ org_verifications : undergoes
    organizations ||--o{ org_members : employs
    organizations ||--o{ org_invites : issues
    organizations ||--o{ courses : publishes
    organizations ||--o{ specialties : offers
    organizations ||--o{ student_groups : manages
    organizations ||--o{ enrollment_requests : reviews

    student_profiles ||--o{ parent_access_codes : generates
    student_profiles ||--o{ parent_child_links : links
    parent_profiles ||--o{ parent_child_links : views

    diagnostics ||--o{ diagnostic_questions : contains
    diagnostic_questions ||--o{ diagnostic_options : has
    diagnostic_options ||--o{ diagnostic_weight_matrix : weights
    skills ||--o{ diagnostic_weight_matrix : target_skill
    student_profiles ||--o{ diagnostic_attempts : takes
    diagnostic_attempts ||--o{ diagnostic_answers : records
    diagnostic_attempts ||--o| diagnostic_results : produces
    student_profiles ||--o| student_skill_profiles : summarizes

    specialties ||--o{ specialty_passing_scores : has_cutoffs
    specialties ||--o{ enrollment_requests : applied_to

    courses ||--o{ lessons : contains
    courses ||--o{ course_enrollments : tracks
    lessons ||--o| assignments : defines
    assignments ||--o| rubrics : graded_by
    rubrics ||--o{ rubric_criteria : consists_of
    assignments ||--o{ assignment_submissions : receives
    assignment_submissions ||--o{ submission_rubric_scores : scored_with
    assignment_submissions ||--o{ submission_messages : discussed_in
    course_enrollments ||--o| certificates : earns

    student_profiles ||--|| career_roadmaps : follows
    career_roadmaps ||--o{ roadmap_steps : includes
    student_profiles ||--o{ xp_transactions : earns
    student_profiles ||--o| student_streaks : maintains
    student_profiles ||--o{ student_achievements : unlocks
    achievements ||--o{ student_achievements : defines

    student_profiles ||--o{ ai_conversations : chats
    ai_conversations ||--o{ ai_messages : contains
    student_profiles ||--o{ ai_user_memory : remembers
    assignment_submissions ||--o{ ai_grading_jobs : graded_async

    vacancy_cache ||--o{ saved_vacancies : bookmarked
    student_profiles ||--o{ saved_vacancies : saves
```

---

## 3. Полный каталог таблиц по 11 доменным группам

### Группа A. Users & Auth (6 таблиц)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `users` | Единая таблица учётных записей всех 4 ролей. | `id uuid PK`, `email varchar(255) NOT NULL`, `password_hash text NOT NULL`, `full_name varchar(160) NOT NULL`, `phone varchar(32)`, `avatar_file_id uuid`, `role user_role_enum NOT NULL` (`STUDENT\|PARENT\|ORG_MEMBER\|PLATFORM_ADMIN`), `status user_status_enum NOT NULL` (`ACTIVE\|SUSPENDED\|LOCKED`), `email_verified_at timestamptz`, `failed_login_attempts int DEFAULT 0`, `locked_until timestamptz`, `last_login_at timestamptz`, `deleted_at timestamptz`, `created_at/updated_at timestamptz` | `UNIQUE(lower(email)) WHERE deleted_at IS NULL`; `INDEX(role, status)`. |
| `sessions` | Хранение refresh-токенов, ротация и обнаружение повторного использования (token family). | `id uuid PK`, `user_id uuid NOT NULL`, `token_family_id uuid NOT NULL`, `refresh_token_hash varchar(64) NOT NULL`, `parent_session_id uuid`, `replaced_by_session_id uuid`, `mfa_verified boolean DEFAULT false`, `device_info varchar(255)`, `ip_hash varchar(64)`, `user_agent varchar(512)`, `expires_at timestamptz NOT NULL`, `last_active_at timestamptz NOT NULL`, `revoked_at timestamptz`, `revoke_reason varchar(64)`, `created_at timestamptz` | `UNIQUE(refresh_token_hash)`; `INDEX(user_id, revoked_at)`; `INDEX(token_family_id)`; FK `user_id -> users(id) ON DELETE CASCADE`. |
| `verification_tokens` | Консолидированная таблица одноразовых токенов (`EMAIL_VERIFY`, `PASSWORD_RESET`) вместо двух отдельных таблиц. | `id uuid PK`, `user_id uuid NOT NULL`, `type verification_token_type_enum NOT NULL`, `token_hash varchar(64) NOT NULL`, `expires_at timestamptz NOT NULL`, `consumed_at timestamptz`, `created_at timestamptz` | `UNIQUE(token_hash)`; `INDEX(user_id, type, expires_at)`; FK `user_id -> users(id) ON DELETE CASCADE`. |
| `user_mfa_secrets` | TOTP-секреты (AES-256-GCM) и хэши резервных кодов для `PLATFORM_ADMIN` (и опционально `ORG_ADMIN`). | `id uuid PK`, `user_id uuid NOT NULL`, `secret_encrypted text NOT NULL`, `iv varchar(32) NOT NULL`, `auth_tag varchar(32) NOT NULL`, `backup_code_hashes jsonb NOT NULL`, `is_enabled boolean DEFAULT false`, `enabled_at timestamptz`, `updated_at timestamptz` | `UNIQUE(user_id)`; FK `user_id -> users(id) ON DELETE CASCADE`. |
| `student_profiles` | Профиль школьника/абитуриента/студента, онбординг, гейт `enrollment_status`, агрегат XP/level. | `user_id uuid PK`, `birth_date date`, `is_minor boolean NOT NULL DEFAULT false`, `education_stage education_stage_enum NOT NULL`, `grade_or_course varchar(64)`, `city varchar(120)`, `region varchar(120)`, `gpa_or_exam_score numeric(6,2) DEFAULT 0`, `interests jsonb NOT NULL DEFAULT '[]'`, `onboarding_completed boolean DEFAULT false`, `enrollment_status student_enrollment_status_enum NOT NULL DEFAULT 'NOT_APPLIED'` (`NOT_APPLIED\|PENDING\|ENROLLED\|REJECTED`), `enrolled_organization_id uuid`, `enrolled_specialty_id uuid`, `xp int NOT NULL DEFAULT 0`, `level int NOT NULL DEFAULT 1`, `updated_at timestamptz` | FK `user_id -> users(id) ON DELETE CASCADE`; FK `enrolled_organization_id -> organizations(id) ON DELETE SET NULL`; FK `enrolled_specialty_id -> specialties(id) ON DELETE SET NULL`; `INDEX(enrollment_status)`. |
| `parent_profiles` | Профиль родителя с активным выбранным ребёнком. | `user_id uuid PK`, `active_child_id uuid`, `updated_at timestamptz` | FK `user_id -> users(id) ON DELETE CASCADE`; FK `active_child_id -> student_profiles(user_id) ON DELETE SET NULL`. |

### Группа B. Legal, Consents & Parent Linking (4 таблицы)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `legal_documents` | Версионированные юридические документы (152-ФЗ: политика ПДн, оферта, согласие несовершеннолетнего, уведомление об ИИ). | `id uuid PK`, `type legal_doc_type_enum NOT NULL` (`PRIVACY_POLICY\|TERMS_OF_USE\|MINOR_DATA_CONSENT\|AI_PROCESSING_NOTICE`), `version varchar(32) NOT NULL`, `title varchar(255) NOT NULL`, `content_markdown text NOT NULL`, `effective_from timestamptz NOT NULL`, `is_current boolean NOT NULL DEFAULT false`, `published_by_admin_id uuid NOT NULL`, `created_at timestamptz` | `UNIQUE(type, version)`; частичный `UNIQUE(type) WHERE is_current = true`; FK `published_by_admin_id -> users(id) ON DELETE RESTRICT`. |
| `consents` | Юридически значимый реестр подписания и отзыва согласий с аудитом субъекта и подписанта. | `id uuid PK`, `document_id uuid NOT NULL`, `document_type legal_doc_type_enum NOT NULL`, `document_version varchar(32) NOT NULL`, `subject_user_id uuid NOT NULL`, `signer_user_id uuid NOT NULL`, `status consent_status_enum NOT NULL` (`PENDING\|SIGNED\|WITHDRAWN`), `ip_hash varchar(64)`, `user_agent varchar(512)`, `signed_at timestamptz`, `withdrawn_at timestamptz`, `withdrawal_reason text`, `created_at/updated_at timestamptz` | `UNIQUE(document_id, subject_user_id, signer_user_id)`; `INDEX(subject_user_id, document_type, status)`; FK `document_id -> legal_documents(id) ON DELETE RESTRICT`; FK `subject_user_id/signer_user_id -> users(id) ON DELETE RESTRICT`. |
| `parent_access_codes` | Одноразовые коды привязки родителя с TTL 24 часа и защитой от повторного использования. | `id uuid PK`, `code varchar(16) NOT NULL`, `student_id uuid NOT NULL`, `visibility_scope jsonb NOT NULL`, `expires_at timestamptz NOT NULL`, `used_at timestamptz`, `used_by_parent_id uuid`, `revoked_at timestamptz`, `created_at timestamptz` | `UNIQUE(code)`; `INDEX(student_id, expires_at)`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`. |
| `parent_child_links` | Активная или отозванная связь «родитель ↔ ребёнок» с гранулярной областью видимости. | `id uuid PK`, `parent_id uuid NOT NULL`, `student_id uuid NOT NULL`, `can_view_diagnostics boolean DEFAULT true`, `can_view_trials boolean DEFAULT true`, `can_view_roadmap boolean DEFAULT true`, `status child_link_status_enum NOT NULL` (`ACTIVE\|REVOKED\|EXPIRED`), `linked_at timestamptz NOT NULL`, `revoked_at timestamptz`, `updated_at timestamptz` | `UNIQUE(parent_id, student_id)`; `INDEX(student_id, status)`; FK `parent_id -> parent_profiles(user_id) ON DELETE CASCADE`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`. |

### Группа C. Diagnostics 100+ Question Bank & Weight Matrix (9 таблиц)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `skills` | Единый справочник предметных (`HARD`) и гибких (`SOFT`) компетенций для диагностики, курсов и специальностей. | `id uuid PK`, `code varchar(64) NOT NULL`, `name varchar(160) NOT NULL`, `kind skill_kind_enum NOT NULL` (`HARD\|SOFT`), `category varchar(120) NOT NULL`, `description text`, `created_at timestamptz` | `UNIQUE(code)`; `INDEX(kind, category)`. |
| `diagnostics` | Версионированные диагностические методики (например, «Профориентация ГУАП v2.2»). | `id uuid PK`, `slug varchar(80) NOT NULL`, `title varchar(255) NOT NULL`, `description text NOT NULL`, `methodology_summary text NOT NULL`, `estimated_minutes int NOT NULL`, `version varchar(32) NOT NULL`, `is_active boolean NOT NULL DEFAULT false`, `created_at/updated_at timestamptz` | `UNIQUE(slug, version)`; частичный `UNIQUE(slug) WHERE is_active = true`. |
| `diagnostic_questions` | Банк 100+ вопросов (типы `SINGLE`, `MULTI`, `SCALE`, `CASE`, `SCENARIO`). | `id uuid PK`, `diagnostic_id uuid NOT NULL`, `order_index int NOT NULL`, `type diagnostic_question_type_enum NOT NULL`, `prompt text NOT NULL`, `case_context text`, `scale_min int`, `scale_max int`, `scale_min_label varchar(120)`, `scale_max_label varchar(120)`, `primary_skill_id uuid`, `is_published boolean NOT NULL DEFAULT true`, `created_at/updated_at timestamptz` | `UNIQUE(diagnostic_id, order_index)`; `INDEX(diagnostic_id, is_published)`; FK `diagnostic_id -> diagnostics(id) ON DELETE CASCADE`; FK `primary_skill_id -> skills(id) ON DELETE SET NULL`. |
| `diagnostic_options` | Варианты ответов для вопросов `SINGLE`, `MULTI`, `CASE`, `SCENARIO`. | `id uuid PK`, `question_id uuid NOT NULL`, `order_index int NOT NULL`, `label varchar(500) NOT NULL`, `description text` | `UNIQUE(question_id, order_index)`; FK `question_id -> diagnostic_questions(id) ON DELETE CASCADE`. |
| `diagnostic_weight_matrix` | Нормализованная матрица весов «вариант ответа → компетенция» (для точного SQL-анализа и редактирования без переписывания JSON). | `id uuid PK`, `option_id uuid NOT NULL`, `skill_id uuid NOT NULL`, `weight numeric(6,2) NOT NULL` | `UNIQUE(option_id, skill_id)`; `INDEX(skill_id)`; FK `option_id -> diagnostic_options(id) ON DELETE CASCADE`; FK `skill_id -> skills(id) ON DELETE RESTRICT`. |
| `diagnostic_attempts` | Попытки прохождения диагностики с поддержкой паузы и возобновления. | `id uuid PK`, `diagnostic_id uuid NOT NULL`, `student_id uuid NOT NULL`, `status diagnostic_attempt_status_enum NOT NULL` (`IN_PROGRESS\|PAUSED\|PROCESSING\|COMPLETED`), `current_question_index int NOT NULL DEFAULT 0`, `started_at timestamptz NOT NULL`, `paused_at timestamptz`, `completed_at timestamptz`, `updated_at timestamptz` | `INDEX(student_id, status)`; FK `diagnostic_id -> diagnostics(id) ON DELETE RESTRICT`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`. |
| `diagnostic_answers` | Ответы студента внутри попытки (предотвращает дубли ответов на один вопрос). | `id uuid PK`, `attempt_id uuid NOT NULL`, `question_id uuid NOT NULL`, `selected_option_ids jsonb`, `scale_value int`, `answered_at timestamptz NOT NULL` | `UNIQUE(attempt_id, question_id)`; FK `attempt_id -> diagnostic_attempts(id) ON DELETE CASCADE`; FK `question_id -> diagnostic_questions(id) ON DELETE RESTRICT`. |
| `diagnostic_results` | Иммутабельный снимок результатов конкретной завершённой попытки. | `id uuid PK`, `attempt_id uuid NOT NULL`, `student_id uuid NOT NULL`, `summary text NOT NULL`, `scores_snapshot jsonb NOT NULL`, `dominant_tracks jsonb NOT NULL`, `recommended_specialty_ids jsonb NOT NULL`, `recommended_trial_ids jsonb NOT NULL`, `calculated_at timestamptz NOT NULL` | `UNIQUE(attempt_id)`; `INDEX(student_id, calculated_at DESC)`; FK `attempt_id -> diagnostic_attempts(id) ON DELETE CASCADE`. |
| `student_skill_profiles` | Актуальный агрегированный профиль компетенций студента (обновляется после диагностики и завершённых профпроб). | `student_id uuid PK`, `hard_skills jsonb NOT NULL`, `soft_skills jsonb NOT NULL`, `dominant_tracks jsonb NOT NULL`, `last_result_id uuid`, `updated_at timestamptz NOT NULL` | FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`; FK `last_result_id -> diagnostic_results(id) ON DELETE SET NULL`. |

### Группа D. Specialties, 9/11 Passing Scores & Admission Confirmation (3 таблицы)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `specialties` | Каталог направлений подготовки СПО/ВО (ФГОС коды, институты ГУАП и партнёров). | `id uuid PK`, `organization_id uuid NOT NULL`, `code varchar(24) NOT NULL`, `title varchar(255) NOT NULL`, `level specialty_level_enum NOT NULL` (`SPO\|VO_BACHELOR\|VO_SPECIALIST`), `institute_name varchar(255) NOT NULL`, `duration_years numeric(3,1) NOT NULL`, `required_exams jsonb NOT NULL`, `key_skills jsonb NOT NULL`, `average_junior_salary_rub int NOT NULL`, `is_active boolean DEFAULT true`, `deleted_at timestamptz`, `created_at/updated_at timestamptz` | `UNIQUE(organization_id, code, level) WHERE deleted_at IS NULL`; `INDEX(level, is_active)`; FK `organization_id -> organizations(id) ON DELETE RESTRICT`. |
| `specialty_passing_scores` | Нормализованные проходные баллы по годам, базе поступления (`GRADE_9` / `GRADE_11`), финансированию (`BUDGET` / `PAID`) и форме обучения. | `id uuid PK`, `specialty_id uuid NOT NULL`, `year smallint NOT NULL`, `base_grade admission_base_grade_enum NOT NULL` (`GRADE_9\|GRADE_11`), `funding_type funding_type_enum NOT NULL` (`BUDGET\|PAID`), `study_form study_form_enum NOT NULL` (`FULL_TIME\|PART_TIME\|EXTRAMURAL`), `passing_score numeric(6,2) NOT NULL`, `places_count int NOT NULL DEFAULT 0`, `tuition_per_year_rub int`, `updated_by_user_id uuid`, `updated_at timestamptz NOT NULL` | `UNIQUE(specialty_id, year, base_grade, funding_type, study_form)`; `INDEX(specialty_id, year DESC)`; FK `specialty_id -> specialties(id) ON DELETE CASCADE`. |
| `enrollment_requests` | Заявки студентов на подтверждение статуса зачисления в вуз/колледж (управляет гейтом `ENROLLED`). | `id uuid PK`, `student_id uuid NOT NULL`, `organization_id uuid NOT NULL`, `specialty_id uuid NOT NULL`, `base_grade admission_base_grade_enum NOT NULL`, `funding_type funding_type_enum NOT NULL`, `exam_score numeric(6,2) NOT NULL`, `document_file_id uuid`, `status enrollment_request_status_enum NOT NULL DEFAULT 'PENDING'` (`PENDING\|CONFIRMED\|REJECTED`), `reviewer_user_id uuid`, `reviewer_comment text`, `submitted_at timestamptz NOT NULL`, `decided_at timestamptz` | Частичный `UNIQUE(student_id, organization_id, specialty_id) WHERE status = 'PENDING'`; `INDEX(organization_id, status, submitted_at DESC)`; `INDEX(student_id, submitted_at DESC)`; FK `student_id -> student_profiles(user_id) ON DELETE RESTRICT`; FK `organization_id -> organizations(id) ON DELETE RESTRICT`; FK `specialty_id -> specialties(id) ON DELETE RESTRICT`. |

### Группа E. Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates (12 таблиц)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `courses` | Профессиональные пробы и образовательные курсы организаций. | `id uuid PK`, `organization_id uuid NOT NULL`, `title varchar(255) NOT NULL`, `short_description text NOT NULL`, `level education_stage_enum NOT NULL`, `duration_hours numeric(5,1) NOT NULL`, `skill_tags jsonb NOT NULL`, `status course_status_enum NOT NULL DEFAULT 'DRAFT'` (`DRAFT\|REVIEW\|PUBLISHED\|ARCHIVED`), `has_certificate boolean NOT NULL DEFAULT true`, `created_by_user_id uuid NOT NULL`, `published_at timestamptz`, `deleted_at timestamptz`, `created_at/updated_at timestamptz` | `INDEX(organization_id, status)`; `INDEX(status, level) WHERE deleted_at IS NULL`; FK `organization_id -> organizations(id) ON DELETE RESTRICT`. |
| `course_specialties` | Связь «многие-ко-многим» между курсами/профпробами и специальностями. | `course_id uuid NOT NULL`, `specialty_id uuid NOT NULL` | `PRIMARY KEY(course_id, specialty_id)`; FK `course_id -> courses(id) ON DELETE CASCADE`; FK `specialty_id -> specialties(id) ON DELETE CASCADE`. |
| `lessons` | Уроки курса (теория, видео, чек-лист, практическое задание). | `id uuid PK`, `course_id uuid NOT NULL`, `order_index int NOT NULL`, `title varchar(255) NOT NULL`, `type lesson_type_enum NOT NULL` (`THEORY\|VIDEO\|CHECKLIST\|ASSIGNMENT`), `duration_minutes int NOT NULL`, `theory_markdown text`, `video_url text`, `video_transcript text`, `checklist_items jsonb`, `deleted_at timestamptz`, `created_at/updated_at timestamptz` | `UNIQUE(course_id, order_index) WHERE deleted_at IS NULL`; FK `course_id -> courses(id) ON DELETE CASCADE`. |
| `course_enrollments` | Запись студента на курс/профпробу и агрегированный прогресс (предотвращает двойную запись). | `id uuid PK`, `student_id uuid NOT NULL`, `course_id uuid NOT NULL`, `status trial_enrollment_status_enum NOT NULL DEFAULT 'IN_PROGRESS'` (`NOT_STARTED\|IN_PROGRESS\|COMPLETED\|LOCKED`), `progress_percent smallint NOT NULL DEFAULT 0`, `started_at timestamptz NOT NULL`, `completed_at timestamptz`, `updated_at timestamptz` | `UNIQUE(student_id, course_id)`; `INDEX(course_id, status)`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`; FK `course_id -> courses(id) ON DELETE RESTRICT`. |
| `lesson_completions` | Идемпотентная фиксация завершения конкретного урока студентом. | `id uuid PK`, `enrollment_id uuid NOT NULL`, `lesson_id uuid NOT NULL`, `student_id uuid NOT NULL`, `checklist_state jsonb`, `completed_at timestamptz NOT NULL` | `UNIQUE(enrollment_id, lesson_id)`; `INDEX(student_id, completed_at DESC)`; FK `enrollment_id -> course_enrollments(id) ON DELETE CASCADE`; FK `lesson_id -> lessons(id) ON DELETE CASCADE`. |
| `assignments` | Практические задания уроков с режимом оценки `AUTO`, `AI_RUBRIC`, `MANUAL`. | `id uuid PK`, `course_id uuid NOT NULL`, `lesson_id uuid NOT NULL`, `title varchar(255) NOT NULL`, `instructions text NOT NULL`, `evaluation_mode assignment_eval_mode_enum NOT NULL` (`AUTO\|AI_RUBRIC\|MANUAL`), `max_score numeric(6,2) NOT NULL`, `passing_score numeric(6,2) NOT NULL`, `allow_file_upload boolean NOT NULL DEFAULT true`, `auto_test_schema jsonb`, `deleted_at timestamptz`, `created_at/updated_at timestamptz` | `UNIQUE(lesson_id) WHERE deleted_at IS NULL`; `INDEX(course_id)`; FK `course_id -> courses(id) ON DELETE CASCADE`; FK `lesson_id -> lessons(id) ON DELETE CASCADE`. |
| `rubrics` | Рубрика оценивания задания (версионируется при обновлении методистом). | `id uuid PK`, `assignment_id uuid NOT NULL`, `version int NOT NULL DEFAULT 1`, `ai_system_prompt text`, `is_active boolean NOT NULL DEFAULT true`, `created_at timestamptz` | `UNIQUE(assignment_id, version)`; FK `assignment_id -> assignments(id) ON DELETE CASCADE`. |
| `rubric_criteria` | Критерии рубрики с максимальным баллом и описанием. | `id uuid PK`, `rubric_id uuid NOT NULL`, `order_index int NOT NULL`, `title varchar(255) NOT NULL`, `description text NOT NULL`, `max_score numeric(6,2) NOT NULL` | `UNIQUE(rubric_id, order_index)`; FK `rubric_id -> rubrics(id) ON DELETE CASCADE`. |
| `assignment_submissions` | Попытки сдачи практических работ, статусы AI/ручной проверки и апелляций. | `id uuid PK`, `assignment_id uuid NOT NULL`, `student_id uuid NOT NULL`, `organization_id uuid NOT NULL`, `attempt_number int NOT NULL`, `idempotency_key varchar(128)`, `text_answer text`, `auto_test_answers jsonb`, `attachment_file_ids jsonb NOT NULL DEFAULT '[]'`, `status submission_status_enum NOT NULL` (`DRAFT\|SUBMITTED\|AI_PENDING\|AI_SCORED\|APPEALED\|MANUAL_PENDING\|ACCEPTED\|REVISION_REQUIRED`), `total_score numeric(6,2)`, `feedback_comment text`, `reviewer_user_id uuid`, `appeal_reason text`, `submitted_at timestamptz NOT NULL`, `reviewed_at timestamptz` | `UNIQUE(assignment_id, student_id, attempt_number)`; частичный `UNIQUE(student_id, assignment_id, idempotency_key) WHERE idempotency_key IS NOT NULL`; `INDEX(organization_id, status, submitted_at)`; `INDEX(student_id, assignment_id)`; FK `assignment_id -> assignments(id) ON DELETE RESTRICT`; FK `organization_id -> organizations(id) ON DELETE RESTRICT`. |
| `submission_rubric_scores` | Оценки по каждому критерию рубрики (от ИИ или `TEACHER_REVIEWER`). | `id uuid PK`, `submission_id uuid NOT NULL`, `criterion_id uuid NOT NULL`, `scored_by_type varchar(16) NOT NULL` (`AUTO\|AI\|HUMAN`), `score numeric(6,2) NOT NULL`, `comment text NOT NULL DEFAULT ''`, `created_at timestamptz` | `UNIQUE(submission_id, criterion_id, scored_by_type)`; FK `submission_id -> assignment_submissions(id) ON DELETE CASCADE`; FK `criterion_id -> rubric_criteria(id) ON DELETE RESTRICT`. |
| `submission_messages` | Чат между студентом и `TEACHER_REVIEWER` по конкретной сданной работе. | `id uuid PK`, `submission_id uuid NOT NULL`, `sender_user_id uuid NOT NULL`, `sender_role varchar(32) NOT NULL`, `body text NOT NULL`, `created_at timestamptz NOT NULL` | `INDEX(submission_id, created_at ASC)`; FK `submission_id -> assignment_submissions(id) ON DELETE CASCADE`; FK `sender_user_id -> users(id) ON DELETE RESTRICT`. |
| `certificates` | Выданные сертификаты о прохождении профпроб с публичным номером верификации и PDF-файлом в S3. | `id uuid PK`, `enrollment_id uuid NOT NULL`, `student_id uuid NOT NULL`, `course_id uuid NOT NULL`, `organization_id uuid NOT NULL`, `certificate_number varchar(64) NOT NULL`, `pdf_file_id uuid`, `issued_at timestamptz NOT NULL` | `UNIQUE(enrollment_id)`; `UNIQUE(certificate_number)`; `INDEX(student_id, issued_at DESC)`; FK `enrollment_id -> course_enrollments(id) ON DELETE RESTRICT`. |

### Группа F. Roadmap & Gamification (6 таблиц)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `career_roadmaps` | Персональная карьерная траектория студента. | `id uuid PK`, `student_id uuid NOT NULL`, `current_goal_title varchar(255) NOT NULL`, `current_goal_specialty_id uuid`, `completion_percent smallint NOT NULL DEFAULT 0`, `updated_at timestamptz NOT NULL` | `UNIQUE(student_id)`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`; FK `current_goal_specialty_id -> specialties(id) ON DELETE SET NULL`. |
| `roadmap_steps` | Шаги карьерной траектории (`DIAGNOSTIC`, `SPECIALTY`, `TRIAL`, `ADMISSION`, `CAREER`). | `id uuid PK`, `roadmap_id uuid NOT NULL`, `order_index int NOT NULL`, `title varchar(255) NOT NULL`, `description text NOT NULL`, `category roadmap_step_category_enum NOT NULL`, `status roadmap_step_status_enum NOT NULL` (`COMPLETED\|ACTIVE\|LOCKED`), `target_route varchar(120) NOT NULL`, `xp_reward int NOT NULL DEFAULT 0`, `completed_at timestamptz` | `UNIQUE(roadmap_id, order_index)`; FK `roadmap_id -> career_roadmaps(id) ON DELETE CASCADE`. |
| `xp_transactions` | Иммутабельный журнал начислений XP с жёсткой защитой от двойного начисления. | `id uuid PK`, `student_id uuid NOT NULL`, `amount int NOT NULL`, `source_type xp_source_type_enum NOT NULL` (`ONBOARDING\|DIAGNOSTIC\|LESSON\|ASSIGNMENT\|ROADMAP_STEP\|STREAK_BONUS\|CERTIFICATE`), `source_id varchar(128) NOT NULL`, `description varchar(255)`, `created_at timestamptz NOT NULL` | `UNIQUE(student_id, source_type, source_id)` (гарантия отсутствия double XP); `INDEX(student_id, created_at DESC)`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`. |
| `student_streaks` | Ежедневная серия активности студента. | `student_id uuid PK`, `current_streak_days int NOT NULL DEFAULT 0`, `longest_streak_days int NOT NULL DEFAULT 0`, `last_activity_date date`, `updated_at timestamptz NOT NULL` | FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`. |
| `achievements` | Каталог системных достижений и бейджей платформы. | `id uuid PK`, `code varchar(64) NOT NULL`, `type achievement_type_enum NOT NULL` (`CERTIFICATE\|ROADMAP_BADGE\|DIAGNOSTIC_MILESTONE`), `title varchar(255) NOT NULL`, `subtitle text NOT NULL`, `xp_bonus int NOT NULL DEFAULT 0`, `criteria_json jsonb NOT NULL`, `is_active boolean DEFAULT true` | `UNIQUE(code)`. |
| `student_achievements` | Присвоенные достижения студента с прогрессом. | `id uuid PK`, `student_id uuid NOT NULL`, `achievement_id uuid NOT NULL`, `progress_percent smallint NOT NULL DEFAULT 100`, `earned_at timestamptz`, `created_at timestamptz` | `UNIQUE(student_id, achievement_id)`; `INDEX(student_id, earned_at DESC)`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`; FK `achievement_id -> achievements(id) ON DELETE RESTRICT`. |

### Группа G. AI Conversations, Memory, Prompts, Tools, Grading, Usage & Safety (8 таблиц)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `ai_conversations` | Диалоги (треды) студента с ИИ-навигатором «Нави». | `id uuid PK`, `student_id uuid NOT NULL`, `title varchar(255) NOT NULL`, `last_message_preview varchar(300)`, `message_count int NOT NULL DEFAULT 0`, `deleted_at timestamptz`, `created_at/updated_at timestamptz` | `INDEX(student_id, updated_at DESC) WHERE deleted_at IS NULL`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`. |
| `ai_messages` | Сообщения внутри треда (включая структурированный план действий и метаданные модели). | `id uuid PK`, `conversation_id uuid NOT NULL`, `sender ai_message_sender_enum NOT NULL` (`USER\|ASSISTANT\|SYSTEM`), `content text NOT NULL`, `structured_plan jsonb`, `status ai_message_status_enum NOT NULL` (`SENT\|GENERATING\|ERROR`), `provider varchar(32)`, `model varchar(80)`, `latency_ms int`, `created_at timestamptz NOT NULL` | `INDEX(conversation_id, created_at ASC)`; FK `conversation_id -> ai_conversations(id) ON DELETE CASCADE`. |
| `ai_user_memory` | Долговременная структурированная память «Нави» по студенту (цели, предпочтения, ограничения). | `id uuid PK`, `student_id uuid NOT NULL`, `memory_key varchar(80) NOT NULL`, `memory_value text NOT NULL`, `confidence numeric(4,2) DEFAULT 1.00`, `source_conversation_id uuid`, `updated_at timestamptz NOT NULL` | `UNIQUE(student_id, memory_key)`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`. |
| `ai_prompt_templates` | Версионированные системные промпты для чата «Нави» и AI-проверки рубрик (управляются без деплоя). | `id uuid PK`, `slug varchar(80) NOT NULL`, `version int NOT NULL`, `purpose ai_prompt_purpose_enum NOT NULL` (`NAVI_CHAT\|ASSIGNMENT_GRADING\|MEMORY_SUMMARY`), `system_prompt text NOT NULL`, `model_config jsonb NOT NULL`, `is_active boolean NOT NULL DEFAULT false`, `created_by_admin_id uuid`, `created_at timestamptz` | `UNIQUE(slug, version)`; частичный `UNIQUE(slug) WHERE is_active = true`. |
| `ai_tool_calls` | Аудит вызовов внутренних инструментов (tool calling: калькулятор поступления, поиск специальностей/профпроб). | `id uuid PK`, `message_id uuid NOT NULL`, `tool_name varchar(80) NOT NULL`, `arguments_json jsonb NOT NULL`, `result_summary jsonb`, `duration_ms int NOT NULL`, `is_error boolean NOT NULL DEFAULT false`, `created_at timestamptz NOT NULL` | `INDEX(message_id)`; `INDEX(tool_name, created_at DESC)`; FK `message_id -> ai_messages(id) ON DELETE CASCADE`. |
| `ai_grading_jobs` | Состояние фоновых задач BullMQ по AI-проверке практических работ (идемпотентность, ретраи, raw JSON). | `id uuid PK`, `submission_id uuid NOT NULL`, `rubric_id uuid NOT NULL`, `prompt_template_id uuid`, `provider varchar(32) NOT NULL`, `model varchar(80) NOT NULL`, `status ai_job_status_enum NOT NULL` (`QUEUED\|PROCESSING\|COMPLETED\|FAILED`), `attempts int NOT NULL DEFAULT 0`, `raw_response_json jsonb`, `error_message text`, `started_at timestamptz`, `completed_at timestamptz`, `created_at timestamptz` | `UNIQUE(submission_id)`; `INDEX(status, created_at)`; FK `submission_id -> assignment_submissions(id) ON DELETE CASCADE`. |
| `ai_usage_logs` | Учёт токенов, задержек, стоимости и квот для `AdminAiMonitorScreen`. | `id uuid PK`, `user_id uuid`, `purpose ai_prompt_purpose_enum NOT NULL`, `provider varchar(32) NOT NULL`, `model varchar(80) NOT NULL`, `prompt_tokens int NOT NULL DEFAULT 0`, `completion_tokens int NOT NULL DEFAULT 0`, `total_tokens int NOT NULL DEFAULT 0`, `estimated_cost_usd numeric(12,6) NOT NULL DEFAULT 0`, `latency_ms int NOT NULL`, `status varchar(24) NOT NULL` (`SUCCESS\|ERROR\|RATE_LIMITED\|BLOCKED`), `correlation_id varchar(64)`, `created_at timestamptz NOT NULL` | `INDEX(user_id, created_at DESC)`; `INDEX(created_at DESC, provider)`; FK `user_id -> users(id) ON DELETE SET NULL`. |
| `ai_safety_events` | Лог срабатываний контент-фильтров, PII-утечек и prompt injection. | `id uuid PK`, `user_id uuid`, `conversation_id uuid`, `category varchar(64) NOT NULL` (`PROMPT_INJECTION\|PII_DETECTED\|UNSAFE_CONTENT\|OFF_TOPIC`), `severity audit_severity_enum NOT NULL`, `action_taken varchar(32) NOT NULL` (`BLOCKED\|REDACTED\|WARNED`), `details_redacted jsonb NOT NULL`, `created_at timestamptz NOT NULL` | `INDEX(severity, created_at DESC)`; `INDEX(user_id, created_at DESC)`. |

### Группа H. Labor Market hh.ru & VacancyCache (3 таблицы)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `vacancy_cache` | Кэш вакансий и стажировок из hh.ru API и партнёров ГУАП (доступен только через `EnrolledStudentGuard`). | `id uuid PK`, `source varchar(24) NOT NULL` (`HH_RU\|PARTNER`), `external_id varchar(80) NOT NULL`, `title varchar(255) NOT NULL`, `employer_name varchar(255) NOT NULL`, `city varchar(120) NOT NULL`, `format vacancy_format_enum NOT NULL` (`OFFICE\|HYBRID\|REMOTE`), `employment_type vacancy_employment_enum NOT NULL` (`INTERNSHIP\|PART_TIME\|FULL_TIME`), `salary_from_rub int`, `salary_to_rub int`, `specialty_codes jsonb NOT NULL`, `required_skills jsonb NOT NULL`, `external_url text`, `is_active boolean NOT NULL DEFAULT true`, `published_at timestamptz NOT NULL`, `synced_at timestamptz NOT NULL` | `UNIQUE(source, external_id)`; `INDEX(is_active, city, employment_type, published_at DESC)`. |
| `saved_vacancies` | Избранные вакансии зачисленного студента. | `student_id uuid NOT NULL`, `vacancy_id uuid NOT NULL`, `saved_at timestamptz NOT NULL DEFAULT now()` | `PRIMARY KEY(student_id, vacancy_id)`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`; FK `vacancy_id -> vacancy_cache(id) ON DELETE CASCADE`. |
| `market_analytics_snapshots` | Периодические агрегаты рынка профессий (спрос, зарплаты Junior/Middle/Senior, YoY рост) для `CareerAnalyticsScreen`. | `id uuid PK`, `region varchar(120) NOT NULL DEFAULT 'Санкт-Петербург'`, `snapshot_date date NOT NULL`, `top_demand_tracks jsonb NOT NULL`, `source varchar(32) NOT NULL`, `created_at timestamptz NOT NULL` | `UNIQUE(region, snapshot_date)`; `INDEX(snapshot_date DESC)`. |

### Группа I. Notifications & Channels (3 таблицы)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `notifications` | In-app уведомления всех ролей с поддержкой deep links и action-required. | `id uuid PK`, `user_id uuid NOT NULL`, `category notification_category_enum NOT NULL` (`LEARNING\|ADMISSION\|PARENT_CONSENT\|SYSTEM`), `title varchar(255) NOT NULL`, `body text NOT NULL`, `status notification_status_enum NOT NULL DEFAULT 'UNREAD'` (`UNREAD\|READ\|ACTION_REQUIRED`), `deep_link varchar(512)`, `metadata jsonb`, `read_at timestamptz`, `created_at timestamptz NOT NULL` | `INDEX(user_id, status, created_at DESC)`; FK `user_id -> users(id) ON DELETE CASCADE`. |
| `notification_preferences` | Настройки каналов доставки пользователя. | `user_id uuid PK`, `learning boolean DEFAULT true`, `admission boolean DEFAULT true`, `parent_consent boolean DEFAULT true`, `system boolean DEFAULT true`, `push_enabled boolean DEFAULT true`, `email_enabled boolean DEFAULT true`, `updated_at timestamptz NOT NULL` | FK `user_id -> users(id) ON DELETE CASCADE`. |
| `device_tokens` | Push-токены мобильных устройств (Expo Push / FCM / APNs). | `id uuid PK`, `user_id uuid NOT NULL`, `token varchar(512) NOT NULL`, `platform device_platform_enum NOT NULL` (`IOS\|ANDROID\|WEB`), `last_used_at timestamptz NOT NULL`, `created_at timestamptz NOT NULL` | `UNIQUE(user_id, token)`; `INDEX(token)`; FK `user_id -> users(id) ON DELETE CASCADE`. |

### Группа J. Organizations, Groups, CuratorNotes & Verification (7 таблиц)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `organizations` | Учебные организации (вузы, колледжи, индустриальные центры). | `id uuid PK`, `short_name varchar(120) NOT NULL`, `full_name varchar(300) NOT NULL`, `inn varchar(12) NOT NULL`, `ogrn varchar(15)`, `city varchar(120) NOT NULL`, `authority_file_id uuid`, `verification_status org_verification_status_enum NOT NULL DEFAULT 'PENDING'` (`PENDING\|APPROVED\|REJECTED\|SUSPENDED`), `verified_at timestamptz`, `rejection_reason text`, `deleted_at timestamptz`, `created_at/updated_at timestamptz` | `UNIQUE(inn) WHERE deleted_at IS NULL`; `INDEX(verification_status)`. |
| `org_verifications` | История заявок и решений `PLATFORM_ADMIN` по верификации организации (поддерживает повторную подачу после отклонения). | `id uuid PK`, `organization_id uuid NOT NULL`, `submitted_by_user_id uuid NOT NULL`, `authority_file_id uuid`, `status org_verification_status_enum NOT NULL`, `decided_by_admin_id uuid`, `comment text`, `submitted_at timestamptz NOT NULL`, `decided_at timestamptz` | `INDEX(organization_id, submitted_at DESC)`; FK `organization_id -> organizations(id) ON DELETE CASCADE`. |
| `org_members` | Членство пользователей (`ORG_MEMBER`) в организации и назначенные подроли (`OrgSubRole[]`). | `id uuid PK`, `user_id uuid NOT NULL`, `organization_id uuid NOT NULL`, `sub_roles org_sub_role_enum[] NOT NULL`, `active_sub_role org_sub_role_enum`, `status org_member_status_enum NOT NULL DEFAULT 'ACTIVE'` (`ACTIVE\|INVITED\|DEACTIVATED`), `invited_at timestamptz NOT NULL`, `updated_at timestamptz NOT NULL` | `UNIQUE(user_id, organization_id)`; `INDEX(organization_id, status)`; FK `user_id -> users(id) ON DELETE CASCADE`; FK `organization_id -> organizations(id) ON DELETE RESTRICT`. |
| `org_invites` | Персистентные одноразовые инвайт-ссылки для сотрудников организации (генерирует `ORG_ADMIN`). | `id uuid PK`, `organization_id uuid NOT NULL`, `created_by_user_id uuid NOT NULL`, `token_hash varchar(64) NOT NULL`, `sub_roles org_sub_role_enum[] NOT NULL`, `expires_at timestamptz NOT NULL`, `accepted_at timestamptz`, `accepted_by_user_id uuid`, `revoked_at timestamptz`, `created_at timestamptz` | `UNIQUE(token_hash)`; `INDEX(organization_id, expires_at)`; FK `organization_id -> organizations(id) ON DELETE CASCADE`. |
| `student_groups` | Учебные группы кураторов (`CURATOR`). | `id uuid PK`, `organization_id uuid NOT NULL`, `curator_user_id uuid NOT NULL`, `name varchar(160) NOT NULL`, `invite_code varchar(16) NOT NULL`, `deleted_at timestamptz`, `created_at/updated_at timestamptz` | `UNIQUE(invite_code) WHERE deleted_at IS NULL`; `INDEX(organization_id, curator_user_id)`; FK `organization_id -> organizations(id) ON DELETE RESTRICT`. |
| `group_memberships` | Состав учебных групп (связь студентов с группами). | `id uuid PK`, `group_id uuid NOT NULL`, `student_id uuid NOT NULL`, `joined_at timestamptz NOT NULL` | `UNIQUE(group_id, student_id)`; `INDEX(student_id)`; FK `group_id -> student_groups(id) ON DELETE CASCADE`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`. |
| `curator_notes` | Приватные заметки куратора по прогрессу и рискам студента в группе. | `id uuid PK`, `organization_id uuid NOT NULL`, `group_id uuid NOT NULL`, `student_id uuid NOT NULL`, `author_user_id uuid NOT NULL`, `content text NOT NULL`, `created_at/updated_at timestamptz` | `INDEX(organization_id, group_id, student_id)`; FK `group_id -> student_groups(id) ON DELETE CASCADE`; FK `student_id -> student_profiles(user_id) ON DELETE CASCADE`. |

### Группа K. System FileAssets, AuditLogs, FeatureFlags & Settings (4 таблицы)

| Таблица | Назначение и обоснование | Ключевые колонки и типы PostgreSQL | Уникальности, индексы, FK и delete-правила |
| --- | --- | --- | --- |
| `file_assets` | Метаданные всех файлов в S3/MinIO (вложения работ, документы поступления, уставные документы, PDF-сертификаты). | `id uuid PK`, `owner_user_id uuid NOT NULL`, `organization_id uuid`, `bucket varchar(64) NOT NULL`, `storage_key varchar(512) NOT NULL`, `original_filename varchar(255) NOT NULL`, `mime_type varchar(128) NOT NULL`, `size_bytes bigint NOT NULL`, `sha256 varchar(64)`, `status file_asset_status_enum NOT NULL DEFAULT 'PENDING'` (`PENDING\|UPLOADED\|DELETED`), `deleted_at timestamptz`, `created_at timestamptz` | `UNIQUE(bucket, storage_key)`; `INDEX(owner_user_id, created_at DESC)`; `INDEX(organization_id)`. |
| `audit_logs` | Неизменяемый (append-only) журнал безопасности и действий операторов/ролей. | `id uuid PK`, `actor_user_id uuid`, `actor_role user_role_enum`, `organization_id uuid`, `action varchar(96) NOT NULL`, `target_type varchar(64) NOT NULL`, `target_id varchar(128) NOT NULL`, `severity audit_severity_enum NOT NULL DEFAULT 'INFO'` (`INFO\|WARNING\|CRITICAL`), `ip_hash varchar(64)`, `correlation_id varchar(64)`, `metadata jsonb NOT NULL DEFAULT '{}'`, `created_at timestamptz NOT NULL` | `INDEX(created_at DESC)`; `INDEX(actor_user_id, created_at DESC)`; `INDEX(target_type, target_id)`; `INDEX(severity, created_at DESC)`. |
| `feature_flags` | Динамические переключатели функциональности (например, включение AI-провайдера, hh.ru sync, новых модулей). | `key varchar(80) PK`, `description text NOT NULL`, `is_enabled boolean NOT NULL DEFAULT false`, `rollout_json jsonb`, `updated_by_admin_id uuid`, `updated_at timestamptz NOT NULL` | PK `key`. |
| `system_settings` | Системные параметры платформы (лимиты AI-запросов в день, TTL кодов, параметры приёмной кампании). | `key varchar(80) PK`, `value_json jsonb NOT NULL`, `description text`, `updated_by_admin_id uuid`, `updated_at timestamptz NOT NULL` | PK `key`. |

---

## 4. Обоснование осознанных консолидаций (без «пустых» таблиц)

1. **`verification_tokens`** объединяет подтверждение email и сброс пароля через enum `type` — идентичный жизненный цикл (`token_hash`, `expires_at`, `consumed_at`).
2. **`courses`** покрывает и профессиональные пробы, и образовательные курсы (различие выражается метаданными и привязкой к специальностям/уровням, как в `DATA_MODEL.md`).
3. **`student_skill_profiles`** хранит текущий снимок для мгновенного `O(1)` расчёта совпадений специальностей и контекста ИИ «Нави», в то время как `diagnostic_results` хранит полную историю попыток.
4. **Отдельной таблицы `roles` / `permissions` нет:** роли и 5 подролей фиксированы доменными enum PostgreSQL и матрицей в `@career-nav/domain`, что исключает дрейф прав и лишние JOIN-ы на каждом запросе.
