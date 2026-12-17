import {
  type AdminRepository,
  type AiAssistantRepository,
  ApiError,
  type AuthRepository,
  type CareerRepository,
  type CourseConstructorInput,
  type CourseEditorBundle,
  type DiagnosticsRepository,
  type EducationRepository,
  type NotificationsRepository,
  type OrgDashboardMetrics,
  type OrganizationRepository,
  type PaginatedResult,
  type PaginationParams,
  type ParentRepository,
  type PlatformDashboardMetrics,
  type Repositories,
  type SpecialtiesFilterParams,
  type SpecialtyAdmissionQuotaInput,
  type SpecialtyQuotaUpdateResult,
  type StudentRepository,
  type SubmitEnrollmentRequestInput,
  type TrialsFilterParams,
} from '@career-nav/api-contracts';
import type {
  AccessCode,
  Achievement,
  AdmissionCalculation,
  AiChatMessage,
  AiChatThread,
  AppNotification,
  Assignment,
  AssignmentSubmission,
  AuditLogEntry,
  CareerMarketOverview,
  CareerRoadmap,
  ChildLink,
  ChildVisibilityScope,
  Consent,
  Course,
  Diagnostic,
  DiagnosticAttempt,
  DiagnosticQuestion,
  DiagnosticResult,
  EnrollmentRequest,
  LegalDocument,
  Lesson,
  NotificationChannelPreferences,
  Organization,
  OrganizationVerificationStatus,
  OrgMember,
  OrgSubRole,
  ProfessionalTrial,
  Session,
  SkillProfile,
  Specialty,
  SpecialtyMatch,
  StudentGroup,
  StudentProfile,
  SubmissionMessage,
} from '@career-nav/shared-types';
import type {
  AdmissionCalculatorInput,
  AiPromptInput,
  AssignmentSubmissionInput,
  LoginInput,
  OnboardingInput,
  OperatorLoginInput,
  OrganizationRegisterInput,
  OrgReviewInput,
  ParentRegisterInput,
  ProfileUpdateInput,
  StudentRegisterInput,
} from '@career-nav/shared-validation';
import { secureStorage } from '@/storage/secureStorage';
import { apiClient, type BackendAuthResponse, normalizeSessionPayload } from './apiClient';

function toPaginationQuery(
  params: PaginationParams,
): Record<string, string | number | boolean | undefined> {
  return {
    page: params.page,
    limit: params.pageSize,
    pageSize: params.pageSize,
    search: params.search,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  };
}

function normalizePaginated<T>(
  data: unknown,
  meta: Record<string, unknown> | undefined,
  params: PaginationParams,
): PaginatedResult<T> {
  if (
    typeof data === 'object' &&
    data !== null &&
    'items' in data &&
    Array.isArray((data as PaginatedResult<T>).items)
  ) {
    return data as PaginatedResult<T>;
  }

  const items = Array.isArray(data) ? (data as T[]) : [];
  const totalItems = typeof meta?.total === 'number' ? meta.total : items.length;
  const page = typeof meta?.page === 'number' ? meta.page : params.page;
  const pageSize = typeof meta?.limit === 'number' ? meta.limit : params.pageSize;
  const totalPages =
    typeof meta?.totalPages === 'number'
      ? meta.totalPages
      : Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));

  return {
    items,
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
  };
}

async function getPaginated<T>(
  path: string,
  params: PaginationParams,
  extraQuery?: Record<string, string | number | boolean | undefined>,
): Promise<PaginatedResult<T>> {
  const envelope = await apiClient.requestEnvelope<unknown>({
    method: 'GET',
    path,
    query: {
      ...toPaginationQuery(params),
      ...(extraQuery ?? {}),
    },
  });
  return normalizePaginated<T>(envelope.data, envelope.meta, params);
}

let cachedOrgIdByUser: { userId: string; orgId: string } | null = null;

async function resolveCurrentOrganizationId(): Promise<string> {
  const session = await secureStorage.loadSession();
  if (session?.user.organizationId && session.user.organizationId !== 'current') {
    return session.user.organizationId;
  }
  const userId = session?.user.id ?? '';
  if (cachedOrgIdByUser && cachedOrgIdByUser.userId === userId) {
    return cachedOrgIdByUser.orgId;
  }
  try {
    const me = await apiClient.get<{
      organizationId?: string;
      orgMemberships?: Array<{ organizationId?: string }>;
    }>('/me');
    const resolved =
      me.organizationId ??
      me.orgMemberships?.find((m) => m.organizationId)?.organizationId;
    if (resolved) {
      cachedOrgIdByUser = { userId, orgId: resolved };
      return resolved;
    }
  } catch {
    // ignore and fallback
  }
  return session?.user.organizationId ?? 'current';
}

async function getOrNullOnNotFound<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') {
      return null;
    }
    throw error;
  }
}

