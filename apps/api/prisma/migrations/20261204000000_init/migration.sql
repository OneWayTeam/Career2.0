-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "user_role_enum" AS ENUM ('STUDENT', 'PARENT', 'ORG_MEMBER', 'PLATFORM_ADMIN');

-- CreateEnum
CREATE TYPE "user_status_enum" AS ENUM ('ACTIVE', 'SUSPENDED', 'LOCKED');

-- CreateEnum
CREATE TYPE "verification_token_type_enum" AS ENUM ('EMAIL_VERIFY', 'PASSWORD_RESET');

-- CreateEnum
CREATE TYPE "education_stage_enum" AS ENUM ('SCHOOL_9', 'SCHOOL_10_11', 'COLLEGE', 'UNIVERSITY', 'GRADUATE');

-- CreateEnum
CREATE TYPE "student_enrollment_status_enum" AS ENUM ('NOT_APPLIED', 'PENDING', 'ENROLLED', 'REJECTED');

-- CreateEnum
CREATE TYPE "legal_doc_type_enum" AS ENUM ('PRIVACY_POLICY', 'TERMS_OF_USE', 'MINOR_DATA_CONSENT', 'AI_PROCESSING_NOTICE');

-- CreateEnum
CREATE TYPE "consent_status_enum" AS ENUM ('PENDING', 'SIGNED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "child_link_status_enum" AS ENUM ('ACTIVE', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "skill_kind_enum" AS ENUM ('HARD', 'SOFT');

-- CreateEnum
CREATE TYPE "diagnostic_question_type_enum" AS ENUM ('SINGLE', 'MULTI', 'SCALE', 'CASE', 'SCENARIO');

-- CreateEnum
CREATE TYPE "diagnostic_question_category_enum" AS ENUM ('CORE', 'CROSS', 'SPECIALTY_DEEP', 'SOFT_SKILL');

-- CreateEnum
CREATE TYPE "diagnostic_attempt_status_enum" AS ENUM ('IN_PROGRESS', 'PAUSED', 'PROCESSING', 'COMPLETED');

-- CreateEnum
CREATE TYPE "specialty_level_enum" AS ENUM ('SPO', 'VO_BACHELOR', 'VO_SPECIALIST');

-- CreateEnum
CREATE TYPE "admission_base_grade_enum" AS ENUM ('GRADE_9', 'GRADE_11');

-- CreateEnum
CREATE TYPE "funding_type_enum" AS ENUM ('BUDGET', 'PAID');

-- CreateEnum
CREATE TYPE "study_form_enum" AS ENUM ('FULL_TIME', 'PART_TIME', 'EXTRAMURAL');

-- CreateEnum
CREATE TYPE "enrollment_request_status_enum" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

-- CreateEnum
CREATE TYPE "course_status_enum" AS ENUM ('DRAFT', 'REVIEW', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "lesson_type_enum" AS ENUM ('THEORY', 'VIDEO', 'CHECKLIST', 'ASSIGNMENT');

-- CreateEnum
CREATE TYPE "trial_enrollment_status_enum" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'LOCKED');

-- CreateEnum
CREATE TYPE "assignment_eval_mode_enum" AS ENUM ('AUTO', 'AI_RUBRIC', 'MANUAL');

-- CreateEnum
CREATE TYPE "submission_status_enum" AS ENUM ('DRAFT', 'SUBMITTED', 'AI_PENDING', 'AI_SCORED', 'APPEALED', 'MANUAL_PENDING', 'ACCEPTED', 'REVISION_REQUIRED');

-- CreateEnum
CREATE TYPE "roadmap_step_category_enum" AS ENUM ('DIAGNOSTIC', 'SPECIALTY', 'TRIAL', 'ADMISSION', 'CAREER');

-- CreateEnum
CREATE TYPE "roadmap_step_status_enum" AS ENUM ('COMPLETED', 'ACTIVE', 'LOCKED');

-- CreateEnum
CREATE TYPE "xp_source_type_enum" AS ENUM ('ONBOARDING', 'DIAGNOSTIC', 'LESSON', 'ASSIGNMENT', 'ROADMAP_STEP', 'STREAK_BONUS', 'CERTIFICATE');

-- CreateEnum
CREATE TYPE "achievement_type_enum" AS ENUM ('CERTIFICATE', 'ROADMAP_BADGE', 'DIAGNOSTIC_MILESTONE');

-- CreateEnum
CREATE TYPE "ai_message_sender_enum" AS ENUM ('USER', 'ASSISTANT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "ai_message_status_enum" AS ENUM ('SENT', 'GENERATING', 'ERROR');

-- CreateEnum
CREATE TYPE "ai_prompt_purpose_enum" AS ENUM ('NAVI_CHAT', 'ASSIGNMENT_GRADING', 'MEMORY_SUMMARY');

-- CreateEnum
CREATE TYPE "ai_job_status_enum" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "vacancy_format_enum" AS ENUM ('OFFICE', 'HYBRID', 'REMOTE');

-- CreateEnum
CREATE TYPE "vacancy_employment_enum" AS ENUM ('INTERNSHIP', 'PART_TIME', 'FULL_TIME');

-- CreateEnum
CREATE TYPE "notification_category_enum" AS ENUM ('LEARNING', 'ADMISSION', 'PARENT_CONSENT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "notification_status_enum" AS ENUM ('UNREAD', 'READ', 'ACTION_REQUIRED');

-- CreateEnum
CREATE TYPE "device_platform_enum" AS ENUM ('IOS', 'ANDROID', 'WEB');

-- CreateEnum
CREATE TYPE "org_verification_status_enum" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "org_sub_role_enum" AS ENUM ('ORG_ADMIN', 'METHODIST', 'TEACHER_REVIEWER', 'CURATOR', 'ADMISSIONS_CAREER');

-- CreateEnum
CREATE TYPE "org_member_status_enum" AS ENUM ('ACTIVE', 'INVITED', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "file_asset_status_enum" AS ENUM ('PENDING', 'UPLOADED', 'DELETED');

-- CreateEnum
CREATE TYPE "audit_severity_enum" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "phone" VARCHAR(32),
    "avatar_file_id" UUID,
    "role" "user_role_enum" NOT NULL,
    "status" "user_status_enum" NOT NULL DEFAULT 'ACTIVE',
    "email_verified_at" TIMESTAMPTZ,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ,
    "last_login_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_family_id" UUID NOT NULL,
    "refresh_token_hash" VARCHAR(64) NOT NULL,
    "parent_session_id" UUID,
    "replaced_by_session_id" UUID,
    "mfa_verified" BOOLEAN NOT NULL DEFAULT false,
    "device_info" VARCHAR(255),
    "ip_hash" VARCHAR(64),
    "user_agent" VARCHAR(512),
    "expires_at" TIMESTAMPTZ NOT NULL,
    "last_active_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ,
    "revoke_reason" VARCHAR(64),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "verification_token_type_enum" NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "consumed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_mfa_secrets" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "secret_encrypted" TEXT NOT NULL,
    "iv" VARCHAR(32) NOT NULL,
    "auth_tag" VARCHAR(32) NOT NULL,
    "backup_code_hashes" JSONB NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "enabled_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "user_mfa_secrets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "user_id" UUID NOT NULL,
    "birth_date" DATE,
    "is_minor" BOOLEAN NOT NULL DEFAULT false,
    "education_stage" "education_stage_enum" NOT NULL DEFAULT 'SCHOOL_10_11',
    "grade_or_course" VARCHAR(64),
    "city" VARCHAR(120),
    "region" VARCHAR(120),
    "gpa_or_exam_score" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "interests" JSONB NOT NULL DEFAULT '[]',
    "onboarding_completed" BOOLEAN NOT NULL DEFAULT false,
    "enrollment_status" "student_enrollment_status_enum" NOT NULL DEFAULT 'NOT_APPLIED',
    "enrolled_organization_id" UUID,
    "enrolled_specialty_id" UUID,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "parent_profiles" (
    "user_id" UUID NOT NULL,
    "active_child_id" UUID,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "parent_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "legal_documents" (
    "id" UUID NOT NULL,
    "type" "legal_doc_type_enum" NOT NULL,
    "version" VARCHAR(32) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "content_markdown" TEXT NOT NULL,
    "effective_from" TIMESTAMPTZ NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "published_by_admin_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consents" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "document_type" "legal_doc_type_enum" NOT NULL,
    "document_version" VARCHAR(32) NOT NULL,
    "subject_user_id" UUID NOT NULL,
    "signer_user_id" UUID NOT NULL,
    "status" "consent_status_enum" NOT NULL DEFAULT 'PENDING',
    "ip_hash" VARCHAR(64),
    "user_agent" VARCHAR(512),
    "signed_at" TIMESTAMPTZ,
    "withdrawn_at" TIMESTAMPTZ,
    "withdrawal_reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parent_access_codes" (
    "id" UUID NOT NULL,
    "code" VARCHAR(16) NOT NULL,
    "student_id" UUID NOT NULL,
    "visibility_scope" JSONB NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at" TIMESTAMPTZ,
    "used_by_parent_id" UUID,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parent_access_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parent_child_links" (
    "id" UUID NOT NULL,
    "parent_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "can_view_diagnostics" BOOLEAN NOT NULL DEFAULT true,
    "can_view_trials" BOOLEAN NOT NULL DEFAULT true,
    "can_view_roadmap" BOOLEAN NOT NULL DEFAULT true,
    "status" "child_link_status_enum" NOT NULL DEFAULT 'ACTIVE',
    "linked_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "parent_child_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skills" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "kind" "skill_kind_enum" NOT NULL,
    "category" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnostics" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "methodology_summary" TEXT NOT NULL,
    "estimated_minutes" INTEGER NOT NULL,
    "version" VARCHAR(32) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "diagnostics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnostic_questions" (
    "id" UUID NOT NULL,
    "diagnostic_id" UUID NOT NULL,
    "order_index" INTEGER NOT NULL,
    "category" "diagnostic_question_category_enum" NOT NULL DEFAULT 'CORE',
    "type" "diagnostic_question_type_enum" NOT NULL,
    "prompt" TEXT NOT NULL,
    "case_context" TEXT,
    "scale_min" INTEGER,
    "scale_max" INTEGER,
    "scale_min_label" VARCHAR(120),
    "scale_max_label" VARCHAR(120),
    "primary_skill_id" UUID,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "diagnostic_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnostic_options" (
    "id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "order_index" INTEGER NOT NULL,
    "label" VARCHAR(500) NOT NULL,
    "description" TEXT,

    CONSTRAINT "diagnostic_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnostic_weight_matrix" (
    "id" UUID NOT NULL,
    "option_id" UUID NOT NULL,
    "skill_id" UUID NOT NULL,
    "weight" DECIMAL(6,2) NOT NULL,

    CONSTRAINT "diagnostic_weight_matrix_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnostic_attempts" (
    "id" UUID NOT NULL,
    "diagnostic_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" "diagnostic_attempt_status_enum" NOT NULL DEFAULT 'IN_PROGRESS',
    "current_question_index" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paused_at" TIMESTAMPTZ,
    "completed_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "diagnostic_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnostic_answers" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "selected_option_ids" JSONB,
    "scale_value" INTEGER,
    "answered_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diagnostic_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnostic_results" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "summary" TEXT NOT NULL,
    "scores_snapshot" JSONB NOT NULL,
    "dominant_tracks" JSONB NOT NULL,
    "recommended_specialty_ids" JSONB NOT NULL,
    "recommended_trial_ids" JSONB NOT NULL,
    "calculated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diagnostic_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_skill_profiles" (
    "student_id" UUID NOT NULL,
    "hard_skills" JSONB NOT NULL,
    "soft_skills" JSONB NOT NULL,
    "dominant_tracks" JSONB NOT NULL,
    "last_result_id" UUID,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "student_skill_profiles_pkey" PRIMARY KEY ("student_id")
);

-- CreateTable
CREATE TABLE "specialties" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "code" VARCHAR(24) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "direction_name" VARCHAR(255),
    "level" "specialty_level_enum" NOT NULL,
    "institute_name" VARCHAR(255) NOT NULL,
    "duration_years" DECIMAL(3,1) NOT NULL,
    "required_exams" JSONB NOT NULL,
    "key_skills" JSONB NOT NULL,
    "average_junior_salary_rub" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "specialties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "specialty_passing_scores" (
    "id" UUID NOT NULL,
    "specialty_id" UUID NOT NULL,
    "year" SMALLINT NOT NULL,
    "base_grade" "admission_base_grade_enum" NOT NULL,
    "funding_type" "funding_type_enum" NOT NULL,
    "study_form" "study_form_enum" NOT NULL,
    "passing_score" DECIMAL(6,2) NOT NULL,
    "places_count" INTEGER NOT NULL DEFAULT 0,
    "tuition_per_year_rub" INTEGER,
    "updated_by_user_id" UUID,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "specialty_passing_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enrollment_requests" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "specialty_id" UUID NOT NULL,
    "base_grade" "admission_base_grade_enum" NOT NULL,
    "funding_type" "funding_type_enum" NOT NULL,
    "exam_score" DECIMAL(6,2) NOT NULL,
    "document_file_id" UUID,
    "status" "enrollment_request_status_enum" NOT NULL DEFAULT 'PENDING',
    "reviewer_user_id" UUID,
    "reviewer_comment" TEXT,
    "submitted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ,

    CONSTRAINT "enrollment_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courses" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "short_description" TEXT NOT NULL,
    "level" "education_stage_enum" NOT NULL,
    "duration_hours" DECIMAL(5,1) NOT NULL,
    "skill_tags" JSONB NOT NULL,
    "status" "course_status_enum" NOT NULL DEFAULT 'DRAFT',
    "has_certificate" BOOLEAN NOT NULL DEFAULT true,
    "is_pro_trial" BOOLEAN NOT NULL DEFAULT false,
    "created_by_user_id" UUID NOT NULL,
    "published_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_specialties" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "specialty_id" UUID NOT NULL,

    CONSTRAINT "course_specialties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "module_order" INTEGER NOT NULL DEFAULT 1,
    "module_title" VARCHAR(255),
    "order_index" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "type" "lesson_type_enum" NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "theory_markdown" TEXT,
    "video_url" TEXT,
    "video_transcript" TEXT,
    "checklist_items" JSONB,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_enrollments" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "status" "trial_enrollment_status_enum" NOT NULL DEFAULT 'IN_PROGRESS',
    "progress_percent" SMALLINT NOT NULL DEFAULT 0,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "course_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_completions" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "checklist_state" JSONB,
    "completed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_completions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "instructions" TEXT NOT NULL,
    "evaluation_mode" "assignment_eval_mode_enum" NOT NULL,
    "max_score" DECIMAL(6,2) NOT NULL,
    "passing_score" DECIMAL(6,2) NOT NULL,
    "allow_file_upload" BOOLEAN NOT NULL DEFAULT true,
    "auto_test_schema" JSONB,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rubrics" (
    "id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "ai_system_prompt" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rubrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rubric_criteria" (
    "id" UUID NOT NULL,
    "rubric_id" UUID NOT NULL,
    "order_index" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "max_score" DECIMAL(6,2) NOT NULL,

    CONSTRAINT "rubric_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignment_submissions" (
    "id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "attempt_number" INTEGER NOT NULL,
    "idempotency_key" VARCHAR(128),
    "text_answer" TEXT,
    "auto_test_answers" JSONB,
    "attachment_file_ids" JSONB NOT NULL DEFAULT '[]',
    "status" "submission_status_enum" NOT NULL DEFAULT 'SUBMITTED',
    "total_score" DECIMAL(6,2),
    "feedback_comment" TEXT,
    "reviewer_user_id" UUID,
    "appeal_reason" TEXT,
    "submitted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ,

    CONSTRAINT "assignment_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submission_rubric_scores" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "criterion_id" UUID NOT NULL,
    "scored_by_type" VARCHAR(16) NOT NULL,
    "score" DECIMAL(6,2) NOT NULL,
    "comment" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_rubric_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submission_messages" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "sender_user_id" UUID NOT NULL,
    "sender_role" VARCHAR(32) NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "certificate_number" VARCHAR(64) NOT NULL,
    "pdf_file_id" UUID,
    "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "career_roadmaps" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "current_goal_title" VARCHAR(255) NOT NULL,
    "current_goal_specialty_id" UUID,
    "completion_percent" SMALLINT NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "career_roadmaps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roadmap_steps" (
    "id" UUID NOT NULL,
    "roadmap_id" UUID NOT NULL,
    "unit_order" INTEGER NOT NULL DEFAULT 1,
    "unit_title" VARCHAR(160),
    "order_index" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "category" "roadmap_step_category_enum" NOT NULL,
    "status" "roadmap_step_status_enum" NOT NULL DEFAULT 'LOCKED',
    "target_route" VARCHAR(120) NOT NULL,
    "xp_reward" INTEGER NOT NULL DEFAULT 0,
    "completed_at" TIMESTAMPTZ,

    CONSTRAINT "roadmap_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "xp_transactions" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "source_type" "xp_source_type_enum" NOT NULL,
    "source_id" VARCHAR(128) NOT NULL,
    "description" VARCHAR(255),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "xp_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_streaks" (
    "student_id" UUID NOT NULL,
    "current_streak_days" INTEGER NOT NULL DEFAULT 0,
    "longest_streak_days" INTEGER NOT NULL DEFAULT 0,
    "last_activity_date" DATE,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "student_streaks_pkey" PRIMARY KEY ("student_id")
);

-- CreateTable
CREATE TABLE "achievements" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "type" "achievement_type_enum" NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "subtitle" TEXT NOT NULL,
    "xp_bonus" INTEGER NOT NULL DEFAULT 0,
    "criteria_json" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_achievements" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "achievement_id" UUID NOT NULL,
    "progress_percent" SMALLINT NOT NULL DEFAULT 100,
    "earned_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_conversations" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "last_message_preview" VARCHAR(300),
    "message_count" INTEGER NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_messages" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "sender" "ai_message_sender_enum" NOT NULL,
    "content" TEXT NOT NULL,
    "structured_plan" JSONB,
    "status" "ai_message_status_enum" NOT NULL DEFAULT 'SENT',
    "provider" VARCHAR(32),
    "model" VARCHAR(80),
    "latency_ms" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_user_memory" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "memory_key" VARCHAR(80) NOT NULL,
    "memory_value" TEXT NOT NULL,
    "confidence" DECIMAL(4,2) NOT NULL DEFAULT 1.0,
    "source_conversation_id" UUID,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ai_user_memory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_prompt_templates" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "version" INTEGER NOT NULL,
    "purpose" "ai_prompt_purpose_enum" NOT NULL,
    "system_prompt" TEXT NOT NULL,
    "model_config" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_by_admin_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_prompt_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_tool_calls" (
    "id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "tool_name" VARCHAR(80) NOT NULL,
    "arguments_json" JSONB NOT NULL,
    "result_summary" JSONB,
    "duration_ms" INTEGER NOT NULL,
    "is_error" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_tool_calls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_grading_jobs" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "rubric_id" UUID NOT NULL,
    "prompt_template_id" UUID,
    "provider" VARCHAR(32) NOT NULL,
    "model" VARCHAR(80) NOT NULL,
    "status" "ai_job_status_enum" NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "raw_response_json" JSONB,
    "error_message" TEXT,
    "started_at" TIMESTAMPTZ,
    "completed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_grading_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "purpose" "ai_prompt_purpose_enum" NOT NULL,
    "provider" VARCHAR(32) NOT NULL,
    "model" VARCHAR(80) NOT NULL,
    "prompt_tokens" INTEGER NOT NULL DEFAULT 0,
    "completion_tokens" INTEGER NOT NULL DEFAULT 0,
    "total_tokens" INTEGER NOT NULL DEFAULT 0,
    "estimated_cost_usd" DECIMAL(12,6) NOT NULL DEFAULT 0,
    "latency_ms" INTEGER NOT NULL,
    "status" VARCHAR(24) NOT NULL,
    "correlation_id" VARCHAR(64),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_safety_events" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "conversation_id" UUID,
    "category" VARCHAR(64) NOT NULL,
    "severity" "audit_severity_enum" NOT NULL,
    "action_taken" VARCHAR(32) NOT NULL,
    "details_redacted" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_safety_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vacancy_cache" (
    "id" UUID NOT NULL,
    "source" VARCHAR(24) NOT NULL,
    "external_id" VARCHAR(80) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "employer_name" VARCHAR(255) NOT NULL,
    "city" VARCHAR(120) NOT NULL,
    "format" "vacancy_format_enum" NOT NULL,
    "employment_type" "vacancy_employment_enum" NOT NULL,
    "salary_from_rub" INTEGER,
    "salary_to_rub" INTEGER,
    "specialty_codes" JSONB NOT NULL,
    "required_skills" JSONB NOT NULL,
    "external_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "published_at" TIMESTAMPTZ NOT NULL,
    "synced_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vacancy_cache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_vacancies" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "vacancy_id" UUID NOT NULL,
    "saved_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_vacancies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_analytics_snapshots" (
    "id" UUID NOT NULL,
    "region" VARCHAR(120) NOT NULL DEFAULT 'Санкт-Петербург',
    "snapshot_date" DATE NOT NULL,
    "top_demand_tracks" JSONB NOT NULL,
    "source" VARCHAR(32) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "market_analytics_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "category" "notification_category_enum" NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "status" "notification_status_enum" NOT NULL DEFAULT 'UNREAD',
    "deep_link" VARCHAR(512),
    "metadata" JSONB,
    "read_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "user_id" UUID NOT NULL,
    "learning" BOOLEAN NOT NULL DEFAULT true,
    "admission" BOOLEAN NOT NULL DEFAULT true,
    "parent_consent" BOOLEAN NOT NULL DEFAULT true,
    "system" BOOLEAN NOT NULL DEFAULT true,
    "push_enabled" BOOLEAN NOT NULL DEFAULT true,
    "email_enabled" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "device_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token" VARCHAR(512) NOT NULL,
    "platform" "device_platform_enum" NOT NULL,
    "last_used_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "short_name" VARCHAR(120) NOT NULL,
    "full_name" VARCHAR(300) NOT NULL,
    "inn" VARCHAR(12) NOT NULL,
    "ogrn" VARCHAR(15),
    "city" VARCHAR(120) NOT NULL,
    "authority_file_id" UUID,
    "verification_status" "org_verification_status_enum" NOT NULL DEFAULT 'PENDING',
    "verified_at" TIMESTAMPTZ,
    "rejection_reason" TEXT,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_verifications" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "submitted_by_user_id" UUID NOT NULL,
    "authority_file_id" UUID,
    "status" "org_verification_status_enum" NOT NULL,
    "decided_by_admin_id" UUID,
    "comment" TEXT,
    "submitted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ,

    CONSTRAINT "org_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_members" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "sub_roles" "org_sub_role_enum"[],
    "active_sub_role" "org_sub_role_enum",
    "status" "org_member_status_enum" NOT NULL DEFAULT 'ACTIVE',
    "invited_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "org_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_invites" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "created_by_user_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "sub_roles" "org_sub_role_enum"[],
    "expires_at" TIMESTAMPTZ NOT NULL,
    "accepted_at" TIMESTAMPTZ,
    "accepted_by_user_id" UUID,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_groups" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "curator_user_id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "invite_code" VARCHAR(16) NOT NULL,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "student_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group_memberships" (
    "id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "joined_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "group_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curator_notes" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "author_user_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "curator_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "file_assets" (
    "id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "organization_id" UUID,
    "bucket" VARCHAR(64) NOT NULL,
    "storage_key" VARCHAR(512) NOT NULL,
    "original_filename" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(128) NOT NULL,
    "size_bytes" BIGINT NOT NULL,
    "sha256" VARCHAR(64),
    "status" "file_asset_status_enum" NOT NULL DEFAULT 'PENDING',
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID,
    "actor_role" "user_role_enum",
    "organization_id" UUID,
    "action" VARCHAR(96) NOT NULL,
    "target_type" VARCHAR(64) NOT NULL,
    "target_id" VARCHAR(128) NOT NULL,
    "severity" "audit_severity_enum" NOT NULL DEFAULT 'INFO',
    "ip_hash" VARCHAR(64),
    "correlation_id" VARCHAR(64),
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feature_flags" (
    "id" UUID NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "description" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "rollout_json" JSONB,
    "updated_by_admin_id" UUID,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" UUID NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "value_json" JSONB NOT NULL,
    "description" TEXT,
    "updated_by_admin_id" UUID,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "users_role_status_idx" ON "users"("role", "status");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_refresh_token_hash_key" ON "sessions"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_revoked_at_idx" ON "sessions"("user_id", "revoked_at");

-- CreateIndex
CREATE INDEX "sessions_token_family_id_idx" ON "sessions"("token_family_id");

-- CreateIndex
CREATE UNIQUE INDEX "verification_tokens_token_hash_key" ON "verification_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "verification_tokens_user_id_type_expires_at_idx" ON "verification_tokens"("user_id", "type", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "user_mfa_secrets_user_id_key" ON "user_mfa_secrets"("user_id");

-- CreateIndex
CREATE INDEX "student_profiles_enrollment_status_idx" ON "student_profiles"("enrollment_status");

-- CreateIndex
CREATE INDEX "legal_documents_type_is_current_idx" ON "legal_documents"("type", "is_current");

-- CreateIndex
CREATE UNIQUE INDEX "legal_documents_type_version_key" ON "legal_documents"("type", "version");

-- CreateIndex
CREATE INDEX "consents_subject_user_id_document_type_status_idx" ON "consents"("subject_user_id", "document_type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "consents_document_id_subject_user_id_signer_user_id_key" ON "consents"("document_id", "subject_user_id", "signer_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "parent_access_codes_code_key" ON "parent_access_codes"("code");

-- CreateIndex
CREATE INDEX "parent_access_codes_student_id_expires_at_idx" ON "parent_access_codes"("student_id", "expires_at");

-- CreateIndex
CREATE INDEX "parent_child_links_student_id_status_idx" ON "parent_child_links"("student_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "parent_child_links_parent_id_student_id_key" ON "parent_child_links"("parent_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "skills_code_key" ON "skills"("code");

-- CreateIndex
CREATE INDEX "skills_kind_category_idx" ON "skills"("kind", "category");

-- CreateIndex
CREATE INDEX "diagnostics_slug_is_active_idx" ON "diagnostics"("slug", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "diagnostics_slug_version_key" ON "diagnostics"("slug", "version");

-- CreateIndex
CREATE INDEX "diagnostic_questions_diagnostic_id_is_published_idx" ON "diagnostic_questions"("diagnostic_id", "is_published");

-- CreateIndex
CREATE INDEX "diagnostic_questions_diagnostic_id_category_idx" ON "diagnostic_questions"("diagnostic_id", "category");

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_questions_diagnostic_id_order_index_key" ON "diagnostic_questions"("diagnostic_id", "order_index");

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_options_question_id_order_index_key" ON "diagnostic_options"("question_id", "order_index");

-- CreateIndex
CREATE INDEX "diagnostic_weight_matrix_skill_id_idx" ON "diagnostic_weight_matrix"("skill_id");

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_weight_matrix_option_id_skill_id_key" ON "diagnostic_weight_matrix"("option_id", "skill_id");

-- CreateIndex
CREATE INDEX "diagnostic_attempts_student_id_status_idx" ON "diagnostic_attempts"("student_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_answers_attempt_id_question_id_key" ON "diagnostic_answers"("attempt_id", "question_id");

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_results_attempt_id_key" ON "diagnostic_results"("attempt_id");

-- CreateIndex
CREATE INDEX "diagnostic_results_student_id_calculated_at_idx" ON "diagnostic_results"("student_id", "calculated_at" DESC);

-- CreateIndex
CREATE INDEX "specialties_organization_id_code_level_idx" ON "specialties"("organization_id", "code", "level");

-- CreateIndex
CREATE INDEX "specialties_level_is_active_idx" ON "specialties"("level", "is_active");

-- CreateIndex
CREATE INDEX "specialty_passing_scores_specialty_id_year_idx" ON "specialty_passing_scores"("specialty_id", "year" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "specialty_passing_scores_specialty_id_year_base_grade_fundi_key" ON "specialty_passing_scores"("specialty_id", "year", "base_grade", "funding_type", "study_form");

-- CreateIndex
CREATE INDEX "enrollment_requests_organization_id_status_submitted_at_idx" ON "enrollment_requests"("organization_id", "status", "submitted_at" DESC);

-- CreateIndex
CREATE INDEX "enrollment_requests_student_id_submitted_at_idx" ON "enrollment_requests"("student_id", "submitted_at" DESC);

-- CreateIndex
CREATE INDEX "courses_organization_id_status_idx" ON "courses"("organization_id", "status");

-- CreateIndex
CREATE INDEX "courses_status_level_idx" ON "courses"("status", "level");

-- CreateIndex
CREATE UNIQUE INDEX "course_specialties_course_id_specialty_id_key" ON "course_specialties"("course_id", "specialty_id");

-- CreateIndex
CREATE INDEX "lessons_course_id_order_index_idx" ON "lessons"("course_id", "order_index");

-- CreateIndex
CREATE INDEX "course_enrollments_course_id_status_idx" ON "course_enrollments"("course_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "course_enrollments_student_id_course_id_key" ON "course_enrollments"("student_id", "course_id");

-- CreateIndex
CREATE INDEX "lesson_completions_student_id_completed_at_idx" ON "lesson_completions"("student_id", "completed_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "lesson_completions_enrollment_id_lesson_id_key" ON "lesson_completions"("enrollment_id", "lesson_id");

-- CreateIndex
CREATE UNIQUE INDEX "assignments_lesson_id_key" ON "assignments"("lesson_id");

-- CreateIndex
CREATE INDEX "assignments_course_id_idx" ON "assignments"("course_id");

-- CreateIndex
CREATE UNIQUE INDEX "rubrics_assignment_id_version_key" ON "rubrics"("assignment_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "rubric_criteria_rubric_id_order_index_key" ON "rubric_criteria"("rubric_id", "order_index");

-- CreateIndex
CREATE INDEX "assignment_submissions_organization_id_status_submitted_at_idx" ON "assignment_submissions"("organization_id", "status", "submitted_at");

-- CreateIndex
CREATE INDEX "assignment_submissions_student_id_assignment_id_idx" ON "assignment_submissions"("student_id", "assignment_id");

-- CreateIndex
CREATE UNIQUE INDEX "assignment_submissions_assignment_id_student_id_attempt_num_key" ON "assignment_submissions"("assignment_id", "student_id", "attempt_number");

-- CreateIndex
CREATE UNIQUE INDEX "submission_rubric_scores_submission_id_criterion_id_scored__key" ON "submission_rubric_scores"("submission_id", "criterion_id", "scored_by_type");

-- CreateIndex
CREATE INDEX "submission_messages_submission_id_created_at_idx" ON "submission_messages"("submission_id", "created_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "certificates_enrollment_id_key" ON "certificates"("enrollment_id");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_certificate_number_key" ON "certificates"("certificate_number");

-- CreateIndex
CREATE INDEX "certificates_student_id_issued_at_idx" ON "certificates"("student_id", "issued_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "career_roadmaps_student_id_key" ON "career_roadmaps"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "roadmap_steps_roadmap_id_order_index_key" ON "roadmap_steps"("roadmap_id", "order_index");

-- CreateIndex
CREATE INDEX "xp_transactions_student_id_created_at_idx" ON "xp_transactions"("student_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "xp_transactions_student_id_source_type_source_id_key" ON "xp_transactions"("student_id", "source_type", "source_id");

-- CreateIndex
CREATE UNIQUE INDEX "achievements_code_key" ON "achievements"("code");

-- CreateIndex
CREATE INDEX "student_achievements_student_id_earned_at_idx" ON "student_achievements"("student_id", "earned_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "student_achievements_student_id_achievement_id_key" ON "student_achievements"("student_id", "achievement_id");

-- CreateIndex
CREATE INDEX "ai_conversations_student_id_updated_at_idx" ON "ai_conversations"("student_id", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "ai_messages_conversation_id_created_at_idx" ON "ai_messages"("conversation_id", "created_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "ai_user_memory_student_id_memory_key_key" ON "ai_user_memory"("student_id", "memory_key");

-- CreateIndex
CREATE INDEX "ai_prompt_templates_slug_is_active_idx" ON "ai_prompt_templates"("slug", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "ai_prompt_templates_slug_version_key" ON "ai_prompt_templates"("slug", "version");

-- CreateIndex
CREATE INDEX "ai_tool_calls_message_id_idx" ON "ai_tool_calls"("message_id");

-- CreateIndex
CREATE INDEX "ai_tool_calls_tool_name_created_at_idx" ON "ai_tool_calls"("tool_name", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ai_grading_jobs_submission_id_key" ON "ai_grading_jobs"("submission_id");

-- CreateIndex
CREATE INDEX "ai_grading_jobs_status_created_at_idx" ON "ai_grading_jobs"("status", "created_at");

-- CreateIndex
CREATE INDEX "ai_usage_logs_user_id_created_at_idx" ON "ai_usage_logs"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "ai_usage_logs_created_at_provider_idx" ON "ai_usage_logs"("created_at" DESC, "provider");

-- CreateIndex
CREATE INDEX "ai_safety_events_severity_created_at_idx" ON "ai_safety_events"("severity", "created_at" DESC);

-- CreateIndex
CREATE INDEX "ai_safety_events_user_id_created_at_idx" ON "ai_safety_events"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "vacancy_cache_is_active_city_employment_type_published_at_idx" ON "vacancy_cache"("is_active", "city", "employment_type", "published_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "vacancy_cache_source_external_id_key" ON "vacancy_cache"("source", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "saved_vacancies_student_id_vacancy_id_key" ON "saved_vacancies"("student_id", "vacancy_id");

-- CreateIndex
CREATE INDEX "market_analytics_snapshots_snapshot_date_idx" ON "market_analytics_snapshots"("snapshot_date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "market_analytics_snapshots_region_snapshot_date_key" ON "market_analytics_snapshots"("region", "snapshot_date");

-- CreateIndex
CREATE INDEX "notifications_user_id_status_created_at_idx" ON "notifications"("user_id", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "device_tokens_token_idx" ON "device_tokens"("token");

-- CreateIndex
CREATE UNIQUE INDEX "device_tokens_user_id_token_key" ON "device_tokens"("user_id", "token");

-- CreateIndex
CREATE INDEX "organizations_verification_status_idx" ON "organizations"("verification_status");

-- CreateIndex
CREATE INDEX "organizations_inn_idx" ON "organizations"("inn");

-- CreateIndex
CREATE INDEX "org_verifications_organization_id_submitted_at_idx" ON "org_verifications"("organization_id", "submitted_at" DESC);

-- CreateIndex
CREATE INDEX "org_members_organization_id_status_idx" ON "org_members"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "org_members_user_id_organization_id_key" ON "org_members"("user_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "org_invites_token_hash_key" ON "org_invites"("token_hash");

-- CreateIndex
CREATE INDEX "org_invites_organization_id_expires_at_idx" ON "org_invites"("organization_id", "expires_at");

-- CreateIndex
CREATE INDEX "student_groups_organization_id_curator_user_id_idx" ON "student_groups"("organization_id", "curator_user_id");

-- CreateIndex
CREATE INDEX "student_groups_invite_code_idx" ON "student_groups"("invite_code");

-- CreateIndex
CREATE INDEX "group_memberships_student_id_idx" ON "group_memberships"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "group_memberships_group_id_student_id_key" ON "group_memberships"("group_id", "student_id");

-- CreateIndex
CREATE INDEX "curator_notes_organization_id_group_id_student_id_idx" ON "curator_notes"("organization_id", "group_id", "student_id");

-- CreateIndex
CREATE INDEX "file_assets_owner_user_id_created_at_idx" ON "file_assets"("owner_user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "file_assets_organization_id_idx" ON "file_assets"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "file_assets_bucket_storage_key_key" ON "file_assets"("bucket", "storage_key");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_created_at_idx" ON "audit_logs"("actor_user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_target_type_target_id_idx" ON "audit_logs"("target_type", "target_id");

-- CreateIndex
CREATE INDEX "audit_logs_severity_created_at_idx" ON "audit_logs"("severity", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "feature_flags_key_key" ON "feature_flags"("key");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_key_key" ON "system_settings"("key");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_tokens" ADD CONSTRAINT "verification_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_mfa_secrets" ADD CONSTRAINT "user_mfa_secrets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_enrolled_organization_id_fkey" FOREIGN KEY ("enrolled_organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_enrolled_specialty_id_fkey" FOREIGN KEY ("enrolled_specialty_id") REFERENCES "specialties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_profiles" ADD CONSTRAINT "parent_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_profiles" ADD CONSTRAINT "parent_profiles_active_child_id_fkey" FOREIGN KEY ("active_child_id") REFERENCES "student_profiles"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_published_by_admin_id_fkey" FOREIGN KEY ("published_by_admin_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "legal_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_subject_user_id_fkey" FOREIGN KEY ("subject_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_signer_user_id_fkey" FOREIGN KEY ("signer_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_access_codes" ADD CONSTRAINT "parent_access_codes_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_child_links" ADD CONSTRAINT "parent_child_links_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "parent_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_child_links" ADD CONSTRAINT "parent_child_links_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_questions" ADD CONSTRAINT "diagnostic_questions_diagnostic_id_fkey" FOREIGN KEY ("diagnostic_id") REFERENCES "diagnostics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_questions" ADD CONSTRAINT "diagnostic_questions_primary_skill_id_fkey" FOREIGN KEY ("primary_skill_id") REFERENCES "skills"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_options" ADD CONSTRAINT "diagnostic_options_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "diagnostic_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_weight_matrix" ADD CONSTRAINT "diagnostic_weight_matrix_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "diagnostic_options"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_weight_matrix" ADD CONSTRAINT "diagnostic_weight_matrix_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_attempts" ADD CONSTRAINT "diagnostic_attempts_diagnostic_id_fkey" FOREIGN KEY ("diagnostic_id") REFERENCES "diagnostics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_attempts" ADD CONSTRAINT "diagnostic_attempts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_answers" ADD CONSTRAINT "diagnostic_answers_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "diagnostic_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_answers" ADD CONSTRAINT "diagnostic_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "diagnostic_questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_results" ADD CONSTRAINT "diagnostic_results_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "diagnostic_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_skill_profiles" ADD CONSTRAINT "student_skill_profiles_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_skill_profiles" ADD CONSTRAINT "student_skill_profiles_last_result_id_fkey" FOREIGN KEY ("last_result_id") REFERENCES "diagnostic_results"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "specialties" ADD CONSTRAINT "specialties_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "specialty_passing_scores" ADD CONSTRAINT "specialty_passing_scores_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_requests" ADD CONSTRAINT "enrollment_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_requests" ADD CONSTRAINT "enrollment_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_requests" ADD CONSTRAINT "enrollment_requests_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_requests" ADD CONSTRAINT "enrollment_requests_reviewer_user_id_fkey" FOREIGN KEY ("reviewer_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_specialties" ADD CONSTRAINT "course_specialties_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_specialties" ADD CONSTRAINT "course_specialties_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_completions" ADD CONSTRAINT "lesson_completions_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "course_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_completions" ADD CONSTRAINT "lesson_completions_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_completions" ADD CONSTRAINT "lesson_completions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rubrics" ADD CONSTRAINT "rubrics_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rubric_criteria" ADD CONSTRAINT "rubric_criteria_rubric_id_fkey" FOREIGN KEY ("rubric_id") REFERENCES "rubrics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_reviewer_user_id_fkey" FOREIGN KEY ("reviewer_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_rubric_scores" ADD CONSTRAINT "submission_rubric_scores_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "assignment_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_rubric_scores" ADD CONSTRAINT "submission_rubric_scores_criterion_id_fkey" FOREIGN KEY ("criterion_id") REFERENCES "rubric_criteria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_messages" ADD CONSTRAINT "submission_messages_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "assignment_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_messages" ADD CONSTRAINT "submission_messages_sender_user_id_fkey" FOREIGN KEY ("sender_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "course_enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "career_roadmaps" ADD CONSTRAINT "career_roadmaps_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "career_roadmaps" ADD CONSTRAINT "career_roadmaps_current_goal_specialty_id_fkey" FOREIGN KEY ("current_goal_specialty_id") REFERENCES "specialties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roadmap_steps" ADD CONSTRAINT "roadmap_steps_roadmap_id_fkey" FOREIGN KEY ("roadmap_id") REFERENCES "career_roadmaps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_transactions" ADD CONSTRAINT "xp_transactions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_streaks" ADD CONSTRAINT "student_streaks_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_achievements" ADD CONSTRAINT "student_achievements_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_achievements" ADD CONSTRAINT "student_achievements_achievement_id_fkey" FOREIGN KEY ("achievement_id") REFERENCES "achievements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_user_memory" ADD CONSTRAINT "ai_user_memory_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_tool_calls" ADD CONSTRAINT "ai_tool_calls_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "ai_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_grading_jobs" ADD CONSTRAINT "ai_grading_jobs_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "assignment_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_vacancies" ADD CONSTRAINT "saved_vacancies_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_vacancies" ADD CONSTRAINT "saved_vacancies_vacancy_id_fkey" FOREIGN KEY ("vacancy_id") REFERENCES "vacancy_cache"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_verifications" ADD CONSTRAINT "org_verifications_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_members" ADD CONSTRAINT "org_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_members" ADD CONSTRAINT "org_members_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_invites" ADD CONSTRAINT "org_invites_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_groups" ADD CONSTRAINT "student_groups_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "student_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curator_notes" ADD CONSTRAINT "curator_notes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curator_notes" ADD CONSTRAINT "curator_notes_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "student_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curator_notes" ADD CONSTRAINT "curator_notes_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curator_notes" ADD CONSTRAINT "curator_notes_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_assets" ADD CONSTRAINT "file_assets_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- =============================================================================
-- PostgreSQL Extensions & Partial Unique Indexes (ADR-B02)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

CREATE UNIQUE INDEX IF NOT EXISTS "users_lower_email_active_uq"
  ON "users" (lower("email"))
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "legal_documents_type_current_uq"
  ON "legal_documents" ("type")
  WHERE "is_current" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "diagnostics_slug_active_uq"
  ON "diagnostics" ("slug")
  WHERE "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "specialties_org_code_level_active_uq"
  ON "specialties" ("organization_id", "code", "level")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "enrollment_requests_pending_uq"
  ON "enrollment_requests" ("student_id", "organization_id", "specialty_id")
  WHERE "status" = 'PENDING';

CREATE UNIQUE INDEX IF NOT EXISTS "lessons_course_order_active_uq"
  ON "lessons" ("course_id", "order_index")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "assignment_submissions_idempotency_uq"
  ON "assignment_submissions" ("student_id", "assignment_id", "idempotency_key")
  WHERE "idempotency_key" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "ai_prompt_templates_slug_active_uq"
  ON "ai_prompt_templates" ("slug")
  WHERE "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "organizations_inn_active_uq"
  ON "organizations" ("inn")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "student_groups_invite_code_active_uq"
  ON "student_groups" ("invite_code")
  WHERE "deleted_at" IS NULL;
