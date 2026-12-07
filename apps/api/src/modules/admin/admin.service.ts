import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AiPromptPurpose,
  AuditSeverity,
  DiagnosticQuestionCategory,
  DiagnosticQuestionType,
  LegalDocType,
  OrgVerificationStatus,
  Prisma,
  SkillKind,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { buildPaginationMeta, parsePagination, sha256Hash } from '../../common';
import { getEnvConfig } from '../../config/env.config';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  ApproveOrganizationDto,
  CreateDiagnosticQuestionDto,
  CreateLegalDocumentDto,
  GetAdminAiMonitorQueryDto,
  ImportDiagnosticQuestionsDto,
  ListAdminAiRequestsQueryDto,
  ListAdminConsentsQueryDto,
  ListAdminOrganizationsQueryDto,
  ListAdminUsersQueryDto,
  ListAuditLogsQueryDto,
  ListDiagnosticQuestionsQueryDto,
  RejectOrganizationDto,
  UpdateAdminUserStatusDto,
  UpdateDiagnosticQuestionDto,
  UpdateFeatureFlagDto,
  UpdateLegalDocumentDto,
  VerifyOrganizationDto,
} from './admin.dto';

export interface AdminActorContext {
  adminUserId: string;
  ipAddress?: string;
  correlationId?: string;
}

export interface AdminDashboardResponse {
  generatedAt: string;
  users: {
    total: number;
    active: number;
    blocked: number;
    byRole: {
      STUDENT: number;
      PARENT: number;
      ORG_MEMBER: number;
      PLATFORM_ADMIN: number;
    };
    activeStudents: number;
  };
  organizations: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  };
  ai: {
    totalRequests: number;
    requestsLast7Days: number;
    avgLatencyMs: number;
    fallbackRatePercent: number;
    errorCount: number;
  };
  content: {
    diagnosticQuestionsCount: number;
    activeLegalDocumentsCount: number;
  };
  audit: {
    totalLast24h: number;
    criticalLast24h: number;
  };
  sessionTtlMinutes: number;
}

export interface AdminOrganizationListItem {
  id: string;
  shortName: string;
  fullName: string;
  inn: string;
  ogrn: string | null;
  city: string;
  verificationStatus: OrgVerificationStatus;
  verifiedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  contactEmail: string | null;
  contactPhone: string | null;
  contactName: string | null;
  membersCount: number;
  specialtiesCount: number;
  coursesCount: number;
  programsCount: number;
}

export interface AdminOrganizationCounts {
  all: number;
  pending: number;
  approved: number;
  rejected: number;
}

export interface AdminOrganizationsListResponse {
  items: AdminOrganizationListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: AdminOrganizationCounts;
}

export interface AdminOrganizationVerificationResponse extends AdminOrganizationListItem {
  counts: AdminOrganizationCounts;
}

export interface AdminUserItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  isBlocked: boolean;
  organizationName: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminUsersCountsByRole {
  ALL: number;
  STUDENT: number;
  PARENT: number;
  ORG_MEMBER: number;
  PLATFORM_ADMIN: number;
}

export interface AdminUsersCountsByStatus {
  ALL: number;
  ACTIVE: number;
  BLOCKED: number;
}

export interface AdminUsersListResponse {
  items: AdminUserItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  countsByRole: AdminUsersCountsByRole;
  countsByStatus: AdminUsersCountsByStatus;
}

export interface AdminUpdateUserStatusResponse extends AdminUserItem {
  countsByStatus: AdminUsersCountsByStatus;
}

export type AdminDiagnosticQuestionPhase = 'CORE' | 'CLARIFYING';

export interface AdminDiagnosticQuestionSkill {
  id: string;
  code: string;
  name: string;
  kind: SkillKind;
  category: string;
}

export interface AdminDiagnosticQuestionOptionWeight {
  id: string;
  skillId: string;
  skillCode: string | null;
  skillName: string | null;
  weight: number;
}

export interface AdminDiagnosticQuestionOption {
  id: string;
  orderIndex: number;
  label: string;
  description: string | null;
  weights: AdminDiagnosticQuestionOptionWeight[];
}