export const httpAuthRepository: AuthRepository = {
  async login(input: LoginInput): Promise<Session> {
    const raw = await apiClient.post<BackendAuthResponse>(
      '/auth/login',
      { email: input.email, password: input.password },
      { skipAuth: true },
    );
    const session = normalizeSessionPayload(raw);
    await secureStorage.saveSession(session);
    return session;
  },

  async operatorLogin(input: OperatorLoginInput): Promise<Session> {
    const raw = await apiClient.post<BackendAuthResponse>(
      '/auth/operator/login',
      { email: input.email, password: input.password, totpCode: input.totpCode },
      { skipAuth: true },
    );
    const session = normalizeSessionPayload(raw);
    await secureStorage.saveSession(session);
    return session;
  },

  async extendOperatorSession(): Promise<Session> {
    const previousSession = await secureStorage.loadSession();
    const raw = await apiClient.post<BackendAuthResponse>('/auth/operator/extend-session');
    const session = normalizeSessionPayload(raw, previousSession);
    await secureStorage.saveSession(session);
    return session;
  },

  async registerStudent(input: StudentRegisterInput): Promise<Session> {
    const raw = await apiClient.post<BackendAuthResponse>(
      '/auth/register',
      {
        email: input.email,
        password: input.password,
        fullName: input.fullName,
        role: 'STUDENT',
      },
      { skipAuth: true },
    );
    const session = normalizeSessionPayload(raw);
    await secureStorage.saveSession(session);
    return session;
  },

  async registerParent(input: ParentRegisterInput): Promise<Session> {
    const raw = await apiClient.post<BackendAuthResponse>(
      '/auth/register',
      {
        email: input.email,
        password: input.password,
        fullName: input.fullName,
        role: 'PARENT',
        childLinkCode: input.childAccessCode,
      },
      { skipAuth: true },
    );
    const session = normalizeSessionPayload(raw);
    await secureStorage.saveSession(session);
    return session;
  },

  async registerOrganization(input: OrganizationRegisterInput): Promise<Session> {
    const raw = await apiClient.post<BackendAuthResponse>(
      '/auth/register',
      {
        email: input.email,
        password: input.password,
        fullName: input.contactFullName,
        role: 'ORG_MEMBER',
        organization: {
          shortName: input.shortName,
          fullName: input.fullName,
          inn: input.inn,
          city: input.city,
        },
      },
      { skipAuth: true },
    );
    const session = normalizeSessionPayload(raw);
    await secureStorage.saveSession(session);
    return session;
  },

  async refreshSession(refreshToken: string): Promise<Session> {
    const previousSession = await secureStorage.loadSession();
    const raw = await apiClient.post<BackendAuthResponse>(
      '/auth/refresh',
      { refreshToken },
      { skipAuth: true },
    );
    const session = normalizeSessionPayload(raw, previousSession);
    await secureStorage.saveSession(session);
    return session;
  },

  async requestPasswordReset(email: string): Promise<{ sent: boolean }> {
    await apiClient.post('/auth/forgot-password', { email }, { skipAuth: true });
    return { sent: true };
  },

  async verifyEmail(token: string): Promise<{ verified: boolean }> {
    await apiClient.post('/auth/verify-email', { token }, { skipAuth: true });
    return { verified: true };
  },

  async logout(): Promise<void> {
    const current = await secureStorage.loadSession();
    try {
      await apiClient.post('/auth/logout', {
        refreshToken: current?.refreshToken,
      });
    } finally {
      await secureStorage.clearSession();
    }
  },
};

function normalizeStudentProfileResponse(raw: unknown): StudentProfile {
  const obj = (raw ?? {}) as Record<string, unknown>;
  const nestedProfile =
    obj.profile && typeof obj.profile === 'object'
      ? (obj.profile as Record<string, unknown>)
      : obj;
  const nestedUser =
    obj.user && typeof obj.user === 'object'
      ? (obj.user as Record<string, unknown>)
      : undefined;

  return {
    ...(nestedProfile as unknown as StudentProfile),
    userId: String(nestedProfile.userId ?? nestedUser?.id ?? ''),
    birthDate: String(nestedProfile.birthDate ?? '2009-05-14'),
    educationStage: (nestedProfile.educationStage as StudentProfile['educationStage']) ?? 'SCHOOL',
    gradeOrCourse: String(nestedProfile.gradeOrCourse ?? '9 класс'),
    city: String(nestedProfile.city ?? 'Санкт-Петербург'),
    region: String(nestedProfile.region ?? nestedProfile.city ?? 'Санкт-Петербург'),
    gpaOrExamScore: Number(nestedProfile.gpaOrExamScore ?? 4.5),
    interests: Array.isArray(nestedProfile.interests)
      ? (nestedProfile.interests as string[])
      : [],
    onboardingCompleted: Boolean(nestedProfile.onboardingCompleted ?? true),
    xp: Number(nestedProfile.xp ?? 0),
    level: Number(nestedProfile.level ?? 1),
  };
}

function mapRoadmapTargetRoute(route?: string | null): string {
  if (!route) return 'StudentDashboard';
  const map: Record<string, string> = {
    '/student/profile': 'Profile',
    '/profile': 'Profile',
    '/diagnostics': 'Diagnostics',
    '/career/specialties': 'Specialties',
    '/specialties': 'Specialties',
    '/trials': 'Trials',
    '/career/admission': 'AdmissionCalculator',
    '/admission/calculator': 'AdmissionCalculator',
    '/roadmap': 'Roadmap',
    '/achievements': 'Achievements',
    '/skills': 'Skills',
  };
  return map[route] ?? route;
}

function normalizeRoadmapResponse(raw: unknown): CareerRoadmap {
  const obj = (raw ?? {}) as Record<string, unknown>;
  const rawList = Array.isArray(obj.steps)
    ? obj.steps
    : Array.isArray(obj.nodes)
      ? obj.nodes
      : [];
  const steps = rawList.map((item, idx) => {
    const node = (item ?? {}) as Record<string, unknown>;
    return {
      id: String(node.id ?? `step_${idx}`),
      roadmapId: String(node.roadmapId ?? obj.id ?? ''),
      order: Number(node.order ?? node.orderIndex ?? idx + 1),
      title: String(node.title ?? ''),
      description: String(node.description ?? ''),
      category: (node.category as CareerRoadmap['steps'][number]['category']) ?? 'DIAGNOSTIC',
      status: (node.status as CareerRoadmap['steps'][number]['status']) ?? 'ACTIVE',
      targetRoute: mapRoadmapTargetRoute(
        typeof node.targetRoute === 'string' ? node.targetRoute : undefined,
      ),
      xpReward: Number(node.xpReward ?? 0),
      completedAt: node.completedAt ? String(node.completedAt) : undefined,
    };
  });

  return {
    id: String(obj.id ?? ''),
    studentId: String(obj.studentId ?? ''),
    currentGoalTitle: String(obj.currentGoalTitle ?? 'Поступление в Колледж ГУАП'),
    currentGoalSpecialtyId: obj.currentGoalSpecialtyId
      ? String(obj.currentGoalSpecialtyId)
      : undefined,
    completionPercent: Number(obj.completionPercent ?? 0),
    steps,
    updatedAt: String(obj.updatedAt ?? new Date().toISOString()),
  };
}

