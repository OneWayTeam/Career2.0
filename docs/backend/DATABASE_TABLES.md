# Каталог таблиц PostgreSQL — Career Navigator 2.0 (Карьерный навигатор ГУАП)

> **Источник истины:** [`apps/api/prisma/schema.prisma`](../../apps/api/prisma/schema.prisma) и миграция [`apps/api/prisma/migrations/20261204000000_init/migration.sql`](../../apps/api/prisma/migrations/20261204000000_init/migration.sql)  
> **СУБД:** PostgreSQL 16 (`pgcrypto`, `pg_trgm`) + Prisma ORM `^6.6.0`  
> **Объём схемы:** **65 таблиц** в 11 доменных группах (`A–K`) и **40 перечислений (`ENUM`)**  
> **Связанные документы:** [DATABASE_DESIGN.md](./DATABASE_DESIGN.md), [DATABASE_RELATIONS.md](./DATABASE_RELATIONS.md), [ADR-B02](./ADR/ADR-B02-postgresql-prisma-schema.md).

---

## 1. Сводный индекс всех 65 таблиц PostgreSQL

| # | Таблица PostgreSQL | Модель Prisma | Доменная группа | PK | Кол-во полей | Кол-во FK | Мягкое удаление (`deleted_at`) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | [`users`](#1-users) | `User` | A: Users & Auth | `id` | 15 | 0 | Да |
| 2 | [`sessions`](#2-sessions) | `Session` | A: Users & Auth | `id` | 15 | 1 | Нет |
| 3 | [`verification_tokens`](#3-verification-tokens) | `VerificationToken` | A: Users & Auth | `id` | 7 | 1 | Нет |
| 4 | [`user_mfa_secrets`](#4-user-mfa-secrets) | `UserMfaSecret` | A: Users & Auth | `id` | 9 | 1 | Нет |
| 5 | [`student_profiles`](#5-student-profiles) | `StudentProfile` | A: Users & Auth | `user_id` | 16 | 3 | Нет |
| 6 | [`parent_profiles`](#6-parent-profiles) | `ParentProfile` | A: Users & Auth | `user_id` | 3 | 2 | Нет |
| 7 | [`legal_documents`](#7-legal-documents) | `LegalDocument` | B: Legal, Consents & Parent Linking | `id` | 9 | 1 | Нет |
| 8 | [`consents`](#8-consents) | `Consent` | B: Legal, Consents & Parent Linking | `id` | 14 | 3 | Нет |
| 9 | [`parent_access_codes`](#9-parent-access-codes) | `ParentAccessCode` | B: Legal, Consents & Parent Linking | `id` | 9 | 1 | Нет |
| 10 | [`parent_child_links`](#10-parent-child-links) | `ParentChildLink` | B: Legal, Consents & Parent Linking | `id` | 10 | 2 | Нет |
| 11 | [`skills`](#11-skills) | `Skill` | C: Diagnostics 100+ Question Bank & Weight Matrix | `id` | 7 | 0 | Нет |
| 12 | [`diagnostics`](#12-diagnostics) | `Diagnostic` | C: Diagnostics 100+ Question Bank & Weight Matrix | `id` | 10 | 0 | Нет |
| 13 | [`diagnostic_questions`](#13-diagnostic-questions) | `DiagnosticQuestion` | C: Diagnostics 100+ Question Bank & Weight Matrix | `id` | 15 | 2 | Нет |
| 14 | [`diagnostic_options`](#14-diagnostic-options) | `DiagnosticOption` | C: Diagnostics 100+ Question Bank & Weight Matrix | `id` | 5 | 1 | Нет |
| 15 | [`diagnostic_weight_matrix`](#15-diagnostic-weight-matrix) | `DiagnosticWeightMatrix` | C: Diagnostics 100+ Question Bank & Weight Matrix | `id` | 4 | 2 | Нет |
| 16 | [`diagnostic_attempts`](#16-diagnostic-attempts) | `DiagnosticAttempt` | C: Diagnostics 100+ Question Bank & Weight Matrix | `id` | 9 | 2 | Нет |
| 17 | [`diagnostic_answers`](#17-diagnostic-answers) | `DiagnosticAnswer` | C: Diagnostics 100+ Question Bank & Weight Matrix | `id` | 6 | 2 | Нет |
| 18 | [`diagnostic_results`](#18-diagnostic-results) | `DiagnosticResult` | C: Diagnostics 100+ Question Bank & Weight Matrix | `id` | 9 | 1 | Нет |
| 19 | [`student_skill_profiles`](#19-student-skill-profiles) | `StudentSkillProfile` | C: Diagnostics 100+ Question Bank & Weight Matrix | `student_id` | 6 | 2 | Нет |
| 20 | [`specialties`](#20-specialties) | `Specialty` | D: Specialties, 9/11 Passing Scores & Admission Confirmation | `id` | 15 | 1 | Да |
| 21 | [`specialty_passing_scores`](#21-specialty-passing-scores) | `SpecialtyPassingScore` | D: Specialties, 9/11 Passing Scores & Admission Confirmation | `id` | 11 | 1 | Нет |
| 22 | [`enrollment_requests`](#22-enrollment-requests) | `EnrollmentRequest` | D: Specialties, 9/11 Passing Scores & Admission Confirmation | `id` | 13 | 4 | Нет |
| 23 | [`courses`](#23-courses) | `Course` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 15 | 2 | Да |
| 24 | [`course_specialties`](#24-course-specialties) | `CourseSpecialty` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 3 | 2 | Нет |
| 25 | [`lessons`](#25-lessons) | `Lesson` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 18 | 1 | Да |
| 26 | [`course_enrollments`](#26-course-enrollments) | `CourseEnrollment` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 8 | 2 | Нет |
| 27 | [`lesson_completions`](#27-lesson-completions) | `LessonCompletion` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 6 | 3 | Нет |
| 28 | [`assignments`](#28-assignments) | `Assignment` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 13 | 2 | Да |
| 29 | [`rubrics`](#29-rubrics) | `Rubric` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 6 | 1 | Нет |
| 30 | [`rubric_criteria`](#30-rubric-criteria) | `RubricCriterion` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 6 | 1 | Нет |
| 31 | [`assignment_submissions`](#31-assignment-submissions) | `AssignmentSubmission` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 16 | 4 | Нет |
| 32 | [`submission_rubric_scores`](#32-submission-rubric-scores) | `SubmissionRubricScore` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 7 | 2 | Нет |
| 33 | [`submission_messages`](#33-submission-messages) | `SubmissionMessage` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 6 | 2 | Нет |
| 34 | [`certificates`](#34-certificates) | `Certificate` | E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates | `id` | 8 | 4 | Нет |
| 35 | [`career_roadmaps`](#35-career-roadmaps) | `CareerRoadmap` | F: Roadmap & Gamification | `id` | 6 | 2 | Нет |
| 36 | [`roadmap_steps`](#36-roadmap-steps) | `RoadmapStep` | F: Roadmap & Gamification | `id` | 12 | 1 | Нет |
| 37 | [`xp_transactions`](#37-xp-transactions) | `XpTransaction` | F: Roadmap & Gamification | `id` | 7 | 1 | Нет |
| 38 | [`student_streaks`](#38-student-streaks) | `StudentStreak` | F: Roadmap & Gamification | `student_id` | 5 | 1 | Нет |
| 39 | [`achievements`](#39-achievements) | `Achievement` | F: Roadmap & Gamification | `id` | 8 | 0 | Нет |
| 40 | [`student_achievements`](#40-student-achievements) | `StudentAchievement` | F: Roadmap & Gamification | `id` | 6 | 2 | Нет |
| 41 | [`ai_conversations`](#41-ai-conversations) | `AiConversation` | G: AI Conversations, Memory, Prompts, Tools, Grading, Usage & Safety | `id` | 8 | 1 | Да |
| 42 | [`ai_messages`](#42-ai-messages) | `AiMessage` | G: AI Conversations, Memory, Prompts, Tools, Grading, Usage & Safety | `id` | 10 | 1 | Нет |
| 43 | [`ai_user_memory`](#43-ai-user-memory) | `AiUserMemory` | G: AI Conversations, Memory, Prompts, Tools, Grading, Usage & Safety | `id` | 7 | 1 | Нет |
| 44 | [`ai_prompt_templates`](#44-ai-prompt-templates) | `AiPromptTemplate` | G: AI Conversations, Memory, Prompts, Tools, Grading, Usage & Safety | `id` | 9 | 0 | Нет |
| 45 | [`ai_tool_calls`](#45-ai-tool-calls) | `AiToolCall` | G: AI Conversations, Memory, Prompts, Tools, Grading, Usage & Safety | `id` | 8 | 1 | Нет |
| 46 | [`ai_grading_jobs`](#46-ai-grading-jobs) | `AiGradingJob` | G: AI Conversations, Memory, Prompts, Tools, Grading, Usage & Safety | `id` | 13 | 1 | Нет |
| 47 | [`ai_usage_logs`](#47-ai-usage-logs) | `AiUsageLog` | G: AI Conversations, Memory, Prompts, Tools, Grading, Usage & Safety | `id` | 13 | 1 | Нет |
| 48 | [`ai_safety_events`](#48-ai-safety-events) | `AiSafetyEvent` | G: AI Conversations, Memory, Prompts, Tools, Grading, Usage & Safety | `id` | 8 | 0 | Нет |
| 49 | [`vacancy_cache`](#49-vacancy-cache) | `VacancyCache` | H: Labor Market hh.ru & VacancyCache | `id` | 16 | 0 | Нет |
| 50 | [`saved_vacancies`](#50-saved-vacancies) | `SavedVacancy` | H: Labor Market hh.ru & VacancyCache | `id` | 4 | 2 | Нет |
| 51 | [`market_analytics_snapshots`](#51-market-analytics-snapshots) | `MarketAnalyticsSnapshot` | H: Labor Market hh.ru & VacancyCache | `id` | 6 | 0 | Нет |
| 52 | [`notifications`](#52-notifications) | `Notification` | I: Notifications & Channels | `id` | 10 | 1 | Нет |
| 53 | [`notification_preferences`](#53-notification-preferences) | `NotificationPreference` | I: Notifications & Channels | `user_id` | 8 | 1 | Нет |
| 54 | [`device_tokens`](#54-device-tokens) | `DeviceToken` | I: Notifications & Channels | `id` | 6 | 1 | Нет |
| 55 | [`organizations`](#55-organizations) | `Organization` | J: Organizations, Groups, CuratorNotes & Verification | `id` | 13 | 0 | Да |
| 56 | [`org_verifications`](#56-org-verifications) | `OrgVerification` | J: Organizations, Groups, CuratorNotes & Verification | `id` | 9 | 1 | Нет |
| 57 | [`org_members`](#57-org-members) | `OrgMember` | J: Organizations, Groups, CuratorNotes & Verification | `id` | 8 | 2 | Нет |
| 58 | [`org_invites`](#58-org-invites) | `OrgInvite` | J: Organizations, Groups, CuratorNotes & Verification | `id` | 10 | 1 | Нет |
| 59 | [`student_groups`](#59-student-groups) | `StudentGroup` | J: Organizations, Groups, CuratorNotes & Verification | `id` | 8 | 1 | Да |
| 60 | [`group_memberships`](#60-group-memberships) | `GroupMembership` | J: Organizations, Groups, CuratorNotes & Verification | `id` | 4 | 2 | Нет |
| 61 | [`curator_notes`](#61-curator-notes) | `CuratorNote` | J: Organizations, Groups, CuratorNotes & Verification | `id` | 8 | 4 | Нет |
| 62 | [`file_assets`](#62-file-assets) | `FileAsset` | K: System FileAssets, AuditLogs, FeatureFlags & Settings | `id` | 12 | 1 | Да |
| 63 | [`audit_logs`](#63-audit-logs) | `AuditLog` | K: System FileAssets, AuditLogs, FeatureFlags & Settings | `id` | 12 | 1 | Нет |
| 64 | [`feature_flags`](#64-feature-flags) | `FeatureFlag` | K: System FileAssets, AuditLogs, FeatureFlags & Settings | `id` | 7 | 0 | Нет |
| 65 | [`system_settings`](#65-system-settings) | `SystemSetting` | K: System FileAssets, AuditLogs, FeatureFlags & Settings | `id` | 6 | 0 | Нет |

---

## 2. Перечисления PostgreSQL (`ENUM`, 40 типов)

| # | Тип PostgreSQL (`@@map`) | Enum Prisma | Допустимые значения |
| --- | --- | --- | --- |
| 1 | `user_role_enum` | `UserRole` | `STUDENT`, `PARENT`, `ORG_MEMBER`, `PLATFORM_ADMIN` |
| 2 | `user_status_enum` | `UserStatus` | `ACTIVE`, `SUSPENDED`, `LOCKED` |
| 3 | `verification_token_type_enum` | `VerificationTokenType` | `EMAIL_VERIFY`, `PASSWORD_RESET` |
| 4 | `education_stage_enum` | `EducationStage` | `SCHOOL_9`, `SCHOOL_10_11`, `COLLEGE`, `UNIVERSITY`, `GRADUATE` |
| 5 | `student_enrollment_status_enum` | `StudentEnrollmentStatus` | `NOT_APPLIED`, `PENDING`, `ENROLLED`, `REJECTED` |
| 6 | `legal_doc_type_enum` | `LegalDocType` | `PRIVACY_POLICY`, `TERMS_OF_USE`, `MINOR_DATA_CONSENT`, `AI_PROCESSING_NOTICE` |
| 7 | `consent_status_enum` | `ConsentStatus` | `PENDING`, `SIGNED`, `WITHDRAWN` |
| 8 | `child_link_status_enum` | `ChildLinkStatus` | `ACTIVE`, `REVOKED`, `EXPIRED` |
| 9 | `skill_kind_enum` | `SkillKind` | `HARD`, `SOFT` |
| 10 | `diagnostic_question_type_enum` | `DiagnosticQuestionType` | `SINGLE`, `MULTI`, `SCALE`, `CASE`, `SCENARIO` |
| 11 | `diagnostic_question_category_enum` | `DiagnosticQuestionCategory` | `CORE`, `CROSS`, `SPECIALTY_DEEP`, `SOFT_SKILL` |
| 12 | `diagnostic_attempt_status_enum` | `DiagnosticAttemptStatus` | `IN_PROGRESS`, `PAUSED`, `PROCESSING`, `COMPLETED` |
| 13 | `specialty_level_enum` | `SpecialtyLevel` | `SPO`, `VO_BACHELOR`, `VO_SPECIALIST` |
| 14 | `admission_base_grade_enum` | `AdmissionBaseGrade` | `GRADE_9`, `GRADE_11` |
| 15 | `funding_type_enum` | `FundingType` | `BUDGET`, `PAID` |
| 16 | `study_form_enum` | `StudyForm` | `FULL_TIME`, `PART_TIME`, `EXTRAMURAL` |
| 17 | `enrollment_request_status_enum` | `EnrollmentRequestStatus` | `PENDING`, `CONFIRMED`, `REJECTED` |
| 18 | `course_status_enum` | `CourseStatus` | `DRAFT`, `REVIEW`, `PUBLISHED`, `ARCHIVED` |
| 19 | `lesson_type_enum` | `LessonType` | `THEORY`, `VIDEO`, `CHECKLIST`, `ASSIGNMENT` |
| 20 | `trial_enrollment_status_enum` | `TrialEnrollmentStatus` | `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`, `LOCKED` |
| 21 | `assignment_eval_mode_enum` | `AssignmentEvaluationMode` | `AUTO`, `AI_RUBRIC`, `MANUAL` |
| 22 | `submission_status_enum` | `SubmissionStatus` | `DRAFT`, `SUBMITTED`, `AI_PENDING`, `AI_SCORED`, `APPEALED`, `MANUAL_PENDING`, `ACCEPTED`, `REVISION_REQUIRED` |
| 23 | `roadmap_step_category_enum` | `RoadmapStepCategory` | `DIAGNOSTIC`, `SPECIALTY`, `TRIAL`, `ADMISSION`, `CAREER` |
| 24 | `roadmap_step_status_enum` | `RoadmapStepStatus` | `COMPLETED`, `ACTIVE`, `LOCKED` |
| 25 | `xp_source_type_enum` | `XpSourceType` | `ONBOARDING`, `DIAGNOSTIC`, `LESSON`, `ASSIGNMENT`, `ROADMAP_STEP`, `STREAK_BONUS`, `CERTIFICATE` |
| 26 | `achievement_type_enum` | `AchievementType` | `CERTIFICATE`, `ROADMAP_BADGE`, `DIAGNOSTIC_MILESTONE` |
| 27 | `ai_message_sender_enum` | `AiMessageSender` | `USER`, `ASSISTANT`, `SYSTEM` |
| 28 | `ai_message_status_enum` | `AiMessageStatus` | `SENT`, `GENERATING`, `ERROR` |
| 29 | `ai_prompt_purpose_enum` | `AiPromptPurpose` | `NAVI_CHAT`, `ASSIGNMENT_GRADING`, `MEMORY_SUMMARY` |
| 30 | `ai_job_status_enum` | `AiJobStatus` | `QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED` |
| 31 | `vacancy_format_enum` | `VacancyFormat` | `OFFICE`, `HYBRID`, `REMOTE` |
| 32 | `vacancy_employment_enum` | `VacancyEmployment` | `INTERNSHIP`, `PART_TIME`, `FULL_TIME` |
| 33 | `notification_category_enum` | `NotificationCategory` | `LEARNING`, `ADMISSION`, `PARENT_CONSENT`, `SYSTEM` |
| 34 | `notification_status_enum` | `NotificationStatus` | `UNREAD`, `READ`, `ACTION_REQUIRED` |
| 35 | `device_platform_enum` | `DevicePlatform` | `IOS`, `ANDROID`, `WEB` |
| 36 | `org_verification_status_enum` | `OrgVerificationStatus` | `PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED` |
| 37 | `org_sub_role_enum` | `OrgSubRole` | `ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER` |
| 38 | `org_member_status_enum` | `OrgMemberStatus` | `ACTIVE`, `INVITED`, `DEACTIVATED` |
| 39 | `file_asset_status_enum` | `FileAssetStatus` | `PENDING`, `UPLOADED`, `DELETED` |
| 40 | `audit_severity_enum` | `AuditSeverity` | `INFO`, `WARNING`, `CRITICAL` |

---

## 3. Исчерпывающее описание всех 65 таблиц

### GROUP A: Users & Auth (6 tables)

#### 1. `users`

- **Модель Prisma:** `User`
- **Назначение:** Единая таблица учётных записей всех 4 ролей платформы (`STUDENT`, `PARENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`) с учётом блокировок brute-force и мягкого удаления.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdminModule`, `AuthModule`, `NotificationsModule`, `StudentModule`, `UsersModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `email` | `email` | `varchar(255)` | `NOT NULL` | — | — |
| `password_hash` | `passwordHash` | `text` | `NOT NULL` | — | — |
| `full_name` | `fullName` | `varchar(160)` | `NOT NULL` | — | — |
| `phone` | `phone` | `varchar(32)` | `NULL` | — | — |
| `avatar_file_id` | `avatarFileId` | `uuid` | `NULL` | — | — |
| `role` | `role` | `user_role_enum` | `NOT NULL` | — | — |
| `status` | `status` | `user_status_enum` | `NOT NULL` | `ACTIVE` | — |
| `email_verified_at` | `emailVerifiedAt` | `timestamptz` | `NULL` | — | — |
| `failed_login_attempts` | `failedLoginAttempts` | `integer` | `NOT NULL` | `0` | — |
| `locked_until` | `lockedUntil` | `timestamptz` | `NULL` | — | — |
| `last_login_at` | `lastLoginAt` | `timestamptz` | `NULL` | — | — |
| `deleted_at` | `deletedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** `users_lower_email_active_uq`: `UNIQUE (lower("email")) WHERE "deleted_at" IS NULL`
- **Индексы:** `INDEX (role, status)`; `INDEX (email)`
- **Связи:** входящая `1:N` от `sessions` (`ON DELETE CASCADE`); входящая `1:N` от `verification_tokens` (`ON DELETE CASCADE`); входящая `1:1` от `user_mfa_secrets` (`ON DELETE CASCADE`); входящая `1:1` от `student_profiles` (`ON DELETE CASCADE`); входящая `1:1` от `parent_profiles` (`ON DELETE CASCADE`); входящая `1:N` от `legal_documents` (`ON DELETE RESTRICT`); входящая `1:N` от `consents` (`ON DELETE RESTRICT`); входящая `1:N` от `consents` (`ON DELETE RESTRICT`); входящая `1:N` от `enrollment_requests` (`ON DELETE SET NULL`); входящая `1:N` от `courses` (`ON DELETE RESTRICT`); входящая `1:N` от `assignment_submissions` (`ON DELETE SET NULL`); входящая `1:N` от `submission_messages` (`ON DELETE RESTRICT`); входящая `1:N` от `ai_usage_logs` (`ON DELETE SET NULL`); входящая `1:N` от `notifications` (`ON DELETE CASCADE`); входящая `1:1` от `notification_preferences` (`ON DELETE CASCADE`); входящая `1:N` от `device_tokens` (`ON DELETE CASCADE`); входящая `1:N` от `org_members` (`ON DELETE CASCADE`); входящая `1:N` от `curator_notes` (`ON DELETE RESTRICT`); входящая `1:N` от `file_assets` (`ON DELETE RESTRICT`); входящая `1:N` от `audit_logs` (`ON DELETE SET NULL`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001494501391",
  "email": "student@guap-demo.ru",
  "password_hash": "scrypt$16384$8$1$d29ya3NhbHQ=...redacted...",
  "full_name": "Алексей Соколов",
  "phone": "+79110000001",
  "avatar_file_id": "b2c3d4e5-1111-4000-8000-001454740970",
  "role": "STUDENT",
  "status": "ACTIVE",
  "email_verified_at": "2026-12-04T10:15:00.000Z",
  "failed_login_attempts": 1,
  "locked_until": "2026-12-04T10:15:00.000Z",
  "last_login_at": "2026-12-04T10:15:00.000Z",
  "deleted_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 2. `sessions`

- **Модель Prisma:** `Session`
- **Назначение:** Серверные сессии пользователей: хранит только SHA-256 хэш refresh-токена, идентификатор семейства ротации (`token_family_id`) для обнаружения компрометации (reuse detection) и признаки MFA/устройства.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdminModule`, `AuthModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `user_id` | `userId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `token_family_id` | `tokenFamilyId` | `uuid` | `NOT NULL` | — | — |
| `refresh_token_hash` | `refreshTokenHash` | `varchar(64)` | `NOT NULL` | — | `UNIQUE` |
| `parent_session_id` | `parentSessionId` | `uuid` | `NULL` | — | — |
| `replaced_by_session_id` | `replacedBySessionId` | `uuid` | `NULL` | — | — |
| `mfa_verified` | `mfaVerified` | `boolean` | `NOT NULL` | `false` | — |
| `device_info` | `deviceInfo` | `varchar(255)` | `NULL` | — | — |
| `ip_hash` | `ipHash` | `varchar(64)` | `NULL` | — | — |
| `user_agent` | `userAgent` | `varchar(512)` | `NULL` | — | — |
| `expires_at` | `expiresAt` | `timestamptz` | `NOT NULL` | — | — |
| `last_active_at` | `lastActiveAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `revoked_at` | `revokedAt` | `timestamptz` | `NULL` | — | — |
| `revoke_reason` | `revokeReason` | `varchar(64)` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(user_id)` → `users(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (refresh_token_hash)`
- **Индексы:** `INDEX (user_id, revoked_at)`; `INDEX (token_family_id)`
- **Связи:** исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001809250451",
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "token_family_id": "b2c3d4e5-1111-4000-8000-001084911189",
  "refresh_token_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "parent_session_id": "b2c3d4e5-1111-4000-8000-001787545316",
  "replaced_by_session_id": "b2c3d4e5-1111-4000-8000-001866884742",
  "mfa_verified": false,
  "device_info": "Пример (device_info)",
  "ip_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "user_agent": "Пример (user_agent)",
  "expires_at": "2026-12-04T10:15:00.000Z",
  "last_active_at": "2026-12-04T10:15:00.000Z",
  "revoked_at": "2026-12-04T10:15:00.000Z",
  "revoke_reason": "Пример (revoke_reason)",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 3. `verification_tokens`

- **Модель Prisma:** `VerificationToken`
- **Назначение:** Одноразовые криптостойкие токены подтверждения электронной почты (`EMAIL_VERIFY`) и сброса пароля (`PASSWORD_RESET`) в виде SHA-256 хэшей с ограниченным TTL.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AuthModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `user_id` | `userId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `type` | `type` | `verification_token_type_enum` | `NOT NULL` | — | — |
| `token_hash` | `tokenHash` | `varchar(64)` | `NOT NULL` | — | `UNIQUE` |
| `expires_at` | `expiresAt` | `timestamptz` | `NOT NULL` | — | — |
| `consumed_at` | `consumedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(user_id)` → `users(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (token_hash)`
- **Индексы:** `INDEX (user_id, type, expires_at)`
- **Связи:** исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000809497854",
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "type": "EMAIL_VERIFY",
  "token_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "expires_at": "2026-12-04T10:15:00.000Z",
  "consumed_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 4. `user_mfa_secrets`

- **Модель Prisma:** `UserMfaSecret`
- **Назначение:** Зашифрованные AES-256-GCM секреты TOTP (RFC 6238) и хэши резервных кодов двухфакторной аутентификации для операторов `PLATFORM_ADMIN` и администраторов организаций.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** modules/auth (резерв TOTP 2FA схемы БД)

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `user_id` | `userId` | `uuid` | `NOT NULL` | — | `UNIQUE`, FK -> `users.id` |
| `secret_encrypted` | `secretEncrypted` | `text` | `NOT NULL` | — | — |
| `iv` | `iv` | `varchar(32)` | `NOT NULL` | — | — |
| `auth_tag` | `authTag` | `varchar(32)` | `NOT NULL` | — | — |
| `backup_code_hashes` | `backupCodeHashes` | `jsonb` | `NOT NULL` | — | — |
| `is_enabled` | `isEnabled` | `boolean` | `NOT NULL` | `false` | — |
| `enabled_at` | `enabledAt` | `timestamptz` | `NULL` | — | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(user_id)` → `users(id)` — связь `1:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (user_id)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `1:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000002081227",
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "secret_encrypted": "Пример (secret_encrypted)",
  "iv": "Пример (iv)",
  "auth_tag": "Пример (auth_tag)",
  "backup_code_hashes": {
    "source": "guap-platform"
  },
  "is_enabled": true,
  "enabled_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 5. `student_profiles`

- **Модель Prisma:** `StudentProfile`
- **Назначение:** Расширенный профиль школьника, абитуриента или студента (1:1 к `users`): возраст/признак несовершеннолетнего (`is_minor`), средний балл аттестата (`gpa_or_exam_score`, `3.00–5.00`), статус поступления (`enrollment_status` для серверного гейта вакансий) и агрегат XP/уровня.
- **Первичный ключ (PK):** `user_id`
- **Используется в модулях:** `CommonGuards` (`JwtAuthGuard`, `OrgMembershipGuard`, `ParentChildGuard`, `EnrolledStudentGuard`), `AdmissionModule`, `AiModule`, `AuthModule`, `CareerModule`, `DiagnosticsModule`, `GamificationModule`, `LearningModule`, `OrganizationsModule`, `ParentModule`, `RoadmapModule`, `StudentModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `user_id` | `userId` | `uuid` | `NOT NULL` | — | `PK`, FK -> `users.id` |
| `birth_date` | `birthDate` | `date` | `NULL` | — | — |
| `is_minor` | `isMinor` | `boolean` | `NOT NULL` | `false` | — |
| `education_stage` | `educationStage` | `education_stage_enum` | `NOT NULL` | `SCHOOL_10_11` | — |
| `grade_or_course` | `gradeOrCourse` | `varchar(64)` | `NULL` | — | — |
| `city` | `city` | `varchar(120)` | `NULL` | — | — |
| `region` | `region` | `varchar(120)` | `NULL` | — | — |
| `gpa_or_exam_score` | `gpaOrExamScore` | `numeric(6, 2)` | `NOT NULL` | `0` | — |
| `interests` | `interests` | `jsonb` | `NOT NULL` | `"[]"` | — |
| `onboarding_completed` | `onboardingCompleted` | `boolean` | `NOT NULL` | `false` | — |
| `enrollment_status` | `enrollmentStatus` | `student_enrollment_status_enum` | `NOT NULL` | `NOT_APPLIED` | — |
| `enrolled_organization_id` | `enrolledOrganizationId` | `uuid` | `NULL` | — | FK -> `organizations.id` |
| `enrolled_specialty_id` | `enrolledSpecialtyId` | `uuid` | `NULL` | — | FK -> `specialties.id` |
| `xp` | `xp` | `integer` | `NOT NULL` | `0` | — |
| `level` | `level` | `integer` | `NOT NULL` | `1` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(user_id)` → `users(id)` — связь `1:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(enrolled_organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE SET NULL`, `ON UPDATE CASCADE`.
- `(enrolled_specialty_id)` → `specialties(id)` — связь `N:1`, `ON DELETE SET NULL`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (enrollment_status)`
- **Связи:** исходящая `1:1` к `users`; исходящая `N:1` к `organizations`; исходящая `N:1` к `specialties`; входящая `1:N` от `parent_profiles` (`ON DELETE SET NULL`); входящая `1:N` от `parent_access_codes` (`ON DELETE CASCADE`); входящая `1:N` от `parent_child_links` (`ON DELETE CASCADE`); входящая `1:N` от `diagnostic_attempts` (`ON DELETE CASCADE`); входящая `1:1` от `student_skill_profiles` (`ON DELETE CASCADE`); входящая `1:N` от `enrollment_requests` (`ON DELETE RESTRICT`); входящая `1:N` от `course_enrollments` (`ON DELETE CASCADE`); входящая `1:N` от `lesson_completions` (`ON DELETE CASCADE`); входящая `1:N` от `assignment_submissions` (`ON DELETE CASCADE`); входящая `1:N` от `certificates` (`ON DELETE CASCADE`); входящая `1:1` от `career_roadmaps` (`ON DELETE CASCADE`); входящая `1:N` от `xp_transactions` (`ON DELETE CASCADE`); входящая `1:1` от `student_streaks` (`ON DELETE CASCADE`); входящая `1:N` от `student_achievements` (`ON DELETE CASCADE`); входящая `1:N` от `ai_conversations` (`ON DELETE CASCADE`); входящая `1:N` от `ai_user_memory` (`ON DELETE CASCADE`); входящая `1:N` от `saved_vacancies` (`ON DELETE CASCADE`); входящая `1:N` от `group_memberships` (`ON DELETE CASCADE`); входящая `1:N` от `curator_notes` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "birth_date": "2026-12-01",
  "is_minor": true,
  "education_stage": "SCHOOL_9",
  "grade_or_course": "Пример (grade_or_course)",
  "city": "Санкт-Петербург",
  "region": "Санкт-Петербург",
  "gpa_or_exam_score": "248.00",
  "interests": [
    "TypeScript",
    "PostgreSQL"
  ],
  "onboarding_completed": false,
  "enrollment_status": "NOT_APPLIED",
  "enrolled_organization_id": "b2c3d4e5-1111-4000-8000-001305533901",
  "enrolled_specialty_id": "b2c3d4e5-1111-4000-8000-001087386086",
  "xp": 1,
  "level": 1,
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 6. `parent_profiles`

- **Модель Prisma:** `ParentProfile`
- **Назначение:** Профиль родителя или законного представителя (1:1 к `users`) с указателем на текущего выбранного ребёнка (`active_child_id`).
- **Первичный ключ (PK):** `user_id`
- **Используется в модулях:** `AuthModule`, `ParentModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `user_id` | `userId` | `uuid` | `NOT NULL` | — | `PK`, FK -> `users.id` |
| `active_child_id` | `activeChildId` | `uuid` | `NULL` | — | FK -> `student_profiles.user_id` |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(user_id)` → `users(id)` — связь `1:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(active_child_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE SET NULL`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `1:1` к `users`; исходящая `N:1` к `student_profiles`; входящая `1:N` от `parent_child_links` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "active_child_id": "b2c3d4e5-1111-4000-8000-002089651712",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

### GROUP B: Legal, Consents & Parent Linking (4 tables)

#### 7. `legal_documents`

- **Модель Prisma:** `LegalDocument`
- **Назначение:** Версионированный реестр нормативных и юридических документов платформы (политика ПДн 152-ФЗ, пользовательское соглашение, согласие представителя несовершеннолетнего, уведомление об ИИ).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdminModule`, `LegalModule`, `ParentModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `type` | `type` | `legal_doc_type_enum` | `NOT NULL` | — | — |
| `version` | `version` | `varchar(32)` | `NOT NULL` | — | — |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `content_markdown` | `contentMarkdown` | `text` | `NOT NULL` | — | — |
| `effective_from` | `effectiveFrom` | `timestamptz` | `NOT NULL` | — | — |
| `is_current` | `isCurrent` | `boolean` | `NOT NULL` | `false` | — |
| `published_by_admin_id` | `publishedByAdminId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(published_by_admin_id)` → `users(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (type, version)`; `legal_documents_type_current_uq`: `UNIQUE ("type") WHERE "is_current" = true`
- **Индексы:** `INDEX (type, is_current)`
- **Связи:** исходящая `N:1` к `users`; входящая `1:N` от `consents` (`ON DELETE RESTRICT`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001574718477",
  "type": "PRIVACY_POLICY",
  "version": "Пример (version)",
  "title": "Профпроба ГУАП: Backend-разработка",
  "content_markdown": "Пример (content_markdown)",
  "effective_from": "2026-12-04T10:15:00.000Z",
  "is_current": true,
  "published_by_admin_id": "b2c3d4e5-1111-4000-8000-001756429106",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 8. `consents`

- **Модель Prisma:** `Consent`
- **Назначение:** Юридически значимый журнал подписания и отзыва согласий субъектов и законных представителей с фиксацией версии документа, времени, хэша IP-адреса и `User-Agent`.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `ParentModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `document_id` | `documentId` | `uuid` | `NOT NULL` | — | FK -> `legal_documents.id` |
| `document_type` | `documentType` | `legal_doc_type_enum` | `NOT NULL` | — | — |
| `document_version` | `documentVersion` | `varchar(32)` | `NOT NULL` | — | — |
| `subject_user_id` | `subjectUserId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `signer_user_id` | `signerUserId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `status` | `status` | `consent_status_enum` | `NOT NULL` | `PENDING` | — |
| `ip_hash` | `ipHash` | `varchar(64)` | `NULL` | — | — |
| `user_agent` | `userAgent` | `varchar(512)` | `NULL` | — | — |
| `signed_at` | `signedAt` | `timestamptz` | `NULL` | — | — |
| `withdrawn_at` | `withdrawnAt` | `timestamptz` | `NULL` | — | — |
| `withdrawal_reason` | `withdrawalReason` | `text` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(document_id)` → `legal_documents(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(subject_user_id)` → `users(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(signer_user_id)` → `users(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (document_id, subject_user_id, signer_user_id)`
- **Индексы:** `INDEX (subject_user_id, document_type, status)`
- **Связи:** исходящая `N:1` к `legal_documents`; исходящая `N:1` к `users`; исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000258512460",
  "document_id": "b2c3d4e5-1111-4000-8000-000069370636",
  "document_type": "PRIVACY_POLICY",
  "document_version": "Пример (document_version)",
  "subject_user_id": "b2c3d4e5-1111-4000-8000-000611802721",
  "signer_user_id": "b2c3d4e5-1111-4000-8000-000812055193",
  "status": "PENDING",
  "ip_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "user_agent": "Пример (user_agent)",
  "signed_at": "2026-12-04T10:15:00.000Z",
  "withdrawn_at": "2026-12-04T10:15:00.000Z",
  "withdrawal_reason": "Пример (withdrawal_reason)",
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 9. `parent_access_codes`

- **Модель Prisma:** `ParentAccessCode`
- **Назначение:** Одноразовые коды привязки аккаунта родителя к аккаунту школьника/студента со сроком жизни 24 часа и гранулярной областью видимости (`visibility_scope`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AuthModule`, `ParentModule`, `StudentModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `code` | `code` | `varchar(16)` | `NOT NULL` | — | `UNIQUE` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `visibility_scope` | `visibilityScope` | `jsonb` | `NOT NULL` | — | — |
| `expires_at` | `expiresAt` | `timestamptz` | `NOT NULL` | — | — |
| `used_at` | `usedAt` | `timestamptz` | `NULL` | — | — |
| `used_by_parent_id` | `usedByParentId` | `uuid` | `NULL` | — | — |
| `revoked_at` | `revokedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (code)`
- **Индексы:** `INDEX (student_id, expires_at)`
- **Связи:** исходящая `N:1` к `student_profiles`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000526908372",
  "code": "A7K9M2P4",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "visibility_scope": {
    "source": "guap-platform"
  },
  "expires_at": "2026-12-04T10:15:00.000Z",
  "used_at": "2026-12-04T10:15:00.000Z",
  "used_by_parent_id": "b2c3d4e5-1111-4000-8000-000586696075",
  "revoked_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 10. `parent_child_links`

- **Модель Prisma:** `ParentChildLink`
- **Назначение:** Активные и отозванные связи «родитель ↔ ребёнок» с раздельными разрешениями на просмотр диагностики, профпроб и карьерной дорожной карты (`ParentChildGuard`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `CommonGuards` (`JwtAuthGuard`, `OrgMembershipGuard`, `ParentChildGuard`, `EnrolledStudentGuard`), `AuthModule`, `ParentModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `parent_id` | `parentId` | `uuid` | `NOT NULL` | — | FK -> `parent_profiles.user_id` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `can_view_diagnostics` | `canViewDiagnostics` | `boolean` | `NOT NULL` | `true` | — |
| `can_view_trials` | `canViewTrials` | `boolean` | `NOT NULL` | `true` | — |
| `can_view_roadmap` | `canViewRoadmap` | `boolean` | `NOT NULL` | `true` | — |
| `status` | `status` | `child_link_status_enum` | `NOT NULL` | `ACTIVE` | — |
| `linked_at` | `linkedAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `revoked_at` | `revokedAt` | `timestamptz` | `NULL` | — | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(parent_id)` → `parent_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (parent_id, student_id)`
- **Индексы:** `INDEX (student_id, status)`
- **Связи:** исходящая `N:1` к `parent_profiles`; исходящая `N:1` к `student_profiles`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000000578449",
  "parent_id": "b2c3d4e5-1111-4000-8000-001677261879",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "can_view_diagnostics": true,
  "can_view_trials": true,
  "can_view_roadmap": true,
  "status": "ACTIVE",
  "linked_at": "2026-12-04T10:15:00.000Z",
  "revoked_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

### GROUP C: Diagnostics 100+ Question Bank & Weight Matrix (9 tables)

#### 11. `skills`

- **Модель Prisma:** `Skill`
- **Назначение:** Единый справочник предметных (`HARD`) и надпрофессиональных (`SOFT`) компетенций, используемый в матрице весов диагностики, курсах и специальностях ГУАП.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** modules/diagnostics (через связи weightMatrix/primarySkill), prisma/seed.ts

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `code` | `code` | `varchar(64)` | `NOT NULL` | — | `UNIQUE` |
| `name` | `name` | `varchar(160)` | `NOT NULL` | — | — |
| `kind` | `kind` | `skill_kind_enum` | `NOT NULL` | — | — |
| `category` | `category` | `varchar(120)` | `NOT NULL` | — | — |
| `description` | `description` | `text` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** `UNIQUE (code)`
- **Индексы:** `INDEX (kind, category)`
- **Связи:** входящая `1:N` от `diagnostic_questions` (`ON DELETE SET NULL`); входящая `1:N` от `diagnostic_weight_matrix` (`ON DELETE RESTRICT`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000879154122",
  "code": "PROG_TS",
  "name": "Пример (name)",
  "kind": "HARD",
  "category": "Пример (category)",
  "description": "Пример (description)",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 12. `diagnostics`

- **Модель Prisma:** `Diagnostic`
- **Назначение:** Версионированные методики профориентационной диагностики (например, банк из 104 вопросов «Профориентация ГУАП»).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdminModule`, `DiagnosticsModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `slug` | `slug` | `varchar(80)` | `NOT NULL` | — | — |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `description` | `description` | `text` | `NOT NULL` | — | — |
| `methodology_summary` | `methodologySummary` | `text` | `NOT NULL` | — | — |
| `estimated_minutes` | `estimatedMinutes` | `integer` | `NOT NULL` | — | — |
| `version` | `version` | `varchar(32)` | `NOT NULL` | — | — |
| `is_active` | `isActive` | `boolean` | `NOT NULL` | `false` | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** `UNIQUE (slug, version)`; `diagnostics_slug_active_uq`: `UNIQUE ("slug") WHERE "is_active" = true`
- **Индексы:** `INDEX (slug, is_active)`
- **Связи:** входящая `1:N` от `diagnostic_questions` (`ON DELETE CASCADE`); входящая `1:N` от `diagnostic_attempts` (`ON DELETE RESTRICT`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001162440286",
  "slug": "guap-career-v2",
  "title": "Профпроба ГУАП: Backend-разработка",
  "description": "Пример (description)",
  "methodology_summary": "Пример (methodology_summary)",
  "estimated_minutes": 1,
  "version": "Пример (version)",
  "is_active": true,
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 13. `diagnostic_questions`

- **Модель Prisma:** `DiagnosticQuestion`
- **Назначение:** Банк вопросов диагностики (категории `CORE`, `CROSS`, `SPECIALTY_DEEP`, `SOFT_SKILL`; типы `SINGLE`, `MULTI`, `SCALE`, `CASE`, `SCENARIO`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdminModule`, `DiagnosticsModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `diagnostic_id` | `diagnosticId` | `uuid` | `NOT NULL` | — | FK -> `diagnostics.id` |
| `order_index` | `orderIndex` | `integer` | `NOT NULL` | — | — |
| `category` | `category` | `diagnostic_question_category_enum` | `NOT NULL` | `CORE` | — |
| `type` | `type` | `diagnostic_question_type_enum` | `NOT NULL` | — | — |
| `prompt` | `prompt` | `text` | `NOT NULL` | — | — |
| `case_context` | `caseContext` | `text` | `NULL` | — | — |
| `scale_min` | `scaleMin` | `integer` | `NULL` | — | — |
| `scale_max` | `scaleMax` | `integer` | `NULL` | — | — |
| `scale_min_label` | `scaleMinLabel` | `varchar(120)` | `NULL` | — | — |
| `scale_max_label` | `scaleMaxLabel` | `varchar(120)` | `NULL` | — | — |
| `primary_skill_id` | `primarySkillId` | `uuid` | `NULL` | — | FK -> `skills.id` |
| `is_published` | `isPublished` | `boolean` | `NOT NULL` | `true` | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(diagnostic_id)` → `diagnostics(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(primary_skill_id)` → `skills(id)` — связь `N:1`, `ON DELETE SET NULL`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (diagnostic_id, order_index)`
- **Индексы:** `INDEX (diagnostic_id, is_published)`; `INDEX (diagnostic_id, category)`
- **Связи:** исходящая `N:1` к `diagnostics`; исходящая `N:1` к `skills`; входящая `1:N` от `diagnostic_options` (`ON DELETE CASCADE`); входящая `1:N` от `diagnostic_answers` (`ON DELETE RESTRICT`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000494354723",
  "diagnostic_id": "b2c3d4e5-1111-4000-8000-001697514690",
  "order_index": 1,
  "category": "CORE",
  "type": "SINGLE",
  "prompt": "Пример (prompt)",
  "case_context": "Пример (case_context)",
  "scale_min": 1,
  "scale_max": 1,
  "scale_min_label": "Пример (scale_min_label)",
  "scale_max_label": "Пример (scale_max_label)",
  "primary_skill_id": "b2c3d4e5-1111-4000-8000-001080952775",
  "is_published": true,
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 14. `diagnostic_options`

- **Модель Prisma:** `DiagnosticOption`
- **Назначение:** Варианты ответов на вопросы диагностики с порядковым индексом и пояснением.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** modules/admin (nested create/include), modules/diagnostics (include options), prisma/seed.ts

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `question_id` | `questionId` | `uuid` | `NOT NULL` | — | FK -> `diagnostic_questions.id` |
| `order_index` | `orderIndex` | `integer` | `NOT NULL` | — | — |
| `label` | `label` | `varchar(500)` | `NOT NULL` | — | — |
| `description` | `description` | `text` | `NULL` | — | — |

**Внешние ключи (FK) и правила удаления:**

- `(question_id)` → `diagnostic_questions(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (question_id, order_index)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `N:1` к `diagnostic_questions`; входящая `1:N` от `diagnostic_weight_matrix` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000270279094",
  "question_id": "b2c3d4e5-1111-4000-8000-000932073461",
  "order_index": 1,
  "label": "Пример (label)",
  "description": "Пример (description)"
}
```

---

#### 15. `diagnostic_weight_matrix`

- **Модель Prisma:** `DiagnosticWeightMatrix`
- **Назначение:** Нормализованная матрица весов «вариант ответа → компетенция (`skill_id`)», обеспечивающая прозрачный детерминированный расчёт профиля на сервере.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** modules/admin (nested create/include), modules/diagnostics (расчёт весов скоринга), prisma/seed.ts

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `option_id` | `optionId` | `uuid` | `NOT NULL` | — | FK -> `diagnostic_options.id` |
| `skill_id` | `skillId` | `uuid` | `NOT NULL` | — | FK -> `skills.id` |
| `weight` | `weight` | `numeric(6, 2)` | `NOT NULL` | — | — |

**Внешние ключи (FK) и правила удаления:**

- `(option_id)` → `diagnostic_options(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(skill_id)` → `skills(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (option_id, skill_id)`
- **Индексы:** `INDEX (skill_id)`
- **Связи:** исходящая `N:1` к `diagnostic_options`; исходящая `N:1` к `skills`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000082386725",
  "option_id": "b2c3d4e5-1111-4000-8000-000105346287",
  "skill_id": "b2c3d4e5-1111-4000-8000-001583494836",
  "weight": "1.00"
}
```

---

#### 16. `diagnostic_attempts`

- **Модель Prisma:** `DiagnosticAttempt`
- **Назначение:** Сессии (попытки) прохождения диагностики студентом с поддержкой паузы, возобновления и защиты завершённых попыток от перезаписи.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `DiagnosticsModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `diagnostic_id` | `diagnosticId` | `uuid` | `NOT NULL` | — | FK -> `diagnostics.id` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `status` | `status` | `diagnostic_attempt_status_enum` | `NOT NULL` | `IN_PROGRESS` | — |
| `current_question_index` | `currentQuestionIndex` | `integer` | `NOT NULL` | `0` | — |
| `started_at` | `startedAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `paused_at` | `pausedAt` | `timestamptz` | `NULL` | — | — |
| `completed_at` | `completedAt` | `timestamptz` | `NULL` | — | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(diagnostic_id)` → `diagnostics(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (student_id, status)`
- **Связи:** исходящая `N:1` к `diagnostics`; исходящая `N:1` к `student_profiles`; входящая `1:N` от `diagnostic_answers` (`ON DELETE CASCADE`); входящая `1:1` от `diagnostic_results` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000972660511",
  "diagnostic_id": "b2c3d4e5-1111-4000-8000-001697514690",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "status": "IN_PROGRESS",
  "current_question_index": 1,
  "started_at": "2026-12-04T10:15:00.000Z",
  "paused_at": "2026-12-04T10:15:00.000Z",
  "completed_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 17. `diagnostic_answers`

- **Модель Prisma:** `DiagnosticAnswer`
- **Назначение:** Сохранённые ответы студента на конкретные вопросы в рамках попытки диагностики.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `DiagnosticsModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `attempt_id` | `attemptId` | `uuid` | `NOT NULL` | — | FK -> `diagnostic_attempts.id` |
| `question_id` | `questionId` | `uuid` | `NOT NULL` | — | FK -> `diagnostic_questions.id` |
| `selected_option_ids` | `selectedOptionIds` | `jsonb` | `NULL` | — | — |
| `scale_value` | `scaleValue` | `integer` | `NULL` | — | — |
| `answered_at` | `answeredAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(attempt_id)` → `diagnostic_attempts(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(question_id)` → `diagnostic_questions(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (attempt_id, question_id)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `N:1` к `diagnostic_attempts`; исходящая `N:1` к `diagnostic_questions`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000181015312",
  "attempt_id": "b2c3d4e5-1111-4000-8000-001525156461",
  "question_id": "b2c3d4e5-1111-4000-8000-000932073461",
  "selected_option_ids": {
    "source": "guap-platform"
  },
  "scale_value": 1,
  "answered_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 18. `diagnostic_results`

- **Модель Prisma:** `DiagnosticResult`
- **Назначение:** Рассчитанные итоги завершённой попытки диагностики: срез баллов, ведущие треки и рекомендованные специальности/профпробы ГУАП.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `DiagnosticsModule`, `OrganizationsModule`, `ParentModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `attempt_id` | `attemptId` | `uuid` | `NOT NULL` | — | `UNIQUE`, FK -> `diagnostic_attempts.id` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | — |
| `summary` | `summary` | `text` | `NOT NULL` | — | — |
| `scores_snapshot` | `scoresSnapshot` | `jsonb` | `NOT NULL` | — | — |
| `dominant_tracks` | `dominantTracks` | `jsonb` | `NOT NULL` | — | — |
| `recommended_specialty_ids` | `recommendedSpecialtyIds` | `jsonb` | `NOT NULL` | — | — |
| `recommended_trial_ids` | `recommendedTrialIds` | `jsonb` | `NOT NULL` | — | — |
| `calculated_at` | `calculatedAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(attempt_id)` → `diagnostic_attempts(id)` — связь `1:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (attempt_id)`
- **Индексы:** `INDEX (student_id, calculated_at DESC)`
- **Связи:** исходящая `1:1` к `diagnostic_attempts`; входящая `1:N` от `student_skill_profiles` (`ON DELETE SET NULL`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001665015738",
  "attempt_id": "b2c3d4e5-1111-4000-8000-001525156461",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "summary": "Пример (summary)",
  "scores_snapshot": {
    "source": "guap-platform"
  },
  "dominant_tracks": {
    "source": "guap-platform"
  },
  "recommended_specialty_ids": {
    "source": "guap-platform"
  },
  "recommended_trial_ids": {
    "source": "guap-platform"
  },
  "calculated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 19. `student_skill_profiles`

- **Модель Prisma:** `StudentSkillProfile`
- **Назначение:** Актуальный агрегированный профиль `HARD` и `SOFT` компетенций студента (1:1 к `student_profiles`) на базе последней завершённой диагностики.
- **Первичный ключ (PK):** `student_id`
- **Используется в модулях:** `AiModule`, `DiagnosticsModule`, `ParentModule`, `WorkersModule` (`apps/api/src/workers/*`)

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | `PK`, FK -> `student_profiles.user_id` |
| `hard_skills` | `hardSkills` | `jsonb` | `NOT NULL` | — | — |
| `soft_skills` | `softSkills` | `jsonb` | `NOT NULL` | — | — |
| `dominant_tracks` | `dominantTracks` | `jsonb` | `NOT NULL` | — | — |
| `last_result_id` | `lastResultId` | `uuid` | `NULL` | — | FK -> `diagnostic_results.id` |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `1:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(last_result_id)` → `diagnostic_results(id)` — связь `N:1`, `ON DELETE SET NULL`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `1:1` к `student_profiles`; исходящая `N:1` к `diagnostic_results`

**Пример записи:**

```json
{
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "hard_skills": [
    "TypeScript",
    "PostgreSQL"
  ],
  "soft_skills": [
    "TypeScript",
    "PostgreSQL"
  ],
  "dominant_tracks": {
    "source": "guap-platform"
  },
  "last_result_id": "b2c3d4e5-1111-4000-8000-000489326399",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

### GROUP D: Specialties, 9/11 Passing Scores & Admission Confirmation (3 tables)

#### 20. `specialties`

- **Модель Prisma:** `Specialty`
- **Назначение:** Каталог образовательных программ Колледжа ГУАП (СПО и партнёрских учебных заведений) с требованиями аттестата, ключевых навыков и ориентиром стартовой зарплаты.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdmissionModule`, `AiModule`, `DiagnosticsModule`, `LaborMarketModule`, `LearningModule`, `ParentModule`, `SpecialtiesModule`, `prisma/seed.ts`, `WorkersModule` (`apps/api/src/workers/*`)

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `organization_id` | `organizationId` | `uuid` | `NOT NULL` | — | FK -> `organizations.id` |
| `code` | `code` | `varchar(24)` | `NOT NULL` | — | — |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `direction_name` | `directionName` | `varchar(255)` | `NULL` | — | — |
| `level` | `level` | `specialty_level_enum` | `NOT NULL` | — | — |
| `institute_name` | `instituteName` | `varchar(255)` | `NOT NULL` | — | — |
| `duration_years` | `durationYears` | `numeric(3, 1)` | `NOT NULL` | — | — |
| `required_exams` | `requiredExams` | `jsonb` | `NOT NULL` | — | — |
| `key_skills` | `keySkills` | `jsonb` | `NOT NULL` | — | — |
| `average_junior_salary_rub` | `averageJuniorSalaryRub` | `integer` | `NOT NULL` | — | — |
| `is_active` | `isActive` | `boolean` | `NOT NULL` | `true` | — |
| `deleted_at` | `deletedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `specialties_org_code_level_active_uq`: `UNIQUE ("organization_id", "code", "level") WHERE "deleted_at" IS NULL`
- **Индексы:** `INDEX (organization_id, code, level)`; `INDEX (level, is_active)`
- **Связи:** исходящая `N:1` к `organizations`; входящая `1:N` от `student_profiles` (`ON DELETE SET NULL`); входящая `1:N` от `specialty_passing_scores` (`ON DELETE CASCADE`); входящая `1:N` от `enrollment_requests` (`ON DELETE RESTRICT`); входящая `1:N` от `course_specialties` (`ON DELETE CASCADE`); входящая `1:N` от `career_roadmaps` (`ON DELETE SET NULL`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000141387594",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "code": "09.03.04",
  "title": "Программная инженерия",
  "direction_name": "Пример (direction_name)",
  "level": "SPO",
  "institute_name": "Пример (institute_name)",
  "duration_years": "1.00",
  "required_exams": {
    "source": "guap-platform"
  },
  "key_skills": [
    "TypeScript",
    "PostgreSQL"
  ],
  "average_junior_salary_rub": 130000,
  "is_active": true,
  "deleted_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 21. `specialty_passing_scores`

- **Модель Prisma:** `SpecialtyPassingScore`
- **Назначение:** Нормализованная история проходных баллов, бюджетных/платных мест и стоимости обучения в разрезе года, базы (`GRADE_9` / `GRADE_11`), основы (`BUDGET` / `PAID`) и формы обучения.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `SpecialtiesModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `specialty_id` | `specialtyId` | `uuid` | `NOT NULL` | — | FK -> `specialties.id` |
| `year` | `year` | `smallint` | `NOT NULL` | — | — |
| `base_grade` | `baseGrade` | `admission_base_grade_enum` | `NOT NULL` | — | — |
| `funding_type` | `fundingType` | `funding_type_enum` | `NOT NULL` | — | — |
| `study_form` | `studyForm` | `study_form_enum` | `NOT NULL` | — | — |
| `passing_score` | `passingScore` | `numeric(6, 2)` | `NOT NULL` | — | — |
| `places_count` | `placesCount` | `integer` | `NOT NULL` | `0` | — |
| `tuition_per_year_rub` | `tuitionPerYearRub` | `integer` | `NULL` | — | — |
| `updated_by_user_id` | `updatedByUserId` | `uuid` | `NULL` | — | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(specialty_id)` → `specialties(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (specialty_id, year, base_grade, funding_type, study_form)`
- **Индексы:** `INDEX (specialty_id, year DESC)`
- **Связи:** исходящая `N:1` к `specialties`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000519893525",
  "specialty_id": "b2c3d4e5-1111-4000-8000-000106813236",
  "year": 2026,
  "base_grade": "GRADE_9",
  "funding_type": "BUDGET",
  "study_form": "FULL_TIME",
  "passing_score": "248.00",
  "places_count": 1,
  "tuition_per_year_rub": 2026,
  "updated_by_user_id": "b2c3d4e5-1111-4000-8000-002143451443",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 22. `enrollment_requests`

- **Модель Prisma:** `EnrollmentRequest`
- **Назначение:** Заявки абитуриентов/студентов на подтверждение поступления в организацию и решения приёмной комиссии (`ADMISSIONS_CAREER`), переводящие профиль в статус `ENROLLED`.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdmissionModule`, `AiModule`, `OrganizationsModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `organization_id` | `organizationId` | `uuid` | `NOT NULL` | — | FK -> `organizations.id` |
| `specialty_id` | `specialtyId` | `uuid` | `NOT NULL` | — | FK -> `specialties.id` |
| `base_grade` | `baseGrade` | `admission_base_grade_enum` | `NOT NULL` | — | — |
| `funding_type` | `fundingType` | `funding_type_enum` | `NOT NULL` | — | — |
| `exam_score` | `examScore` | `numeric(6, 2)` | `NOT NULL` | — | — |
| `document_file_id` | `documentFileId` | `uuid` | `NULL` | — | — |
| `status` | `status` | `enrollment_request_status_enum` | `NOT NULL` | `PENDING` | — |
| `reviewer_user_id` | `reviewerUserId` | `uuid` | `NULL` | — | FK -> `users.id` |
| `reviewer_comment` | `reviewerComment` | `text` | `NULL` | — | — |
| `submitted_at` | `submittedAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `decided_at` | `decidedAt` | `timestamptz` | `NULL` | — | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(specialty_id)` → `specialties(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(reviewer_user_id)` → `users(id)` — связь `N:1`, `ON DELETE SET NULL`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `enrollment_requests_pending_uq`: `UNIQUE ("student_id", "organization_id", "specialty_id") WHERE "status" = 'PENDING'`
- **Индексы:** `INDEX (organization_id, status, submitted_at DESC)`; `INDEX (student_id, submitted_at DESC)`
- **Связи:** исходящая `N:1` к `student_profiles`; исходящая `N:1` к `organizations`; исходящая `N:1` к `specialties`; исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001156185552",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "specialty_id": "b2c3d4e5-1111-4000-8000-000106813236",
  "base_grade": "GRADE_9",
  "funding_type": "BUDGET",
  "exam_score": "248.00",
  "document_file_id": "b2c3d4e5-1111-4000-8000-000051524840",
  "status": "PENDING",
  "reviewer_user_id": "b2c3d4e5-1111-4000-8000-001597137405",
  "reviewer_comment": "Пример (reviewer_comment)",
  "submitted_at": "2026-12-04T10:15:00.000Z",
  "decided_at": "2026-12-04T10:15:00.000Z"
}
```

---

### GROUP E: Courses, Trials, Lessons, Assignments, Rubrics, Submissions & Certificates (12 tables)

#### 23. `courses`

- **Модель Prisma:** `Course`
- **Назначение:** Образовательные курсы и профессиональные пробы (`is_pro_trial = true`), создаваемые методистами организаций с жизненным циклом `DRAFT -> REVIEW -> PUBLISHED -> ARCHIVED`.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `DiagnosticsModule`, `LearningModule`, `OrganizationsModule`, `prisma/seed.ts`, `WorkersModule` (`apps/api/src/workers/*`)

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `organization_id` | `organizationId` | `uuid` | `NOT NULL` | — | FK -> `organizations.id` |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `short_description` | `shortDescription` | `text` | `NOT NULL` | — | — |
| `level` | `level` | `education_stage_enum` | `NOT NULL` | — | — |
| `duration_hours` | `durationHours` | `numeric(5, 1)` | `NOT NULL` | — | — |
| `skill_tags` | `skillTags` | `jsonb` | `NOT NULL` | — | — |
| `status` | `status` | `course_status_enum` | `NOT NULL` | `DRAFT` | — |
| `has_certificate` | `hasCertificate` | `boolean` | `NOT NULL` | `true` | — |
| `is_pro_trial` | `isProTrial` | `boolean` | `NOT NULL` | `false` | — |
| `created_by_user_id` | `createdByUserId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `published_at` | `publishedAt` | `timestamptz` | `NULL` | — | — |
| `deleted_at` | `deletedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(created_by_user_id)` → `users(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (organization_id, status)`; `INDEX (status, level)`
- **Связи:** исходящая `N:1` к `organizations`; исходящая `N:1` к `users`; входящая `1:N` от `course_specialties` (`ON DELETE CASCADE`); входящая `1:N` от `lessons` (`ON DELETE CASCADE`); входящая `1:N` от `course_enrollments` (`ON DELETE RESTRICT`); входящая `1:N` от `assignments` (`ON DELETE CASCADE`); входящая `1:N` от `certificates` (`ON DELETE RESTRICT`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001487002765",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "title": "Профпроба ГУАП: Backend-разработка",
  "short_description": "Пример (short_description)",
  "level": "SCHOOL_9",
  "duration_hours": "1.00",
  "skill_tags": [
    "TypeScript",
    "PostgreSQL"
  ],
  "status": "DRAFT",
  "has_certificate": true,
  "is_pro_trial": true,
  "created_by_user_id": "b2c3d4e5-1111-4000-8000-001569444184",
  "published_at": "2026-12-04T10:15:00.000Z",
  "deleted_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 24. `course_specialties`

- **Модель Prisma:** `CourseSpecialty`
- **Назначение:** Связующая таблица многие-ко-многим между курсами/профпробами и специальностями СПО/ВО.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `LearningModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `course_id` | `courseId` | `uuid` | `NOT NULL` | — | FK -> `courses.id` |
| `specialty_id` | `specialtyId` | `uuid` | `NOT NULL` | — | FK -> `specialties.id` |

**Внешние ключи (FK) и правила удаления:**

- `(course_id)` → `courses(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(specialty_id)` → `specialties(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (course_id, specialty_id)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `N:1` к `courses`; исходящая `N:1` к `specialties`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001881534487",
  "course_id": "b2c3d4e5-1111-4000-8000-000400901713",
  "specialty_id": "b2c3d4e5-1111-4000-8000-000106813236"
}
```

---

#### 25. `lessons`

- **Модель Prisma:** `Lesson`
- **Назначение:** Учебные уроки внутри модулей курса (`THEORY`, `VIDEO`, `CHECKLIST`, `ASSIGNMENT`) с Markdown-контентом, транскриптом видео и пунктами чек-листа.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `LearningModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `course_id` | `courseId` | `uuid` | `NOT NULL` | — | FK -> `courses.id` |
| `module_order` | `moduleOrder` | `integer` | `NOT NULL` | `1` | — |
| `module_title` | `moduleTitle` | `varchar(255)` | `NULL` | — | — |
| `order_index` | `orderIndex` | `integer` | `NOT NULL` | — | — |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `type` | `type` | `lesson_type_enum` | `NOT NULL` | — | — |
| `duration_minutes` | `durationMinutes` | `integer` | `NOT NULL` | — | — |
| `description` | `description` | `text` | `NULL` | — | — |
| `theory_markdown` | `theoryMarkdown` | `text` | `NULL` | — | — |
| `video_url` | `videoUrl` | `text` | `NULL` | — | — |
| `video_transcript` | `videoTranscript` | `text` | `NULL` | — | — |
| `checklist_items` | `checklistItems` | `jsonb` | `NULL` | — | — |
| `image_urls` | `imageUrls` | `text[]` | `NOT NULL` | `ARRAY[]::text[]` | — |
| `attachments_json` | `attachmentsJson` | `jsonb` | `NULL` | — | — |
| `deleted_at` | `deletedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(course_id)` → `courses(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `lessons_course_order_active_uq`: `UNIQUE ("course_id", "order_index") WHERE "deleted_at" IS NULL`
- **Индексы:** `INDEX (course_id, order_index)`
- **Связи:** исходящая `N:1` к `courses`; входящая `1:N` от `lesson_completions` (`ON DELETE CASCADE`); входящая `1:1` от `assignments` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-002108903595",
  "course_id": "b2c3d4e5-1111-4000-8000-000400901713",
  "module_order": 1,
  "module_title": "Пример (module_title)",
  "order_index": 1,
  "title": "Профпроба ГУАП: Backend-разработка",
  "type": "THEORY",
  "duration_minutes": 1,
  "theory_markdown": "Пример (theory_markdown)",
  "video_url": "Пример (video_url)",
  "video_transcript": "Пример (video_transcript)",
  "checklist_items": {
    "source": "guap-platform"
  },
  "deleted_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 26. `course_enrollments`

- **Модель Prisma:** `CourseEnrollment`
- **Назначение:** Записи студентов на курсы и профпробы с отслеживанием процента прохождения и статуса завершения.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `LearningModule`, `OrganizationsModule`, `ParentModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `course_id` | `courseId` | `uuid` | `NOT NULL` | — | FK -> `courses.id` |
| `status` | `status` | `trial_enrollment_status_enum` | `NOT NULL` | `IN_PROGRESS` | — |
| `progress_percent` | `progressPercent` | `smallint` | `NOT NULL` | `0` | — |
| `started_at` | `startedAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `completed_at` | `completedAt` | `timestamptz` | `NULL` | — | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(course_id)` → `courses(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (student_id, course_id)`
- **Индексы:** `INDEX (course_id, status)`
- **Связи:** исходящая `N:1` к `student_profiles`; исходящая `N:1` к `courses`; входящая `1:N` от `lesson_completions` (`ON DELETE CASCADE`); входящая `1:1` от `certificates` (`ON DELETE RESTRICT`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001294707219",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "course_id": "b2c3d4e5-1111-4000-8000-000400901713",
  "status": "NOT_STARTED",
  "progress_percent": 1,
  "started_at": "2026-12-04T10:15:00.000Z",
  "completed_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 27. `lesson_completions`

- **Модель Prisma:** `LessonCompletion`
- **Назначение:** Факты прохождения отдельных уроков студентом с сохранением состояния чек-листа.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `LearningModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `enrollment_id` | `enrollmentId` | `uuid` | `NOT NULL` | — | FK -> `course_enrollments.id` |
| `lesson_id` | `lessonId` | `uuid` | `NOT NULL` | — | FK -> `lessons.id` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `checklist_state` | `checklistState` | `jsonb` | `NULL` | — | — |
| `completed_at` | `completedAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(enrollment_id)` → `course_enrollments(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(lesson_id)` → `lessons(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (enrollment_id, lesson_id)`
- **Индексы:** `INDEX (student_id, completed_at DESC)`
- **Связи:** исходящая `N:1` к `course_enrollments`; исходящая `N:1` к `lessons`; исходящая `N:1` к `student_profiles`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000558328154",
  "enrollment_id": "b2c3d4e5-1111-4000-8000-002093770019",
  "lesson_id": "b2c3d4e5-1111-4000-8000-002092328160",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "checklist_state": {
    "source": "guap-platform"
  },
  "completed_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 28. `assignments`

- **Модель Prisma:** `Assignment`
- **Назначение:** Практические и тестовые задания урока (1:1 к `lessons`) с режимом проверки `AUTO`, `AI_RUBRIC` или `MANUAL`, максимальным и проходным баллом.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `LearningModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `course_id` | `courseId` | `uuid` | `NOT NULL` | — | FK -> `courses.id` |
| `lesson_id` | `lessonId` | `uuid` | `NOT NULL` | — | `UNIQUE`, FK -> `lessons.id` |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `instructions` | `instructions` | `text` | `NOT NULL` | — | — |
| `evaluation_mode` | `evaluationMode` | `assignment_eval_mode_enum` | `NOT NULL` | — | — |
| `max_score` | `maxScore` | `numeric(6, 2)` | `NOT NULL` | — | — |
| `passing_score` | `passingScore` | `numeric(6, 2)` | `NOT NULL` | — | — |
| `allow_file_upload` | `allowFileUpload` | `boolean` | `NOT NULL` | `true` | — |
| `auto_test_schema` | `autoTestSchema` | `jsonb` | `NULL` | — | — |
| `deleted_at` | `deletedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(course_id)` → `courses(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(lesson_id)` → `lessons(id)` — связь `1:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (lesson_id)`
- **Индексы:** `INDEX (course_id)`
- **Связи:** исходящая `N:1` к `courses`; исходящая `1:1` к `lessons`; входящая `1:N` от `rubrics` (`ON DELETE CASCADE`); входящая `1:N` от `assignment_submissions` (`ON DELETE RESTRICT`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000988092520",
  "course_id": "b2c3d4e5-1111-4000-8000-000400901713",
  "lesson_id": "b2c3d4e5-1111-4000-8000-002092328160",
  "title": "Профпроба ГУАП: Backend-разработка",
  "instructions": "Пример (instructions)",
  "evaluation_mode": "AUTO",
  "max_score": "248.00",
  "passing_score": "248.00",
  "allow_file_upload": true,
  "auto_test_schema": {
    "source": "guap-platform"
  },
  "deleted_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 29. `rubrics`

- **Модель Prisma:** `Rubric`
- **Назначение:** Версионированные рубрики критериального оценивания практических заданий, включая дополнительные инструкции методиста для ИИ-проверяющего.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `LearningModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `assignment_id` | `assignmentId` | `uuid` | `NOT NULL` | — | FK -> `assignments.id` |
| `version` | `version` | `integer` | `NOT NULL` | `1` | — |
| `ai_system_prompt` | `aiSystemPrompt` | `text` | `NULL` | — | — |
| `is_active` | `isActive` | `boolean` | `NOT NULL` | `true` | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(assignment_id)` → `assignments(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (assignment_id, version)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `N:1` к `assignments`; входящая `1:N` от `rubric_criteria` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000454389038",
  "assignment_id": "b2c3d4e5-1111-4000-8000-000383573824",
  "version": 1,
  "ai_system_prompt": "Пример (ai_system_prompt)",
  "is_active": true,
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 30. `rubric_criteria`

- **Модель Prisma:** `RubricCriterion`
- **Назначение:** Отдельные критерии внутри рубрики с описанием и верхним пределом балла (`max_score`), проверяемым на сервере.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** modules/learning (nested create/include рубрик), modules/ai (AiGradingService), workers (AiGradingProcessor), prisma/seed.ts

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `rubric_id` | `rubricId` | `uuid` | `NOT NULL` | — | FK -> `rubrics.id` |
| `order_index` | `orderIndex` | `integer` | `NOT NULL` | — | — |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `description` | `description` | `text` | `NOT NULL` | — | — |
| `max_score` | `maxScore` | `numeric(6, 2)` | `NOT NULL` | — | — |

**Внешние ключи (FK) и правила удаления:**

- `(rubric_id)` → `rubrics(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (rubric_id, order_index)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `N:1` к `rubrics`; входящая `1:N` от `submission_rubric_scores` (`ON DELETE RESTRICT`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001045374099",
  "rubric_id": "b2c3d4e5-1111-4000-8000-001370886002",
  "order_index": 1,
  "title": "Профпроба ГУАП: Backend-разработка",
  "description": "Пример (description)",
  "max_score": "248.00"
}
```

---

#### 31. `assignment_submissions`

- **Модель Prisma:** `AssignmentSubmission`
- **Назначение:** Отправленные работы студентов с поддержкой номера попытки, ключа идемпотентности (`idempotency_key`), вложений, ИИ/ручной оценки и апелляции.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `LearningModule`, `OrganizationsModule`, `WorkersModule` (`apps/api/src/workers/*`)

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `assignment_id` | `assignmentId` | `uuid` | `NOT NULL` | — | FK -> `assignments.id` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `organization_id` | `organizationId` | `uuid` | `NOT NULL` | — | FK -> `organizations.id` |
| `attempt_number` | `attemptNumber` | `integer` | `NOT NULL` | — | — |
| `idempotency_key` | `idempotencyKey` | `varchar(128)` | `NULL` | — | — |
| `text_answer` | `textAnswer` | `text` | `NULL` | — | — |
| `auto_test_answers` | `autoTestAnswers` | `jsonb` | `NULL` | — | — |
| `attachment_file_ids` | `attachmentFileIds` | `jsonb` | `NOT NULL` | `"[]"` | — |
| `status` | `status` | `submission_status_enum` | `NOT NULL` | `SUBMITTED` | — |
| `total_score` | `totalScore` | `numeric(6, 2)` | `NULL` | — | — |
| `feedback_comment` | `feedbackComment` | `text` | `NULL` | — | — |
| `reviewer_user_id` | `reviewerUserId` | `uuid` | `NULL` | — | FK -> `users.id` |
| `appeal_reason` | `appealReason` | `text` | `NULL` | — | — |
| `submitted_at` | `submittedAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `reviewed_at` | `reviewedAt` | `timestamptz` | `NULL` | — | — |

**Внешние ключи (FK) и правила удаления:**

- `(assignment_id)` → `assignments(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(reviewer_user_id)` → `users(id)` — связь `N:1`, `ON DELETE SET NULL`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (assignment_id, student_id, attempt_number)`; `assignment_submissions_idempotency_uq`: `UNIQUE ("student_id", "assignment_id", "idempotency_key") WHERE "idempotency_key" IS NOT NULL`
- **Индексы:** `INDEX (organization_id, status, submitted_at)`; `INDEX (student_id, assignment_id)`
- **Связи:** исходящая `N:1` к `assignments`; исходящая `N:1` к `student_profiles`; исходящая `N:1` к `organizations`; исходящая `N:1` к `users`; входящая `1:N` от `submission_rubric_scores` (`ON DELETE CASCADE`); входящая `1:N` от `submission_messages` (`ON DELETE CASCADE`); входящая `1:1` от `ai_grading_jobs` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000977709554",
  "assignment_id": "b2c3d4e5-1111-4000-8000-000383573824",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "attempt_number": 1,
  "idempotency_key": "Пример (idempotency_key)",
  "text_answer": "Пример (text_answer)",
  "auto_test_answers": {
    "source": "guap-platform"
  },
  "attachment_file_ids": {
    "source": "guap-platform"
  },
  "status": "DRAFT",
  "total_score": "248.00",
  "feedback_comment": "Пример (feedback_comment)",
  "reviewer_user_id": "b2c3d4e5-1111-4000-8000-001597137405",
  "appeal_reason": "Пример (appeal_reason)",
  "submitted_at": "2026-12-04T10:15:00.000Z",
  "reviewed_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 32. `submission_rubric_scores`

- **Модель Prisma:** `SubmissionRubricScore`
- **Назначение:** Выставленные баллы и комментарии по каждому критерию рубрики с разделением источника оценки (`AI` или `TEACHER`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `LearningModule`, `WorkersModule` (`apps/api/src/workers/*`)

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `submission_id` | `submissionId` | `uuid` | `NOT NULL` | — | FK -> `assignment_submissions.id` |
| `criterion_id` | `criterionId` | `uuid` | `NOT NULL` | — | FK -> `rubric_criteria.id` |
| `scored_by_type` | `scoredByType` | `varchar(16)` | `NOT NULL` | — | — |
| `score` | `score` | `numeric(6, 2)` | `NOT NULL` | — | — |
| `comment` | `comment` | `text` | `NOT NULL` | `""` | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(submission_id)` → `assignment_submissions(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(criterion_id)` → `rubric_criteria(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (submission_id, criterion_id, scored_by_type)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `N:1` к `assignment_submissions`; исходящая `N:1` к `rubric_criteria`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001589032081",
  "submission_id": "b2c3d4e5-1111-4000-8000-001536787760",
  "criterion_id": "b2c3d4e5-1111-4000-8000-000367763764",
  "scored_by_type": "Пример (scored_by_type)",
  "score": "248.00",
  "comment": "Пример (comment)",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 33. `submission_messages`

- **Модель Prisma:** `SubmissionMessage`
- **Назначение:** Сообщения диалога между студентом и преподавателем-проверяющим (`TEACHER_REVIEWER`) в контексте конкретной сданной работы.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `LearningModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `submission_id` | `submissionId` | `uuid` | `NOT NULL` | — | FK -> `assignment_submissions.id` |
| `sender_user_id` | `senderUserId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `sender_role` | `senderRole` | `varchar(32)` | `NOT NULL` | — | — |
| `body` | `body` | `text` | `NOT NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(submission_id)` → `assignment_submissions(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(sender_user_id)` → `users(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (submission_id, created_at ASC)`
- **Связи:** исходящая `N:1` к `assignment_submissions`; исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001131559715",
  "submission_id": "b2c3d4e5-1111-4000-8000-001536787760",
  "sender_user_id": "b2c3d4e5-1111-4000-8000-001037838896",
  "sender_role": "Пример (sender_role)",
  "body": "Пример (body)",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 34. `certificates`

- **Модель Prisma:** `Certificate`
- **Назначение:** Выпущенные цифровые сертификаты о прохождении профпроб и курсов с уникальным номером и ссылкой на сгенерированный PDF в `file_assets`.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `GamificationModule`, `LearningModule`, `OrganizationsModule`, `ParentModule`, `WorkersModule` (`apps/api/src/workers/*`)

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `enrollment_id` | `enrollmentId` | `uuid` | `NOT NULL` | — | `UNIQUE`, FK -> `course_enrollments.id` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `course_id` | `courseId` | `uuid` | `NOT NULL` | — | FK -> `courses.id` |
| `organization_id` | `organizationId` | `uuid` | `NOT NULL` | — | FK -> `organizations.id` |
| `certificate_number` | `certificateNumber` | `varchar(64)` | `NOT NULL` | — | `UNIQUE` |
| `pdf_file_id` | `pdfFileId` | `uuid` | `NULL` | — | — |
| `issued_at` | `issuedAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(enrollment_id)` → `course_enrollments(id)` — связь `1:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(course_id)` → `courses(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (enrollment_id)`; `UNIQUE (certificate_number)`
- **Индексы:** `INDEX (student_id, issued_at DESC)`
- **Связи:** исходящая `1:1` к `course_enrollments`; исходящая `N:1` к `student_profiles`; исходящая `N:1` к `courses`; исходящая `N:1` к `organizations`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000060907920",
  "enrollment_id": "b2c3d4e5-1111-4000-8000-002093770019",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "course_id": "b2c3d4e5-1111-4000-8000-000400901713",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "certificate_number": "GUAP-2026-000142",
  "pdf_file_id": "b2c3d4e5-1111-4000-8000-000671369990",
  "issued_at": "2026-12-04T10:15:00.000Z"
}
```

---

### GROUP F: Roadmap & Gamification (6 tables)

#### 35. `career_roadmaps`

- **Модель Prisma:** `CareerRoadmap`
- **Назначение:** Персональная карьерная дорожная карта студента (1:1 к `student_profiles`) с целевой специальностью и процентом выполнения.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `ParentModule`, `RoadmapModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | `UNIQUE`, FK -> `student_profiles.user_id` |
| `current_goal_title` | `currentGoalTitle` | `varchar(255)` | `NOT NULL` | — | — |
| `current_goal_specialty_id` | `currentGoalSpecialtyId` | `uuid` | `NULL` | — | FK -> `specialties.id` |
| `completion_percent` | `completionPercent` | `smallint` | `NOT NULL` | `0` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `1:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(current_goal_specialty_id)` → `specialties(id)` — связь `N:1`, `ON DELETE SET NULL`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (student_id)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `1:1` к `student_profiles`; исходящая `N:1` к `specialties`; входящая `1:N` от `roadmap_steps` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000595088030",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "current_goal_title": "Пример (current_goal_title)",
  "current_goal_specialty_id": "b2c3d4e5-1111-4000-8000-001800752438",
  "completion_percent": 1,
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 36. `roadmap_steps`

- **Модель Prisma:** `RoadmapStep`
- **Назначение:** Узлы (шаги) карьерной дорожной карты по категориям (`DIAGNOSTIC`, `SPECIALTY`, `TRIAL`, `ADMISSION`, `CAREER`) с наградой XP и deep-link маршрутом.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `RoadmapModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `roadmap_id` | `roadmapId` | `uuid` | `NOT NULL` | — | FK -> `career_roadmaps.id` |
| `unit_order` | `unitOrder` | `integer` | `NOT NULL` | `1` | — |
| `unit_title` | `unitTitle` | `varchar(160)` | `NULL` | — | — |
| `order_index` | `orderIndex` | `integer` | `NOT NULL` | — | — |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `description` | `description` | `text` | `NOT NULL` | — | — |
| `category` | `category` | `roadmap_step_category_enum` | `NOT NULL` | — | — |
| `status` | `status` | `roadmap_step_status_enum` | `NOT NULL` | `LOCKED` | — |
| `target_route` | `targetRoute` | `varchar(120)` | `NOT NULL` | — | — |
| `xp_reward` | `xpReward` | `integer` | `NOT NULL` | `0` | — |
| `completed_at` | `completedAt` | `timestamptz` | `NULL` | — | — |

**Внешние ключи (FK) и правила удаления:**

- `(roadmap_id)` → `career_roadmaps(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (roadmap_id, order_index)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `N:1` к `career_roadmaps`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000147745547",
  "roadmap_id": "b2c3d4e5-1111-4000-8000-000573964700",
  "unit_order": 1,
  "unit_title": "Пример (unit_title)",
  "order_index": 1,
  "title": "Профпроба ГУАП: Backend-разработка",
  "description": "Пример (description)",
  "category": "DIAGNOSTIC",
  "status": "COMPLETED",
  "target_route": "Пример (target_route)",
  "xp_reward": 1,
  "completed_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 37. `xp_transactions`

- **Модель Prisma:** `XpTransaction`
- **Назначение:** Иммутабельный журнал начислений опыта (XP) с уникальным ключом идемпотентности `(student_id, source_type, source_id)`, исключающим повторное начисление.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `GamificationModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `amount` | `amount` | `integer` | `NOT NULL` | — | — |
| `source_type` | `sourceType` | `xp_source_type_enum` | `NOT NULL` | — | — |
| `source_id` | `sourceId` | `varchar(128)` | `NOT NULL` | — | — |
| `description` | `description` | `varchar(255)` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (student_id, source_type, source_id)`
- **Индексы:** `INDEX (student_id, created_at DESC)`
- **Связи:** исходящая `N:1` к `student_profiles`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000525729315",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "amount": 1,
  "source_type": "ONBOARDING",
  "source_id": "b2c3d4e5-1111-4000-8000-000245456572",
  "description": "Пример (description)",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 38. `student_streaks`

- **Модель Prisma:** `StudentStreak`
- **Назначение:** Учёт текущей и рекордной серии дней непрерывной образовательной активности студента.
- **Первичный ключ (PK):** `student_id`
- **Используется в модулях:** `AiModule`, `GamificationModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | `PK`, FK -> `student_profiles.user_id` |
| `current_streak_days` | `currentStreakDays` | `integer` | `NOT NULL` | `0` | — |
| `longest_streak_days` | `longestStreakDays` | `integer` | `NOT NULL` | `0` | — |
| `last_activity_date` | `lastActivityDate` | `date` | `NULL` | — | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `1:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `1:1` к `student_profiles`

**Пример записи:**

```json
{
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "current_streak_days": 1,
  "longest_streak_days": 1,
  "last_activity_date": "2026-12-01",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 39. `achievements`

- **Модель Prisma:** `Achievement`
- **Назначение:** Справочник достижений и бейджей платформы с условиями разблокировки и бонусным XP.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `GamificationModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `code` | `code` | `varchar(64)` | `NOT NULL` | — | `UNIQUE` |
| `type` | `type` | `achievement_type_enum` | `NOT NULL` | — | — |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `subtitle` | `subtitle` | `text` | `NOT NULL` | — | — |
| `xp_bonus` | `xpBonus` | `integer` | `NOT NULL` | `0` | — |
| `criteria_json` | `criteriaJson` | `jsonb` | `NOT NULL` | — | — |
| `is_active` | `isActive` | `boolean` | `NOT NULL` | `true` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** `UNIQUE (code)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** входящая `1:N` от `student_achievements` (`ON DELETE RESTRICT`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000330229113",
  "code": "DIAGNOSTIC_FIRST",
  "type": "CERTIFICATE",
  "title": "Профпроба ГУАП: Backend-разработка",
  "subtitle": "Пример (subtitle)",
  "xp_bonus": 1,
  "criteria_json": {
    "source": "guap-platform"
  },
  "is_active": true
}
```

---

#### 40. `student_achievements`

- **Модель Prisma:** `StudentAchievement`
- **Назначение:** Разблокированные достижения конкретного студента с прогрессом и датой получения.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `GamificationModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `achievement_id` | `achievementId` | `uuid` | `NOT NULL` | — | FK -> `achievements.id` |
| `progress_percent` | `progressPercent` | `smallint` | `NOT NULL` | `100` | — |
| `earned_at` | `earnedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(achievement_id)` → `achievements(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (student_id, achievement_id)`
- **Индексы:** `INDEX (student_id, earned_at DESC)`
- **Связи:** исходящая `N:1` к `student_profiles`; исходящая `N:1` к `achievements`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001416295330",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "achievement_id": "b2c3d4e5-1111-4000-8000-000727817663",
  "progress_percent": 1,
  "earned_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

### GROUP G: AI Conversations, Memory, Prompts, Tools, Grading, Usage & Safety (8 tables)

#### 41. `ai_conversations`

- **Модель Prisma:** `AiConversation`
- **Назначение:** Диалоговые сессии (треды) студента с ИИ-навигатором «Нави» с поддержкой мягкого удаления.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `last_message_preview` | `lastMessagePreview` | `varchar(300)` | `NULL` | — | — |
| `message_count` | `messageCount` | `integer` | `NOT NULL` | `0` | — |
| `deleted_at` | `deletedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (student_id, updated_at DESC)`
- **Связи:** исходящая `N:1` к `student_profiles`; входящая `1:N` от `ai_messages` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001567453399",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "title": "Профпроба ГУАП: Backend-разработка",
  "last_message_preview": "Пример (last_message_preview)",
  "message_count": 1,
  "deleted_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 42. `ai_messages`

- **Модель Prisma:** `AiMessage`
- **Назначение:** Сообщения внутри ИИ-диалога (`USER`, `ASSISTANT`, `SYSTEM`) со структурированными карточками действий (`structured_plan`), провайдером, моделью и задержкой.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `conversation_id` | `conversationId` | `uuid` | `NOT NULL` | — | FK -> `ai_conversations.id` |
| `sender` | `sender` | `ai_message_sender_enum` | `NOT NULL` | — | — |
| `content` | `content` | `text` | `NOT NULL` | — | — |
| `structured_plan` | `structuredPlan` | `jsonb` | `NULL` | — | — |
| `status` | `status` | `ai_message_status_enum` | `NOT NULL` | `SENT` | — |
| `provider` | `provider` | `varchar(32)` | `NULL` | — | — |
| `model` | `model` | `varchar(80)` | `NULL` | — | — |
| `latency_ms` | `latencyMs` | `integer` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(conversation_id)` → `ai_conversations(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (conversation_id, created_at ASC)`
- **Связи:** исходящая `N:1` к `ai_conversations`; входящая `1:N` от `ai_tool_calls` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000949305953",
  "conversation_id": "b2c3d4e5-1111-4000-8000-001852053520",
  "sender": "USER",
  "content": "Пример (content)",
  "structured_plan": {
    "source": "guap-platform"
  },
  "status": "SENT",
  "provider": "Пример (provider)",
  "model": "Пример (model)",
  "latency_ms": 420,
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 43. `ai_user_memory`

- **Модель Prisma:** `AiUserMemory`
- **Назначение:** Управляемые факты долгосрочной памяти «Нави» о предпочтениях и целях студента (без ПДн), доступные студенту для просмотра и удаления.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdmissionModule`, `AiModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `memory_key` | `memoryKey` | `varchar(80)` | `NOT NULL` | — | — |
| `memory_value` | `memoryValue` | `text` | `NOT NULL` | — | — |
| `confidence` | `confidence` | `numeric(4, 2)` | `NOT NULL` | `1.0` | — |
| `source_conversation_id` | `sourceConversationId` | `uuid` | `NULL` | — | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (student_id, memory_key)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `N:1` к `student_profiles`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-002032704507",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "memory_key": "Пример (memory_key)",
  "memory_value": "Пример (memory_value)",
  "confidence": "1.00",
  "source_conversation_id": "b2c3d4e5-1111-4000-8000-000323979518",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 44. `ai_prompt_templates`

- **Модель Prisma:** `AiPromptTemplate`
- **Назначение:** Версионированное хранилище системных промптов и параметров генерации (`temperature`, `maxTokens`, `model`) для чата «Нави», рубрик и суммаризации памяти.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `slug` | `slug` | `varchar(80)` | `NOT NULL` | — | — |
| `version` | `version` | `integer` | `NOT NULL` | — | — |
| `purpose` | `purpose` | `ai_prompt_purpose_enum` | `NOT NULL` | — | — |
| `system_prompt` | `systemPrompt` | `text` | `NOT NULL` | — | — |
| `model_config` | `modelConfig` | `jsonb` | `NOT NULL` | — | — |
| `is_active` | `isActive` | `boolean` | `NOT NULL` | `false` | — |
| `created_by_admin_id` | `createdByAdminId` | `uuid` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** `UNIQUE (slug, version)`; `ai_prompt_templates_slug_active_uq`: `UNIQUE ("slug") WHERE "is_active" = true`
- **Индексы:** `INDEX (slug, is_active)`
- **Связи:** самостоятельный системный справочник без FK-связей

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001027244387",
  "slug": "navi_character",
  "version": 1,
  "purpose": "NAVI_CHAT",
  "system_prompt": "Пример (system_prompt)",
  "model_config": {
    "source": "guap-platform"
  },
  "is_active": true,
  "created_by_admin_id": "b2c3d4e5-1111-4000-8000-001162264819",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 45. `ai_tool_calls`

- **Модель Prisma:** `AiToolCall`
- **Назначение:** Журнал вызовов серверных инструментов (`navigate_to`, `recommend_trials`, `check_admission_chances` и др.) в рамках ответа ИИ с длительностью и статусом.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `message_id` | `messageId` | `uuid` | `NOT NULL` | — | FK -> `ai_messages.id` |
| `tool_name` | `toolName` | `varchar(80)` | `NOT NULL` | — | — |
| `arguments_json` | `argumentsJson` | `jsonb` | `NOT NULL` | — | — |
| `result_summary` | `resultSummary` | `jsonb` | `NULL` | — | — |
| `duration_ms` | `durationMs` | `integer` | `NOT NULL` | — | — |
| `is_error` | `isError` | `boolean` | `NOT NULL` | `false` | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(message_id)` → `ai_messages(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (message_id)`; `INDEX (tool_name, created_at DESC)`
- **Связи:** исходящая `N:1` к `ai_messages`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000956168457",
  "message_id": "b2c3d4e5-1111-4000-8000-000351188867",
  "tool_name": "Пример (tool_name)",
  "arguments_json": {
    "source": "guap-platform"
  },
  "result_summary": {
    "source": "guap-platform"
  },
  "duration_ms": 420,
  "is_error": true,
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 46. `ai_grading_jobs`

- **Модель Prisma:** `AiGradingJob`
- **Назначение:** Состояние фоновых задач асинхронного ИИ-оценивания работ (`QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED`), привязанных к `assignment_submissions`.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`, `LearningModule`, `WorkersModule` (`apps/api/src/workers/*`)

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `submission_id` | `submissionId` | `uuid` | `NOT NULL` | — | `UNIQUE`, FK -> `assignment_submissions.id` |
| `rubric_id` | `rubricId` | `uuid` | `NOT NULL` | — | — |
| `prompt_template_id` | `promptTemplateId` | `uuid` | `NULL` | — | — |
| `provider` | `provider` | `varchar(32)` | `NOT NULL` | — | — |
| `model` | `model` | `varchar(80)` | `NOT NULL` | — | — |
| `status` | `status` | `ai_job_status_enum` | `NOT NULL` | `QUEUED` | — |
| `attempts` | `attempts` | `integer` | `NOT NULL` | `0` | — |
| `raw_response_json` | `rawResponseJson` | `jsonb` | `NULL` | — | — |
| `error_message` | `errorMessage` | `text` | `NULL` | — | — |
| `started_at` | `startedAt` | `timestamptz` | `NULL` | — | — |
| `completed_at` | `completedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(submission_id)` → `assignment_submissions(id)` — связь `1:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (submission_id)`
- **Индексы:** `INDEX (status, created_at)`
- **Связи:** исходящая `1:1` к `assignment_submissions`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001934304997",
  "submission_id": "b2c3d4e5-1111-4000-8000-001536787760",
  "rubric_id": "b2c3d4e5-1111-4000-8000-001370886002",
  "prompt_template_id": "b2c3d4e5-1111-4000-8000-000149971764",
  "provider": "Пример (provider)",
  "model": "Пример (model)",
  "status": "QUEUED",
  "attempts": 1,
  "raw_response_json": {
    "source": "guap-platform"
  },
  "error_message": null,
  "started_at": "2026-12-04T10:15:00.000Z",
  "completed_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 47. `ai_usage_logs`

- **Модель Prisma:** `AiUsageLog`
- **Назначение:** Детальный учёт расхода prompt/completion токенов, расчётной стоимости в USD и латентности по каждому вызову LLM для контроля дневных квот.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `user_id` | `userId` | `uuid` | `NULL` | — | FK -> `users.id` |
| `purpose` | `purpose` | `ai_prompt_purpose_enum` | `NOT NULL` | — | — |
| `provider` | `provider` | `varchar(32)` | `NOT NULL` | — | — |
| `model` | `model` | `varchar(80)` | `NOT NULL` | — | — |
| `prompt_tokens` | `promptTokens` | `integer` | `NOT NULL` | `0` | — |
| `completion_tokens` | `completionTokens` | `integer` | `NOT NULL` | `0` | — |
| `total_tokens` | `totalTokens` | `integer` | `NOT NULL` | `0` | — |
| `estimated_cost_usd` | `estimatedCostUsd` | `numeric(12, 6)` | `NOT NULL` | `0` | — |
| `latency_ms` | `latencyMs` | `integer` | `NOT NULL` | — | — |
| `status` | `status` | `varchar(24)` | `NOT NULL` | — | — |
| `correlation_id` | `correlationId` | `varchar(64)` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(user_id)` → `users(id)` — связь `N:1`, `ON DELETE SET NULL`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (user_id, created_at DESC)`; `INDEX (created_at DESC, provider)`
- **Связи:** исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001409274099",
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "purpose": "NAVI_CHAT",
  "provider": "Пример (provider)",
  "model": "Пример (model)",
  "prompt_tokens": 640,
  "completion_tokens": 640,
  "total_tokens": 640,
  "estimated_cost_usd": "0.000384",
  "latency_ms": 420,
  "status": "Пример (status)",
  "correlation_id": "b2c3d4e5-1111-4000-8000-000321318898",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 48. `ai_safety_events`

- **Модель Prisma:** `AiSafetyEvent`
- **Назначение:** Журнал срабатываний фильтров безопасности ИИ (prompt injection, эксфильтрация системного промпта, jailbreak, защита несовершеннолетних, превышение квот) с редактированием ПДн.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AiModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `user_id` | `userId` | `uuid` | `NULL` | — | — |
| `conversation_id` | `conversationId` | `uuid` | `NULL` | — | — |
| `category` | `category` | `varchar(64)` | `NOT NULL` | — | — |
| `severity` | `severity` | `audit_severity_enum` | `NOT NULL` | — | — |
| `action_taken` | `actionTaken` | `varchar(32)` | `NOT NULL` | — | — |
| `details_redacted` | `detailsRedacted` | `jsonb` | `NOT NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (severity, created_at DESC)`; `INDEX (user_id, created_at DESC)`
- **Связи:** самостоятельный системный справочник без FK-связей

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000058742280",
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "conversation_id": "b2c3d4e5-1111-4000-8000-001852053520",
  "category": "Пример (category)",
  "severity": "INFO",
  "action_taken": "Пример (action_taken)",
  "details_redacted": {
    "source": "guap-platform"
  },
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

### GROUP H: Labor Market hh.ru & VacancyCache (3 tables)

#### 49. `vacancy_cache`

- **Модель Prisma:** `VacancyCache`
- **Назначение:** Локальный кэш стажировок и стартовых вакансий из официального API `hh.ru` и партнёрских программ ГУАП (доступен студентам только при `enrollment_status = ENROLLED`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `Integrations` (`HhAdapter`), `AiModule`, `CareerModule`, `LaborMarketModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `source` | `source` | `varchar(24)` | `NOT NULL` | — | — |
| `external_id` | `externalId` | `varchar(80)` | `NOT NULL` | — | — |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `employer_name` | `employerName` | `varchar(255)` | `NOT NULL` | — | — |
| `city` | `city` | `varchar(120)` | `NOT NULL` | — | — |
| `format` | `format` | `vacancy_format_enum` | `NOT NULL` | — | — |
| `employment_type` | `employmentType` | `vacancy_employment_enum` | `NOT NULL` | — | — |
| `salary_from_rub` | `salaryFromRub` | `integer` | `NULL` | — | — |
| `salary_to_rub` | `salaryToRub` | `integer` | `NULL` | — | — |
| `specialty_codes` | `specialtyCodes` | `jsonb` | `NOT NULL` | — | — |
| `required_skills` | `requiredSkills` | `jsonb` | `NOT NULL` | — | — |
| `external_url` | `externalUrl` | `text` | `NULL` | — | — |
| `is_active` | `isActive` | `boolean` | `NOT NULL` | `true` | — |
| `published_at` | `publishedAt` | `timestamptz` | `NOT NULL` | — | — |
| `synced_at` | `syncedAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** `UNIQUE (source, external_id)`
- **Индексы:** `INDEX (is_active, city, employment_type, published_at DESC)`
- **Связи:** входящая `1:N` от `saved_vacancies` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000973119777",
  "source": "Пример (source)",
  "external_id": "b2c3d4e5-1111-4000-8000-002127994431",
  "title": "Профпроба ГУАП: Backend-разработка",
  "employer_name": "Пример (employer_name)",
  "city": "Санкт-Петербург",
  "format": "OFFICE",
  "employment_type": "INTERNSHIP",
  "salary_from_rub": 130000,
  "salary_to_rub": 130000,
  "specialty_codes": {
    "source": "guap-platform"
  },
  "required_skills": [
    "TypeScript",
    "PostgreSQL"
  ],
  "external_url": "Пример (external_url)",
  "is_active": true,
  "published_at": "2026-12-04T10:15:00.000Z",
  "synced_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 50. `saved_vacancies`

- **Модель Prisma:** `SavedVacancy`
- **Назначение:** Избранные вакансии, сохранённые подтверждёнными студентами (`ENROLLED`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `CareerModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `vacancy_id` | `vacancyId` | `uuid` | `NOT NULL` | — | FK -> `vacancy_cache.id` |
| `saved_at` | `savedAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(vacancy_id)` → `vacancy_cache(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (student_id, vacancy_id)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `N:1` к `student_profiles`; исходящая `N:1` к `vacancy_cache`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000237463447",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "vacancy_id": "b2c3d4e5-1111-4000-8000-001339452631",
  "saved_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 51. `market_analytics_snapshots`

- **Модель Prisma:** `MarketAnalyticsSnapshot`
- **Назначение:** Региональные срезы аналитики рынка труда (востребованные направления, медианные зарплаты Junior/Middle, динамика), доступные всем школьникам до поступления и служащие fallback-источником при недоступности `hh.ru`.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `Integrations` (`HhAdapter`), `AiModule`, `LaborMarketModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `region` | `region` | `varchar(120)` | `NOT NULL` | `"Санкт-Петербург"` | — |
| `snapshot_date` | `snapshotDate` | `date` | `NOT NULL` | — | — |
| `top_demand_tracks` | `topDemandTracks` | `jsonb` | `NOT NULL` | — | — |
| `source` | `source` | `varchar(32)` | `NOT NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** `UNIQUE (region, snapshot_date)`
- **Индексы:** `INDEX (snapshot_date DESC)`
- **Связи:** самостоятельный системный справочник без FK-связей

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000840766444",
  "region": "Санкт-Петербург",
  "snapshot_date": "2026-12-01",
  "top_demand_tracks": {
    "source": "guap-platform"
  },
  "source": "Пример (source)",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

### GROUP I: Notifications & Channels (3 tables)

#### 52. `notifications`

- **Модель Prisma:** `Notification`
- **Назначение:** Внутриплатформенные уведомления пользователей по категориям (`LEARNING`, `ADMISSION`, `PARENT_CONSENT`, `SYSTEM`) с deep-link навигацией.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `NotificationsModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `user_id` | `userId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `category` | `category` | `notification_category_enum` | `NOT NULL` | — | — |
| `title` | `title` | `varchar(255)` | `NOT NULL` | — | — |
| `body` | `body` | `text` | `NOT NULL` | — | — |
| `status` | `status` | `notification_status_enum` | `NOT NULL` | `UNREAD` | — |
| `deep_link` | `deepLink` | `varchar(512)` | `NULL` | — | — |
| `metadata` | `metadata` | `jsonb` | `NULL` | — | — |
| `read_at` | `readAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(user_id)` → `users(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (user_id, status, created_at DESC)`
- **Связи:** исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001048674960",
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "category": "LEARNING",
  "title": "Профпроба ГУАП: Backend-разработка",
  "body": "Пример (body)",
  "status": "UNREAD",
  "deep_link": "Пример (deep_link)",
  "metadata": {
    "source": "guap-platform"
  },
  "read_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 53. `notification_preferences`

- **Модель Prisma:** `NotificationPreference`
- **Назначение:** Пользовательские настройки категорий уведомлений и внешних каналов доставки (Push, Email).
- **Первичный ключ (PK):** `user_id`
- **Используется в модулях:** `NotificationsModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `user_id` | `userId` | `uuid` | `NOT NULL` | — | `PK`, FK -> `users.id` |
| `learning` | `learning` | `boolean` | `NOT NULL` | `true` | — |
| `admission` | `admission` | `boolean` | `NOT NULL` | `true` | — |
| `parent_consent` | `parentConsent` | `boolean` | `NOT NULL` | `true` | — |
| `system` | `system` | `boolean` | `NOT NULL` | `true` | — |
| `push_enabled` | `pushEnabled` | `boolean` | `NOT NULL` | `true` | — |
| `email_enabled` | `emailEnabled` | `boolean` | `NOT NULL` | `true` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(user_id)` → `users(id)` — связь `1:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** исходящая `1:1` к `users`

**Пример записи:**

```json
{
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "learning": true,
  "admission": true,
  "parent_consent": true,
  "system": true,
  "push_enabled": true,
  "email_enabled": true,
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 54. `device_tokens`

- **Модель Prisma:** `DeviceToken`
- **Назначение:** Зарегистрированные токены мобильных/веб Push-уведомлений (`IOS`, `ANDROID`, `WEB`) и привязки Telegram-чатов (`tg:<chatId>`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `NotificationsModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `user_id` | `userId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `token` | `token` | `varchar(512)` | `NOT NULL` | — | — |
| `platform` | `platform` | `device_platform_enum` | `NOT NULL` | — | — |
| `last_used_at` | `lastUsedAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(user_id)` → `users(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (user_id, token)`
- **Индексы:** `INDEX (token)`
- **Связи:** исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000453883714",
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "token": "Пример (token)",
  "platform": "IOS",
  "last_used_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

### GROUP J: Organizations, Groups, CuratorNotes & Verification (7 tables)

#### 55. `organizations`

- **Модель Prisma:** `Organization`
- **Назначение:** Профили образовательных организаций (ГУАП, колледжи, вузы) с ИНН/ОГРН и статусом верификации оператором платформы (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdminModule`, `AuthModule`, `OrganizationsModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `short_name` | `shortName` | `varchar(120)` | `NOT NULL` | — | — |
| `full_name` | `fullName` | `varchar(300)` | `NOT NULL` | — | — |
| `inn` | `inn` | `varchar(12)` | `NOT NULL` | — | — |
| `ogrn` | `ogrn` | `varchar(15)` | `NULL` | — | — |
| `city` | `city` | `varchar(120)` | `NOT NULL` | — | — |
| `authority_file_id` | `authorityFileId` | `uuid` | `NULL` | — | — |
| `verification_status` | `verificationStatus` | `org_verification_status_enum` | `NOT NULL` | `PENDING` | — |
| `verified_at` | `verifiedAt` | `timestamptz` | `NULL` | — | — |
| `rejection_reason` | `rejectionReason` | `text` | `NULL` | — | — |
| `deleted_at` | `deletedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** `organizations_inn_active_uq`: `UNIQUE ("inn") WHERE "deleted_at" IS NULL`
- **Индексы:** `INDEX (verification_status)`; `INDEX (inn)`
- **Связи:** входящая `1:N` от `student_profiles` (`ON DELETE SET NULL`); входящая `1:N` от `specialties` (`ON DELETE RESTRICT`); входящая `1:N` от `enrollment_requests` (`ON DELETE RESTRICT`); входящая `1:N` от `courses` (`ON DELETE RESTRICT`); входящая `1:N` от `assignment_submissions` (`ON DELETE RESTRICT`); входящая `1:N` от `certificates` (`ON DELETE RESTRICT`); входящая `1:N` от `org_verifications` (`ON DELETE CASCADE`); входящая `1:N` от `org_members` (`ON DELETE RESTRICT`); входящая `1:N` от `org_invites` (`ON DELETE CASCADE`); входящая `1:N` от `student_groups` (`ON DELETE RESTRICT`); входящая `1:N` от `curator_notes` (`ON DELETE RESTRICT`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000286506792",
  "short_name": "ГУАП",
  "full_name": "ФГАОУ ВО «ГУАП»",
  "inn": "7812003110",
  "ogrn": "1027810232680",
  "city": "Санкт-Петербург",
  "authority_file_id": "b2c3d4e5-1111-4000-8000-000780920281",
  "verification_status": "PENDING",
  "verified_at": "2026-12-04T10:15:00.000Z",
  "rejection_reason": null,
  "deleted_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 56. `org_verifications`

- **Модель Prisma:** `OrgVerification`
- **Назначение:** История подачи документов о полномочиях и решений операторов `PLATFORM_ADMIN` по верификации организаций.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdminModule`, `AuthModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `organization_id` | `organizationId` | `uuid` | `NOT NULL` | — | FK -> `organizations.id` |
| `submitted_by_user_id` | `submittedByUserId` | `uuid` | `NOT NULL` | — | — |
| `authority_file_id` | `authorityFileId` | `uuid` | `NULL` | — | — |
| `status` | `status` | `org_verification_status_enum` | `NOT NULL` | — | — |
| `decided_by_admin_id` | `decidedByAdminId` | `uuid` | `NULL` | — | — |
| `comment` | `comment` | `text` | `NULL` | — | — |
| `submitted_at` | `submittedAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `decided_at` | `decidedAt` | `timestamptz` | `NULL` | — | — |

**Внешние ключи (FK) и правила удаления:**

- `(organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (organization_id, submitted_at DESC)`
- **Связи:** исходящая `N:1` к `organizations`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000566573375",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "submitted_by_user_id": "b2c3d4e5-1111-4000-8000-002025769160",
  "authority_file_id": "b2c3d4e5-1111-4000-8000-000780920281",
  "status": "PENDING",
  "decided_by_admin_id": "b2c3d4e5-1111-4000-8000-000638157456",
  "comment": "Пример (comment)",
  "submitted_at": "2026-12-04T10:15:00.000Z",
  "decided_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 57. `org_members`

- **Модель Prisma:** `OrgMember`
- **Назначение:** Членство сотрудников в организации (`organization_id`) с массивом назначенных подролей (`ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `CommonGuards` (`JwtAuthGuard`, `OrgMembershipGuard`, `ParentChildGuard`, `EnrolledStudentGuard`), `AuthModule`, `OrganizationsModule`, `prisma/seed.ts`, `StorageModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `user_id` | `userId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `organization_id` | `organizationId` | `uuid` | `NOT NULL` | — | FK -> `organizations.id` |
| `sub_roles` | `subRoles` | `org_sub_role_enum[]` | `NOT NULL` | — | — |
| `active_sub_role` | `activeSubRole` | `org_sub_role_enum` | `NULL` | — | — |
| `status` | `status` | `org_member_status_enum` | `NOT NULL` | `ACTIVE` | — |
| `invited_at` | `invitedAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(user_id)` → `users(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (user_id, organization_id)`
- **Индексы:** `INDEX (organization_id, status)`
- **Связи:** исходящая `N:1` к `users`; исходящая `N:1` к `organizations`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001626340854",
  "user_id": "b2c3d4e5-1111-4000-8000-000313586781",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "sub_roles": [
    "ORG_ADMIN"
  ],
  "active_sub_role": "ORG_ADMIN",
  "status": "ACTIVE",
  "invited_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 58. `org_invites`

- **Модель Prisma:** `OrgInvite`
- **Назначение:** Одноразовые инвайт-ссылки (хранится только SHA-256 хэш токена) для приглашения сотрудников в организацию на заданные подроли.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `OrganizationsModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `organization_id` | `organizationId` | `uuid` | `NOT NULL` | — | FK -> `organizations.id` |
| `created_by_user_id` | `createdByUserId` | `uuid` | `NOT NULL` | — | — |
| `token_hash` | `tokenHash` | `varchar(64)` | `NOT NULL` | — | `UNIQUE` |
| `sub_roles` | `subRoles` | `org_sub_role_enum[]` | `NOT NULL` | — | — |
| `expires_at` | `expiresAt` | `timestamptz` | `NOT NULL` | — | — |
| `accepted_at` | `acceptedAt` | `timestamptz` | `NULL` | — | — |
| `accepted_by_user_id` | `acceptedByUserId` | `uuid` | `NULL` | — | — |
| `revoked_at` | `revokedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (token_hash)`
- **Индексы:** `INDEX (organization_id, expires_at)`
- **Связи:** исходящая `N:1` к `organizations`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000486220074",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "created_by_user_id": "b2c3d4e5-1111-4000-8000-001569444184",
  "token_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "sub_roles": [
    "ORG_ADMIN"
  ],
  "expires_at": "2026-12-04T10:15:00.000Z",
  "accepted_at": "2026-12-04T10:15:00.000Z",
  "accepted_by_user_id": "b2c3d4e5-1111-4000-8000-001811222052",
  "revoked_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 59. `student_groups`

- **Модель Prisma:** `StudentGroup`
- **Назначение:** Учебные и профориентационные группы студентов внутри организации, закреплённые за куратором (`CURATOR`) с инвайт-кодом вступления.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `OrganizationsModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `organization_id` | `organizationId` | `uuid` | `NOT NULL` | — | FK -> `organizations.id` |
| `curator_user_id` | `curatorUserId` | `uuid` | `NOT NULL` | — | — |
| `name` | `name` | `varchar(160)` | `NOT NULL` | — | — |
| `invite_code` | `inviteCode` | `varchar(16)` | `NOT NULL` | — | — |
| `deleted_at` | `deletedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `student_groups_invite_code_active_uq`: `UNIQUE ("invite_code") WHERE "deleted_at" IS NULL`
- **Индексы:** `INDEX (organization_id, curator_user_id)`; `INDEX (invite_code)`
- **Связи:** исходящая `N:1` к `organizations`; входящая `1:N` от `group_memberships` (`ON DELETE CASCADE`); входящая `1:N` от `curator_notes` (`ON DELETE CASCADE`)

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001599233399",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "curator_user_id": "b2c3d4e5-1111-4000-8000-001614426519",
  "name": "Пример (name)",
  "invite_code": "Пример (invite_code)",
  "deleted_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 60. `group_memberships`

- **Модель Prisma:** `GroupMembership`
- **Назначение:** Состав студентов в учебных группах организации.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `OrganizationsModule`, `prisma/seed.ts`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `group_id` | `groupId` | `uuid` | `NOT NULL` | — | FK -> `student_groups.id` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `joined_at` | `joinedAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(group_id)` → `student_groups(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (group_id, student_id)`
- **Индексы:** `INDEX (student_id)`
- **Связи:** исходящая `N:1` к `student_groups`; исходящая `N:1` к `student_profiles`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000203596949",
  "group_id": "b2c3d4e5-1111-4000-8000-000609042698",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "joined_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 61. `curator_notes`

- **Модель Prisma:** `CuratorNote`
- **Назначение:** Приватные педагогические заметки куратора (`CURATOR` / `ORG_ADMIN`) по прогрессу студента внутри группы с изоляцией по `organization_id`.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `OrganizationsModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `organization_id` | `organizationId` | `uuid` | `NOT NULL` | — | FK -> `organizations.id` |
| `group_id` | `groupId` | `uuid` | `NOT NULL` | — | FK -> `student_groups.id` |
| `student_id` | `studentId` | `uuid` | `NOT NULL` | — | FK -> `student_profiles.user_id` |
| `author_user_id` | `authorUserId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `content` | `content` | `text` | `NOT NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:**

- `(organization_id)` → `organizations(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.
- `(group_id)` → `student_groups(id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(student_id)` → `student_profiles(user_id)` — связь `N:1`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`.
- `(author_user_id)` → `users(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (organization_id, group_id, student_id)`
- **Связи:** исходящая `N:1` к `organizations`; исходящая `N:1` к `student_groups`; исходящая `N:1` к `student_profiles`; исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000202876250",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "group_id": "b2c3d4e5-1111-4000-8000-000609042698",
  "student_id": "b2c3d4e5-1111-4000-8000-000650177646",
  "author_user_id": "b2c3d4e5-1111-4000-8000-001339919537",
  "content": "Пример (content)",
  "created_at": "2026-12-04T10:15:00.000Z",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

### GROUP K: System FileAssets, AuditLogs, FeatureFlags & Settings (4 tables)

#### 62. `file_assets`

- **Модель Prisma:** `FileAsset`
- **Назначение:** Метаданные загруженных и сгенерированных файлов в S3/MinIO (бакет, ключ объекта, MIME-тип, размер, SHA-256, владелец, организация и статус проверки сигнатур). Сами бинарные файлы в PostgreSQL не хранятся.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `StorageModule`, `WorkersModule` (`apps/api/src/workers/*`)

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `owner_user_id` | `ownerUserId` | `uuid` | `NOT NULL` | — | FK -> `users.id` |
| `organization_id` | `organizationId` | `uuid` | `NULL` | — | — |
| `bucket` | `bucket` | `varchar(64)` | `NOT NULL` | — | — |
| `storage_key` | `storageKey` | `varchar(512)` | `NOT NULL` | — | — |
| `original_filename` | `originalFilename` | `varchar(255)` | `NOT NULL` | — | — |
| `mime_type` | `mimeType` | `varchar(128)` | `NOT NULL` | — | — |
| `size_bytes` | `sizeBytes` | `bigint` | `NOT NULL` | — | — |
| `sha256` | `sha256` | `varchar(64)` | `NULL` | — | — |
| `status` | `status` | `file_asset_status_enum` | `NOT NULL` | `PENDING` | — |
| `deleted_at` | `deletedAt` | `timestamptz` | `NULL` | — | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(owner_user_id)` → `users(id)` — связь `N:1`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** `UNIQUE (bucket, storage_key)`
- **Индексы:** `INDEX (owner_user_id, created_at DESC)`; `INDEX (organization_id)`
- **Связи:** исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000790738580",
  "owner_user_id": "b2c3d4e5-1111-4000-8000-000492687723",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "bucket": "career-nav-uploads",
  "storage_key": "assignment_attachment/b2c3d4e5/report.pdf",
  "original_filename": "practicum-solution.pdf",
  "mime_type": "application/pdf",
  "size_bytes": 245760,
  "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "status": "PENDING",
  "deleted_at": "2026-12-04T10:15:00.000Z",
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 63. `audit_logs`

- **Модель Prisma:** `AuditLog`
- **Назначение:** Централизованный журнал информационной безопасности, административных действий, критичных доменных переходов и жизненного цикла фоновых очередей (`targetType = 'BackgroundJobLog'`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** `AdminModule`, `AuditModule`, `QueueModule`

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `actor_user_id` | `actorUserId` | `uuid` | `NULL` | — | FK -> `users.id` |
| `actor_role` | `actorRole` | `user_role_enum` | `NULL` | — | — |
| `organization_id` | `organizationId` | `uuid` | `NULL` | — | — |
| `action` | `action` | `varchar(96)` | `NOT NULL` | — | — |
| `target_type` | `targetType` | `varchar(64)` | `NOT NULL` | — | — |
| `target_id` | `targetId` | `varchar(128)` | `NOT NULL` | — | — |
| `severity` | `severity` | `audit_severity_enum` | `NOT NULL` | `INFO` | — |
| `ip_hash` | `ipHash` | `varchar(64)` | `NULL` | — | — |
| `correlation_id` | `correlationId` | `varchar(64)` | `NULL` | — | — |
| `metadata` | `metadata` | `jsonb` | `NOT NULL` | `"{}"` | — |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL` | `now()` | — |

**Внешние ключи (FK) и правила удаления:**

- `(actor_user_id)` → `users(id)` — связь `N:1`, `ON DELETE SET NULL`, `ON UPDATE CASCADE`.

- **Ограничения уникальности:** только `PRIMARY KEY`
- **Индексы:** `INDEX (created_at DESC)`; `INDEX (actor_user_id, created_at DESC)`; `INDEX (target_type, target_id)`; `INDEX (severity, created_at DESC)`
- **Связи:** исходящая `N:1` к `users`

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001141009496",
  "actor_user_id": "b2c3d4e5-1111-4000-8000-000909168998",
  "actor_role": "STUDENT",
  "organization_id": "b2c3d4e5-1111-4000-8000-000941085946",
  "action": "Пример (action)",
  "target_type": "Пример (target_type)",
  "target_id": "b2c3d4e5-1111-4000-8000-001817746661",
  "severity": "INFO",
  "ip_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "correlation_id": "b2c3d4e5-1111-4000-8000-000321318898",
  "metadata": {
    "source": "guap-platform"
  },
  "created_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 64. `feature_flags`

- **Модель Prisma:** `FeatureFlag`
- **Назначение:** Управляемые флаги функциональности платформы с параметрами поэтапного включения (`rollout_json`).
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** modules/admin (реестр фича-флагов БД), prisma/seed.ts

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `key` | `key` | `varchar(80)` | `NOT NULL` | — | `UNIQUE` |
| `description` | `description` | `text` | `NOT NULL` | — | — |
| `is_enabled` | `isEnabled` | `boolean` | `NOT NULL` | `false` | — |
| `rollout_json` | `rolloutJson` | `jsonb` | `NULL` | — | — |
| `updated_by_admin_id` | `updatedByAdminId` | `uuid` | `NULL` | — | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** `UNIQUE (key)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** самостоятельный системный справочник без FK-связей

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-000563996677",
  "key": "Пример (key)",
  "description": "Пример (description)",
  "is_enabled": true,
  "rollout_json": {
    "source": "guap-platform"
  },
  "updated_by_admin_id": "b2c3d4e5-1111-4000-8000-001402742298",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---

#### 65. `system_settings`

- **Модель Prisma:** `SystemSetting`
- **Назначение:** Ключ-значение хранилище глобальных конфигурационных параметров платформы в формате JSONB.
- **Первичный ключ (PK):** `id`
- **Используется в модулях:** modules/admin (системные лимиты и настройки БД), prisma/seed.ts

**Поля и типы PostgreSQL:**

| Колонка PostgreSQL | Поле Prisma | Тип PostgreSQL | Nullable | По умолчанию | Атрибуты |
| --- | --- | --- | --- | --- | --- |
| `id` | `id` | `uuid` | `NOT NULL` | `gen_random_uuid() / uuid()` | `PK` |
| `key` | `key` | `varchar(80)` | `NOT NULL` | — | `UNIQUE` |
| `value_json` | `valueJson` | `jsonb` | `NOT NULL` | — | — |
| `description` | `description` | `text` | `NULL` | — | — |
| `updated_by_admin_id` | `updatedByAdminId` | `uuid` | `NULL` | — | — |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL` | `now() (@updatedAt)` | — |

**Внешние ключи (FK) и правила удаления:** отсутствуют (корневая/системная таблица).

- **Ограничения уникальности:** `UNIQUE (key)`
- **Индексы:** индексы PK/UNIQUE
- **Связи:** самостоятельный системный справочник без FK-связей

**Пример записи:**

```json
{
  "id": "a1b2c3d4-0000-4000-8000-001233438668",
  "key": "Пример (key)",
  "value_json": {
    "source": "guap-platform"
  },
  "description": "Пример (description)",
  "updated_by_admin_id": "b2c3d4e5-1111-4000-8000-001402742298",
  "updated_at": "2026-12-04T10:15:00.000Z"
}
```

---