export interface AdminDiagnosticQuestionItem {
  id: string;
  diagnosticId: string;
  code: string;
  orderIndex: number;
  order: number;
  category: DiagnosticQuestionCategory;
  phase: AdminDiagnosticQuestionPhase;
  type: DiagnosticQuestionType;
  prompt: string;
  caseContext: string | null;
  scaleMin: number | null;
  scaleMax: number | null;
  scaleMinLabel: string | null;
  scaleMaxLabel: string | null;
  primarySkillId: string | null;
  primarySkill: AdminDiagnosticQuestionSkill | null;
  track: string;
  domain: string;
  skillDomain: string;
  skillCode: string | null;
  isPublished: boolean;
  isActive: boolean;
  options: AdminDiagnosticQuestionOption[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminDiagnosticQuestionsCounts {
  all: number;
  core: number;
  clarifying: number;
  active: number;
}

export interface AdminDiagnosticQuestionsListResponse {
  items: AdminDiagnosticQuestionItem[];
  total: number;
  totalItems: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  counts: AdminDiagnosticQuestionsCounts;
  tracks: string[];
  domains: string[];
  skills: AdminDiagnosticQuestionSkill[];
  defaultDiagnosticId: string | null;
}

export interface AdminDiagnosticQuestionMutationResponse extends AdminDiagnosticQuestionItem {
  counts: AdminDiagnosticQuestionsCounts;
}

export interface AdminDiagnosticQuestionDeleteResponse {
  deleted: true;
  id: string;
  counts: AdminDiagnosticQuestionsCounts;
}

export interface AdminDiagnosticQuestionsImportResponse {
  importedCount: number;
  updatedCount: number;
  questionIds: string[];
  items: AdminDiagnosticQuestionItem[];
  counts: AdminDiagnosticQuestionsCounts;
}

export interface AdminLegalDocumentItem {
  id: string;
  type: LegalDocType;
  version: string;
  title: string;
  friendlyTypeLabel: string;
  contentMarkdown: string;
  isCurrent: boolean;
  effectiveFrom: string;
  publishedAt: string;
  signaturesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminLegalDocumentsListResponse {
  items: AdminLegalDocumentItem[];
  total: number;
  activeCount: number;
  archivedCount: number;
}

export type AdminAiProviderId = 'openai' | 'gemini' | 'gigachat' | 'mock';
export type AdminAiProviderName = 'OpenAI' | 'Gemini' | 'GigaChat' | 'Local/Mock';
export type AdminAiProviderStatus = 'ACTIVE' | 'DEGRADED' | 'NOT_CONFIGURED' | 'FALLBACK_ONLY';
export type AdminAiRequestStatus = 'SUCCESS' | 'FALLBACK' | 'ERROR';

export interface AdminAiMonitorKpi {
  totalRequests: number;
  avgLatencyMs: number;
  fallbackRatePercent: number;
  errorCount: number;
  totalTokens: number;
}

export interface AdminAiProviderSummary {
  id: AdminAiProviderId;
  name: AdminAiProviderName;
  status: AdminAiProviderStatus;
  configured: boolean;
  model: string;
  requestsCount: number;
  avgLatencyMs: number;
  errorRatePercent: number;
}

export interface AdminAiDailyPoint {
  date: string;
  dayLabel: string;
  total: number;
  fallback: number;
  errors: number;
}

export interface AdminAiRecentRequestItem {
  id: string;
  createdAt: string;
  scenario: string;
  provider: string;
  model: string;
  status: AdminAiRequestStatus;
  fallbackUsed: boolean;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  actorLabel: string | null;
  errorSummary: string | null;
}

export interface AdminAiMonitorResponse {
  generatedAt: string;
  periodDays: number;
  kpi: AdminAiMonitorKpi;
  providers: AdminAiProviderSummary[];
  dailyRequests: AdminAiDailyPoint[];
  recentRequests: AdminAiRecentRequestItem[];
}

export type AdminAuditLogCategory = 'AUTH' | 'ORGANIZATIONS' | 'CONTENT' | 'DOCUMENTS' | 'ADMIN';

export interface AdminAuditLogItem {
  id: string;
  createdAt: string;
  action: string;
  actionLabel: string;
  category: AdminAuditLogCategory;
  categoryLabel: string;
  severity: AuditSeverity;
  actorUserId: string | null;
  actorName: string;
  actorEmail: string | null;
  actorRole: UserRole | null;
  ipAddress: string | null;
  targetType: string | null;
  targetId: string | null;
  details: Record<string, unknown>;
  /** Sanitized mirror of `details` kept for backwards compatibility with mobile AuditLogEntry consumers. */
  metadata: Record<string, unknown>;
}

export interface AdminAuditLogCountsByCategory {
  ALL: number;
  AUTH: number;
  ORGANIZATIONS: number;
  CONTENT: number;
  DOCUMENTS: number;
  ADMIN: number;
}

export interface AdminAuditLogsListResponse {
  items: AdminAuditLogItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  countsByCategory: AdminAuditLogCountsByCategory;
}

export const AUDIT_CATEGORY_LABELS: Record<AdminAuditLogCategory, string> = {
  AUTH: 'Авторизация',
  ORGANIZATIONS: 'Организации',
  CONTENT: 'Контент',
  DOCUMENTS: 'Документы и согласия',
  ADMIN: 'Администрирование',
};

const AUDIT_DOCUMENTS_TOKEN_REGEX =
  /(?:^|_)(?:LEGAL|LEGAL_DOC|CONSENT|DOCUMENT|DOCUMENTS|PRIVACY|TERMS_OF_USE|AGREEMENT)(?:_|$)/;
const AUDIT_AUTH_TOKEN_REGEX =
  /(?:^|_)(?:AUTH|LOGIN|LOGOUT|SIGNIN|SIGNOUT|REFRESH|REGISTER|PASSWORD|MFA|TOTP|SESSION|TOKEN_REUSE|OPERATOR_EXTEND)(?:_|$)/;
const AUDIT_CONTENT_TOKEN_REGEX =
  /(?:^|_)(?:DIAGNOSTIC|DIAGNOSTICS|QUESTION|QUESTIONS|COURSE|COURSES|LESSON|LESSONS|TRIAL|TRIALS|RUBRIC|RUBRICS|ASSIGNMENT|SUBMISSION|SKILL|SKILLS)(?:_|$)/;
const AUDIT_ORGANIZATIONS_TOKEN_REGEX =
  /(?:^|_)(?:ORG|ORGANIZATION|ORGANIZATIONS|VERIFICATION|INVITE|INVITES|MEMBER|MEMBERS|ADMISSION|ENROLLMENT|SPECIALTY|SPECIALTIES|GROUP)(?:_|$)/;

const AUDIT_ACTION_LABELS: Record<string, string> = {
  // AUTH
  AUTH_LOGIN: 'Вход в систему',
  AUTH_OPERATOR_LOGIN: 'Вход оператора в панель управления',
  AUTH_LOGIN_FAILED: 'Неудачная попытка входа',
  AUTH_REGISTER: 'Регистрация пользователя',
  AUTH_LOGOUT: 'Выход из системы',
  AUTH_LOGOUT_ALL: 'Завершение всех активных сессий',
  AUTH_REFRESH: 'Обновление токена доступа',
  AUTH_TOKEN_REFRESH: 'Обновление токена доступа',
  AUTH_OPERATOR_SESSION_EXTENDED: 'Продление операторской сессии',
  AUTH_ACCOUNT_LOCKED: 'Временная блокировка учётной записи',
  AUTH_PASSWORD_RESET_REQUESTED: 'Запрос на сброс пароля',
  AUTH_PASSWORD_RESET: 'Сброс пароля пользователя',
  AUTH_PASSWORD_CHANGED: 'Смена пароля пользователя',
  AUTH_MFA_ENABLED: 'Подключение двухфакторной аутентификации',
  AUTH_MFA_DISABLED: 'Отключение двухфакторной аутентификации',
  REFRESH_TOKEN_REUSE_DETECTED: 'Обнаружено повторное использование токена обновления',

  // ORGANIZATIONS
  ORGANIZATION_APPROVED: 'Одобрение организации',
  ORGANIZATION_REJECTED: 'Отклонение заявки организации',
  ORGANIZATION_SUSPENDED: 'Приостановка организации',
  ORGANIZATION_VERIFIED: 'Верификация организации',
  ORGANIZATION_SETTINGS_UPDATED: 'Обновление настроек организации',
  ORG_INVITE_CREATED: 'Создание приглашения сотрудника организации',
  ORG_INVITE_ACCEPTED: 'Принятие приглашения в организацию',
  ORG_INVITE_REVOKED: 'Отзыв приглашения сотрудника организации',
  ORG_INVITE_ROLES_UPDATED: 'Изменение ролей в приглашении организации',
  ORG_MEMBER_APPROVED: 'Подтверждение участника организации',
  ORG_MEMBER_ROLES_UPDATED: 'Обновление ролей участника организации',
  ORG_MEMBER_DEACTIVATED: 'Деактивация участника организации',
  GROUP_INVITE_CODE_REGENERATED: 'Обновление кода приглашения учебной группы',
  STUDENT_GROUP_JOINED: 'Присоединение школьника к учебной группе',
  ADMISSION_CHANCE_SNAPSHOT: 'Расчёт вероятности поступления',
  ADMISSION_ENROLLMENT_SUBMITTED: 'Подача заявки на подтверждение зачисления',
  ADMISSION_ENROLLMENT_CONFIRMED: 'Подтверждение зачисления абитуриента',
  ADMISSION_ENROLLMENT_REJECTED: 'Отклонение заявки на зачисление',
  SPECIALTY_PASSING_SCORES_UPDATED: 'Обновление проходных баллов специальности',
  SPECIALTY_QUOTA_UPDATED: 'Обновление квот приёма специальности',

  // CONTENT
  ADMIN_DIAGNOSTIC_QUESTION_CREATE: 'Создание вопроса диагностики',
  ADMIN_DIAGNOSTIC_QUESTION_UPDATE: 'Обновление вопроса диагностики',
  ADMIN_DIAGNOSTIC_QUESTION_DELETE: 'Удаление вопроса диагностики',
  ADMIN_DIAGNOSTIC_QUESTIONS_IMPORT: 'Массовый импорт вопросов диагностики',
  COURSE_PUBLISHED: 'Публикация курса или профпробы',
  COURSE_UNPUBLISHED: 'Снятие курса с публикации',
  COURSE_CREATED: 'Создание курса или профпробы',
  COURSE_UPDATED: 'Обновление курса или профпробы',
  LESSON_CREATED: 'Создание урока',
  LESSON_UPDATED: 'Обновление урока',
  SUBMISSION_EVALUATED: 'Оценка практического задания',
  SUBMISSION_APPEALED_TO_MANUAL: 'Передача задания на ручную проверку',

  // DOCUMENTS
  ADMIN_LEGAL_DOCUMENT_PUBLISH: 'Публикация редакции документа платформы',
  ADMIN_LEGAL_DOCUMENT_UPDATE: 'Обновление документа платформы',
  ADMIN_LEGAL_DOCUMENT_DELETE: 'Удаление документа платформы',
  STUDENT_CONSENT_SIGNED: 'Подписание согласия пользователем',
  PARENT_CONSENT_SIGNED: 'Подписание согласия родителем',
  PARENT_CONSENT_REVOKED: 'Отзыв согласия родителем',
  CONSENT_SIGNED: 'Подписание согласия',
  CONSENT_REVOKED: 'Отзыв согласия',
  CONSENT_WITHDRAWN: 'Отзыв согласия',

  // ADMIN & SYSTEM
  USER_SUSPENDED: 'Блокировка пользователя',
  USER_BLOCKED: 'Блокировка пользователя',
  USER_ACTIVATED: 'Разблокировка пользователя',
  USER_STATUS_UPDATED: 'Изменение статуса пользователя',
  USER_ROLE_UPDATED: 'Изменение роли пользователя',
  ADMIN_FEATURE_FLAG_UPDATE: 'Изменение флага функциональности',
  FEATURE_FLAG_UPDATED: 'Изменение флага функциональности',
  AI_PROVIDER_FALLBACK: 'Переключение ИИ на резервный провайдер',
  PARENT_CHILD_LINKED: 'Привязка профиля родителя к школьнику',
  PARENT_INVITE_CREATED: 'Создание кода приглашения для родителя',
  STUDENT_PROFILE_UPDATED: 'Обновление профиля школьника',
  STORAGE_UPLOAD_URL_ISSUED: 'Выдача ссылки для загрузки файла',
  STORAGE_DOWNLOAD_URL_ISSUED: 'Выдача ссылки для скачивания файла',
  STORAGE_FILE_DELETED: 'Удаление файла из хранилища',
  TELEGRAM_CHANNEL_CONNECTED: 'Подключение Telegram-уведомлений',
  NOTIFICATION_CHANNELS_DELIVERED: 'Доставка уведомлений по каналам',
  BACKGROUND_JOB_MOVED_TO_DLQ: 'Перемещение фоновой задачи в очередь ошибок',
};

const AUDIT_KV_SECRET_REGEX =
  /\b(?:password|passwd|pwd|secret|token|authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|jwt|cookie)["']?\s*[:=]\s*["']?[^\s"',;}]+["']?/gi;
const AUDIT_JWT_REGEX = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;

const AUDIT_SENSITIVE_KEY_TOKEN_REGEX =
  /(?:^|_)(?:PASSWORD|PASSWD|PWD|SECRET|SECRETS|TOKEN|TOKENS|AUTHORIZATION|API_KEY|PRIVATE_KEY|ACCESS_KEY|BEARER|COOKIE|COOKIES|CREDENTIAL|CREDENTIALS|JWT)(?:_|$)/;
const AUDIT_NON_SECRET_TOKEN_COUNT_KEYS = new Set([
  'PROMPT_TOKENS',
  'COMPLETION_TOKENS',
  'TOTAL_TOKENS',
]);
const AUDIT_SHA_HEX_REGEX = /^[a-f0-9]{32,64}$/i;
const AUDIT_DETAILS_MAX_DEPTH = 8;

function normalizeAuditToken(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();
}

const AUDIT_DOCUMENTS_DB_TOKENS = [
  'LEGAL',
  'CONSENT',
  'DOCUMENT',
  'PRIVACY',
  'TERMS_OF_USE',
  'AGREEMENT',
] as const;

const AUDIT_AUTH_DB_TOKENS = [
  'AUTH',
  'LOGIN',
  'LOGOUT',
  'SIGNIN',
  'SIGNOUT',
  'REFRESH',
  'REGISTER',
  'PASSWORD',
  'MFA',
  'TOTP',
  'SESSION',
  'TOKEN_REUSE',
  'OPERATOR_EXTEND',
] as const;

const AUDIT_CONTENT_DB_TOKENS = [
  'DIAGNOSTIC',
  'QUESTION',
  'COURSE',
  'LESSON',
  'TRIAL',
  'RUBRIC',
  'ASSIGNMENT',
  'SUBMISSION',
  'SKILL',
] as const;

const AUDIT_ORGANIZATIONS_DB_TOKENS = [
  'ORG',
  'ORGANIZATION',
  'VERIFICATION',
  'INVITE',
  'MEMBER',
  'ADMISSION',
  'ENROLLMENT',
  'SPECIALTY',
  'GROUP',
] as const;

function buildAuditTokensWhere(tokens: readonly string[]): Prisma.AuditLogWhereInput {
  return {
    OR: tokens.flatMap<Prisma.AuditLogWhereInput>((token) => [
      { action: { contains: token, mode: 'insensitive' } },
      { targetType: { contains: token, mode: 'insensitive' } },
    ]),
  };
}

export function buildAuditCategoryWhere(
  category: AdminAuditLogCategory,
): Prisma.AuditLogWhereInput {
  const docsWhere = buildAuditTokensWhere(AUDIT_DOCUMENTS_DB_TOKENS);
  if (category === 'DOCUMENTS') {
    return docsWhere;
  }

  const authWhere = buildAuditTokensWhere(AUDIT_AUTH_DB_TOKENS);
  if (category === 'AUTH') {
    return { AND: [authWhere, { NOT: docsWhere }] };
  }

  const contentWhere = buildAuditTokensWhere(AUDIT_CONTENT_DB_TOKENS);
  if (category === 'CONTENT') {
    return { AND: [contentWhere, { NOT: { OR: [docsWhere, authWhere] } }] };
  }

  const orgsWhere = buildAuditTokensWhere(AUDIT_ORGANIZATIONS_DB_TOKENS);
  if (category === 'ORGANIZATIONS') {
    return { AND: [orgsWhere, { NOT: { OR: [docsWhere, authWhere, contentWhere] } }] };
  }

  return {
    NOT: {
      OR: [docsWhere, authWhere, contentWhere, orgsWhere],
    },
  };
}

export function buildAuditSearchWhere(rawSearch: string): Prisma.AuditLogWhereInput | null {
  const trimmed = rawSearch.trim();
  if (!trimmed) {
    return null;
  }

  const lowered = trimmed.toLowerCase();
  const hashedIp = sha256Hash(trimmed);
  const ipHashNeedle = lowered.startsWith('sha256:')
    ? trimmed.slice('sha256:'.length).trim()
    : trimmed;

  const matchingTranslatedActions = Object.entries(AUDIT_ACTION_LABELS)
    .filter(([, label]) => label.toLowerCase().includes(lowered))
    .map(([code]) => code);

  const orClauses: Prisma.AuditLogWhereInput[] = [
    { action: { contains: trimmed, mode: 'insensitive' } },
    { targetType: { contains: trimmed, mode: 'insensitive' } },
    { targetId: { contains: trimmed, mode: 'insensitive' } },
    { ipHash: { equals: hashedIp } },
    ...(ipHashNeedle ? [{ ipHash: { contains: ipHashNeedle, mode: 'insensitive' as const } }] : []),
    { actor: { is: { email: { contains: trimmed, mode: 'insensitive' } } } },
    { actor: { is: { fullName: { contains: trimmed, mode: 'insensitive' } } } },
  ];

  if (matchingTranslatedActions.length > 0) {
    orClauses.push({ action: { in: matchingTranslatedActions } });
  }

  return { OR: orClauses };
}

export function classifyAuditCategory(
  action: string,
  targetType?: string | null,
): AdminAuditLogCategory {
  const normalizedAction = normalizeAuditToken(action);
  const normalizedTarget = normalizeAuditToken(targetType);
  const combined = normalizedTarget ? `${normalizedAction}_${normalizedTarget}` : normalizedAction;

  if (AUDIT_DOCUMENTS_TOKEN_REGEX.test(combined)) {
    return 'DOCUMENTS';
  }
  if (AUDIT_AUTH_TOKEN_REGEX.test(combined)) {
    return 'AUTH';
  }
  if (AUDIT_CONTENT_TOKEN_REGEX.test(combined)) {
    return 'CONTENT';
  }
  if (AUDIT_ORGANIZATIONS_TOKEN_REGEX.test(combined)) {
    return 'ORGANIZATIONS';
  }
  return 'ADMIN';
}

export function sanitizeAuditString(raw: string): string {
  if (!raw) {
    return raw;
  }

  const secretsRedacted = redactAiSecrets(raw)
    .replace(AUDIT_KV_SECRET_REGEX, '[REDACTED]')
    .replace(AUDIT_JWT_REGEX, '[REDACTED]');

  return stripLegacyStatutoryCitations(secretsRedacted)
    .replace(/[ \t\u00A0]{2,}/g, ' ')
    .replace(/[ \t]+([.,;:!?])/g, '$1')
    .trim();
}

export function translateAuditAction(action: string): string {
  const normalized = normalizeAuditToken(action);
  const mapped = AUDIT_ACTION_LABELS[normalized];
  if (mapped) {
    return mapped;
  }

  let verbPrefix = 'Системное событие';
  if (/(?:^|_)(?:CREATE|CREATED|ADD|ADDED)$/.test(normalized)) {
    verbPrefix = 'Создание записи';
  } else if (/(?:^|_)(?:UPDATE|UPDATED|EDIT|EDITED|CHANGE|CHANGED)$/.test(normalized)) {
    verbPrefix = 'Обновление параметров';
  } else if (/(?:^|_)(?:DELETE|DELETED|REMOVE|REMOVED|REVOKED)$/.test(normalized)) {
    verbPrefix = 'Удаление или отзыв';
  } else if (/(?:^|_)(?:PUBLISH|PUBLISHED)$/.test(normalized)) {
    verbPrefix = 'Публикация';
  } else if (/(?:^|_)(?:APPROVE|APPROVED|CONFIRM|CONFIRMED)$/.test(normalized)) {
    verbPrefix = 'Подтверждение действия';
  } else if (/(?:^|_)(?:REJECT|REJECTED|DENY|DENIED)$/.test(normalized)) {
    verbPrefix = 'Отклонение действия';
  }

  const cleanedCode = sanitizeAuditString(action).replace(/_/g, ' ').trim();
  if (!cleanedCode || cleanedCode === '[REDACTED]') {
    return verbPrefix;
  }

  return `${verbPrefix}: ${cleanedCode}`;
}

function isSensitiveAuditKey(key: string): boolean {
  const normalized = normalizeAuditToken(key);
  if (!normalized || AUDIT_NON_SECRET_TOKEN_COUNT_KEYS.has(normalized)) {
    return false;
  }
  return AUDIT_SENSITIVE_KEY_TOKEN_REGEX.test(normalized);
}

function sanitizeAuditValue(value: unknown, depth: number): unknown {
  if (depth > AUDIT_DETAILS_MAX_DEPTH) {
    return '[TRUNCATED]';
  }
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'string') {
    return sanitizeAuditString(value);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sanitized: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(record)) {
      if (isSensitiveAuditKey(key)) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = sanitizeAuditValue(val, depth + 1);
      }
    }
    return sanitized;
  }
  return sanitizeAuditString(String(value));
}

export function sanitizeAuditDetails(metadata: unknown): Record<string, unknown> {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return {};
  }
  const sanitized = sanitizeAuditValue(metadata, 0);
  if (sanitized && typeof sanitized === 'object' && !Array.isArray(sanitized)) {
    return sanitized as Record<string, unknown>;
  }
  return {};
}

export function formatSafeAuditIp(ipHash: string | null | undefined): string | null {
  const trimmed = ipHash?.trim();
  if (!trimmed) {
    return null;
  }
  if (AUDIT_SHA_HEX_REGEX.test(trimmed)) {
    return `sha256:${trimmed.slice(0, 12)}`;
  }
  const scrubbed = sanitizeAuditString(trimmed);
  if (!scrubbed || scrubbed === '[REDACTED]') {
    return null;
  }
  return scrubbed.slice(0, 45);
}

const AI_SECRET_ENV_KEYS = [
  'OPENAI_API_KEY',
  'GEMINI_API_KEY',
  'GIGACHAT_CLIENT_ID',
  'GIGACHAT_CLIENT_SECRET',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
] as const;

const AI_BEARER_SECRET_REGEX = /Bearer\s+\S+/gi;
const AI_BASIC_SECRET_REGEX = /Basic\s+[A-Za-z0-9+/=._-]+/gi;
const AI_OPENAI_KEY_REGEX = /sk-[A-Za-z0-9_-]+/g;
const AI_GOOGLE_KEY_REGEX = /AIza[A-Za-z0-9_-]+/g;
const AI_KV_SECRET_REGEX =
  /\b(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|x-api-key|token|secret|authorization)\s*[:=]\s*\S+/gi;