export const httpStudentRepository: StudentRepository = {
  async getProfile(): Promise<StudentProfile> {
    const raw = await apiClient.get<unknown>('/student/profile');
    return normalizeStudentProfileResponse(raw);
  },

  async completeOnboarding(input: OnboardingInput): Promise<StudentProfile> {
    const raw = await apiClient.patch<unknown>('/student/profile', {
      ...input,
      onboardingCompleted: true,
    });
    return normalizeStudentProfileResponse(raw);
  },

  async updateProfile(input: ProfileUpdateInput): Promise<StudentProfile> {
    const raw = await apiClient.patch<unknown>('/student/profile', input);
    return normalizeStudentProfileResponse(raw);
  },

  async getRoadmap(): Promise<CareerRoadmap> {
    const raw = await apiClient.get<unknown>('/roadmap');
    return normalizeRoadmapResponse(raw);
  },

  async completeRoadmapStep(stepId: string): Promise<CareerRoadmap> {
    await apiClient.post(`/roadmap/steps/${encodeURIComponent(stepId)}/complete`);
    return httpStudentRepository.getRoadmap();
  },

  async reopenRoadmapStep(stepId: string): Promise<CareerRoadmap> {
    await apiClient.post(`/roadmap/steps/${encodeURIComponent(stepId)}/reopen`);
    return httpStudentRepository.getRoadmap();
  },

  async getAchievements(): Promise<Achievement[]> {
    const res = await apiClient.get<Achievement[] | { achievements: Achievement[] }>(
      '/gamification/me',
    );
    return Array.isArray(res) ? res : (res.achievements ?? []);
  },

  generateParentAccessCode(scope: ChildVisibilityScope): Promise<AccessCode> {
    return apiClient.post<AccessCode>('/student/parent-invite', { scope });
  },

  async revokeParentAccessCode(code: string): Promise<void> {
    await apiClient.delete(`/student/parent-invite/${encodeURIComponent(code)}`);
  },

  async listConsents(): Promise<Consent[]> {
    const res = await apiClient.get<Consent[] | { consents?: Consent[] }>('/parent/consents');
    return Array.isArray(res) ? res : (res.consents ?? []);
  },

  signConsent(consentId: string): Promise<Consent> {
    return apiClient.post<Consent>(`/parent/consents/${encodeURIComponent(consentId)}/sign`);
  },
};

function normalizeDiagnosticResult(raw: Record<string, unknown>, skillsRaw?: unknown): DiagnosticResult {
  const existingProfile = raw.skillProfile as SkillProfile | undefined;
  const scoresMap =
    (raw.scoresSnapshot as Record<string, number> | undefined) ??
    ((skillsRaw as Record<string, unknown> | undefined)?.scores as Record<string, number> | undefined) ??
    {};
  const dominantTracks = Array.isArray(raw.dominantTracks)
    ? (raw.dominantTracks as string[])
    : [];
  const skillProfile: SkillProfile = existingProfile ?? {
    studentId: String(raw.studentId ?? ''),
    hardSkills: Object.entries(scoresMap).map(([code, score], idx) => ({
      id: `skill_${idx}_${code}`,
      code,
      name: code,
      kind: 'HARD',
      category: 'Компетенции',
      score: typeof score === 'number' ? score : 70,
    })),
    softSkills: [],
    dominantTracks,
    updatedAt: String(raw.calculatedAt ?? new Date().toISOString()),
  };

  return {
    ...(raw as unknown as DiagnosticResult),
    id: String(raw.id ?? ''),
    attemptId: String(raw.attemptId ?? ''),
    studentId: String(raw.studentId ?? ''),
    summary: String(raw.summary ?? ''),
    skillProfile,
    recommendedSpecialtyIds: Array.isArray(raw.recommendedSpecialtyIds)
      ? (raw.recommendedSpecialtyIds as string[])
      : [],
    recommendedTrialIds: Array.isArray(raw.recommendedTrialIds)
      ? (raw.recommendedTrialIds as string[])
      : [],
    calculatedAt: String(raw.calculatedAt ?? new Date().toISOString()),
  };
}

export const httpDiagnosticsRepository: DiagnosticsRepository = {
  async getActiveDiagnostic(): Promise<{
    diagnostic: Diagnostic;
    questions: DiagnosticQuestion[];
  }> {
    const [diagRaw, questionsRaw] = await Promise.all([
      apiClient.get<Diagnostic[] | { diagnostic: Diagnostic; questions?: DiagnosticQuestion[] }>('/diagnostics'),
      apiClient.get<DiagnosticQuestion[] | { questions?: DiagnosticQuestion[] }>('/diagnostics/questions').catch(() => []),
    ]);
    if (!Array.isArray(diagRaw) && diagRaw && 'diagnostic' in diagRaw) {
      return {
        diagnostic: diagRaw.diagnostic,
        questions: Array.isArray(diagRaw.questions)
          ? diagRaw.questions
          : Array.isArray(questionsRaw)
            ? questionsRaw
            : (questionsRaw.questions ?? []),
      };
    }
    const list = Array.isArray(diagRaw) ? diagRaw : [];
    const questions = Array.isArray(questionsRaw) ? questionsRaw : (questionsRaw.questions ?? []);
    return {
      diagnostic: list[0] as Diagnostic,
      questions,
    };
  },

  getCurrentAttempt(): Promise<DiagnosticAttempt | null> {
    return getOrNullOnNotFound(() =>
      apiClient.get<DiagnosticAttempt>('/diagnostics/attempt'),
    );
  },

  startAttempt(diagnosticId: string): Promise<DiagnosticAttempt> {
    return apiClient.post<DiagnosticAttempt>('/diagnostics/attempts', { diagnosticId });
  },

  saveAttemptProgress(attempt: DiagnosticAttempt): Promise<DiagnosticAttempt> {
    return apiClient.post<DiagnosticAttempt>(
      `/diagnostics/attempts/${encodeURIComponent(attempt.id)}/answer`,
      { answers: attempt.answers },
    );
  },

  async submitAttempt(attemptId: string): Promise<DiagnosticResult> {
    const raw = await apiClient.post<Record<string, unknown>>(
      `/diagnostics/attempts/${encodeURIComponent(attemptId)}/complete`,
    );
    return normalizeDiagnosticResult(raw);
  },

  getLatestResult(): Promise<DiagnosticResult | null> {
    return getOrNullOnNotFound(async () => {
      const [raw, skills] = await Promise.all([
        apiClient.get<Record<string, unknown>>('/diagnostics/results/latest'),
        apiClient.get<unknown>('/diagnostics/skills').catch(() => undefined),
      ]);
      return normalizeDiagnosticResult(raw, skills);
    });
  },
};

function normalizeTrial(raw: Record<string, unknown>): ProfessionalTrial {
  const org = raw.organization as { shortName?: string } | undefined;
  const rawLevel = String(raw.level ?? 'SCHOOL');
  const level: ProfessionalTrial['level'] =
    rawLevel === 'SPO' || rawLevel === 'VO' ? rawLevel : 'SCHOOL';
  const rawStatus = String(raw.studentStatus ?? 'NOT_STARTED');
  const studentStatus: ProfessionalTrial['studentStatus'] =
    rawStatus === 'COMPLETED' || rawStatus === 'IN_PROGRESS' || rawStatus === 'LOCKED'
      ? rawStatus
      : 'NOT_STARTED';

  return {
    ...(raw as unknown as ProfessionalTrial),
    id: String(raw.id ?? ''),
    organizationId: String(raw.organizationId ?? ''),
    organizationName: String(raw.organizationName ?? org?.shortName ?? 'Колледж ГУАП'),
    title: String(raw.title ?? ''),
    shortDescription: String(raw.shortDescription ?? ''),
    level,
    durationHours: Number(raw.durationHours ?? 2),
    skillTags: Array.isArray(raw.skillTags) ? (raw.skillTags as string[]) : [],
    studentStatus,
    progressPercent: Number(raw.progressPercent ?? 0),
  };
}

