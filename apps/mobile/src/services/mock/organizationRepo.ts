import {
  ApiError,
  type OrgDashboardMetrics,
  type OrganizationRepository,
  type PaginatedResult,
  type PaginationParams,
} from '@career-nav/api-contracts';
import { generateAccessCode } from '@career-nav/domain';
import type {
  AssignmentSubmission,
  Course,
  EnrollmentRequest,
  OrgMember,
  OrgSubRole,
  Specialty,
  StudentGroup,
} from '@career-nav/shared-types';
import { orgReviewSchema, type OrgReviewInput } from '@career-nav/shared-validation';
import { markLessonCompletedForStudent } from './educationRepo';
import {
  getActiveOrganizationId,
  getActiveReviewerUser,
  getMockDb,
  nextMockId,
  paginateItems,
} from './seedData';

export const mockOrganizationRepository: OrganizationRepository = {
  async getDashboard(): Promise<OrgDashboardMetrics> {
    const db = getMockDb();
    const orgId = getActiveOrganizationId();
    const org = db.organizations.find((o) => o.id === orgId) ?? db.organizations[0];

    if (!org) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Организация не найдена',
        statusCode: 404,
      });
    }

    const activeStaffCount = db.orgMembers.filter(
      (m) => m.organizationId === org.id && m.status === 'ACTIVE',
    ).length;

    const publishedCoursesCount = db.courses.filter(
      (c) => c.organizationId === org.id && c.status === 'PUBLISHED',
    ).length;

    const pendingReviewsCount = db.submissions.filter(
      (s) => s.status === 'MANUAL_PENDING' || s.status === 'APPEALED',
    ).length;

    const pendingEnrollmentsCount = db.enrollmentRequests.filter(
      (r) => r.organizationId === org.id && r.status === 'PENDING',
    ).length;

    const activeStudentsCount = db.studentGroups
      .filter((g) => g.organizationId === org.id)
      .reduce((acc, grp) => acc + grp.studentCount, 0);

    return {
      organization: { ...org },
      activeStaffCount,
      publishedCoursesCount,
      pendingReviewsCount,
      pendingEnrollmentsCount,
      activeStudentsCount,
    };
  },

  async listStaff(params: PaginationParams): Promise<PaginatedResult<OrgMember>> {
    const db = getMockDb();
    const orgId = getActiveOrganizationId();
    const members = db.orgMembers
      .filter((m) => m.organizationId === orgId)
      .map((m) => ({ ...m, subRoles: [...m.subRoles] }));

    return paginateItems(
      members,
      params,
      (item, q) => item.fullName.toLowerCase().includes(q) || item.email.toLowerCase().includes(q),
    );
  },

  async updateStaffRoles(memberId: string, subRoles: OrgSubRole[]): Promise<OrgMember> {
    if (subRoles.length === 0) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Назначьте сотруднику хотя бы одну подроль',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const member = db.orgMembers.find((m) => m.id === memberId);
    if (!member) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Сотрудник организации не найден',
        statusCode: 404,
      });
    }

    member.subRoles = [...subRoles];
    const linkedUser = db.users.find((u) => u.id === member.userId);
    if (linkedUser) {
      linkedUser.orgSubRoles = [...subRoles];
      if (!linkedUser.activeOrgSubRole || !subRoles.includes(linkedUser.activeOrgSubRole)) {
        linkedUser.activeOrgSubRole = subRoles[0];
      }
      linkedUser.updatedAt = new Date().toISOString();
    }

    return {
      ...member,
      subRoles: [...member.subRoles],
    };
  },

  async createInviteLink(
    subRoles: OrgSubRole[],
  ): Promise<{ inviteUrl: string; expiresAt: string }> {
    if (subRoles.length === 0) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Выберите хотя бы одну подроль для приглашения',
        statusCode: 400,
      });
    }
    const code = generateAccessCode(8);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    return {
      inviteUrl: `careernav://auth/invite?code=${code}&roles=${subRoles.join(',')}`,
      expiresAt,
    };
  },

  async listCourses(params: PaginationParams): Promise<PaginatedResult<Course>> {
    const db = getMockDb();
    const orgId = getActiveOrganizationId();
    const courses = db.courses
      .filter((c) => c.organizationId === orgId || orgId === 'org_guap')
      .map((c) => ({
        ...c,
        specialtyIds: [...c.specialtyIds],
        skillTags: [...c.skillTags],
      }));

    return paginateItems(
      courses,
      params,
      (item, q) =>
        item.title.toLowerCase().includes(q) || item.shortDescription.toLowerCase().includes(q),
    );
  },

  async upsertCourse(course: Partial<Course> & { title: string }): Promise<Course> {
    const trimmedTitle = course.title.trim();
    if (trimmedTitle.length < 3) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Название курса должно содержать не менее 3 символов',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const orgId = getActiveOrganizationId();
    const org = db.organizations.find((o) => o.id === orgId);
    const nowIso = new Date().toISOString();

    if (course.id) {
      const existing = db.courses.find((c) => c.id === course.id);
      if (!existing) {
        throw new ApiError({
          code: 'NOT_FOUND',
          message: 'Курс не найден',
          statusCode: 404,
        });
      }
      existing.title = trimmedTitle;
      if (course.shortDescription !== undefined) {
        existing.shortDescription = course.shortDescription;
      }
      if (course.level !== undefined) {
        existing.level = course.level;
      }
      if (course.durationHours !== undefined) {
        existing.durationHours = course.durationHours;
      }
      if (course.specialtyIds !== undefined) {
        existing.specialtyIds = [...course.specialtyIds];
      }
      if (course.skillTags !== undefined) {
        existing.skillTags = [...course.skillTags];
      }
      if (course.status !== undefined) {
        existing.status = course.status;
      }
      if (course.hasCertificate !== undefined) {
        existing.hasCertificate = course.hasCertificate;
      }
      existing.updatedAt = nowIso;
      return {
        ...existing,
        specialtyIds: [...existing.specialtyIds],
        skillTags: [...existing.skillTags],
      };
    }

    const newCourseId = nextMockId('course');
    const created: Course = {
      id: newCourseId,
      organizationId: course.organizationId ?? orgId,
      organizationName: course.organizationName ?? org?.shortName ?? 'ГУАП',
      title: trimmedTitle,
      shortDescription:
        course.shortDescription ??
        'Практическая профессиональная проба для абитуриентов и студентов.',
      level: course.level ?? 'SCHOOL',
      durationHours: course.durationHours ?? 4,
      specialtyIds: course.specialtyIds ? [...course.specialtyIds] : [],
      skillTags: course.skillTags ? [...course.skillTags] : ['Системное проектирование'],
      status: course.status ?? 'DRAFT',
      lessonsCount: course.lessonsCount ?? 1,
      hasCertificate: course.hasCertificate ?? true,
      updatedAt: nowIso,
    };

    db.courses.unshift(created);
    db.lessonsByCourseId[newCourseId] = [
      {
        id: nextMockId('les'),
        courseId: newCourseId,
        order: 1,
        title: 'Вводный модуль профпробы',
        type: 'THEORY',
        durationMinutes: 20,
        theoryMarkdown: `# ${created.title}\nОзнакомьтесь с описанием инженерной задачи.`,
        isCompleted: false,
      },
    ];

    return {
      ...created,
      specialtyIds: [...created.specialtyIds],
      skillTags: [...created.skillTags],
    };
  },

  async publishCourse(courseId: string): Promise<Course> {
    const db = getMockDb();
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Курс для публикации не найден',
        statusCode: 404,
      });
    }

    course.status = 'PUBLISHED';
    course.updatedAt = new Date().toISOString();
    return {
      ...course,
      specialtyIds: [...course.specialtyIds],
      skillTags: [...course.skillTags],
    };
  },

  async listReviewQueue(params: PaginationParams): Promise<PaginatedResult<AssignmentSubmission>> {
    const db = getMockDb();
    const queue = db.submissions
      .filter(
        (s) =>
          s.status === 'MANUAL_PENDING' ||
          s.status === 'APPEALED' ||
          s.status === 'ACCEPTED' ||
          s.status === 'REVISION_REQUIRED',
      )
      .map((s) => ({
        ...s,
        attachmentUrls: [...s.attachmentUrls],
        rubricScores: s.rubricScores.map((r) => ({ ...r })),
      }));

    return paginateItems(
      queue,
      params,
      (item, q) =>
        item.studentName.toLowerCase().includes(q) ||
        (item.textAnswer?.toLowerCase().includes(q) ?? false),
    );
  },

  async submitReviewDecision(input: OrgReviewInput): Promise<AssignmentSubmission> {
    const parsed = orgReviewSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Проверьте заполнение рубрики и комментария',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const submission = db.submissions.find((s) => s.id === parsed.data.submissionId);
    if (!submission) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Работа для проверки не найдена',
        statusCode: 404,
      });
    }

    const reviewer = getActiveReviewerUser();
    const nowIso = new Date().toISOString();
    const totalScore = parsed.data.rubricScores.reduce((sum, item) => sum + item.score, 0);

    submission.status = parsed.data.decision;
    submission.rubricScores = parsed.data.rubricScores.map((r) => ({ ...r }));
    submission.totalScore = totalScore;
    submission.feedbackComment = parsed.data.feedbackComment;
    submission.reviewerId = reviewer.id;
    submission.reviewedAt = nowIso;

    const assignment = db.assignments.find((a) => a.id === submission.assignmentId);
    if (parsed.data.decision === 'ACCEPTED' && assignment) {
      markLessonCompletedForStudent(submission.studentId, assignment.courseId, assignment.lessonId);
    }

    db.notifications.unshift({
      id: nextMockId('notif'),
      userId: submission.studentId,
      category: 'LEARNING',
      title:
        parsed.data.decision === 'ACCEPTED'
          ? 'Практическая работа принята преподавателем'
          : 'Работа возвращена на доработку',
      body:
        parsed.data.feedbackComment ||
        `Итоговая оценка по рубрике: ${totalScore} б. Проверяющий: ${reviewer.fullName}.`,
      status: 'UNREAD',
      deepLink: `careernav://student/submissions/${submission.id}`,
      createdAt: nowIso,
    });

    return {
      ...submission,
      attachmentUrls: [...submission.attachmentUrls],
      rubricScores: submission.rubricScores.map((r) => ({ ...r })),
    };
  },

  async listGroups(params: PaginationParams): Promise<PaginatedResult<StudentGroup>> {
    const db = getMockDb();
    const orgId = getActiveOrganizationId();
    const groups = db.studentGroups
      .filter((g) => g.organizationId === orgId)
      .map((g) => ({ ...g }));

    return paginateItems(
      groups,
      params,
      (item, q) => item.name.toLowerCase().includes(q) || item.inviteCode.toLowerCase().includes(q),
    );
  },

  async regenerateGroupInviteCode(groupId: string): Promise<StudentGroup> {
    const db = getMockDb();
    const group = db.studentGroups.find((g) => g.id === groupId);
    if (!group) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Учебная группа не найдена',
        statusCode: 404,
      });
    }

    group.inviteCode = generateAccessCode(6);
    return { ...group };
  },

  async listEnrollmentRequests(
    params: PaginationParams,
  ): Promise<PaginatedResult<EnrollmentRequest>> {
    const db = getMockDb();
    const orgId = getActiveOrganizationId();
    const requests = db.enrollmentRequests
      .filter((r) => r.organizationId === orgId)
      .map((r) => ({ ...r }));

    return paginateItems(
      requests,
      params,
      (item, q) =>
        item.studentName.toLowerCase().includes(q) ||
        item.specialtyCode.toLowerCase().includes(q) ||
        item.specialtyTitle.toLowerCase().includes(q),
    );
  },

  async decideEnrollmentRequest(
    requestId: string,
    decision: 'CONFIRMED' | 'REJECTED',
    comment?: string,
  ): Promise<EnrollmentRequest> {
    const db = getMockDb();
    const req = db.enrollmentRequests.find((r) => r.id === requestId);
    if (!req) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Заявка на подтверждение поступления не найдена',
        statusCode: 404,
      });
    }

    const nowIso = new Date().toISOString();
    req.status = decision;
    req.reviewerComment = comment;
    req.decidedAt = nowIso;

    const studentProfile = db.studentProfiles[req.studentId];
    if (studentProfile) {
      studentProfile.enrollmentStatus = decision;
      if (decision === 'CONFIRMED') {
        studentProfile.enrolledOrganizationId = req.organizationId;
        studentProfile.enrolledSpecialtyId = req.specialtyId;
      }
    }

    db.notifications.unshift({
      id: nextMockId('notif'),
      userId: req.studentId,
      category: 'ADMISSION',
      title:
        decision === 'CONFIRMED'
          ? 'Поступление в ГУАП подтверждено'
          : 'Заявка на подтверждение поступления отклонена',
      body:
        comment ??
        (decision === 'CONFIRMED'
          ? `Открыт доступ к стажировкам по направлению ${req.specialtyCode}.`
          : 'Проверьте прикреплённые документы и подайте заявку повторно.'),
      status: 'UNREAD',
      createdAt: nowIso,
    });

    return { ...req };
  },

  async updateSpecialtyCutoff(
    specialtyId: string,
    cutoffScoreLastYear: number,
  ): Promise<Specialty> {
    if (cutoffScoreLastYear < 90 || cutoffScoreLastYear > 310) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Проходной балл должен находиться в диапазоне от 90 до 310',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const specialty = db.specialties.find((s) => s.id === specialtyId);
    if (!specialty) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Специальность не найдена',
        statusCode: 404,
      });
    }

    specialty.cutoffScoreLastYear = Math.round(cutoffScoreLastYear);
    return {
      ...specialty,
      requiredExams: [...specialty.requiredExams],
      keySkills: [...specialty.keySkills],
    };
  },
};
