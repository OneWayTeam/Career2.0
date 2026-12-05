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
  type VacanciesFilterParams,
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
  Vacancy,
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

async function resolveCurrentOrganizationId(): Promise<string> {
  const session = await secureStorage.loadSession();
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

export const httpStudentRepository: StudentRepository = {
  getProfile(): Promise<StudentProfile> {
    return apiClient.get<StudentProfile>('/student/profile');
  },

  completeOnboarding(input: OnboardingInput): Promise<StudentProfile> {
    return apiClient.patch<StudentProfile>('/student/profile', {
      ...input,
      onboardingCompleted: true,
    });
  },

  updateProfile(input: ProfileUpdateInput): Promise<StudentProfile> {
    return apiClient.patch<StudentProfile>('/student/profile', input);
  },

  getRoadmap(): Promise<CareerRoadmap> {
    return apiClient.get<CareerRoadmap>('/roadmap');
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

  listConsents(): Promise<Consent[]> {
    return apiClient.get<Consent[]>('/parent/consents');
  },

  signConsent(consentId: string): Promise<Consent> {
    return apiClient.post<Consent>(`/parent/consents/${encodeURIComponent(consentId)}/sign`);
  },
};

export const httpDiagnosticsRepository: DiagnosticsRepository = {
  getActiveDiagnostic(): Promise<{
    diagnostic: Diagnostic;
    questions: DiagnosticQuestion[];
  }> {
    return apiClient.get('/diagnostics');
  },

  getCurrentAttempt(): Promise<DiagnosticAttempt | null> {
    return getOrNullOnNotFound(() =>
      apiClient.get<DiagnosticAttempt>('/diagnostics/attempts/current'),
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

  submitAttempt(attemptId: string): Promise<DiagnosticResult> {
    return apiClient.post<DiagnosticResult>(
      `/diagnostics/attempts/${encodeURIComponent(attemptId)}/complete`,
    );
  },

  getLatestResult(): Promise<DiagnosticResult | null> {
    return getOrNullOnNotFound(() =>
      apiClient.get<DiagnosticResult>('/diagnostics/results/latest'),
    );
  },
};

export const httpEducationRepository: EducationRepository = {
  listTrials(params: TrialsFilterParams): Promise<PaginatedResult<ProfessionalTrial>> {
    return getPaginated<ProfessionalTrial>('/trials', params, {
      level: params.level,
      organizationId: params.organizationId,
      skillTag: params.skillTag,
      onlyRecommended: params.onlyRecommended,
    });
  },

  getTrialDetail(trialId: string): Promise<{
    trial: ProfessionalTrial;
    lessons: Lesson[];
  }> {
    return apiClient.get(`/trials/${encodeURIComponent(trialId)}`);
  },

  completeLesson(trialId: string, lessonId: string): Promise<Lesson> {
    return apiClient.post<Lesson>(`/lessons/${encodeURIComponent(lessonId)}/complete`, {
      trialId,
    });
  },

  getAssignment(assignmentId: string): Promise<Assignment> {
    return apiClient.get<Assignment>(`/assignments/${encodeURIComponent(assignmentId)}`);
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

export const httpCareerRepository: CareerRepository = {
  listSpecialties(params: SpecialtiesFilterParams): Promise<PaginatedResult<SpecialtyMatch>> {
    return getPaginated<SpecialtyMatch>('/specialties', params, {
      level: params.level,
      organizationId: params.organizationId,
      maxCutoffScore: params.maxCutoffScore,
    });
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
    return getOrNullOnNotFound(() => apiClient.get<EnrollmentRequest>('/admission/status'));
  },

  getCareerMarketOverview(): Promise<CareerMarketOverview> {
    return apiClient.get<CareerMarketOverview>('/market/career-outlook');
  },

  listVacancies(params: VacanciesFilterParams): Promise<PaginatedResult<Vacancy>> {
    return getPaginated<Vacancy>('/career/vacancies', params, {
      city: params.city,
      format: params.format,
      employmentType: params.employmentType,
      onlySaved: params.onlySaved,
    });
  },

  toggleSaveVacancy(vacancyId: string): Promise<Vacancy> {
    return apiClient.post<Vacancy>(`/career/vacancies/${encodeURIComponent(vacancyId)}/save`);
  },
};

export const httpParentRepository: ParentRepository = {
  listChildren(): Promise<ChildLink[]> {
    return apiClient.get<ChildLink[]>('/parent/children');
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

  listConsents(): Promise<Consent[]> {
    return apiClient.get<Consent[]>('/parent/consents');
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

export const httpAiAssistantRepository: AiAssistantRepository = {
  listThreads(): Promise<AiChatThread[]> {
    return apiClient.get<AiChatThread[]>('/ai/conversations');
  },

  async getThreadMessages(threadId: string): Promise<AiChatMessage[]> {
    const res = await apiClient.get<AiChatMessage[] | { messages: AiChatMessage[] }>(
      `/ai/conversations/${encodeURIComponent(threadId)}`,
    );
    return Array.isArray(res) ? res : (res.messages ?? []);
  },

  sendMessage(input: AiPromptInput): Promise<{
    thread: AiChatThread;
    userMessage: AiChatMessage;
    assistantMessage: AiChatMessage;
  }> {
    return apiClient.post('/ai/chat', input);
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