export const httpEducationRepository: EducationRepository = {
  async listTrials(params: TrialsFilterParams): Promise<PaginatedResult<ProfessionalTrial>> {
    const page = await getPaginated<Record<string, unknown>>('/trials', params, {
      level: params.level,
      organizationId: params.organizationId,
      skillTag: params.skillTag,
      onlyRecommended: params.onlyRecommended,
    });
    return {
      ...page,
      items: page.items.map(normalizeTrial),
    };
  },

  async getTrialDetail(trialId: string): Promise<{
    trial: ProfessionalTrial;
    lessons: Lesson[];
  }> {
    const raw = await apiClient.get<{
      trial?: Record<string, unknown>;
      lessons?: Lesson[];
    } & Record<string, unknown>>(`/trials/${encodeURIComponent(trialId)}`);
    const trialObj = raw.trial ?? raw;
    return {
      trial: normalizeTrial(trialObj),
      lessons: Array.isArray(raw.lessons) ? raw.lessons : [],
    };
  },

  enrollTrial(trialId: string): Promise<ProfessionalTrial> {
    return apiClient.post<ProfessionalTrial>(
      `/trials/${encodeURIComponent(trialId)}/enroll`,
    );
  },

  completeLesson(trialId: string, lessonId: string): Promise<Lesson> {
    return apiClient.post<Lesson>(`/lessons/${encodeURIComponent(lessonId)}/complete`, {
      trialId,
    });
  },

  getAssignment(assignmentId: string): Promise<Assignment> {
    return apiClient.get<Assignment>(`/assignments/${encodeURIComponent(assignmentId)}`);
  },

  getSubmission(submissionId: string): Promise<AssignmentSubmission | null> {
    return getOrNullOnNotFound(() =>
      apiClient.get<AssignmentSubmission>(`/submissions/${encodeURIComponent(submissionId)}`),
    );
  },

  submitAutoTest(
    assignmentId: string,
    answers: Record<string, string[]>,
  ): Promise<AssignmentSubmission> {
    return apiClient.post<AssignmentSubmission>(
      `/assignments/${encodeURIComponent(assignmentId)}/submit`,
      { answers },
    );
  },

  submitAssignment(
    assignmentId: string,
    input: AssignmentSubmissionInput,
  ): Promise<AssignmentSubmission> {
    return apiClient.post<AssignmentSubmission>(
      `/assignments/${encodeURIComponent(assignmentId)}/submit`,
      input,
    );
  },

  appealAiResult(submissionId: string, reason: string): Promise<AssignmentSubmission> {
    return apiClient.post<AssignmentSubmission>(
      `/submissions/${encodeURIComponent(submissionId)}/appeal`,
      { reason },
    );
  },

  getSubmissionMessages(submissionId: string): Promise<SubmissionMessage[]> {
    return apiClient.get<SubmissionMessage[]>(
      `/submissions/${encodeURIComponent(submissionId)}/comments`,
    );
  },

  sendSubmissionMessage(submissionId: string, body: string): Promise<SubmissionMessage> {
    return apiClient.post<SubmissionMessage>(
      `/submissions/${encodeURIComponent(submissionId)}/comments`,
      { body },
    );
  },
};

function normalizeSpecialty(raw: Record<string, unknown>): Specialty {
  const passingScores = Array.isArray(raw.passingScores)
    ? (raw.passingScores as Array<Record<string, unknown>>)
    : [];
  const budgetEntry =
    passingScores.find(
      (p) => p.year === 2026 && p.baseGrade === 'GRADE_9' && p.fundingType === 'BUDGET',
    ) ?? passingScores.find((p) => p.fundingType === 'BUDGET');
  const budgetPlaces =
    typeof raw.budgetPlaces === 'number'
      ? raw.budgetPlaces
      : Number(budgetEntry?.placesCount ?? 0);

  return {
    ...(raw as unknown as Specialty),
    id: String(raw.id ?? ''),
    organizationId: String(raw.organizationId ?? ''),
    code: String(raw.code ?? ''),
    title: String(raw.title ?? ''),
    level: (raw.level as Specialty['level']) ?? 'SPO',
    instituteName: String(raw.instituteName ?? 'Колледж ГУАП'),
    durationYears: Number(raw.durationYears ?? 3.8),
    requiredExams: Array.isArray(raw.requiredExams) ? (raw.requiredExams as string[]) : [],
    keySkills: Array.isArray(raw.keySkills) ? (raw.keySkills as string[]) : [],
    averageJuniorSalaryRub: Number(raw.averageJuniorSalaryRub ?? 85000),
    cutoffScoreLastYear: Number(raw.cutoffScoreLastYear ?? budgetEntry?.passingScore ?? 4.5),
    budgetPlaces,
  };
}

