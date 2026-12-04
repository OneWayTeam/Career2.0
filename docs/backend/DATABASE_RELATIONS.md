# Матрица связей и полная ER-диаграмма БД — Career Navigator 2.0

> **Источник истины:** программно верифицировано по [`apps/api/prisma/schema.prisma`](../../apps/api/prisma/schema.prisma) и [`migration.sql`](../../apps/api/prisma/migrations/20261204000000_init/migration.sql)  
> **Покрытие:** все **65 моделей PostgreSQL** и все **90 внешних ключей (`FOREIGN KEY`)** 1:1 со схемой БД  
> **Связанные документы:** [DATABASE_DESIGN.md](./DATABASE_DESIGN.md), [DATABASE_TABLES.md](./DATABASE_TABLES.md), [ADR-B02](./ADR/ADR-B02-postgresql-prisma-schema.md).

---

## 1. Политика ссылочной целостности (`ON DELETE` / `ON UPDATE`)

В схеме определено **90 внешних ключей**:

- **`ON DELETE CASCADE` (53 связей):** применяется для строго подчинённых элементов агрегата (сессии, одноразовые токены, профили ролей, варианты/ответы диагностики, шаги дорожной карты, сообщения ИИ, баллы по критериям, сохранённые вакансии, push-токены).
- **`ON DELETE RESTRICT` (27 связей):** защищает от удаления бизнес-значимые записи и юридический/образовательный след (организации с курсами и заявками, пользователи с подписанными согласиями и файлами, специальности с заявками, курсы с зачислениями и сертификатами).
- **`ON DELETE SET NULL` (10 связей):** используется для необязательных ссылок (выбранный активный ребёнок у родителя, проверяющий заявки/работы сотрудник, целевая специальность в дорожной карте, актёр в аудит-логе при удалении записи).
- **`ON UPDATE CASCADE`:** включён для всех внешних ключей на уровне PostgreSQL.

---

## 2. Полная матрица внешних ключей (90 FK)