const AI_QUERY_KEY_SECRET_REGEX = /([?&]key=)[^&\s]+/gi;

function escapeRegexLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function redactAiSecrets(raw: string): string {
  if (!raw) {
    return raw;
  }

  let scrubbed = raw;

  for (const envKey of AI_SECRET_ENV_KEYS) {
    const secretVal = process.env[envKey]?.trim();
    if (secretVal && secretVal.length >= 6) {
      scrubbed = scrubbed.replace(new RegExp(escapeRegexLiteral(secretVal), 'g'), '[REDACTED]');
    }
  }

  return scrubbed
    .replace(AI_BEARER_SECRET_REGEX, '[REDACTED]')
    .replace(AI_BASIC_SECRET_REGEX, '[REDACTED]')
    .replace(AI_OPENAI_KEY_REGEX, '[REDACTED]')
    .replace(AI_GOOGLE_KEY_REGEX, '[REDACTED]')
    .replace(AI_KV_SECRET_REGEX, '[REDACTED]')
    .replace(AI_QUERY_KEY_SECRET_REGEX, '$1[REDACTED]');
}

const AI_DAY_LABELS_RU = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] as const;

const AI_SCENARIO_LABELS: Record<AiPromptPurpose, string> = {
  NAVI_CHAT: 'ИИ-навигатор Нави',
  ASSIGNMENT_GRADING: 'Проверка задания',
  MEMORY_SUMMARY: 'Сводка памяти профиля',
};

const AI_ACTOR_ROLE_LABELS: Record<UserRole, string> = {
  STUDENT: 'Школьник',
  PARENT: 'Родитель',
  ORG_MEMBER: 'Представитель ОО',
  PLATFORM_ADMIN: 'Администратор',
};

const AI_MONITOR_PROVIDER_ORDER: ReadonlyArray<{
  id: AdminAiProviderId;
  name: AdminAiProviderName;
}> = [
  { id: 'openai', name: 'OpenAI' },
  { id: 'gemini', name: 'Gemini' },
  { id: 'gigachat', name: 'GigaChat' },
  { id: 'mock', name: 'Local/Mock' },
];

const AI_PROVIDER_DEGRADED_ERROR_RATE_THRESHOLD = 25;

function normalizeAiProviderId(rawProvider: string): AdminAiProviderId | null {
  const normalized = rawProvider.trim().toLowerCase();
  if (normalized === 'openai') return 'openai';
  if (normalized === 'gemini') return 'gemini';
  if (normalized === 'gigachat') return 'gigachat';
  if (normalized === 'mock' || normalized === 'fallback' || normalized === 'local/mock') {
    return 'mock';
  }
  return null;
}

function sanitizeSafeModelName(rawModel: string | undefined, fallback: string): string {
  const trimmed = rawModel?.trim() ?? '';
  if (!trimmed) {
    return fallback;
  }
  const scrubbed = redactAiSecrets(trimmed).trim();
  if (!scrubbed || scrubbed === '[REDACTED]') {
    return fallback;
  }
  return scrubbed.slice(0, 80);
}

function classifyAiLogStatus(
  rawProvider: string,
  rawStatus: string,
): { status: AdminAiRequestStatus; fallbackUsed: boolean } {
  const upperStatus = rawStatus.trim().toUpperCase();
  const normalizedProvider = normalizeAiProviderId(rawProvider);
  const isMockProvider = normalizedProvider === 'mock';

  if (upperStatus === 'FALLBACK') {
    return { status: 'FALLBACK', fallbackUsed: true };
  }
  if (upperStatus !== 'SUCCESS' && upperStatus !== 'OK') {
    return { status: 'ERROR', fallbackUsed: isMockProvider };
  }
  if (isMockProvider) {
    return { status: 'FALLBACK', fallbackUsed: true };
  }
  return { status: 'SUCCESS', fallbackUsed: false };
}

function extractErrorTextFromUnknown(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    const preferredKeys = [
      'errorMessage',
      'error',
      'errorSummary',
      'message',
      'reason',
      'detail',
      'details',
    ];
    for (const key of preferredKeys) {
      const candidate = record[key];
      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        return candidate.trim();
      }
    }
    const serialized = JSON.stringify(record);
    if (serialized && serialized !== '{}') {
      return serialized;
    }
  }
  return null;
}

function extractOptionalErrorFromUsageLog(log: object): string | null {
  const record = log as Record<string, unknown>;
  const directError = extractErrorTextFromUnknown(record.errorMessage);
  if (directError) {
    return directError;
  }
  const metadataError = extractErrorTextFromUnknown(record.metadata);
  if (metadataError) {
    return metadataError;
  }
  return null;
}

function buildSafeActorLabel(
  user: { fullName: string; role: UserRole } | null | undefined,
): string | null {
  if (!user) {
    return null;
  }
  const roleLabel = AI_ACTOR_ROLE_LABELS[user.role] ?? user.role;
  const safeName = redactAiSecrets(user.fullName).trim();
  if (!safeName || safeName === '[REDACTED]') {
    return roleLabel;
  }
  return `${safeName} (${roleLabel})`;
}

function getProviderRuntimeConfig(id: AdminAiProviderId): { configured: boolean; model: string } {
  switch (id) {
    case 'openai':
      return {
        configured: Boolean(process.env.OPENAI_API_KEY?.trim()),
        model: sanitizeSafeModelName(process.env.OPENAI_MODEL, 'gpt-4o-mini'),
      };
    case 'gemini':
      return {
        configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        model: sanitizeSafeModelName(process.env.GEMINI_MODEL, 'gemini-2.0-flash'),
      };
    case 'gigachat':
      return {
        configured: Boolean(
          process.env.GIGACHAT_CLIENT_ID?.trim() && process.env.GIGACHAT_CLIENT_SECRET?.trim(),
        ),
        model: sanitizeSafeModelName(process.env.GIGACHAT_MODEL, 'GigaChat'),
      };
    case 'mock':
      return {
        configured: true,
        model: 'navi-mock-guap-v1',
      };
  }
}

const LEGAL_DOC_FRIENDLY_LABELS: Record<LegalDocType, string> = {
  PRIVACY_POLICY: 'Политика обработки данных',
  TERMS_OF_USE: 'Условия использования платформы',
  MINOR_DATA_CONSENT: 'Согласие родителя на участие школьника',
  AI_PROCESSING_NOTICE: 'Уведомление об использовании ИИ-помощника',
};

const ADMIN_LEGAL_DOCUMENT_INCLUDE = {
  _count: {
    select: {
      consents: {
        where: { status: 'SIGNED' as const },
      },
    },
  },
} satisfies Prisma.LegalDocumentInclude;

type AdminLegalDocumentWithCount = Prisma.LegalDocumentGetPayload<{
  include: typeof ADMIN_LEGAL_DOCUMENT_INCLUDE;
}>;

// Cyrillic-safe patterns that strip legacy statutory citations from legal document titles and bodies.
const LEGACY_STATUTE_TOKEN_PATTERN = [
  '152[ \\t\\u00A0\\u2011\\u2013\\u2014-]*\\u0444\\u0437',
  '\\u0444\\u0437[ \\t\\u00A0\\u2011\\u2013\\u2014-]*(?:\\u2116[ \\t\\u00A0]*)?152',
  '\\u0444\\u0435\\u0434\\u0435\\u0440\\u0430\\u043B\\u044C\\u043D[\\u0430-\\u044F\\u0451]*[ \\t\\u00A0]+\\u0437\\u0430\\u043A\\u043E\\u043D[\\u0430-\\u044F\\u0451]*',
  '\\u0441\\u0442\\.[ \\t\\u00A0]*9(?![\\d])',
  '\\u0441\\u0442\\u0430\\u0442\\u044C[\\u0430-\\u044F\\u0451]+[ \\t\\u00A0]*9(?![\\d])',
].join('|');

const PARENTHETICAL_LEGACY_STATUTE_REGEX = new RegExp(
  `\\([^()\\n]*(?:${LEGACY_STATUTE_TOKEN_PATTERN})[^()\\n]*\\)`,
  'giu',
);

const ACCORDANCE_LEGACY_STATUTE_REGEX = new RegExp(
  `\\u0432[ \\t\\u00A0]+\\u0441\\u043E\\u043E\\u0442\\u0432\\u0435\\u0442\\u0441\\u0442\\u0432\\u0438\\u0438[ \\t\\u00A0]+\\u0441\\u043E?[ \\t\\u00A0]+(?:(?:\\u0440\\u0444|\\u2116)[ \\t\\u00A0]*)*(?:${LEGACY_STATUTE_TOKEN_PATTERN})(?:[ \\t\\u00A0,;\\u2116-]+(?:\\u0440\\u0444|\\u043E\\u0442[ \\t\\u00A0]+\\d{2}\\.\\d{2}\\.\\d{4}|(?:${LEGACY_STATUTE_TOKEN_PATTERN})))*`,
  'giu',
);

const STANDALONE_LEGACY_STATUTE_REGEX = new RegExp(
  `(?:(?<=^|[ \\t\\u00A0,(])(?:\\u043F\\u043E|\\u0441\\u043E?|\\u043E\\u0442)[ \\t\\u00A0]+)?(?:\\u2116[ \\t\\u00A0]*)?(?:${LEGACY_STATUTE_TOKEN_PATTERN})(?:[ \\t\\u00A0,;\\u2116-]+(?:\\u0440\\u0444|\\u043E\\u0442[ \\t\\u00A0]+\\d{2}\\.\\d{2}\\.\\d{4}|(?:${LEGACY_STATUTE_TOKEN_PATTERN})))*`,
  'giu',
);

function stripLegacyStatutoryCitations(raw: string): string {
  return raw
    .replace(PARENTHETICAL_LEGACY_STATUTE_REGEX, '')
    .replace(ACCORDANCE_LEGACY_STATUTE_REGEX, 'по правилам защиты данных платформы')
    .replace(STANDALONE_LEGACY_STATUTE_REGEX, '')
    .replace(/\(\s*\)/g, '');
}

function sanitizeLegalTitle(rawTitle: string, type: LegalDocType): string {
  const cleaned = stripLegacyStatutoryCitations(rawTitle)
    .replace(/[ \t\u00A0]{2,}/g, ' ')
    .replace(/[ \t]+([.,;:!?])/g, '$1')
    .replace(/^[\s\u2014\u2013:,;-]+|[\s\u2014\u2013:,;-]+$/g, '')
    .trim();

  return cleaned.length >= 3 ? cleaned : LEGAL_DOC_FRIENDLY_LABELS[type];
}