export const httpCareerRepository: CareerRepository = {
  async listSpecialties(params: SpecialtiesFilterParams): Promise<PaginatedResult<SpecialtyMatch>> {
    const pageResult = await getPaginated<Record<string, unknown>>('/specialties', params, {
      level: params.level,
      organizationId: params.organizationId,
      maxCutoffScore: params.maxCutoffScore,
    });

    const items: SpecialtyMatch[] = pageResult.items.map((raw) => {
      if (raw && typeof raw === 'object' && 'specialty' in raw && raw.specialty) {
        const spec = normalizeSpecialty(raw.specialty as Record<string, unknown>);
        return {
          specialty: spec,
          matchPercent: typeof raw.matchPercent === 'number' ? raw.matchPercent : 80,
          matchingSkills: Array.isArray(raw.matchingSkills)
            ? (raw.matchingSkills as string[])
            : spec.keySkills.slice(0, 2),
          gapSkills: Array.isArray(raw.gapSkills) ? (raw.gapSkills as string[]) : [],
        };
      }
      const spec = normalizeSpecialty(raw);
      return {
        specialty: spec,
        matchPercent: 80,
        matchingSkills: spec.keySkills.slice(0, 2),
        gapSkills: [],
      };
    });

    return {
      ...pageResult,
      items,
    };
  },

  getSpecialtyDetail(specialtyId: string): Promise<Specialty> {
    return apiClient.get<Specialty>(`/specialties/${encodeURIComponent(specialtyId)}`);
  },

  calculateAdmission(input: AdmissionCalculatorInput): Promise<AdmissionCalculation> {
    return apiClient.get<AdmissionCalculation>(
      `/specialties/${encodeURIComponent(input.specialtyId)}/admission-chance`,
      {
        gpa: input.certificateGpa,
        baseGrade: input.baseGrade === 11 ? 'GRADE_11' : 'GRADE_9',
        honorsCertificate: input.honorsCertificate,
      },
    );
  },

  submitEnrollmentRequest(input: SubmitEnrollmentRequestInput): Promise<EnrollmentRequest> {
    const gpa = input.certificateGpa ?? input.examScore;
    return apiClient.post<EnrollmentRequest>('/admission/enrollment', {
      organizationId: input.organizationId,
      specialtyId: input.specialtyId,
      gpa,
      certificateGpa: gpa,
      baseGrade: input.baseGrade === 11 ? 'GRADE_11' : 'GRADE_9',
      fundingType: input.fundingType ?? 'BUDGET',
      documentUrl: input.documentUrl,
    });
  },

  getEnrollmentStatus(): Promise<EnrollmentRequest | null> {
    return getOrNullOnNotFound(async () => {
      const res = await apiClient.get<EnrollmentRequest | { request?: EnrollmentRequest | null }>(
        '/admission/status',
      );
      if (res && typeof res === 'object' && 'request' in res) {
        return res.request ?? null;
      }
      return res as EnrollmentRequest;
    });
  },

  getCareerMarketOverview(): Promise<CareerMarketOverview> {
    return apiClient.get<CareerMarketOverview>('/market/career-outlook');
  },
};

export const httpParentRepository: ParentRepository = {
  async listChildren(): Promise<ChildLink[]> {
    const res = await apiClient.get<Array<Record<string, unknown>>>('/parent/children');
    return (Array.isArray(res) ? res : []).map((raw) => {
      const st = (raw.student ?? {}) as Record<string, unknown>;
      return {
        ...(raw as unknown as ChildLink),
        id: String(raw.id ?? raw.linkId ?? raw.studentId ?? ''),
        studentId: String(raw.studentId ?? st.id ?? ''),
        studentName: String(raw.studentName ?? st.fullName ?? 'Школьник'),
        studentEmail: String(raw.studentEmail ?? st.email ?? ''),
        gradeOrCourse: String(raw.gradeOrCourse ?? st.gradeOrCourse ?? '9 класс'),
      };
    });
  },

  linkChildByCode(childAccessCode: string): Promise<ChildLink> {
    return apiClient.post<ChildLink>('/parent/link-child', { code: childAccessCode });
  },

  getChildReport(childId: string): Promise<{
    profile: StudentProfile;
    skillProfile: SkillProfile | null;
    roadmap: CareerRoadmap;
  }> {
    return apiClient.get(`/parent/children/${encodeURIComponent(childId)}/diagnostic-report`);
  },

  listChildTrials(
    childId: string,
    params: PaginationParams,
  ): Promise<PaginatedResult<ProfessionalTrial>> {
    return getPaginated<ProfessionalTrial>(
      `/parent/children/${encodeURIComponent(childId)}/overview`,
      params,
    );
  },

  async listConsents(): Promise<Consent[]> {
    const res = await apiClient.get<Consent[] | { consents?: Consent[] }>('/parent/consents');
    return Array.isArray(res) ? res : (res.consents ?? []);
  },

  signConsent(consentId: string): Promise<Consent> {
    return apiClient.post<Consent>(`/parent/consents/${encodeURIComponent(consentId)}/sign`);
  },

  withdrawConsent(consentId: string, reason: string): Promise<Consent> {
    return apiClient.post<Consent>(`/parent/consents/${encodeURIComponent(consentId)}/revoke`, {
      reason,
    });
  },
};