| # | Дочерняя таблица | Колонка FK | Родительская таблица | Ключ родителя | Кардинальность | Nullable | `ON DELETE` | `ON UPDATE` | Поле Prisma |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `sessions` | `user_id` | `users` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `user` |
| 2 | `verification_tokens` | `user_id` | `users` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `user` |
| 3 | `user_mfa_secrets` | `user_id` | `users` | `id` | `1:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `user` |
| 4 | `student_profiles` | `user_id` | `users` | `id` | `1:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `user` |
| 5 | `student_profiles` | `enrolled_organization_id` | `organizations` | `id` | `N:1` | `NULL` | `SET NULL` | `CASCADE` | `enrolledOrganization` |
| 6 | `student_profiles` | `enrolled_specialty_id` | `specialties` | `id` | `N:1` | `NULL` | `SET NULL` | `CASCADE` | `enrolledSpecialty` |
| 7 | `parent_profiles` | `user_id` | `users` | `id` | `1:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `user` |
| 8 | `parent_profiles` | `active_child_id` | `student_profiles` | `user_id` | `N:1` | `NULL` | `SET NULL` | `CASCADE` | `activeChild` |
| 9 | `legal_documents` | `published_by_admin_id` | `users` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `publishedByAdmin` |
| 10 | `consents` | `document_id` | `legal_documents` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `document` |
| 11 | `consents` | `subject_user_id` | `users` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `subjectUser` |
| 12 | `consents` | `signer_user_id` | `users` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `signerUser` |
| 13 | `parent_access_codes` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 14 | `parent_child_links` | `parent_id` | `parent_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `parent` |
| 15 | `parent_child_links` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 16 | `diagnostic_questions` | `diagnostic_id` | `diagnostics` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `diagnostic` |
| 17 | `diagnostic_questions` | `primary_skill_id` | `skills` | `id` | `N:1` | `NULL` | `SET NULL` | `CASCADE` | `primarySkill` |
| 18 | `diagnostic_options` | `question_id` | `diagnostic_questions` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `question` |
| 19 | `diagnostic_weight_matrix` | `option_id` | `diagnostic_options` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `option` |
| 20 | `diagnostic_weight_matrix` | `skill_id` | `skills` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `skill` |
| 21 | `diagnostic_attempts` | `diagnostic_id` | `diagnostics` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `diagnostic` |
| 22 | `diagnostic_attempts` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 23 | `diagnostic_answers` | `attempt_id` | `diagnostic_attempts` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `attempt` |
| 24 | `diagnostic_answers` | `question_id` | `diagnostic_questions` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `question` |
| 25 | `diagnostic_results` | `attempt_id` | `diagnostic_attempts` | `id` | `1:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `attempt` |
| 26 | `student_skill_profiles` | `student_id` | `student_profiles` | `user_id` | `1:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 27 | `student_skill_profiles` | `last_result_id` | `diagnostic_results` | `id` | `N:1` | `NULL` | `SET NULL` | `CASCADE` | `lastResult` |
| 28 | `specialties` | `organization_id` | `organizations` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `organization` |
| 29 | `specialty_passing_scores` | `specialty_id` | `specialties` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `specialty` |
| 30 | `enrollment_requests` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `student` |
| 31 | `enrollment_requests` | `organization_id` | `organizations` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `organization` |
| 32 | `enrollment_requests` | `specialty_id` | `specialties` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `specialty` |
| 33 | `enrollment_requests` | `reviewer_user_id` | `users` | `id` | `N:1` | `NULL` | `SET NULL` | `CASCADE` | `reviewer` |
| 34 | `courses` | `organization_id` | `organizations` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `organization` |
| 35 | `courses` | `created_by_user_id` | `users` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `createdBy` |
| 36 | `course_specialties` | `course_id` | `courses` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `course` |
| 37 | `course_specialties` | `specialty_id` | `specialties` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `specialty` |
| 38 | `lessons` | `course_id` | `courses` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `course` |
| 39 | `course_enrollments` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 40 | `course_enrollments` | `course_id` | `courses` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `course` |
| 41 | `lesson_completions` | `enrollment_id` | `course_enrollments` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `enrollment` |
| 42 | `lesson_completions` | `lesson_id` | `lessons` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `lesson` |
| 43 | `lesson_completions` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 44 | `assignments` | `course_id` | `courses` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `course` |
| 45 | `assignments` | `lesson_id` | `lessons` | `id` | `1:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `lesson` |
| 46 | `rubrics` | `assignment_id` | `assignments` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `assignment` |
| 47 | `rubric_criteria` | `rubric_id` | `rubrics` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `rubric` |
| 48 | `assignment_submissions` | `assignment_id` | `assignments` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `assignment` |
| 49 | `assignment_submissions` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 50 | `assignment_submissions` | `organization_id` | `organizations` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `organization` |
| 51 | `assignment_submissions` | `reviewer_user_id` | `users` | `id` | `N:1` | `NULL` | `SET NULL` | `CASCADE` | `reviewer` |
| 52 | `submission_rubric_scores` | `submission_id` | `assignment_submissions` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `submission` |
| 53 | `submission_rubric_scores` | `criterion_id` | `rubric_criteria` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `criterion` |
| 54 | `submission_messages` | `submission_id` | `assignment_submissions` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `submission` |
| 55 | `submission_messages` | `sender_user_id` | `users` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `sender` |
| 56 | `certificates` | `enrollment_id` | `course_enrollments` | `id` | `1:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `enrollment` |
| 57 | `certificates` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 58 | `certificates` | `course_id` | `courses` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `course` |
| 59 | `certificates` | `organization_id` | `organizations` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `organization` |
| 60 | `career_roadmaps` | `student_id` | `student_profiles` | `user_id` | `1:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 61 | `career_roadmaps` | `current_goal_specialty_id` | `specialties` | `id` | `N:1` | `NULL` | `SET NULL` | `CASCADE` | `currentGoalSpecialty` |
| 62 | `roadmap_steps` | `roadmap_id` | `career_roadmaps` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `roadmap` |
| 63 | `xp_transactions` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 64 | `student_streaks` | `student_id` | `student_profiles` | `user_id` | `1:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 65 | `student_achievements` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 66 | `student_achievements` | `achievement_id` | `achievements` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `achievement` |
| 67 | `ai_conversations` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 68 | `ai_messages` | `conversation_id` | `ai_conversations` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `conversation` |
| 69 | `ai_user_memory` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 70 | `ai_tool_calls` | `message_id` | `ai_messages` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `message` |
| 71 | `ai_grading_jobs` | `submission_id` | `assignment_submissions` | `id` | `1:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `submission` |
| 72 | `ai_usage_logs` | `user_id` | `users` | `id` | `N:1` | `NULL` | `SET NULL` | `CASCADE` | `user` |
| 73 | `saved_vacancies` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 74 | `saved_vacancies` | `vacancy_id` | `vacancy_cache` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `vacancy` |
| 75 | `notifications` | `user_id` | `users` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `user` |
| 76 | `notification_preferences` | `user_id` | `users` | `id` | `1:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `user` |
| 77 | `device_tokens` | `user_id` | `users` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `user` |
| 78 | `org_verifications` | `organization_id` | `organizations` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `organization` |
| 79 | `org_members` | `user_id` | `users` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `user` |
| 80 | `org_members` | `organization_id` | `organizations` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `organization` |
| 81 | `org_invites` | `organization_id` | `organizations` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `organization` |
| 82 | `student_groups` | `organization_id` | `organizations` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `organization` |
| 83 | `group_memberships` | `group_id` | `student_groups` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `group` |
| 84 | `group_memberships` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 85 | `curator_notes` | `organization_id` | `organizations` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `organization` |
| 86 | `curator_notes` | `group_id` | `student_groups` | `id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `group` |
| 87 | `curator_notes` | `student_id` | `student_profiles` | `user_id` | `N:1` | `NOT NULL` | `CASCADE` | `CASCADE` | `student` |
| 88 | `curator_notes` | `author_user_id` | `users` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `author` |
| 89 | `file_assets` | `owner_user_id` | `users` | `id` | `N:1` | `NOT NULL` | `RESTRICT` | `CASCADE` | `owner` |
| 90 | `audit_logs` | `actor_user_id` | `users` | `id` | `N:1` | `NULL` | `SET NULL` | `CASCADE` | `actor` |

---

## 3. Сводка изолированных системных и аналитических таблиц без FK (5 таблиц)

Следующие таблицы намеренно не связаны жёсткими внешними ключами `FOREIGN KEY` (чтобы сохранять независимость версий промптов, журнала инцидентов безопасности ИИ и глобальных системных настроек даже при ротации или удалении аккаунтов администраторов/пользователей):

| Таблица PostgreSQL | Модель Prisma | Причина отсутствия жёсткого FK |
| --- | --- | --- |
| `ai_prompt_templates` | `AiPromptTemplate` | Хранит опциональный `created_by_admin_id` как справочный UUID без блокировки ротации администраторов; шаблоны остаются доступными при любом состоянии таблицы `users`. |
| `ai_safety_events` | `AiSafetyEvent` | Журнал безопасности ИИ (инъекции, квоты, minor-safety) обязан записываться безотказно даже при невалидном/удалённом контексте сессии. |
| `market_analytics_snapshots` | `MarketAnalyticsSnapshot` | Региональные срезы аналитики рынка труда (`(region, snapshot_date)`) являются общими справочно-аналитическими агрегатами платформы и не привязаны к конкретному пользователю или организации. |
| `feature_flags` | `FeatureFlag` | Глобальные переключатели функциональности читаются на старте и в рантайме независимо от пользовательских таблиц. |
| `system_settings` | `SystemSetting` | Системные параметры конфигурации (`admission.active_year`, `ai.daily_token_limit` и др.) являются корневыми настройками уровня платформы. |

---

## 4. Полная программно верифицированная ER-диаграмма (все 65 таблиц)

Диаграмма ниже сгенерирована напрямую из `apps/api/prisma/schema.prisma` и включает **все 65 таблиц PostgreSQL** и **все 90 связей FK**:

```mermaid
erDiagram
    users {
        uuid id PK
        varchar_255 email
        text password_hash
    }
    sessions {
        uuid id PK
        uuid user_id FK
        uuid token_family_id
        varchar_64 refresh_token_hash UK
    }
    verification_tokens {
        uuid id PK
        uuid user_id FK
        verification_token_type_enum type
        varchar_64 token_hash UK
    }
    user_mfa_secrets {
        uuid id PK
        uuid user_id FK
        text secret_encrypted
    }
    student_profiles {
        uuid user_id "PK, FK"
        date birth_date
        boolean is_minor
        uuid enrolled_organization_id FK
        uuid enrolled_specialty_id FK
    }
    parent_profiles {
        uuid user_id "PK, FK"
        uuid active_child_id FK
        timestamptz updated_at
    }
    legal_documents {
        uuid id PK
        legal_doc_type_enum type
        varchar_32 version
        uuid published_by_admin_id FK
    }
    consents {
        uuid id PK
        uuid document_id FK
        legal_doc_type_enum document_type
        uuid subject_user_id FK
        uuid signer_user_id FK
    }
    parent_access_codes {
        uuid id PK
        varchar_16 code UK
        uuid student_id FK
    }
    parent_child_links {
        uuid id PK
        uuid parent_id FK
        uuid student_id FK
    }
    skills {
        uuid id PK
        varchar_64 code UK
        varchar_160 name
    }
    diagnostics {
        uuid id PK
        varchar_80 slug
        varchar_255 title
    }
    diagnostic_questions {
        uuid id PK
        uuid diagnostic_id FK
        integer order_index
        uuid primary_skill_id FK
    }
    diagnostic_options {
        uuid id PK
        uuid question_id FK
        integer order_index
    }
    diagnostic_weight_matrix {
        uuid id PK
        uuid option_id FK
        uuid skill_id FK
    }
    diagnostic_attempts {
        uuid id PK
        uuid diagnostic_id FK
        uuid student_id FK
    }
    diagnostic_answers {
        uuid id PK
        uuid attempt_id FK
        uuid question_id FK
    }
    diagnostic_results {
        uuid id PK
        uuid attempt_id FK
        uuid student_id
    }
    student_skill_profiles {
        uuid student_id "PK, FK"
        jsonb hard_skills
        jsonb soft_skills
        uuid last_result_id FK
    }
    specialties {
        uuid id PK
        uuid organization_id FK
        varchar_24 code
    }
    specialty_passing_scores {
        uuid id PK
        uuid specialty_id FK
        smallint year
    }
    enrollment_requests {
        uuid id PK
        uuid student_id FK
        uuid organization_id FK
        uuid specialty_id FK
        uuid reviewer_user_id FK
    }
    courses {
        uuid id PK
        uuid organization_id FK
        varchar_255 title
        uuid created_by_user_id FK
    }
    course_specialties {
        uuid id PK
        uuid course_id FK
        uuid specialty_id FK
    }
    lessons {
        uuid id PK
        uuid course_id FK
        integer module_order
    }
    course_enrollments {
        uuid id PK
        uuid student_id FK
        uuid course_id FK
    }
    lesson_completions {
        uuid id PK
        uuid enrollment_id FK
        uuid lesson_id FK
        uuid student_id FK
    }
    assignments {
        uuid id PK
        uuid course_id FK
        uuid lesson_id FK
    }
    rubrics {
        uuid id PK
        uuid assignment_id FK
        integer version
    }
    rubric_criteria {
        uuid id PK
        uuid rubric_id FK
        integer order_index
    }
    assignment_submissions {
        uuid id PK
        uuid assignment_id FK
        uuid student_id FK
        uuid organization_id FK
        uuid reviewer_user_id FK
    }
    submission_rubric_scores {
        uuid id PK
        uuid submission_id FK
        uuid criterion_id FK
    }
    submission_messages {
        uuid id PK
        uuid submission_id FK
        uuid sender_user_id FK
    }
    certificates {
        uuid id PK
        uuid enrollment_id FK
        uuid student_id FK
        uuid course_id FK
        uuid organization_id FK
        varchar_64 certificate_number UK
    }
    career_roadmaps {
        uuid id PK
        uuid student_id FK
        varchar_255 current_goal_title
        uuid current_goal_specialty_id FK
    }
    roadmap_steps {
        uuid id PK
        uuid roadmap_id FK
        integer unit_order
    }
    xp_transactions {
        uuid id PK
        uuid student_id FK
        integer amount
    }
    student_streaks {
        uuid student_id "PK, FK"
        integer current_streak_days
        integer longest_streak_days
    }
    achievements {
        uuid id PK
        varchar_64 code UK
        achievement_type_enum type
    }
    student_achievements {
        uuid id PK
        uuid student_id FK
        uuid achievement_id FK
    }
    ai_conversations {
        uuid id PK
        uuid student_id FK
        varchar_255 title
    }
    ai_messages {
        uuid id PK
        uuid conversation_id FK
        ai_message_sender_enum sender
    }
    ai_user_memory {
        uuid id PK
        uuid student_id FK
        varchar_80 memory_key
    }
    ai_prompt_templates {
        uuid id PK
        varchar_80 slug
        integer version
    }
    ai_tool_calls {
        uuid id PK
        uuid message_id FK
        varchar_80 tool_name
    }
    ai_grading_jobs {
        uuid id PK
        uuid submission_id FK
        uuid rubric_id
    }
    ai_usage_logs {
        uuid id PK
        uuid user_id FK
        ai_prompt_purpose_enum purpose
    }
    ai_safety_events {
        uuid id PK
        uuid user_id
        uuid conversation_id
    }
    vacancy_cache {
        uuid id PK
        varchar_24 source
        varchar_80 external_id
    }
    saved_vacancies {
        uuid id PK
        uuid student_id FK
        uuid vacancy_id FK
    }
    market_analytics_snapshots {
        uuid id PK
        varchar_120 region
        date snapshot_date
    }
    notifications {
        uuid id PK
        uuid user_id FK
        notification_category_enum category
    }
    notification_preferences {
        uuid user_id "PK, FK"
        boolean learning
        boolean admission
    }
    device_tokens {
        uuid id PK
        uuid user_id FK
        varchar_512 token
    }
    organizations {
        uuid id PK
        varchar_120 short_name
        varchar_300 full_name
    }
    org_verifications {
        uuid id PK
        uuid organization_id FK
        uuid submitted_by_user_id
    }
    org_members {
        uuid id PK
        uuid user_id FK
        uuid organization_id FK
    }
    org_invites {
        uuid id PK
        uuid organization_id FK
        uuid created_by_user_id
        varchar_64 token_hash UK
    }
    student_groups {
        uuid id PK
        uuid organization_id FK
        uuid curator_user_id
    }
    group_memberships {
        uuid id PK
        uuid group_id FK
        uuid student_id FK
    }
    curator_notes {
        uuid id PK
        uuid organization_id FK
        uuid group_id FK
        uuid student_id FK
        uuid author_user_id FK
    }
    file_assets {
        uuid id PK
        uuid owner_user_id FK
        uuid organization_id
    }
    audit_logs {
        uuid id PK
        uuid actor_user_id FK
        user_role_enum actor_role
    }
    feature_flags {
        uuid id PK
        varchar_80 key UK
        text description
    }
    system_settings {
        uuid id PK
        varchar_80 key UK
        jsonb value_json
    }

    users ||--o{ sessions : "user_id (CASCADE)"
    users ||--o{ verification_tokens : "user_id (CASCADE)"
    users ||--o| user_mfa_secrets : "user_id (CASCADE)"
    users ||--o| student_profiles : "user_id (CASCADE)"
    organizations |o--o{ student_profiles : "enrolled_organization_id (SET NULL)"
    specialties |o--o{ student_profiles : "enrolled_specialty_id (SET NULL)"
    users ||--o| parent_profiles : "user_id (CASCADE)"
    student_profiles |o--o{ parent_profiles : "active_child_id (SET NULL)"
    users ||--o{ legal_documents : "published_by_admin_id (RESTRICT)"
    legal_documents ||--o{ consents : "document_id (RESTRICT)"
    users ||--o{ consents : "subject_user_id (RESTRICT)"
    users ||--o{ consents : "signer_user_id (RESTRICT)"
    student_profiles ||--o{ parent_access_codes : "student_id (CASCADE)"
    parent_profiles ||--o{ parent_child_links : "parent_id (CASCADE)"
    student_profiles ||--o{ parent_child_links : "student_id (CASCADE)"
    diagnostics ||--o{ diagnostic_questions : "diagnostic_id (CASCADE)"
    skills |o--o{ diagnostic_questions : "primary_skill_id (SET NULL)"
    diagnostic_questions ||--o{ diagnostic_options : "question_id (CASCADE)"
    diagnostic_options ||--o{ diagnostic_weight_matrix : "option_id (CASCADE)"
    skills ||--o{ diagnostic_weight_matrix : "skill_id (RESTRICT)"
    diagnostics ||--o{ diagnostic_attempts : "diagnostic_id (RESTRICT)"
    student_profiles ||--o{ diagnostic_attempts : "student_id (CASCADE)"
    diagnostic_attempts ||--o{ diagnostic_answers : "attempt_id (CASCADE)"
    diagnostic_questions ||--o{ diagnostic_answers : "question_id (RESTRICT)"
    diagnostic_attempts ||--o| diagnostic_results : "attempt_id (CASCADE)"
    student_profiles ||--o| student_skill_profiles : "student_id (CASCADE)"
    diagnostic_results |o--o{ student_skill_profiles : "last_result_id (SET NULL)"
    organizations ||--o{ specialties : "organization_id (RESTRICT)"
    specialties ||--o{ specialty_passing_scores : "specialty_id (CASCADE)"
    student_profiles ||--o{ enrollment_requests : "student_id (RESTRICT)"
    organizations ||--o{ enrollment_requests : "organization_id (RESTRICT)"
    specialties ||--o{ enrollment_requests : "specialty_id (RESTRICT)"
    users |o--o{ enrollment_requests : "reviewer_user_id (SET NULL)"
    organizations ||--o{ courses : "organization_id (RESTRICT)"
    users ||--o{ courses : "created_by_user_id (RESTRICT)"
    courses ||--o{ course_specialties : "course_id (CASCADE)"
    specialties ||--o{ course_specialties : "specialty_id (CASCADE)"
    courses ||--o{ lessons : "course_id (CASCADE)"
    student_profiles ||--o{ course_enrollments : "student_id (CASCADE)"
    courses ||--o{ course_enrollments : "course_id (RESTRICT)"
    course_enrollments ||--o{ lesson_completions : "enrollment_id (CASCADE)"
    lessons ||--o{ lesson_completions : "lesson_id (CASCADE)"
    student_profiles ||--o{ lesson_completions : "student_id (CASCADE)"
    courses ||--o{ assignments : "course_id (CASCADE)"
    lessons ||--o| assignments : "lesson_id (CASCADE)"
    assignments ||--o{ rubrics : "assignment_id (CASCADE)"
    rubrics ||--o{ rubric_criteria : "rubric_id (CASCADE)"
    assignments ||--o{ assignment_submissions : "assignment_id (RESTRICT)"
    student_profiles ||--o{ assignment_submissions : "student_id (CASCADE)"
    organizations ||--o{ assignment_submissions : "organization_id (RESTRICT)"
    users |o--o{ assignment_submissions : "reviewer_user_id (SET NULL)"
    assignment_submissions ||--o{ submission_rubric_scores : "submission_id (CASCADE)"
    rubric_criteria ||--o{ submission_rubric_scores : "criterion_id (RESTRICT)"
    assignment_submissions ||--o{ submission_messages : "submission_id (CASCADE)"
    users ||--o{ submission_messages : "sender_user_id (RESTRICT)"
    course_enrollments ||--o| certificates : "enrollment_id (RESTRICT)"
    student_profiles ||--o{ certificates : "student_id (CASCADE)"
    courses ||--o{ certificates : "course_id (RESTRICT)"
    organizations ||--o{ certificates : "organization_id (RESTRICT)"
    student_profiles ||--o| career_roadmaps : "student_id (CASCADE)"
    specialties |o--o{ career_roadmaps : "current_goal_specialty_id (SET NULL)"
    career_roadmaps ||--o{ roadmap_steps : "roadmap_id (CASCADE)"
    student_profiles ||--o{ xp_transactions : "student_id (CASCADE)"
    student_profiles ||--o| student_streaks : "student_id (CASCADE)"
    student_profiles ||--o{ student_achievements : "student_id (CASCADE)"
    achievements ||--o{ student_achievements : "achievement_id (RESTRICT)"
    student_profiles ||--o{ ai_conversations : "student_id (CASCADE)"
    ai_conversations ||--o{ ai_messages : "conversation_id (CASCADE)"
    student_profiles ||--o{ ai_user_memory : "student_id (CASCADE)"
    ai_messages ||--o{ ai_tool_calls : "message_id (CASCADE)"
    assignment_submissions ||--o| ai_grading_jobs : "submission_id (CASCADE)"
    users |o--o{ ai_usage_logs : "user_id (SET NULL)"
    student_profiles ||--o{ saved_vacancies : "student_id (CASCADE)"
    vacancy_cache ||--o{ saved_vacancies : "vacancy_id (CASCADE)"
    users ||--o{ notifications : "user_id (CASCADE)"
    users ||--o| notification_preferences : "user_id (CASCADE)"
    users ||--o{ device_tokens : "user_id (CASCADE)"
    organizations ||--o{ org_verifications : "organization_id (CASCADE)"
    users ||--o{ org_members : "user_id (CASCADE)"
    organizations ||--o{ org_members : "organization_id (RESTRICT)"
    organizations ||--o{ org_invites : "organization_id (CASCADE)"
    organizations ||--o{ student_groups : "organization_id (RESTRICT)"
    student_groups ||--o{ group_memberships : "group_id (CASCADE)"
    student_profiles ||--o{ group_memberships : "student_id (CASCADE)"
    organizations ||--o{ curator_notes : "organization_id (RESTRICT)"
    student_groups ||--o{ curator_notes : "group_id (CASCADE)"
    student_profiles ||--o{ curator_notes : "student_id (CASCADE)"
    users ||--o{ curator_notes : "author_user_id (RESTRICT)"
    users ||--o{ file_assets : "owner_user_id (RESTRICT)"
    users |o--o{ audit_logs : "actor_user_id (SET NULL)"
```