function sanitizeLegalMarkdown(rawMarkdown: string, type: LegalDocType): string {
  const cleaned = stripLegacyStatutoryCitations(rawMarkdown)
    .split('\n')
    .map((line) =>
      line
        .replace(/[ \t\u00A0]{2,}/g, ' ')
        .replace(/[ \t]+([.,;:!?])/g, '$1')
        .replace(/([.,;:])\s*\1+/g, '$1')
        .trim(),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (cleaned.length < 10) {
    return `# ${LEGAL_DOC_FRIENDLY_LABELS[type]}\n\nАктуализированная редакция документа платформы «Карьерный навигатор ГУАП».`;
  }
  return cleaned;
}

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

const DEFAULT_TRACK_LABEL = 'Общий профиль';
const CLARIFYING_CATEGORIES: readonly DiagnosticQuestionCategory[] = [
  'CROSS',
  'SPECIALTY_DEEP',
  'SOFT_SKILL',
];

const ADMIN_DIAGNOSTIC_QUESTION_INCLUDE = {
  primarySkill: {
    select: {
      id: true,
      code: true,
      name: true,
      kind: true,
      category: true,
    },
  },
  options: {
    orderBy: { orderIndex: 'asc' as const },
    include: {
      weights: {
        include: {
          skill: {
            select: {
              id: true,
              code: true,
              name: true,
              category: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.DiagnosticQuestionInclude;

type AdminDiagnosticQuestionWithRelations = Prisma.DiagnosticQuestionGetPayload<{
  include: typeof ADMIN_DIAGNOSTIC_QUESTION_INCLUDE;
}>;

interface SkillLookupIndex {
  byId: Map<string, AdminDiagnosticQuestionSkill>;
  byCode: Map<string, AdminDiagnosticQuestionSkill>;
  byCategory: Map<string, AdminDiagnosticQuestionSkill>;
  byName: Map<string, AdminDiagnosticQuestionSkill>;
  all: AdminDiagnosticQuestionSkill[];
}

const ADMIN_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  lastLoginAt: true,
  createdAt: true,
  orgMemberships: {
    where: {
      status: 'ACTIVE' as const,
      organization: { deletedAt: null },
    },
    orderBy: { invitedAt: 'asc' as const },
    take: 1,
    select: {
      organization: {
        select: {
          shortName: true,
        },
      },
    },
  },
} satisfies Prisma.UserSelect;

type AdminUserRecord = Prisma.UserGetPayload<{
  select: typeof ADMIN_USER_SELECT;
}>;

const ADMIN_ORGANIZATION_INCLUDE = {
  verifications: {
    orderBy: { submittedAt: 'desc' as const },
    take: 1,
    select: {
      id: true,
      submittedByUserId: true,
      submittedAt: true,
    },
  },
  members: {
    where: {
      status: 'ACTIVE' as const,
      user: { deletedAt: null },
    },
    orderBy: { invitedAt: 'asc' as const },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          phone: true,
          fullName: true,
        },
      },
    },
  },
  _count: {
    select: {
      members: { where: { status: 'ACTIVE' as const, user: { deletedAt: null } } },
      courses: { where: { deletedAt: null } },
      specialties: { where: { deletedAt: null, isActive: true } },
    },
  },
} satisfies Prisma.OrganizationInclude;

type AdminOrganizationWithRelations = Prisma.OrganizationGetPayload<{
  include: typeof ADMIN_ORGANIZATION_INCLUDE;
}>;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getDashboard(): Promise<AdminDashboardResponse> {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      activeUsers,
      blockedUsers,
      usersByRoleRows,
      activeStudents,
      totalOrganizations,
      pendingOrganizations,
      approvedOrganizations,
      rejectedOrganizations,
      totalAiRequests,
      aiRequestsLast7Days,
      aiAggregates,
      aiFallbackRequests,
      aiErrorCount,
      diagnosticQuestionsCount,
      activeLegalDocumentsCount,
      auditTotalLast24h,
      auditCriticalLast24h,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.user.count({
        where: { deletedAt: null, status: { in: ['SUSPENDED', 'LOCKED'] } },
      }),
      this.prisma.user.groupBy({
        by: ['role'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, role: 'STUDENT', status: 'ACTIVE' },
      }),
      this.prisma.organization.count({ where: { deletedAt: null } }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'PENDING' },
      }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'APPROVED' },
      }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'REJECTED' },
      }),
      this.prisma.aiUsageLog.count(),
      this.prisma.aiUsageLog.count({
        where: { createdAt: { gte: last7Days } },
      }),
      this.prisma.aiUsageLog.aggregate({
        _avg: { latencyMs: true },
      }),
      this.prisma.aiUsageLog.count({
        where: {
          OR: [{ provider: { in: ['mock', 'fallback'] } }, { status: 'FALLBACK' }],
        },
      }),
      this.prisma.aiUsageLog.count({
        where: {
          status: { notIn: ['SUCCESS', 'OK', 'FALLBACK'] },
        },
      }),
      this.prisma.diagnosticQuestion.count(),
      this.prisma.legalDocument.count({ where: { isCurrent: true } }),
      this.prisma.auditLog.count({
        where: { createdAt: { gte: last24h } },
      }),
      this.prisma.auditLog.count({
        where: { createdAt: { gte: last24h }, severity: 'CRITICAL' },
      }),
    ]);

    const byRole: AdminDashboardResponse['users']['byRole'] = {
      STUDENT: 0,
      PARENT: 0,
      ORG_MEMBER: 0,
      PLATFORM_ADMIN: 0,
    };
    for (const row of usersByRoleRows) {
      byRole[row.role] = row._count._all;
    }

    const fallbackRatePercent =
      totalAiRequests > 0 ? Math.round((aiFallbackRequests / totalAiRequests) * 1000) / 10 : 0;

    return {
      generatedAt: now.toISOString(),
      users: {
        total: totalUsers,
        active: activeUsers,
        blocked: blockedUsers,
        byRole,
        activeStudents,
      },
      organizations: {
        total: totalOrganizations,
        pending: pendingOrganizations,
        approved: approvedOrganizations,
        rejected: rejectedOrganizations,
      },
      ai: {
        totalRequests: totalAiRequests,
        requestsLast7Days: aiRequestsLast7Days,
        avgLatencyMs: Math.round(aiAggregates._avg.latencyMs ?? 0),
        fallbackRatePercent,
        errorCount: aiErrorCount,
      },
      content: {
        diagnosticQuestionsCount,
        activeLegalDocumentsCount,
      },
      audit: {
        totalLast24h: auditTotalLast24h,
        criticalLast24h: auditCriticalLast24h,
      },
      sessionTtlMinutes: getEnvConfig().ADMIN_SESSION_TTL_MINUTES,
    };
  }

  private async getOrganizationStatusCounts(): Promise<AdminOrganizationCounts> {
    const [all, pending, approved, rejected] = await Promise.all([
      this.prisma.organization.count({ where: { deletedAt: null } }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'PENDING' },
      }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'APPROVED' },
      }),
      this.prisma.organization.count({
        where: { deletedAt: null, verificationStatus: 'REJECTED' },
      }),
    ]);

    return { all, pending, approved, rejected };
  }

  private async buildAdminOrganizationItems(
    orgs: AdminOrganizationWithRelations[],
  ): Promise<AdminOrganizationListItem[]> {
    const fallbackSubmitterIds = new Set<string>();
    for (const org of orgs) {
      const hasOrgAdmin = org.members.some((m) => m.subRoles.includes('ORG_ADMIN'));
      const latestSubmitterId = org.verifications[0]?.submittedByUserId;
      if (!hasOrgAdmin && latestSubmitterId) {
        fallbackSubmitterIds.add(latestSubmitterId);
      }
    }

    const submitterUsersById = new Map<
      string,
      { email: string; phone: string | null; fullName: string }
    >();
    if (fallbackSubmitterIds.size > 0) {
      const submitters = await this.prisma.user.findMany({
        where: {
          id: { in: [...fallbackSubmitterIds] },
          deletedAt: null,
        },
        select: {
          id: true,
          email: true,
          phone: true,
          fullName: true,
        },
      });
      for (const user of submitters) {
        submitterUsersById.set(user.id, {
          email: user.email,
          phone: user.phone,
          fullName: user.fullName,
        });
      }
    }

    return orgs.map((org) => {
      const primaryAdmin = org.members.find((m) => m.subRoles.includes('ORG_ADMIN'));
      const latestSubmitterId = org.verifications[0]?.submittedByUserId;
      const latestSubmitter = latestSubmitterId
        ? submitterUsersById.get(latestSubmitterId)
        : undefined;
      const fallbackMember = org.members[0]?.user;
      const contact = primaryAdmin?.user ?? latestSubmitter ?? fallbackMember ?? null;

      const membersCount = org._count.members;
      const specialtiesCount = org._count.specialties;
      const coursesCount = org._count.courses;

      return {
        id: org.id,
        shortName: org.shortName,
        fullName: org.fullName,
        inn: org.inn,
        ogrn: org.ogrn,
        city: org.city,
        verificationStatus: org.verificationStatus,
        verifiedAt: org.verifiedAt ? org.verifiedAt.toISOString() : null,
        rejectionReason: org.rejectionReason ?? null,
        createdAt: org.createdAt.toISOString(),
        updatedAt: org.updatedAt.toISOString(),
        contactEmail: contact?.email ?? null,
        contactPhone: contact?.phone ?? null,
        contactName: contact?.fullName ?? null,
        membersCount,
        specialtiesCount,
        coursesCount,
        programsCount: specialtiesCount + coursesCount,
      };
    });
  }

  async listOrganizations(
    query: ListAdminOrganizationsQueryDto,
  ): Promise<AdminOrganizationsListResponse> {
    const {
      page,
      limit: pageSize,
      skip,
      take,
    } = parsePagination({
      page: query.page,
      limit: query.pageSize ?? query.limit,
    });
    const where: Prisma.OrganizationWhereInput = {
      deletedAt: null,
      ...(query.status ? { verificationStatus: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { shortName: { contains: query.search, mode: 'insensitive' } },
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { inn: { contains: query.search, mode: 'insensitive' } },
              { city: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [orgs, total, counts] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: ADMIN_ORGANIZATION_INCLUDE,
      }),
      this.prisma.organization.count({ where }),
      this.getOrganizationStatusCounts(),
    ]);

    const items = await this.buildAdminOrganizationItems(orgs);
    const { totalPages } = buildPaginationMeta(total, page, pageSize);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages,
      counts,
    };
  }

  private mapAdminUserItem(user: AdminUserRecord): AdminUserItem {
    const organizationName =
      user.role === 'ORG_MEMBER' ? (user.orgMemberships[0]?.organization?.shortName ?? null) : null;

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone ?? null,
      role: user.role,
      status: user.status,
      isBlocked: user.status !== 'ACTIVE',
      organizationName,
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private async getUserCountsByRole(): Promise<AdminUsersCountsByRole> {
    const rows = await this.prisma.user.groupBy({
      by: ['role'],
      where: { deletedAt: null },
      _count: { _all: true },
    });

    const counts: AdminUsersCountsByRole = {
      ALL: 0,
      STUDENT: 0,
      PARENT: 0,
      ORG_MEMBER: 0,
      PLATFORM_ADMIN: 0,
    };

    for (const row of rows) {
      counts[row.role] = row._count._all;
      counts.ALL += row._count._all;
    }

    return counts;
  }

  private async getUserCountsByStatus(): Promise<AdminUsersCountsByStatus> {
    const [all, active, blocked] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.user.count({
        where: { deletedAt: null, status: { in: ['SUSPENDED', 'LOCKED'] } },
      }),
    ]);

    return {
      ALL: all,
      ACTIVE: active,
      BLOCKED: blocked,
    };
  }

  async listUsers(query: ListAdminUsersQueryDto): Promise<AdminUsersListResponse> {
    const {
      page,
      limit: pageSize,
      skip,
      take,
    } = parsePagination({
      page: query.page,
      limit: query.pageSize ?? query.limit,
    });

    const normalizedRole: UserRole | undefined =
      query.role === 'ORGANIZATION' ? 'ORG_MEMBER' : query.role;

    const statusFilter: Prisma.EnumUserStatusFilter | UserStatus | undefined =
      query.status === 'BLOCKED' ? { in: ['SUSPENDED', 'LOCKED'] } : query.status;

    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(normalizedRole ? { role: normalizedRole } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [users, total, countsByRole, countsByStatus] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take,
        select: ADMIN_USER_SELECT,
      }),
      this.prisma.user.count({ where }),
      this.getUserCountsByRole(),
      this.getUserCountsByStatus(),
    ]);

    const { totalPages } = buildPaginationMeta(total, page, pageSize);

    return {
      items: users.map((user) => this.mapAdminUserItem(user)),
      total,
      page,
      pageSize,
      totalPages,
      countsByRole,
      countsByStatus,
    };
  }

  async updateUserStatus(
    userId: string,
    dto: UpdateAdminUserStatusDto,
    ctx: AdminActorContext,
  ): Promise<AdminUpdateUserStatusResponse> {
    if (userId === ctx.adminUserId) {
      throw new BadRequestException(
        'Нельзя изменить статус собственной учётной записи администратора',
      );
    }

    const existing = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, status: true, role: true, email: true },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const targetStatus: UserStatus = dto.status === 'BLOCKED' ? 'SUSPENDED' : dto.status;
    const normalizedReason = dto.reason?.trim() ? dto.reason.trim() : null;
    const now = new Date();
    const auditAction = targetStatus === 'ACTIVE' ? 'USER_ACTIVATED' : 'USER_SUSPENDED';

    const { updatedUser } = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          status: targetStatus,
          ...(targetStatus === 'ACTIVE'
            ? {
                lockedUntil: null,
                failedLoginAttempts: 0,
              }
            : {}),
        },
        select: ADMIN_USER_SELECT,
      });

      let revokedCount = 0;
      if (targetStatus !== 'ACTIVE') {
        const revoked = await tx.session.updateMany({
          where: { userId, revokedAt: null },
          data: {
            revokedAt: now,
            revokeReason: 'ADMIN_SUSPENDED',
          },
        });
        revokedCount = revoked.count;
      }

      await this.auditService.log(
        {
          actorUserId: ctx.adminUserId,
          actorRole: 'PLATFORM_ADMIN',
          action: auditAction,
          entityType: 'User',
          entityId: userId,
          severity: targetStatus === 'ACTIVE' ? 'INFO' : 'WARNING',
          ipAddress: ctx.ipAddress,
          correlationId: ctx.correlationId,
          metadata: {
            previousStatus: existing.status,
            newStatus: targetStatus,
            reason: normalizedReason,
            revokedSessionsCount: revokedCount,
          },
        },
        tx,
      );

      return { updatedUser: user, revokedSessionsCount: revokedCount };
    });

    const countsByStatus = await this.getUserCountsByStatus();

    return {
      ...this.mapAdminUserItem(updatedUser),
      countsByStatus,
    };
  }

  async listConsents(query: ListAdminConsentsQueryDto) {
    const { page, limit, skip, take } = parsePagination(query);
    const where: Prisma.ConsentWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.documentType ? { documentType: query.documentType } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.consent.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip,
        take,
        include: {
          document: {
            select: { id: true, type: true, version: true, title: true },
          },
          subjectUser: {
            select: { id: true, email: true, fullName: true, role: true },
          },
          signerUser: {
            select: { id: true, email: true, fullName: true, role: true },
          },
        },
      }),
      this.prisma.consent.count({ where }),
    ]);

    return {
      data: items.map((item) => ({
        ...item,
        document: item.document
          ? {
              ...item.document,
              title: sanitizeLegalTitle(item.document.title, item.document.type),
            }
          : item.document,
      })),
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async listAiRequests(query: ListAdminAiRequestsQueryDto) {
    const { page, limit, skip, take } = parsePagination(query);
    const where: Prisma.AiUsageLogWhereInput = {
      ...(query.provider ? { provider: query.provider } : {}),
    };

    const [items, total, safetyEvents, aggregates] = await Promise.all([
      this.prisma.aiUsageLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          user: {
            select: { id: true, email: true, fullName: true, role: true },
          },
        },
      }),
      this.prisma.aiUsageLog.count({ where }),
      this.prisma.aiSafetyEvent.findMany({
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.aiUsageLog.aggregate({
        where,
        _sum: {
          promptTokens: true,
          completionTokens: true,
          totalTokens: true,
        },
        _avg: {
          latencyMs: true,
        },
      }),
    ]);

    return {
      data: {
        requests: items.map((item) => ({
          ...item,
          estimatedCostUsd: Number(item.estimatedCostUsd),
        })),
        safetyEvents,
        summary: {
          totalRequests: total,
          totalTokens: aggregates._sum.totalTokens ?? 0,
          promptTokens: aggregates._sum.promptTokens ?? 0,
          completionTokens: aggregates._sum.completionTokens ?? 0,
          avgLatencyMs: Math.round(aggregates._avg.latencyMs ?? 0),
          safetyEventsCount: safetyEvents.length,
        },
      },
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async getAiMonitor(query: GetAdminAiMonitorQueryDto): Promise<AdminAiMonitorResponse> {
    const now = new Date();
    const periodDays = query.days ?? 7;
    const limit = query.limit ?? 50;
    const providerFilter = query.provider?.trim().toLowerCase();
    const normalizedProviderFilter = providerFilter
      ? (normalizeAiProviderId(providerFilter) ?? providerFilter)
      : undefined;
    const statusFilter = query.status?.trim().toUpperCase();

    const dayMs = 24 * 60 * 60 * 1000;
    const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const windowStart = new Date(todayUtcMs - (periodDays - 1) * dayMs);

    const dailyRequests: AdminAiDailyPoint[] = [];
    const dailyBucketByDate = new Map<string, AdminAiDailyPoint>();
    for (let offset = periodDays - 1; offset >= 0; offset -= 1) {
      const bucketDate = new Date(todayUtcMs - offset * dayMs);
      const dateKey = bucketDate.toISOString().slice(0, 10);
      const point: AdminAiDailyPoint = {
        date: dateKey,
        dayLabel: AI_DAY_LABELS_RU[bucketDate.getUTCDay()] ?? 'Пн',
        total: 0,
        fallback: 0,
        errors: 0,
      };
      dailyRequests.push(point);
      dailyBucketByDate.set(dateKey, point);
    }

    const periodLogs = await this.prisma.aiUsageLog.findMany({
      where: {
        createdAt: { gte: windowStart },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    const providerStats = new Map<
      AdminAiProviderId,
      { requestsCount: number; totalLatencyMs: number; errorCount: number }
    >([
      ['openai', { requestsCount: 0, totalLatencyMs: 0, errorCount: 0 }],
      ['gemini', { requestsCount: 0, totalLatencyMs: 0, errorCount: 0 }],
      ['gigachat', { requestsCount: 0, totalLatencyMs: 0, errorCount: 0 }],
      ['mock', { requestsCount: 0, totalLatencyMs: 0, errorCount: 0 }],
    ]);

    let totalLatencyMs = 0;
    let fallbackCount = 0;
    let errorCount = 0;
    let totalTokens = 0;

    const classifiedLogs = periodLogs.map((log) => {
      const classified = classifyAiLogStatus(log.provider, log.status);
      const normalizedProvider = normalizeAiProviderId(log.provider);

      totalLatencyMs += log.latencyMs;
      totalTokens += log.totalTokens;
      if (classified.fallbackUsed) {
        fallbackCount += 1;
      }
      if (classified.status === 'ERROR') {
        errorCount += 1;
      }

      if (normalizedProvider) {
        const stat = providerStats.get(normalizedProvider);
        if (stat) {
          stat.requestsCount += 1;
          stat.totalLatencyMs += log.latencyMs;
          if (classified.status === 'ERROR') {
            stat.errorCount += 1;
          }
        }
      }

      const dateKey = log.createdAt.toISOString().slice(0, 10);
      const dayBucket = dailyBucketByDate.get(dateKey);
      if (dayBucket) {
        dayBucket.total += 1;
        if (classified.status === 'FALLBACK') {
          dayBucket.fallback += 1;
        }
        if (classified.status === 'ERROR') {
          dayBucket.errors += 1;
        }
      }

      return { log, classified, normalizedProvider };
    });

    const filteredLogs = classifiedLogs
      .filter(({ log, classified, normalizedProvider }) => {
        if (normalizedProviderFilter) {
          const logProviderKey = normalizedProvider ?? log.provider.trim().toLowerCase();
          if (logProviderKey !== normalizedProviderFilter) {
            return false;
          }
        }
        if (statusFilter && classified.status !== statusFilter) {
          return false;
        }
        return true;
      })
      .slice(0, limit);

    const correlationIdsForErrors = Array.from(
      new Set(
        filteredLogs
          .filter(
            ({ log, classified }) =>
              classified.status !== 'SUCCESS' &&
              typeof log.correlationId === 'string' &&
              log.correlationId.trim().length > 0,
          )
          .map(({ log }) => log.correlationId as string),
      ),
    );

    const auditErrorByCorrelationId = new Map<string, string>();
    if (correlationIdsForErrors.length > 0) {
      const correlatedAudits = await this.prisma.auditLog.findMany({
        where: {
          correlationId: { in: correlationIdsForErrors },
        },
        orderBy: { createdAt: 'desc' },
      });
      for (const audit of correlatedAudits) {
        if (!audit.correlationId || auditErrorByCorrelationId.has(audit.correlationId)) {
          continue;
        }
        const extracted = extractErrorTextFromUnknown(audit.metadata);
        if (extracted) {
          auditErrorByCorrelationId.set(audit.correlationId, extracted);
        }
      }
    }

    const recentRequests: AdminAiRecentRequestItem[] = filteredLogs.map(
      ({ log, classified, normalizedProvider }) => {
        let errorSummary: string | null = null;
        if (classified.status !== 'SUCCESS') {
          const directOrMetaError = extractOptionalErrorFromUsageLog(log);
          const correlatedError = log.correlationId
            ? (auditErrorByCorrelationId.get(log.correlationId) ?? null)
            : null;
          const rawError =
            directOrMetaError ??
            correlatedError ??
            (classified.status === 'ERROR'
              ? log.status.trim().toUpperCase() !== 'ERROR'
                ? log.status
                : 'Ошибка обращения к LLM-провайдеру'
              : null);

          if (rawError) {
            const scrubbed = redactAiSecrets(rawError).trim();
            errorSummary = scrubbed.length > 0 ? scrubbed.slice(0, 300) : null;
          }
        }

        const safeProvider = normalizedProvider ?? redactAiSecrets(log.provider).trim();
        const safeModel = sanitizeSafeModelName(log.model, 'unknown');
        const scenario =
          AI_SCENARIO_LABELS[log.purpose] ?? redactAiSecrets(String(log.purpose)).trim();

        return {
          id: log.id,
          createdAt: log.createdAt.toISOString(),
          scenario,
          provider: safeProvider,
          model: safeModel,
          status: classified.status,
          fallbackUsed: classified.fallbackUsed,
          promptTokens: log.promptTokens,
          completionTokens: log.completionTokens,
          totalTokens: log.totalTokens,
          latencyMs: log.latencyMs,
          actorLabel: buildSafeActorLabel(log.user),
          errorSummary,
        };
      },
    );

    const providers: AdminAiProviderSummary[] = AI_MONITOR_PROVIDER_ORDER.map(({ id, name }) => {
      const runtime = getProviderRuntimeConfig(id);
      const stat = providerStats.get(id) ?? {
        requestsCount: 0,
        totalLatencyMs: 0,
        errorCount: 0,
      };
      const avgLatencyMs =
        stat.requestsCount > 0 ? Math.round(stat.totalLatencyMs / stat.requestsCount) : 0;
      const errorRatePercent =
        stat.requestsCount > 0 ? Math.round((stat.errorCount / stat.requestsCount) * 1000) / 10 : 0;

      let status: AdminAiProviderStatus;
      if (id === 'mock') {
        status =
          stat.requestsCount > 0 && errorRatePercent >= AI_PROVIDER_DEGRADED_ERROR_RATE_THRESHOLD
            ? 'DEGRADED'
            : 'FALLBACK_ONLY';
      } else if (!runtime.configured) {
        status = 'NOT_CONFIGURED';
      } else if (
        stat.requestsCount > 0 &&
        errorRatePercent >= AI_PROVIDER_DEGRADED_ERROR_RATE_THRESHOLD
      ) {
        status = 'DEGRADED';
      } else {
        status = 'ACTIVE';
      }

      return {
        id,
        name,
        status,
        configured: runtime.configured,
        model: runtime.model,
        requestsCount: stat.requestsCount,
        avgLatencyMs,
        errorRatePercent,
      };
    });

    const totalRequests = periodLogs.length;
    const kpi: AdminAiMonitorKpi = {
      totalRequests,
      avgLatencyMs: totalRequests > 0 ? Math.round(totalLatencyMs / totalRequests) : 0,
      fallbackRatePercent:
        totalRequests > 0 ? Math.round((fallbackCount / totalRequests) * 1000) / 10 : 0,
      errorCount,
      totalTokens,
    };

    return {
      generatedAt: now.toISOString(),
      periodDays,
      kpi,
      providers,
      dailyRequests,
      recentRequests,
    };
  }

  async listFeatureFlags() {
    return this.prisma.featureFlag.findMany({
      orderBy: { key: 'asc' },
    });
  }

  async updateFeatureFlag(key: string, dto: UpdateFeatureFlagDto, ctx: AdminActorContext) {
    const existing = await this.prisma.featureFlag.findUnique({
      where: { key },
    });

    if (!existing) {
      throw new NotFoundException(`Feature flag '${key}' not found`);
    }

    const updated = await this.prisma.featureFlag.update({
      where: { key },
      data: {
        ...(dto.isEnabled !== undefined ? { isEnabled: dto.isEnabled } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.rolloutJson !== undefined
          ? {
              rolloutJson:
                dto.rolloutJson === null ? undefined : (dto.rolloutJson as Prisma.InputJsonValue),
            }
          : {}),
        updatedByAdminId: ctx.adminUserId,
      },
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_FEATURE_FLAG_UPDATE',
      entityType: 'FeatureFlag',
      entityId: updated.id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: {
        key: updated.key,
        isEnabled: updated.isEnabled,
      },
    });

    return updated;
  }

  async listPendingOrganizations() {
    return this.prisma.organization.findMany({
      where: {
        verificationStatus: 'PENDING',
        deletedAt: null,
      },
      orderBy: { createdAt: 'asc' },
      include: {
        verifications: {
          orderBy: { submittedAt: 'desc' },
          take: 1,
        },
        _count: {
          select: { members: true },
        },
      },
    });
  }

  async approveOrganization(
    organizationId: string,
    dto: ApproveOrganizationDto,
    ctx: AdminActorContext,
  ): Promise<AdminOrganizationVerificationResponse> {
    return this.verifyOrganization(
      organizationId,
      {
        decision: 'APPROVED',
        comment: dto.comment,
      },
      ctx,
    );
  }

  async rejectOrganization(
    organizationId: string,
    dto: RejectOrganizationDto,
    ctx: AdminActorContext,
  ): Promise<AdminOrganizationVerificationResponse> {
    return this.verifyOrganization(
      organizationId,
      {
        decision: 'REJECTED',
        comment: dto.reason,
      },
      ctx,
    );
  }

  async verifyOrganization(
    organizationId: string,
    dto: VerifyOrganizationDto,
    ctx: AdminActorContext,
  ): Promise<AdminOrganizationVerificationResponse> {
    const existing = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
      select: { id: true, shortName: true, verificationStatus: true },
    });

    if (!existing) {
      throw new NotFoundException('Organization not found');
    }

    const now = new Date();
    const rawComment = dto.comment ?? dto.reason;
    const normalizedComment = rawComment?.trim() ? rawComment.trim() : null;

    if (dto.decision === 'REJECTED' && (!normalizedComment || normalizedComment.length < 3)) {
      throw new BadRequestException('Rejection reason must be at least 3 characters');
    }

    const auditAction =
      dto.decision === 'APPROVED'
        ? 'ORGANIZATION_APPROVED'
        : dto.decision === 'REJECTED'
          ? 'ORGANIZATION_REJECTED'
          : 'ORGANIZATION_SUSPENDED';

    const updatedOrg = await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: organizationId },
        data: {
          verificationStatus: dto.decision,
          verifiedAt: dto.decision === 'APPROVED' ? now : null,
          rejectionReason: dto.decision === 'REJECTED' ? normalizedComment : null,
        },
      });

      const latestVerification = await tx.orgVerification.findFirst({
        where: { organizationId },
        orderBy: { submittedAt: 'desc' },
        select: { id: true },
      });

      if (latestVerification) {
        await tx.orgVerification.update({
          where: { id: latestVerification.id },
          data: {
            status: dto.decision,
            decidedByAdminId: ctx.adminUserId,
            comment: normalizedComment,
            decidedAt: now,
          },
        });
      }

      await this.auditService.log(
        {
          actorUserId: ctx.adminUserId,
          actorRole: 'PLATFORM_ADMIN',
          organizationId,
          action: auditAction,
          entityType: 'Organization',
          entityId: organizationId,
          severity: dto.decision === 'SUSPENDED' ? 'WARNING' : 'INFO',
          ipAddress: ctx.ipAddress,
          correlationId: ctx.correlationId,
          metadata: {
            previousStatus: existing.verificationStatus,
            decision: dto.decision,
            reason: dto.decision === 'REJECTED' ? normalizedComment : null,
            comment: normalizedComment,
          },
        },
        tx,
      );

      return tx.organization.findFirst({
        where: { id: organizationId, deletedAt: null },
        include: ADMIN_ORGANIZATION_INCLUDE,
      });
    });

    if (!updatedOrg) {
      throw new NotFoundException('Organization not found');
    }

    const [[item], counts] = await Promise.all([
      this.buildAdminOrganizationItems([updatedOrg]),
      this.getOrganizationStatusCounts(),
    ]);

    if (!item) {
      throw new NotFoundException('Organization not found');
    }

    return {
      ...item,
      counts,
    };
  }

  private formatQuestionCode(orderIndex: number): string {
    return `Q-${String(orderIndex).padStart(3, '0')}`;
  }

  private mapDiagnosticQuestionItem(
    q: AdminDiagnosticQuestionWithRelations,
  ): AdminDiagnosticQuestionItem {
    const phase: AdminDiagnosticQuestionPhase = q.category === 'CORE' ? 'CORE' : 'CLARIFYING';
    const track = q.primarySkill?.category ?? DEFAULT_TRACK_LABEL;

    return {
      id: q.id,
      diagnosticId: q.diagnosticId,
      code: this.formatQuestionCode(q.orderIndex),
      orderIndex: q.orderIndex,
      order: q.orderIndex,
      category: q.category,
      phase,
      type: q.type,
      prompt: q.prompt,
      caseContext: q.caseContext ?? null,
      scaleMin: q.scaleMin ?? null,
      scaleMax: q.scaleMax ?? null,
      scaleMinLabel: q.scaleMinLabel ?? null,
      scaleMaxLabel: q.scaleMaxLabel ?? null,
      primarySkillId: q.primarySkillId ?? null,
      primarySkill: q.primarySkill
        ? {
            id: q.primarySkill.id,
            code: q.primarySkill.code,
            name: q.primarySkill.name,
            kind: q.primarySkill.kind,
            category: q.primarySkill.category,
          }
        : null,
      track,
      domain: track,
      skillDomain: track,
      skillCode: q.primarySkill?.code ?? null,
      isPublished: q.isPublished,
      isActive: q.isPublished,
      options: (q.options ?? []).map((opt) => ({
        id: opt.id,
        orderIndex: opt.orderIndex,
        label: opt.label,
        description: opt.description ?? null,
        weights: (opt.weights ?? []).map((w) => ({
          id: w.id,
          skillId: w.skillId,
          skillCode: w.skill?.code ?? null,
          skillName: w.skill?.name ?? null,
          weight: Number(w.weight),
        })),
      })),
      createdAt: q.createdAt.toISOString(),
      updatedAt: q.updatedAt.toISOString(),
    };
  }

  private async getDiagnosticQuestionCounts(
    diagnosticId?: string,
  ): Promise<AdminDiagnosticQuestionsCounts> {
    const scopeWhere: Prisma.DiagnosticQuestionWhereInput = diagnosticId ? { diagnosticId } : {};

    const [all, core, clarifying, active] = await Promise.all([
      this.prisma.diagnosticQuestion.count({ where: scopeWhere }),
      this.prisma.diagnosticQuestion.count({ where: { ...scopeWhere, category: 'CORE' } }),
      this.prisma.diagnosticQuestion.count({
        where: { ...scopeWhere, category: { in: [...CLARIFYING_CATEGORIES] } },
      }),
      this.prisma.diagnosticQuestion.count({ where: { ...scopeWhere, isPublished: true } }),
    ]);

    return { all, core, clarifying, active };
  }

  private async loadSkillLookup(): Promise<SkillLookupIndex> {
    const rows = await this.prisma.skill.findMany({
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        code: true,
        name: true,
        kind: true,
        category: true,
      },
    });

    const byId = new Map<string, AdminDiagnosticQuestionSkill>();
    const byCode = new Map<string, AdminDiagnosticQuestionSkill>();
    const byCategory = new Map<string, AdminDiagnosticQuestionSkill>();
    const byName = new Map<string, AdminDiagnosticQuestionSkill>();

    for (const skill of rows) {
      byId.set(skill.id, skill);
      byCode.set(skill.code.toUpperCase(), skill);
      const catKey = skill.category.toLowerCase();
      if (!byCategory.has(catKey)) {
        byCategory.set(catKey, skill);
      }
      const nameKey = skill.name.toLowerCase();
      if (!byName.has(nameKey)) {
        byName.set(nameKey, skill);
      }
    }

    return { byId, byCode, byCategory, byName, all: rows };
  }

  private async resolveTargetDiagnosticId(requestedId?: string): Promise<string> {
    if (requestedId) {
      const found = await this.prisma.diagnostic.findUnique({
        where: { id: requestedId },
        select: { id: true },
      });
      if (!found) {
        throw new NotFoundException('Diagnostic not found');
      }
      return found.id;
    }

    const active = await this.prisma.diagnostic.findFirst({
      where: { isActive: true },
      select: { id: true },
    });
    if (active) {
      return active.id;
    }

    const anyDiagnostic = await this.prisma.diagnostic.findFirst({
      select: { id: true },
    });
    if (!anyDiagnostic) {
      throw new NotFoundException('Active diagnostic not found');
    }
    return anyDiagnostic.id;
  }

  private resolveCategoryFromInput(
    category: DiagnosticQuestionCategory | undefined,
    phase: AdminDiagnosticQuestionPhase | undefined,
    fallbackCategory: DiagnosticQuestionCategory = 'CORE',
  ): DiagnosticQuestionCategory {
    if (category) {
      return category;
    }
    if (phase === 'CORE') {
      return 'CORE';
    }
    if (phase === 'CLARIFYING') {
      return fallbackCategory !== 'CORE' ? fallbackCategory : 'SPECIALTY_DEEP';
    }
    return fallbackCategory;
  }

  private resolvePrimarySkillIdFromInput(
    input: {
      primarySkillId?: string | null;
      skillCode?: string | null;
      track?: string | null;
      domain?: string | null;
    },
    lookup: SkillLookupIndex,
  ): string | null | undefined {
    const hasExplicitSkillField =
      input.primarySkillId !== undefined ||
      input.skillCode !== undefined ||
      input.track !== undefined ||
      input.domain !== undefined;

    if (!hasExplicitSkillField) {
      return undefined;
    }

    if (input.primarySkillId !== undefined) {
      if (input.primarySkillId === null) {
        return null;
      }
      if (!lookup.byId.has(input.primarySkillId)) {
        throw new BadRequestException(`Компетенция '${input.primarySkillId}' не найдена`);
      }
      return input.primarySkillId;
    }

    if (input.skillCode !== undefined) {
      if (input.skillCode === null) {
        return null;
      }
      const skill = lookup.byCode.get(input.skillCode.trim().toUpperCase());
      if (!skill) {
        throw new BadRequestException(`Компетенция с кодом '${input.skillCode}' не найдена`);
      }
      return skill.id;
    }

    const trackValue = input.track !== undefined ? input.track : input.domain;
    if (trackValue === null || trackValue === undefined) {
      return null;
    }
    const normalizedTrack = trackValue.trim();
    if (normalizedTrack.toLowerCase() === DEFAULT_TRACK_LABEL.toLowerCase()) {
      return null;
    }
    const matched =
      lookup.byCategory.get(normalizedTrack.toLowerCase()) ??
      lookup.byCode.get(normalizedTrack.toUpperCase()) ??
      lookup.byName.get(normalizedTrack.toLowerCase());
    return matched ? matched.id : null;
  }

  private buildNormalizedOptionCreates(
    options: CreateDiagnosticQuestionDto['options'],
    lookup: SkillLookupIndex,
  ): Array<{
    id?: string;
    orderIndex: number;
    label: string;
    description: string | null;
    weights: Array<{ skillId: string; weight: number }>;
  }> {
    if (!options || options.length === 0) {
      return [];
    }

    return options.map((opt) => {
      const weightsBySkillId = new Map<string, number>();
      for (const w of opt.weights ?? []) {
        let resolvedSkillId: string | undefined;
        if (w.skillId) {
          if (!lookup.byId.has(w.skillId)) {
            throw new BadRequestException(
              `Компетенция '${w.skillId}' в весах ответа '${opt.label}' не найдена`,
            );
          }
          resolvedSkillId = w.skillId;
        } else if (w.skillCode) {
          const skill = lookup.byCode.get(w.skillCode.trim().toUpperCase());
          if (!skill) {
            throw new BadRequestException(
              `Компетенция с кодом '${w.skillCode}' в весах ответа '${opt.label}' не найдена`,
            );
          }
          resolvedSkillId = skill.id;
        }

        if (resolvedSkillId) {
          weightsBySkillId.set(resolvedSkillId, w.weight);
        }
      }

      return {
        ...(opt.id ? { id: opt.id } : {}),
        orderIndex: opt.orderIndex,
        label: opt.label,
        description: opt.description ?? null,
        weights: [...weightsBySkillId.entries()].map(([skillId, weight]) => ({
          skillId,
          weight,
        })),
      };
    });
  }

  private async syncQuestionOptionsInTx(
    tx: Prisma.TransactionClient,
    questionId: string,
    normalizedOptions: Array<{
      id?: string;
      orderIndex: number;
      label: string;
      description: string | null;
      weights: Array<{ skillId: string; weight: number }>;
    }>,
  ): Promise<void> {
    const existingOptions = await tx.diagnosticOption.findMany({
      where: { questionId },
      select: { id: true, orderIndex: true },
    });

    const existingById = new Map(existingOptions.map((o) => [o.id, o]));
    const existingByOrder = new Map(existingOptions.map((o) => [o.orderIndex, o]));
    const hasExplicitIds = normalizedOptions.some((o) => Boolean(o.id));
    const claimedIds = new Set<string>();

    const plan = normalizedOptions.map((opt) => {
      let matchedId: string | undefined;
      if (opt.id && existingById.has(opt.id) && !claimedIds.has(opt.id)) {
        matchedId = opt.id;
      } else if (!hasExplicitIds) {
        const byOrder = existingByOrder.get(opt.orderIndex);
        if (byOrder && !claimedIds.has(byOrder.id)) {
          matchedId = byOrder.id;
        }
      }
      if (matchedId) {
        claimedIds.add(matchedId);
      }
      return { opt, matchedId };
    });

    const idsToDelete = existingOptions.filter((o) => !claimedIds.has(o.id)).map((o) => o.id);

    if (idsToDelete.length > 0) {
      await tx.diagnosticOption.deleteMany({
        where: { questionId, id: { in: idsToDelete } },
      });
    }

    // Temporarily offset orderIndex on kept options whose orderIndex changes to avoid unique constraint collisions
    const maxExistingOrder = existingOptions.reduce(
      (max, item) => Math.max(max, item.orderIndex),
      0,
    );
    const maxIncomingOrder = normalizedOptions.reduce(
      (max, item) => Math.max(max, item.orderIndex),
      0,
    );
    let tempOrderCursor = Math.max(maxExistingOrder, maxIncomingOrder) + 1000;

    for (const { opt, matchedId } of plan) {
      if (!matchedId) continue;
      const prev = existingById.get(matchedId);
      if (prev && prev.orderIndex !== opt.orderIndex) {
        await tx.diagnosticOption.update({
          where: { id: matchedId },
          data: { orderIndex: tempOrderCursor++ },
        });
      }
    }

    for (const { opt, matchedId } of plan) {
      if (matchedId) {
        await tx.diagnosticOption.update({
          where: { id: matchedId },
          data: {
            orderIndex: opt.orderIndex,
            label: opt.label,
            description: opt.description,
          },
        });
        await tx.diagnosticWeightMatrix.deleteMany({ where: { optionId: matchedId } });
        for (const w of opt.weights) {
          await tx.diagnosticWeightMatrix.create({
            data: {
              optionId: matchedId,
              skillId: w.skillId,
              weight: w.weight,
            },
          });
        }
      } else {
        await tx.diagnosticOption.create({
          data: {
            questionId,
            orderIndex: opt.orderIndex,
            label: opt.label,
            description: opt.description,
            ...(opt.weights.length > 0
              ? {
                  weights: {
                    create: opt.weights.map((w) => ({
                      skillId: w.skillId,
                      weight: w.weight,
                    })),
                  },
                }
              : {}),
          },
        });
      }
    }
  }

  private toPrismaOptionsCreate(
    normalizedOptions: Array<{
      orderIndex: number;
      label: string;
      description: string | null;
      weights: Array<{ skillId: string; weight: number }>;
    }>,
  ) {
    if (normalizedOptions.length === 0) {
      return undefined;
    }

    return {
      create: normalizedOptions.map((opt) => ({
        orderIndex: opt.orderIndex,
        label: opt.label,
        description: opt.description,
        ...(opt.weights.length > 0
          ? {
              weights: {
                create: opt.weights.map((w) => ({
                  skillId: w.skillId,
                  weight: w.weight,
                })),
              },
            }
          : {}),
      })),
    };
  }

  async listDiagnosticQuestions(
    query: ListDiagnosticQuestionsQueryDto,
  ): Promise<AdminDiagnosticQuestionsListResponse> {
    const {
      page,
      limit: pageSize,
      skip,
      take,
    } = parsePagination(
      {
        page: query.page,
        limit: query.pageSize ?? query.limit,
      },
      200,
      500,
    );

    const categoryFilter: Prisma.DiagnosticQuestionWhereInput = query.category
      ? { category: query.category }
      : query.phase === 'CORE'
        ? { category: 'CORE' }
        : query.phase === 'CLARIFYING'
          ? { category: { in: [...CLARIFYING_CATEGORIES] } }
          : {};

    const activeFlag = query.isPublished ?? query.isActive;
    const activeFilter: Prisma.DiagnosticQuestionWhereInput =
      activeFlag !== undefined ? { isPublished: activeFlag === 'true' } : {};

    const trackQuery = query.track ?? query.domain;
    const trackFilter: Prisma.DiagnosticQuestionWhereInput = trackQuery
      ? trackQuery.toLowerCase() === DEFAULT_TRACK_LABEL.toLowerCase()
        ? { primarySkillId: null }
        : {
            primarySkill: {
              OR: [
                { category: { equals: trackQuery, mode: 'insensitive' } },
                { code: { equals: trackQuery, mode: 'insensitive' } },
                { name: { equals: trackQuery, mode: 'insensitive' } },
              ],
            },
          }
      : {};

    let searchFilter: Prisma.DiagnosticQuestionWhereInput = {};
    if (query.search) {
      const codeMatch = /^q-?(\d+)$/i.exec(query.search) ?? /^(\d+)$/.exec(query.search);
      const parsedOrder = codeMatch ? Number.parseInt(codeMatch[1] ?? '', 10) : Number.NaN;
      const searchClauses: Prisma.DiagnosticQuestionWhereInput[] = [
        { prompt: { contains: query.search, mode: 'insensitive' } },
        { caseContext: { contains: query.search, mode: 'insensitive' } },
        { primarySkill: { name: { contains: query.search, mode: 'insensitive' } } },
        { primarySkill: { category: { contains: query.search, mode: 'insensitive' } } },
        { primarySkill: { code: { contains: query.search, mode: 'insensitive' } } },
      ];
      if (Number.isInteger(parsedOrder) && parsedOrder >= 0) {
        searchClauses.push({ orderIndex: parsedOrder });
      }
      searchFilter = { OR: searchClauses };
    }

    const where: Prisma.DiagnosticQuestionWhereInput = {
      ...(query.diagnosticId ? { diagnosticId: query.diagnosticId } : {}),
      ...categoryFilter,
      ...activeFilter,
      ...trackFilter,
      ...searchFilter,
    };

    const scopeWhere: Prisma.DiagnosticQuestionWhereInput = query.diagnosticId
      ? { diagnosticId: query.diagnosticId }
      : {};

    const [rows, total, counts, trackRows, skillLookup, activeDiagnostic, fallbackDiagnostic] =
      await Promise.all([
        this.prisma.diagnosticQuestion.findMany({
          where,
          orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
          skip,
          take,
          include: ADMIN_DIAGNOSTIC_QUESTION_INCLUDE,
        }),
        this.prisma.diagnosticQuestion.count({ where }),
        this.getDiagnosticQuestionCounts(query.diagnosticId),
        this.prisma.diagnosticQuestion.findMany({
          where: scopeWhere,
          select: {
            primarySkillId: true,
            primarySkill: {
              select: {
                category: true,
              },
            },
          },
        }),
        this.loadSkillLookup(),
        this.prisma.diagnostic.findFirst({
          where: { isActive: true },
          select: { id: true },
        }),
        this.prisma.diagnostic.findFirst({
          select: { id: true },
        }),
      ]);

    const trackSet = new Set<string>();
    for (const row of trackRows) {
      if (row.primarySkill?.category) {
        trackSet.add(row.primarySkill.category);
      } else if (row.primarySkillId === null) {
        trackSet.add(DEFAULT_TRACK_LABEL);
      }
    }
    const tracks = [...trackSet].sort((a, b) => a.localeCompare(b, 'ru'));

    const meta = buildPaginationMeta(total, page, pageSize);

    return {
      items: rows.map((row) => this.mapDiagnosticQuestionItem(row)),
      total,
      totalItems: total,
      page: meta.page,
      pageSize: meta.limit,
      totalPages: meta.totalPages,
      hasNextPage: meta.hasNext,
      counts,
      tracks,
      domains: tracks,
      skills: skillLookup.all,
      defaultDiagnosticId:
        query.diagnosticId ?? activeDiagnostic?.id ?? fallbackDiagnostic?.id ?? null,
    };
  }

  async createDiagnosticQuestion(
    dto: CreateDiagnosticQuestionDto,
    ctx: AdminActorContext,
  ): Promise<AdminDiagnosticQuestionMutationResponse> {
    const [diagnosticId, skillLookup] = await Promise.all([
      this.resolveTargetDiagnosticId(dto.diagnosticId),
      this.loadSkillLookup(),
    ]);

    const requestedOrderIndex = dto.orderIndex ?? dto.order;
    let orderIndex = requestedOrderIndex;

    if (orderIndex !== undefined) {
      const existingAtOrder = await this.prisma.diagnosticQuestion.findFirst({
        where: { diagnosticId, orderIndex },
        select: { id: true },
      });
      if (existingAtOrder) {
        throw new BadRequestException(
          `Вопрос с порядковым номером ${orderIndex} уже существует в данной диагностике`,
        );
      }
    } else {
      const existingQuestions = await this.prisma.diagnosticQuestion.findMany({
        where: { diagnosticId },
        select: { orderIndex: true },
      });
      const maxOrder = existingQuestions.reduce(
        (max, item) => (item.orderIndex > max ? item.orderIndex : max),
        0,
      );
      orderIndex = maxOrder + 1;
    }

    const category = this.resolveCategoryFromInput(dto.category, dto.phase, 'CORE');
    const isPublished = dto.isPublished ?? dto.isActive ?? true;
    const primarySkillId = this.resolvePrimarySkillIdFromInput(dto, skillLookup) ?? null;
    const normalizedOptions = this.buildNormalizedOptionCreates(dto.options, skillLookup);
    const optionsCreate = this.toPrismaOptionsCreate(normalizedOptions);

    const created = await this.prisma.diagnosticQuestion.create({
      data: {
        diagnosticId,
        orderIndex,
        category,
        type: dto.type,
        prompt: dto.prompt,
        caseContext: dto.caseContext ?? null,
        scaleMin: dto.scaleMin ?? null,
        scaleMax: dto.scaleMax ?? null,
        scaleMinLabel: dto.scaleMinLabel ?? null,
        scaleMaxLabel: dto.scaleMaxLabel ?? null,
        primarySkillId,
        isPublished,
        ...(optionsCreate ? { options: optionsCreate } : {}),
      },
      include: ADMIN_DIAGNOSTIC_QUESTION_INCLUDE,
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_DIAGNOSTIC_QUESTION_CREATE',
      entityType: 'DiagnosticQuestion',
      entityId: created.id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: {
        diagnosticId,
        orderIndex,
        category,
        type: dto.type,
        isPublished,
      },
    });

    const counts = await this.getDiagnosticQuestionCounts(diagnosticId);

    return {
      ...this.mapDiagnosticQuestionItem(created),
      counts,
    };
  }

  async updateDiagnosticQuestion(
    id: string,
    dto: UpdateDiagnosticQuestionDto,
    ctx: AdminActorContext,
  ): Promise<AdminDiagnosticQuestionMutationResponse> {
    const existing = await this.prisma.diagnosticQuestion.findUnique({
      where: { id },
      select: { id: true, diagnosticId: true, orderIndex: true, category: true },
    });
    if (!existing) {
      throw new NotFoundException('Diagnostic question not found');
    }

    const nextOrderIndex = dto.orderIndex ?? dto.order;
    if (nextOrderIndex !== undefined && nextOrderIndex !== existing.orderIndex) {
      const collision = await this.prisma.diagnosticQuestion.findFirst({
        where: {
          diagnosticId: existing.diagnosticId,
          orderIndex: nextOrderIndex,
          id: { not: id },
        },
        select: { id: true },
      });
      if (collision) {
        throw new BadRequestException(
          `Вопрос с порядковым номером ${nextOrderIndex} уже существует в данной диагностике`,
        );
      }
    }

    const skillLookup = await this.loadSkillLookup();
    const resolvedCategory =
      dto.category !== undefined || dto.phase !== undefined
        ? this.resolveCategoryFromInput(dto.category, dto.phase, existing.category)
        : undefined;
    const resolvedIsPublished = dto.isPublished ?? dto.isActive;
    const resolvedPrimarySkillId = this.resolvePrimarySkillIdFromInput(dto, skillLookup);
    const normalizedOptions =
      dto.options !== undefined
        ? this.buildNormalizedOptionCreates(dto.options, skillLookup)
        : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (normalizedOptions !== undefined) {
        await this.syncQuestionOptionsInTx(tx, id, normalizedOptions);
      }

      return tx.diagnosticQuestion.update({
        where: { id },
        data: {
          ...(nextOrderIndex !== undefined ? { orderIndex: nextOrderIndex } : {}),
          ...(resolvedCategory !== undefined ? { category: resolvedCategory } : {}),
          ...(dto.type !== undefined ? { type: dto.type } : {}),
          ...(dto.prompt !== undefined ? { prompt: dto.prompt } : {}),
          ...(dto.caseContext !== undefined ? { caseContext: dto.caseContext } : {}),
          ...(dto.scaleMin !== undefined ? { scaleMin: dto.scaleMin } : {}),
          ...(dto.scaleMax !== undefined ? { scaleMax: dto.scaleMax } : {}),
          ...(dto.scaleMinLabel !== undefined ? { scaleMinLabel: dto.scaleMinLabel } : {}),
          ...(dto.scaleMaxLabel !== undefined ? { scaleMaxLabel: dto.scaleMaxLabel } : {}),
          ...(resolvedPrimarySkillId !== undefined
            ? { primarySkillId: resolvedPrimarySkillId }
            : {}),
          ...(resolvedIsPublished !== undefined ? { isPublished: resolvedIsPublished } : {}),
        },
        include: ADMIN_DIAGNOSTIC_QUESTION_INCLUDE,
      });
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_DIAGNOSTIC_QUESTION_UPDATE',
      entityType: 'DiagnosticQuestion',
      entityId: id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: {
        orderIndex: updated.orderIndex,
        category: updated.category,
        type: updated.type,
        isPublished: updated.isPublished,
      },
    });

    const counts = await this.getDiagnosticQuestionCounts(existing.diagnosticId);

    return {
      ...this.mapDiagnosticQuestionItem(updated),
      counts,
    };
  }

  async deleteDiagnosticQuestion(
    id: string,
    ctx: AdminActorContext,
  ): Promise<AdminDiagnosticQuestionDeleteResponse> {
    const existing = await this.prisma.diagnosticQuestion.findUnique({
      where: { id },
      select: { id: true, diagnosticId: true, orderIndex: true },
    });
    if (!existing) {
      throw new NotFoundException('Diagnostic question not found');
    }

    const answersCount = await this.prisma.diagnosticAnswer.count({
      where: { questionId: id },
    });
    if (answersCount > 0) {
      throw new ConflictException(
        'Нельзя удалить вопрос, на который уже есть ответы учащихся. Отключите его публикацию.',
      );
    }

    await this.prisma.diagnosticQuestion.delete({ where: { id } });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_DIAGNOSTIC_QUESTION_DELETE',
      entityType: 'DiagnosticQuestion',
      entityId: id,
      severity: 'WARNING',
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: {
        diagnosticId: existing.diagnosticId,
        orderIndex: existing.orderIndex,
      },
    });

    const counts = await this.getDiagnosticQuestionCounts(existing.diagnosticId);

    return { deleted: true, id, counts };
  }

  async importDiagnosticQuestions(
    dto: ImportDiagnosticQuestionsDto,
    ctx: AdminActorContext,
  ): Promise<AdminDiagnosticQuestionsImportResponse> {
    const [diagnosticId, skillLookup] = await Promise.all([
      this.resolveTargetDiagnosticId(dto.diagnosticId),
      this.loadSkillLookup(),
    ]);

    // Pre-validate every skill reference and option structure before opening the transaction
    // so both PostgreSQL and InMemoryPrismaService remain strictly atomic on invalid payloads.
    const preparedItems = dto.questions.map((q) => ({
      raw: q,
      requestedOrderIndex: q.orderIndex ?? q.order,
      primarySkillId: this.resolvePrimarySkillIdFromInput(q, skillLookup),
      normalizedOptions:
        q.options !== undefined
          ? this.buildNormalizedOptionCreates(q.options, skillLookup)
          : undefined,
    }));

    const { importedCount, updatedCount, items } = await this.prisma.$transaction(async (tx) => {
      const existingRows = await tx.diagnosticQuestion.findMany({
        where: { diagnosticId },
        select: { id: true, orderIndex: true, category: true },
      });

      const existingById = new Map<
        string,
        { id: string; orderIndex: number; category: DiagnosticQuestionCategory }
      >();
      const existingByOrder = new Map<
        number,
        { id: string; orderIndex: number; category: DiagnosticQuestionCategory }
      >();
      let maxOrderIndex = 0;

      for (const row of existingRows) {
        existingById.set(row.id, row);
        existingByOrder.set(row.orderIndex, row);
        if (row.orderIndex > maxOrderIndex) {
          maxOrderIndex = row.orderIndex;
        }
      }

      let createdTotal = 0;
      let updatedTotal = 0;
      const processed: AdminDiagnosticQuestionItem[] = [];

      for (const entry of preparedItems) {
        const { raw, requestedOrderIndex, primarySkillId, normalizedOptions } = entry;
        const matchById = raw.id ? existingById.get(raw.id) : undefined;
        const matchByOrder =
          requestedOrderIndex !== undefined ? existingByOrder.get(requestedOrderIndex) : undefined;
        const target = matchById ?? matchByOrder;

        if (target) {
          const nextOrderIndex = requestedOrderIndex ?? target.orderIndex;
          if (nextOrderIndex !== target.orderIndex) {
            const conflicting = existingByOrder.get(nextOrderIndex);
            if (conflicting && conflicting.id !== target.id) {
              throw new BadRequestException(
                `Конфликт порядкового номера ${nextOrderIndex} при импорте вопросов`,
              );
            }
          }

          const category = this.resolveCategoryFromInput(raw.category, raw.phase, target.category);
          const isPublished = raw.isPublished ?? raw.isActive;

          if (normalizedOptions !== undefined) {
            await this.syncQuestionOptionsInTx(tx, target.id, normalizedOptions);
          }

          const updated = await tx.diagnosticQuestion.update({
            where: { id: target.id },
            data: {
              orderIndex: nextOrderIndex,
              category,
              type: raw.type,
              prompt: raw.prompt,
              ...(raw.caseContext !== undefined ? { caseContext: raw.caseContext } : {}),
              ...(raw.scaleMin !== undefined ? { scaleMin: raw.scaleMin } : {}),
              ...(raw.scaleMax !== undefined ? { scaleMax: raw.scaleMax } : {}),
              ...(raw.scaleMinLabel !== undefined ? { scaleMinLabel: raw.scaleMinLabel } : {}),
              ...(raw.scaleMaxLabel !== undefined ? { scaleMaxLabel: raw.scaleMaxLabel } : {}),
              ...(primarySkillId !== undefined ? { primarySkillId } : {}),
              ...(isPublished !== undefined ? { isPublished } : {}),
            },
            include: ADMIN_DIAGNOSTIC_QUESTION_INCLUDE,
          });

          if (nextOrderIndex !== target.orderIndex) {
            existingByOrder.delete(target.orderIndex);
          }
          const refreshedMeta = {
            id: updated.id,
            orderIndex: updated.orderIndex,
            category: updated.category,
          };
          existingById.set(updated.id, refreshedMeta);
          existingByOrder.set(updated.orderIndex, refreshedMeta);
          if (updated.orderIndex > maxOrderIndex) {
            maxOrderIndex = updated.orderIndex;
          }

          updatedTotal += 1;
          processed.push(this.mapDiagnosticQuestionItem(updated));
        } else {
          const assignedOrderIndex = requestedOrderIndex ?? ++maxOrderIndex;
          if (assignedOrderIndex > maxOrderIndex) {
            maxOrderIndex = assignedOrderIndex;
          }
          const category = this.resolveCategoryFromInput(raw.category, raw.phase, 'CORE');
          const isPublished = raw.isPublished ?? raw.isActive ?? true;
          const optionsCreate =
            normalizedOptions !== undefined
              ? this.toPrismaOptionsCreate(normalizedOptions)
              : undefined;

          const created = await tx.diagnosticQuestion.create({
            data: {
              diagnosticId,
              orderIndex: assignedOrderIndex,
              category,
              type: raw.type,
              prompt: raw.prompt,
              caseContext: raw.caseContext ?? null,
              scaleMin: raw.scaleMin ?? null,
              scaleMax: raw.scaleMax ?? null,
              scaleMinLabel: raw.scaleMinLabel ?? null,
              scaleMaxLabel: raw.scaleMaxLabel ?? null,
              primarySkillId: primarySkillId ?? null,
              isPublished,
              ...(optionsCreate ? { options: optionsCreate } : {}),
            },
            include: ADMIN_DIAGNOSTIC_QUESTION_INCLUDE,
          });

          const createdMeta = {
            id: created.id,
            orderIndex: created.orderIndex,
            category: created.category,
          };
          existingById.set(created.id, createdMeta);
          existingByOrder.set(created.orderIndex, createdMeta);

          createdTotal += 1;
          processed.push(this.mapDiagnosticQuestionItem(created));
        }
      }

      return {
        importedCount: createdTotal,
        updatedCount: updatedTotal,
        items: processed,
      };
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_DIAGNOSTIC_QUESTIONS_IMPORT',
      entityType: 'Diagnostic',
      entityId: diagnosticId,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: {
        importedCount,
        updatedCount,
        totalProcessed: items.length,
      },
    });

    const counts = await this.getDiagnosticQuestionCounts(diagnosticId);

    return {
      importedCount,
      updatedCount,
      questionIds: items.map((item) => item.id),
      items,
      counts,
    };
  }

  private mapLegalDocumentItem(
    doc: {
      id: string;
      type: LegalDocType;
      version: string;
      title: string;
      contentMarkdown: string;
      isCurrent: boolean;
      effectiveFrom: Date;
      createdAt: Date;
    },
    signaturesCount: number,
  ): AdminLegalDocumentItem {
    const createdIso = doc.createdAt.toISOString();
    return {
      id: doc.id,
      type: doc.type,
      version: doc.version,
      title: sanitizeLegalTitle(doc.title, doc.type),
      friendlyTypeLabel: LEGAL_DOC_FRIENDLY_LABELS[doc.type],
      contentMarkdown: sanitizeLegalMarkdown(doc.contentMarkdown, doc.type),
      isCurrent: doc.isCurrent,
      effectiveFrom: doc.effectiveFrom.toISOString(),
      publishedAt: createdIso,
      signaturesCount,
      createdAt: createdIso,
      updatedAt: createdIso,
    };
  }

  async listLegalDocuments(): Promise<AdminLegalDocumentItem[]> {
    const rows: AdminLegalDocumentWithCount[] = await this.prisma.legalDocument.findMany({
      orderBy: [{ isCurrent: 'desc' }, { effectiveFrom: 'desc' }, { createdAt: 'desc' }],
      include: ADMIN_LEGAL_DOCUMENT_INCLUDE,
    });

    return rows.map((row) => this.mapLegalDocumentItem(row, row._count?.consents ?? 0));
  }

  async listLegalVersions(): Promise<AdminLegalDocumentsListResponse> {
    const items = await this.listLegalDocuments();
    const activeCount = items.filter((item) => item.isCurrent).length;

    return {
      items,
      total: items.length,
      activeCount,
      archivedCount: items.length - activeCount,
    };
  }

  async createLegalDocument(
    dto: CreateLegalDocumentDto,
    ctx: AdminActorContext,
  ): Promise<AdminLegalDocumentItem> {
    const version = dto.version.trim();
    const sanitizedTitle = sanitizeLegalTitle(dto.title, dto.type);
    const sanitizedContent = sanitizeLegalMarkdown(dto.contentMarkdown, dto.type);
    const effectiveFrom = dto.effectiveFrom ?? new Date();
    const isCurrent = dto.isCurrent;

    let created: {
      id: string;
      type: LegalDocType;
      version: string;
      title: string;
      contentMarkdown: string;
      isCurrent: boolean;
      effectiveFrom: Date;
      createdAt: Date;
    };

    try {
      created = await this.prisma.$transaction(async (tx) => {
        const duplicate = await tx.legalDocument.findFirst({
          where: { type: dto.type, version },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictException(
            `Версия ${version} для документа «${LEGAL_DOC_FRIENDLY_LABELS[dto.type]}» уже существует`,
          );
        }

        if (isCurrent) {
          await tx.legalDocument.updateMany({
            where: { type: dto.type, isCurrent: true },
            data: { isCurrent: false },
          });
        }

        return tx.legalDocument.create({
          data: {
            type: dto.type,
            version,
            title: sanitizedTitle,
            contentMarkdown: sanitizedContent,
            effectiveFrom,
            isCurrent,
            publishedByAdminId: ctx.adminUserId,
          },
        });
      });
    } catch (error) {
      if (isPrismaUniqueViolation(error)) {
        throw new ConflictException(
          `Версия ${version} для документа «${LEGAL_DOC_FRIENDLY_LABELS[dto.type]}» уже существует`,
        );
      }
      throw error;
    }

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_LEGAL_DOCUMENT_PUBLISH',
      entityType: 'LegalDocument',
      entityId: created.id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: {
        type: created.type,
        version: created.version,
        isCurrent: created.isCurrent,
        effectiveFrom: created.effectiveFrom.toISOString(),
      },
    });

    return this.mapLegalDocumentItem(created, 0);
  }

  async updateLegalDocument(
    id: string,
    dto: UpdateLegalDocumentDto,
    ctx: AdminActorContext,
  ): Promise<AdminLegalDocumentItem> {
    const existing = await this.prisma.legalDocument.findUnique({
      where: { id },
      select: { id: true, type: true },
    });
    if (!existing) {
      throw new NotFoundException('Legal document not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isCurrent) {
        await tx.legalDocument.updateMany({
          where: { type: existing.type, isCurrent: true, id: { not: id } },
          data: { isCurrent: false },
        });
      }

      return tx.legalDocument.update({
        where: { id },
        data: {
          ...(dto.title !== undefined
            ? { title: sanitizeLegalTitle(dto.title, existing.type) }
            : {}),
          ...(dto.contentMarkdown !== undefined
            ? { contentMarkdown: sanitizeLegalMarkdown(dto.contentMarkdown, existing.type) }
            : {}),
          ...(dto.effectiveFrom !== undefined ? { effectiveFrom: dto.effectiveFrom } : {}),
          ...(dto.isCurrent !== undefined ? { isCurrent: dto.isCurrent } : {}),
        },
        include: ADMIN_LEGAL_DOCUMENT_INCLUDE,
      });
    });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_LEGAL_DOCUMENT_UPDATE',
      entityType: 'LegalDocument',
      entityId: id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
    });

    return this.mapLegalDocumentItem(updated, updated._count?.consents ?? 0);
  }

  async deleteLegalDocument(id: string, ctx: AdminActorContext) {
    const existing = await this.prisma.legalDocument.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Legal document not found');
    }

    await this.prisma.legalDocument.delete({ where: { id } });

    await this.auditService.log({
      actorUserId: ctx.adminUserId,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ADMIN_LEGAL_DOCUMENT_DELETE',
      entityType: 'LegalDocument',
      entityId: id,
      severity: 'WARNING',
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
    });

    return { deleted: true, id };
  }

  async listAuditLogs(query: ListAuditLogsQueryDto): Promise<AdminAuditLogsListResponse> {
    const {
      page,
      limit: pageSize,
      skip,
      take,
    } = parsePagination(
      {
        page: query.page,
        limit: query.pageSize ?? query.limit,
      },
      25,
      200,
    );

    const now = new Date();
    let periodStart: Date | undefined;
    if (query.period === '24H') {
      periodStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    } else if (query.period === '7D') {
      periodStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (query.period === '30D') {
      periodStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const createdAtFilter: Prisma.DateTimeFilter = {};
    if (periodStart && query.from) {
      createdAtFilter.gte =
        periodStart.getTime() >= query.from.getTime() ? periodStart : query.from;
    } else if (periodStart) {
      createdAtFilter.gte = periodStart;
    } else if (query.from) {
      createdAtFilter.gte = query.from;
    }
    if (query.to) {
      createdAtFilter.lte = query.to;
    }

    const baseWhere: Prisma.AuditLogWhereInput = {
      ...(query.action ? { action: query.action } : {}),
      ...(query.severity ? { severity: query.severity } : {}),
      ...(query.actorUserId ? { actorUserId: query.actorUserId } : {}),
      ...(query.entityType ? { targetType: query.entityType } : {}),
      ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      ...(createdAtFilter.gte || createdAtFilter.lte ? { createdAt: createdAtFilter } : {}),
    };

    const selectedCategory =
      query.category && query.category !== 'ALL' ? query.category : undefined;
    const categoryWhere = selectedCategory ? buildAuditCategoryWhere(selectedCategory) : null;
    const searchWhere = query.search ? buildAuditSearchWhere(query.search) : null;

    const filteredClauses: Prisma.AuditLogWhereInput[] = [baseWhere];
    if (categoryWhere) {
      filteredClauses.push(categoryWhere);
    }
    if (searchWhere) {
      filteredClauses.push(searchWhere);
    }
    const filteredWhere: Prisma.AuditLogWhereInput =
      filteredClauses.length === 1 ? baseWhere : { AND: filteredClauses };

    const [rows, total, allCount, authCount, orgsCount, contentCount, docsCount, adminCount] =
      await Promise.all([
        this.prisma.auditLog.findMany({
          where: filteredWhere,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip,
          take,
          include: {
            actor: {
              select: {
                id: true,
                email: true,
                fullName: true,
                role: true,
              },
            },
          },
        }),
        this.prisma.auditLog.count({ where: filteredWhere }),
        this.prisma.auditLog.count({ where: baseWhere }),
        this.prisma.auditLog.count({
          where: { AND: [baseWhere, buildAuditCategoryWhere('AUTH')] },
        }),
        this.prisma.auditLog.count({
          where: { AND: [baseWhere, buildAuditCategoryWhere('ORGANIZATIONS')] },
        }),
        this.prisma.auditLog.count({
          where: { AND: [baseWhere, buildAuditCategoryWhere('CONTENT')] },
        }),
        this.prisma.auditLog.count({
          where: { AND: [baseWhere, buildAuditCategoryWhere('DOCUMENTS')] },
        }),
        this.prisma.auditLog.count({
          where: { AND: [baseWhere, buildAuditCategoryWhere('ADMIN')] },
        }),
      ]);

    const countsByCategory: AdminAuditLogCountsByCategory = {
      ALL: allCount,
      AUTH: authCount,
      ORGANIZATIONS: orgsCount,
      CONTENT: contentCount,
      DOCUMENTS: docsCount,
      ADMIN: adminCount,
    };

    const items: AdminAuditLogItem[] = rows.map((row) => {
      const category = classifyAuditCategory(row.action, row.targetType);
      const safeActorName = row.actor?.fullName ? sanitizeAuditString(row.actor.fullName) : '';
      const actorName = safeActorName && safeActorName !== '[REDACTED]' ? safeActorName : 'Система';
      const safeDetails = sanitizeAuditDetails(row.metadata);

      return {
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        action: row.action,
        actionLabel: translateAuditAction(row.action),
        category,
        categoryLabel: AUDIT_CATEGORY_LABELS[category],
        severity: row.severity,
        actorUserId: row.actorUserId ?? null,
        actorName,
        actorEmail: row.actor?.email ?? null,
        actorRole: row.actorRole ?? row.actor?.role ?? null,
        ipAddress: formatSafeAuditIp(row.ipHash),
        targetType: row.targetType ?? null,
        targetId: row.targetId ?? null,
        details: safeDetails,
        metadata: safeDetails,
      };
    });

    const { totalPages } = buildPaginationMeta(total, page, pageSize);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages,
      countsByCategory,
    };
  }

  async getSystemMetrics() {
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      usersByRole,
      pendingOrganizations,
      approvedOrganizations,
      publishedDiagnosticQuestions,
      activeSessions,
      auditEventsLast24h,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.groupBy({
        by: ['role'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.organization.count({
        where: { verificationStatus: 'PENDING', deletedAt: null },
      }),
      this.prisma.organization.count({
        where: { verificationStatus: 'APPROVED', deletedAt: null },
      }),
      this.prisma.diagnosticQuestion.count({ where: { isPublished: true } }),
      this.prisma.session.count({
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
      }),
      this.prisma.auditLog.count({
        where: { createdAt: { gte: last24h } },
      }),
    ]);

    return {
      users: {
        total: totalUsers,
        byRole: usersByRole.reduce<Record<string, number>>((acc, item) => {
          acc[item.role] = item._count._all;
          return acc;
        }, {}),
      },
      organizations: {
        pending: pendingOrganizations,
        approved: approvedOrganizations,
      },
      diagnostics: {
        publishedQuestions: publishedDiagnosticQuestions,
      },
      security: {
        activeSessions,
        auditEventsLast24h,
      },
      generatedAt: new Date().toISOString(),
    };
  }
}