export const httpOrganizationRepository: OrganizationRepository = {
  async getDashboard(): Promise<OrgDashboardMetrics> {
    const orgId = await resolveCurrentOrganizationId();
    return apiClient.get<OrgDashboardMetrics>(
      `/org/${encodeURIComponent(orgId)}/analytics/overview`,
    );
  },

  async listStaff(params: PaginationParams): Promise<PaginatedResult<OrgMember>> {
    const orgId = await resolveCurrentOrganizationId();
    return getPaginated<OrgMember>(`/org/${encodeURIComponent(orgId)}/members`, params);
  },

  async updateStaffRoles(memberId: string, subRoles: OrgSubRole[]): Promise<OrgMember> {
    const orgId = await resolveCurrentOrganizationId();
    return apiClient.patch<OrgMember>(
      `/org/${encodeURIComponent(orgId)}/members/${encodeURIComponent(memberId)}/roles`,
      { subRoles },
    );
  },

  async createInviteLink(
    subRoles: OrgSubRole[],
  ): Promise<{ inviteUrl: string; expiresAt: string }> {
    const orgId = await resolveCurrentOrganizationId();
    return apiClient.post(`/org/${encodeURIComponent(orgId)}/invites`, { subRoles });
  },

  async listCourses(params: PaginationParams): Promise<PaginatedResult<Course>> {
    const orgId = await resolveCurrentOrganizationId();
    return getPaginated<Course>(`/org/${encodeURIComponent(orgId)}/courses`, params);
  },

  async upsertCourse(course: Partial<Course> & { title: string }): Promise<Course> {
    const orgId = await resolveCurrentOrganizationId();
    if (course.id) {
      return apiClient.patch<Course>(
        `/org/${encodeURIComponent(orgId)}/courses/${encodeURIComponent(course.id)}`,
        course,
      );
    }
    return apiClient.post<Course>(`/org/${encodeURIComponent(orgId)}/courses`, course);
  },

  async publishCourse(courseId: string): Promise<Course> {
    const orgId = await resolveCurrentOrganizationId();
    return apiClient.post<Course>(
      `/org/${encodeURIComponent(orgId)}/courses/${encodeURIComponent(courseId)}/publish`,
    );
  },

  async getCourseEditorBundle(courseId: string): Promise<CourseEditorBundle | null> {
    const orgId = await resolveCurrentOrganizationId();
    return getOrNullOnNotFound(async () => {
      const detail = await apiClient.get<{
        course?: Course;
        lessons?: Lesson[];
        assignments?: Assignment[];
        targetGrades?: '8-9' | '10-11';
        deliveryFormat?: 'ONLINE' | 'OFFLINE';
      }>(`/org/${encodeURIComponent(orgId)}/courses/${encodeURIComponent(courseId)}`);
      if (!detail.course) {
        return null;
      }
      return {
        course: detail.course,
        targetGrades: detail.targetGrades ?? '8-9',
        deliveryFormat: detail.deliveryFormat ?? 'ONLINE',
        lessons: detail.lessons ?? [],
        assignments: detail.assignments ?? [],
      };
    });
  },

  async saveCourseConstructor(input: CourseConstructorInput): Promise<Course> {
    const orgId = await resolveCurrentOrganizationId();
    const coursePayload = {
      title: input.title,
      shortDescription: input.shortDescription,
      level: input.targetGrades === '10-11' ? 'SCHOOL_10_11' : 'SCHOOL_9',
      durationHours: input.durationHours,
      specialtyIds: input.specialtyId ? [input.specialtyId] : undefined,
      hasCertificate: true,
    };

    const course = input.courseId
      ? await apiClient.patch<Course>(
          `/org/${encodeURIComponent(orgId)}/courses/${encodeURIComponent(input.courseId)}`,
          coursePayload,
        )
      : await apiClient.post<Course>(`/org/${encodeURIComponent(orgId)}/courses`, coursePayload);

    const savedLessons: Lesson[] = [];
    for (let idx = 0; idx < input.lessons.length; idx += 1) {
      const lessonDraft = input.lessons[idx];
      if (!lessonDraft) {
        continue;
      }
      const lessonPayload = {
        moduleOrder: 1,
        orderIndex: idx + 1,
        title: lessonDraft.title,
        type: lessonDraft.type,
        durationMinutes:
          lessonDraft.durationMinutes ?? (lessonDraft.type === 'ASSIGNMENT' ? 35 : 20),
        description: lessonDraft.description ?? null,
        theoryMarkdown: lessonDraft.theoryMarkdown ?? null,
        videoUrl: lessonDraft.videoUrl ?? null,
        imageUrls: lessonDraft.imageUrls ?? [],
        attachments: lessonDraft.attachments ?? [],
      };

      const savedLesson = lessonDraft.id
        ? await apiClient.patch<Lesson>(
            `/org/${encodeURIComponent(orgId)}/lessons/${encodeURIComponent(lessonDraft.id)}`,
            lessonPayload,
          )
        : await apiClient.post<Lesson>(
            `/org/${encodeURIComponent(orgId)}/courses/${encodeURIComponent(course.id)}/lessons`,
            lessonPayload,
          );
      savedLessons.push(savedLesson);
    }

    for (let idx = 0; idx < input.assignments.length; idx += 1) {
      const assignmentDraft = input.assignments[idx];
      if (!assignmentDraft) {
        continue;
      }
      const targetLesson =
        savedLessons.filter((item) => item.type === 'ASSIGNMENT')[idx] ?? savedLessons[0];
      if (!targetLesson) {
        continue;
      }
      const maxScore = assignmentDraft.rubric.reduce((sum, item) => sum + item.maxScore, 0) || 100;
      const evaluationMode =
        assignmentDraft.checkMode === 'AUTO_TEST' ? 'AUTO' : assignmentDraft.checkMode;
      const assignmentPayload = {
        title: assignmentDraft.title,
        instructions:
          assignmentDraft.instructions ??
          'Выполните практический шаг профпробы и прикрепите результат на проверку.',
        evaluationMode,
        maxScore,
        passingScore: assignmentDraft.passingScore,
        allowFileUpload: assignmentDraft.checkMode !== 'AUTO_TEST',
        rubric: {
          criteria: assignmentDraft.rubric.map((criterion, cIdx) => ({
            orderIndex: cIdx + 1,
            title: criterion.title,
            description: criterion.description,
            maxScore: criterion.maxScore,
          })),
        },
      };

      if (assignmentDraft.id) {
        await apiClient.patch(
          `/org/${encodeURIComponent(orgId)}/assignments/${encodeURIComponent(assignmentDraft.id)}`,
          assignmentPayload,
        );
      } else {
        await apiClient.post(
          `/org/${encodeURIComponent(orgId)}/courses/${encodeURIComponent(course.id)}/assignments`,
          {
            lessonId: targetLesson.id,
            ...assignmentPayload,
          },
        );
      }
    }

    if (input.status === 'PUBLISHED' && course.status !== 'PUBLISHED') {
      return httpOrganizationRepository.publishCourse(course.id);
    }

    return course;
  },

  async listReviewQueue(params: PaginationParams): Promise<PaginatedResult<AssignmentSubmission>> {
    const orgId = await resolveCurrentOrganizationId();
    return getPaginated<AssignmentSubmission>(
      `/org/${encodeURIComponent(orgId)}/submissions`,
      params,
    );
  },

  async submitReviewDecision(input: OrgReviewInput): Promise<AssignmentSubmission> {
    const orgId = await resolveCurrentOrganizationId();
    return apiClient.post<AssignmentSubmission>(
      `/org/${encodeURIComponent(orgId)}/submissions/${encodeURIComponent(input.submissionId)}/evaluate`,
      input,
    );
  },

  async listGroups(params: PaginationParams): Promise<PaginatedResult<StudentGroup>> {
    const orgId = await resolveCurrentOrganizationId();
    return getPaginated<StudentGroup>(`/org/${encodeURIComponent(orgId)}/groups`, params);
  },

  async regenerateGroupInviteCode(groupId: string): Promise<StudentGroup> {
    const orgId = await resolveCurrentOrganizationId();
    return apiClient.post<StudentGroup>(
      `/org/${encodeURIComponent(orgId)}/groups/${encodeURIComponent(groupId)}/invite-code`,
    );
  },

  async listEnrollmentRequests(
    params: PaginationParams,
  ): Promise<PaginatedResult<EnrollmentRequest>> {
    const orgId = await resolveCurrentOrganizationId();
    return getPaginated<EnrollmentRequest>(`/org/${encodeURIComponent(orgId)}/admissions`, params);
  },

  getOrgAdmissions(params: PaginationParams): Promise<PaginatedResult<EnrollmentRequest>> {
    return httpOrganizationRepository.listEnrollmentRequests(params);
  },

  async decideEnrollmentRequest(
    requestId: string,
    decision: 'CONFIRMED' | 'REJECTED',
    comment?: string,
  ): Promise<EnrollmentRequest> {
    const orgId = await resolveCurrentOrganizationId();
    return apiClient.post<EnrollmentRequest>(
      `/org/${encodeURIComponent(orgId)}/admissions/confirm`,
      { enrollmentRequestId: requestId, decision, comment },
    );
  },

  async updateSpecialtyCutoff(
    specialtyId: string,
    cutoffScoreLastYear: number,
  ): Promise<Specialty> {
    const orgId = await resolveCurrentOrganizationId();
    return apiClient.patch<Specialty>(
      `/org/${encodeURIComponent(orgId)}/specialties/${encodeURIComponent(specialtyId)}/passing-scores`,
      {
        passingScores: [
          {
            year: 2026,
            baseGrade: 'GRADE_9',
            fundingType: 'BUDGET',
            studyForm: 'FULL_TIME',
            passingScore: cutoffScoreLastYear,
          },
        ],
      },
    );
  },

  async updateSpecialtyQuota(
    input: SpecialtyAdmissionQuotaInput,
  ): Promise<SpecialtyQuotaUpdateResult> {
    const orgId = await resolveCurrentOrganizationId();
    return apiClient.patch<SpecialtyQuotaUpdateResult>(
      `/org/${encodeURIComponent(orgId)}/specialties/${encodeURIComponent(input.specialtyId)}/quota`,
      {
        budgetSeats: input.budgetSeats,
        paidSeats: input.paidSeats,
        cutoffBudgetGpa: input.cutoffBudgetGpa,
        cutoffPaidGpa: input.cutoffPaidGpa,
      },
    );
  },

  async setActiveSubRole(subRole: OrgSubRole): Promise<void> {
    const orgId = await resolveCurrentOrganizationId();
    await apiClient.patch(`/org/${encodeURIComponent(orgId)}/me/active-role`, {
      activeSubRole: subRole,
    });
  },

  async getSchoolAnalytics(
    period: 'MONTH' | 'QUARTER' | 'YEAR',
  ): Promise<Record<string, unknown>> {
    const orgId = await resolveCurrentOrganizationId();
    return apiClient.get<Record<string, unknown>>(
      `/org/${encodeURIComponent(orgId)}/analytics`,
      { period },
    );
  },

  async listGroupStudents(groupId: string): Promise<Record<string, unknown>[]> {
    const orgId = await resolveCurrentOrganizationId();
    const res = await apiClient.get<
      Record<string, unknown>[] | { students?: Record<string, unknown>[]; items?: Record<string, unknown>[] }
    >(`/org/${encodeURIComponent(orgId)}/groups/${encodeURIComponent(groupId)}/students`);
    if (Array.isArray(res)) {
      return res;
    }
    return res.students ?? res.items ?? [];
  },

  async updateStudentNote(studentId: string, curatorNote: string): Promise<void> {
    const orgId = await resolveCurrentOrganizationId();
    await apiClient.patch(
      `/org/${encodeURIComponent(orgId)}/students/${encodeURIComponent(studentId)}/note`,
      { curatorNote },
    );
  },
};

export const httpAdminRepository: AdminRepository = {
  getPlatformDashboard(): Promise<PlatformDashboardMetrics> {
    return apiClient.get<PlatformDashboardMetrics>('/admin/metrics/system');
  },

  listOrganizations(
    params: PaginationParams & { status?: OrganizationVerificationStatus },
  ): Promise<PaginatedResult<Organization>> {
    return getPaginated<Organization>('/admin/organizations/pending', params, {
      status: params.status,
    });
  },

  decideOrganizationVerification(
    organizationId: string,
    decision: 'APPROVED' | 'REJECTED',
    reason?: string,
  ): Promise<Organization> {
    return apiClient.patch<Organization>(
      `/admin/organizations/${encodeURIComponent(organizationId)}/verify`,
      { decision, reason },
    );
  },

  listDiagnosticQuestions(params: PaginationParams): Promise<PaginatedResult<DiagnosticQuestion>> {
    return getPaginated<DiagnosticQuestion>('/admin/diagnostic-questions', params);
  },

  upsertDiagnosticQuestion(
    question: Partial<DiagnosticQuestion> & { prompt: string },
  ): Promise<DiagnosticQuestion> {
    if (question.id) {
      return apiClient.patch<DiagnosticQuestion>(
        `/admin/diagnostic-questions/${encodeURIComponent(question.id)}`,
        question,
      );
    }
    return apiClient.post<DiagnosticQuestion>('/admin/diagnostic-questions', question);
  },

  listLegalDocuments(): Promise<LegalDocument[]> {
    return apiClient.get<LegalDocument[]>('/admin/legal-documents');
  },

  publishLegalVersion(
    doc: Pick<LegalDocument, 'type' | 'version' | 'title' | 'contentMarkdown'>,
  ): Promise<LegalDocument> {
    return apiClient.post<LegalDocument>('/admin/legal-documents', doc);
  },

  listConsentRegistry(params: PaginationParams): Promise<PaginatedResult<Consent>> {
    return getPaginated<Consent>('/admin/consents', params);
  },

  listAuditLogs(params: PaginationParams): Promise<PaginatedResult<AuditLogEntry>> {
    return getPaginated<AuditLogEntry>('/admin/audit-logs', params);
  },

  listUsers(
    params: PaginationParams & { role?: string; status?: string },
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    return getPaginated<Record<string, unknown>>('/admin/users', params, {
      role: params.role,
      status: params.status,
    });
  },

  getAiMonitor(period: string = '7d'): Promise<Record<string, unknown>> {
    return apiClient.get<Record<string, unknown>>('/admin/ai/monitor', { period });
  },
};

export const httpNotificationsRepository: NotificationsRepository = {
  listNotifications(params: PaginationParams): Promise<PaginatedResult<AppNotification>> {
    return getPaginated<AppNotification>('/notifications', params);
  },

  markAsRead(notificationId: string): Promise<AppNotification> {
    return apiClient.patch<AppNotification>(
      `/notifications/${encodeURIComponent(notificationId)}/read`,
    );
  },

  async markAllAsRead(): Promise<void> {
    await apiClient.post('/notifications/read-all');
  },

  getChannelPreferences(): Promise<NotificationChannelPreferences> {
    return apiClient.get<NotificationChannelPreferences>('/notifications/preferences');
  },

  updateChannelPreferences(
    prefs: NotificationChannelPreferences,
  ): Promise<NotificationChannelPreferences> {
    return apiClient.patch<NotificationChannelPreferences>('/notifications/preferences', prefs);
  },

  async registerDeviceToken(token: string, platform: 'ios' | 'android'): Promise<void> {
    await apiClient.post('/notifications/push-subscriptions', {
      token,
      platform: platform.toUpperCase(),
    });
  },
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAVI_CHAT_TIMEOUT_MS = 60_000;

interface BackendAiAction {
  type?: string;
  title?: string;
  route?: string;
}

export function mapMobileNaviRoute(route?: string): string | undefined {
  if (!route) return undefined;
  const routes: Record<string, string> = {
    '/home': 'Dashboard',
    '/student': 'Dashboard',
    '/diagnostics': 'Diagnostics',
    '/diagnostics/results': 'DiagnosticResults',
    '/trials': 'Trials',
    '/specialties': 'Specialties',
    '/career/specialties': 'Specialties',
    '/admission/calculator': 'AdmissionCalculator',
    '/career/admission': 'AdmissionCalculator',
    '/admission/analytics': 'AdmissionAnalytics',
    '/career/market': 'CareerAnalytics',
    '/matching': 'SpecialtyMatching',
    '/skills': 'Skills',
    '/roadmap': 'Roadmap',
    '/profile': 'Profile',
    '/achievements': 'Achievements',
    '/notifications': 'Notifications',
    '/settings': 'Settings',
    '/more': 'MoreMenu',
    '/ai': 'AiAssistant',
  };
  if (routes[route]) return routes[route];
  if (route.startsWith('/trials/')) return 'Trials';
  if (route.startsWith('/specialties/')) return 'Specialties';
  if (!route.startsWith('/')) return route;
  return undefined;
}

function mapBackendActionsToPlan(actions?: BackendAiAction[]) {
  if (!Array.isArray(actions) || actions.length === 0) {
    return undefined;
  }
  return actions
    .filter((item): item is BackendAiAction & { title: string } => typeof item?.title === 'string')
    .map((item, idx) => ({
      order: idx + 1,
      title: item.title,
      timeframe: idx === 0 ? 'Сейчас' : 'Следующий шаг',
      actionRoute: mapMobileNaviRoute(item.route),
    }));
}

export const httpAiAssistantRepository: AiAssistantRepository = {
  async listThreads(): Promise<AiChatThread[]> {
    const raw = await apiClient.get<
      Array<{
        id: string;
        title?: string;
        lastMessagePreview?: string | null;
        updatedAt?: string;
      }>
    >('/ai/conversations');
    return (Array.isArray(raw) ? raw : []).map((t) => ({
      id: t.id,
      studentId: 'current-student',
      title: t.title ?? 'Диалог с Нави',
      lastMessagePreview: t.lastMessagePreview ?? '',
      updatedAt: t.updatedAt ?? new Date().toISOString(),
    }));
  },

  async getThreadMessages(threadId: string): Promise<AiChatMessage[]> {
    const res = await apiClient.get<
      | Array<Record<string, unknown>>
      | { messages?: Array<Record<string, unknown>> }
    >(`/ai/conversations/${encodeURIComponent(threadId)}`);
    const rawMessages = Array.isArray(res) ? res : (res.messages ?? []);
    return rawMessages.map((msg) => {
      const rawPlan = msg.structuredPlan as { actions?: BackendAiAction[] } | undefined;
      const senderRaw = String(msg.sender ?? msg.role ?? 'ASSISTANT').toUpperCase();
      return {
        id: String(msg.id ?? ''),
        threadId: String(msg.threadId ?? msg.conversationId ?? threadId),
        sender: senderRaw === 'USER' ? 'USER' : 'ASSISTANT',
        content: String(msg.content ?? ''),
        structuredPlan: Array.isArray(msg.structuredPlan)
          ? (msg.structuredPlan as AiChatMessage['structuredPlan'])
          : mapBackendActionsToPlan(rawPlan?.actions),
        status: (msg.status as AiChatMessage['status']) ?? 'SENT',
        latencyMs: typeof msg.latencyMs === 'number' ? msg.latencyMs : undefined,
        createdAt: String(msg.createdAt ?? new Date().toISOString()),
      };
    });
  },

  async sendMessage(input: AiPromptInput): Promise<{
    thread: AiChatThread;
    userMessage: AiChatMessage;
    assistantMessage: AiChatMessage;
  }> {
    const conversationId =
      input.threadId && UUID_REGEX.test(input.threadId) ? input.threadId : undefined;
    const res = await apiClient.request<{
      conversationId: string;
      userMessageId: string;
      assistantMessageId: string;
      reply: string;
      actions?: BackendAiAction[];
      latencyMs?: number;
    }>({
      method: 'POST',
      path: '/ai/chat',
      body: {
        conversationId,
        message: input.prompt,
      },
      timeoutMs: NAVI_CHAT_TIMEOUT_MS,
    });
    const nowIso = new Date().toISOString();
    const shortTitle =
      input.prompt.length > 52 ? `${input.prompt.slice(0, 52).trim()}…` : input.prompt;
    return {
      thread: {
        id: res.conversationId,
        studentId: 'current-student',
        title: shortTitle,
        lastMessagePreview: res.reply.slice(0, 120),
        updatedAt: nowIso,
      },
      userMessage: {
        id: res.userMessageId,
        threadId: res.conversationId,
        sender: 'USER',
        content: input.prompt,
        status: 'SENT',
        createdAt: nowIso,
      },
      assistantMessage: {
        id: res.assistantMessageId,
        threadId: res.conversationId,
        sender: 'ASSISTANT',
        content: res.reply,
        structuredPlan: mapBackendActionsToPlan(res.actions),
        status: 'SENT',
        latencyMs: res.latencyMs,
        createdAt: nowIso,
      },
    };
  },

  async deleteThread(threadId: string): Promise<void> {
    if (!UUID_REGEX.test(threadId)) {
      return;
    }
    await apiClient.delete(`/ai/conversations/${encodeURIComponent(threadId)}`);
  },
};

export const httpRepositories: Repositories = {
  auth: httpAuthRepository,
  student: httpStudentRepository,
  diagnostics: httpDiagnosticsRepository,
  education: httpEducationRepository,
  career: httpCareerRepository,
  parent: httpParentRepository,
  organization: httpOrganizationRepository,
  admin: httpAdminRepository,
  notifications: httpNotificationsRepository,
  aiAssistant: httpAiAssistantRepository,
};
