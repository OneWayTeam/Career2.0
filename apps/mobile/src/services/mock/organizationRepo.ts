import {
  ApiError,
  type OrgDashboardMetrics,
  type OrganizationRepository,
  type PaginatedResult,
  type PaginationParams,
} from '@career-nav/api-contracts';
import { generateAccessCode } from '@career-nav/domain';
import type {
  Assignment,
  AssignmentCheckMode,
  AssignmentSubmission,
  Course,
  CourseStatus,
  EnrollmentRequest,
  Lesson,
  LessonAttachment,
  LessonType,
  OrgMember,
  OrgSubRole,
  RubricCriterion,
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
          ? `Заявка подтверждена приёмной комиссией Колледжа ГУАП по направлению ${req.specialtyCode}.`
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
    const isGpa = cutoffScoreLastYear >= 3.0 && cutoffScoreLastYear <= 5.0;
    const isLegacyEge = cutoffScoreLastYear >= 90 && cutoffScoreLastYear <= 310;
    if (!Number.isFinite(cutoffScoreLastYear) || (!isGpa && !isLegacyEge)) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Проходной балл аттестата должен быть в диапазоне от 3.00 до 5.00',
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

    specialty.cutoffScoreLastYear = isGpa
      ? Math.round(cutoffScoreLastYear * 100) / 100
      : Math.round(cutoffScoreLastYear);
    return {
      ...specialty,
      requiredExams: [...specialty.requiredExams],
      keySkills: [...specialty.keySkills],
    };
  },

  async getCourseEditorBundle(courseId: string): Promise<CourseEditorBundle | null> {
    return getCourseEditorBundle(courseId);
  },

  async saveCourseConstructor(input: CourseConstructorInput): Promise<Course> {
    return saveCourseConstructor(input);
  },

  async getOrgAdmissions(params: PaginationParams): Promise<PaginatedResult<EnrollmentRequest>> {
    return mockOrganizationRepository.listEnrollmentRequests(params);
  },

  async updateSpecialtyQuota(
    input: SpecialtyAdmissionQuotaInput,
  ): Promise<SpecialtyQuotaUpdateResult> {
    return updateSpecialtyAdmissionQuota(input);
  },
};

export type CourseTargetGrades = '8-9' | '10-11';
export type CourseDeliveryFormat = 'ONLINE' | 'OFFLINE';

export interface CourseFormatMeta {
  format: CourseDeliveryFormat;
  isOnline: boolean;
  badgeLabel: 'Онлайн' | 'Офлайн';
  detailLabel: string;
}

export function getCourseDeliveryFormat(courseId: string): CourseDeliveryFormat {
  const db = getMockDb();
  return db.courseFormatByCourseId[courseId] ?? 'ONLINE';
}

export function getCourseFormatMeta(courseId: string): CourseFormatMeta {
  const format = getCourseDeliveryFormat(courseId);
  const isOnline = format === 'ONLINE';
  return {
    format,
    isOnline,
    badgeLabel: isOnline ? 'Онлайн' : 'Офлайн',
    detailLabel: isOnline ? 'Онлайн' : 'Офлайн · Кампус ГУАП',
  };
}

export interface CourseEditorLessonDraft {
  id?: string;
  title: string;
  type: LessonType;
  durationMinutes?: number;
  description?: string;
  theoryMarkdown?: string;
  videoUrl?: string;
  imageUrls?: string[];
  attachments?: LessonAttachment[];
}

export type CourseConstructorLessonInput = CourseEditorLessonDraft;

export interface CourseEditorAssignmentDraft {
  id?: string;
  title: string;
  instructions?: string;
  checkMode: AssignmentCheckMode;
  passingScore: number;
  rubric: RubricCriterion[];
}

export interface CourseConstructorInput {
  courseId?: string;
  title: string;
  shortDescription: string;
  specialtyId: string;
  targetGrades: CourseTargetGrades;
  deliveryFormat?: CourseDeliveryFormat;
  durationHours: number;
  status?: CourseStatus;
  lessons: CourseEditorLessonDraft[];
  assignments: CourseEditorAssignmentDraft[];
}

export interface CourseEditorBundle {
  course: Course;
  targetGrades: CourseTargetGrades;
  deliveryFormat: CourseDeliveryFormat;
  lessons: Lesson[];
  assignments: Assignment[];
}

export function getCourseEditorBundle(courseId: string): CourseEditorBundle | null {
  const db = getMockDb();
  const course = db.courses.find((c) => c.id === courseId);
  if (!course) {
    return null;
  }
  const lessons = (db.lessonsByCourseId[courseId] ?? []).map((lesson) => ({
    ...lesson,
    imageUrls: lesson.imageUrls ? [...lesson.imageUrls] : undefined,
    attachments: lesson.attachments?.map((attachment) => ({ ...attachment })),
    checklistItems: lesson.checklistItems?.map((item) => ({ ...item })),
  }));
  const assignments = db.assignments
    .filter((assignment) => assignment.courseId === courseId)
    .map((assignment) => ({
      ...assignment,
      rubric: assignment.rubric.map((criterion) => ({ ...criterion })),
    }));
  return {
    course: {
      ...course,
      specialtyIds: [...course.specialtyIds],
      skillTags: [...course.skillTags],
    },
    targetGrades: db.courseTargetGradesByCourseId[courseId] ?? '8-9',
    deliveryFormat: db.courseFormatByCourseId[courseId] ?? 'ONLINE',
    lessons,
    assignments,
  };
}

export async function saveCourseConstructor(input: CourseConstructorInput): Promise<Course> {
  const trimmedTitle = input.title.trim();
  if (trimmedTitle.length < 3) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      message: 'Название профпробы должно содержать не менее 3 символов',
      statusCode: 400,
    });
  }

  const durationHours = Math.max(1, Math.min(40, Math.round(input.durationHours || 4)));
  const db = getMockDb();
  const orgId = getActiveOrganizationId();
  const nowIso = new Date().toISOString();

  const specialty = db.specialties.find((s) => s.id === input.specialtyId);
  const specialtyIds = specialty ? [specialty.id] : [];
  const defaultSkillTags =
    specialty && specialty.keySkills.length > 0
      ? specialty.keySkills.slice(0, 2)
      : ['Алгоритмы и программирование'];

  let courseId = input.courseId;
  let targetCourse: Course | undefined;

  if (courseId) {
    targetCourse = db.courses.find((c) => c.id === courseId);
    if (!targetCourse) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Профпроба не найдена',
        statusCode: 404,
      });
    }
    targetCourse.title = trimmedTitle;
    targetCourse.shortDescription =
      input.shortDescription.trim() || 'Практическая профпроба Колледжа СПО ГУАП для школьников.';
    targetCourse.durationHours = durationHours;
    targetCourse.specialtyIds = specialtyIds;
    targetCourse.skillTags = defaultSkillTags;
    targetCourse.level = 'SCHOOL';
    targetCourse.organizationName = 'Колледж СПО ГУАП';
    if (input.status !== undefined) {
      targetCourse.status = input.status;
    }
    targetCourse.updatedAt = nowIso;
  } else {
    courseId = nextMockId('course');
    targetCourse = {
      id: courseId,
      organizationId: orgId,
      organizationName: 'Колледж СПО ГУАП',
      title: trimmedTitle,
      shortDescription:
        input.shortDescription.trim() || 'Практическая профпроба Колледжа СПО ГУАП для школьников.',
      level: 'SCHOOL',
      durationHours,
      specialtyIds,
      skillTags: defaultSkillTags,
      status: input.status ?? 'DRAFT',
      lessonsCount: Math.max(1, input.lessons.length),
      hasCertificate: true,
      updatedAt: nowIso,
    };
    db.courses.unshift(targetCourse);
  }

  const existingLessonsById = new Map(
    (db.lessonsByCourseId[courseId] ?? []).map((lesson) => [lesson.id, lesson]),
  );

  const normalizedLessons: Lesson[] =
    input.lessons.length > 0
      ? input.lessons.map((draft, index) => {
          const existing = draft.id ? existingLessonsById.get(draft.id) : undefined;
          const lessonTitle = draft.title.trim() || `Урок ${index + 1}`;
          const description = draft.description?.trim() || undefined;
          const explicitTheory =
            draft.theoryMarkdown !== undefined ? draft.theoryMarkdown.trim() : undefined;
          const theoryMarkdown =
            explicitTheory !== undefined
              ? explicitTheory || undefined
              : draft.type === 'THEORY'
                ? (existing?.theoryMarkdown ??
                  `# ${lessonTitle}\nУчебный материал профпробы Колледжа СПО ГУАП.`)
                : existing?.theoryMarkdown;
          const explicitVideoUrl = draft.videoUrl !== undefined ? draft.videoUrl.trim() : undefined;
          const videoUrl =
            explicitVideoUrl !== undefined
              ? explicitVideoUrl || undefined
              : draft.type === 'VIDEO'
                ? (existing?.videoUrl ??
                  `https://navigator.guap.ru/video/${courseId}-${index + 1}.mp4`)
                : existing?.videoUrl;
          const cleanedImages = (draft.imageUrls ?? [])
            .map((url) => url.trim())
            .filter((url) => url.length > 0);
          const cleanedAttachments: LessonAttachment[] = (draft.attachments ?? [])
            .filter((item) => item.name.trim().length > 0 && item.url.trim().length > 0)
            .map((item) => ({
              id: item.id || nextMockId('att'),
              name: item.name.trim(),
              url: item.url.trim(),
              kind: item.kind,
            }));
          const rawDuration = draft.durationMinutes ?? (draft.type === 'ASSIGNMENT' ? 35 : 20);
          const durationMinutes = Math.max(1, Math.min(240, Math.round(rawDuration || 20)));

          return {
            id: draft.id ?? nextMockId('les'),
            courseId: courseId as string,
            order: index + 1,
            title: lessonTitle,
            type: draft.type,
            durationMinutes,
            description,
            theoryMarkdown,
            videoUrl,
            videoTranscript: existing?.videoTranscript,
            imageUrls: cleanedImages.length > 0 ? cleanedImages : undefined,
            attachments: cleanedAttachments.length > 0 ? cleanedAttachments : undefined,
            checklistItems: existing?.checklistItems?.map((item) => ({ ...item })),
            isCompleted: existing?.isCompleted ?? false,
          };
        })
      : [
          {
            id: nextMockId('les'),
            courseId,
            order: 1,
            title: 'Знакомство с профессией',
            type: 'THEORY',
            durationMinutes: 20,
            description: 'Вводный обзор профессии и задач профпробы Колледжа СПО ГУАП.',
            theoryMarkdown: `# ${trimmedTitle}\nВводный урок профпробы Колледжа СПО ГУАП.`,
            isCompleted: false,
          },
        ];

  db.lessonsByCourseId[courseId] = normalizedLessons;
  targetCourse.lessonsCount = normalizedLessons.length;
  db.courseTargetGradesByCourseId[courseId] = input.targetGrades;
  db.courseFormatByCourseId[courseId] =
    input.deliveryFormat ?? db.courseFormatByCourseId[courseId] ?? 'ONLINE';

  const firstPracticeLessonId =
    normalizedLessons.find((l) => l.type === 'ASSIGNMENT')?.id ?? normalizedLessons[0]?.id ?? '';

  db.assignments = db.assignments.filter((a) => a.courseId !== courseId);
  const createdAssignments: Assignment[] = input.assignments.map((draft, idx) => {
    const rubric: RubricCriterion[] =
      draft.rubric.length > 0
        ? draft.rubric.map((criterion, cIdx) => ({
            id: criterion.id || nextMockId('rub'),
            title: criterion.title.trim() || `Критерий ${cIdx + 1}`,
            description: criterion.description.trim() || 'Оценка выполнения критерия профпробы',
            maxScore: Math.max(5, Math.round(criterion.maxScore || 25)),
          }))
        : [
            {
              id: nextMockId('rub'),
              title: 'Полнота выполнения практической задачи',
              description: 'Корректность и самостоятельность решения школьника',
              maxScore: 100,
            },
          ];
    const maxScore = rubric.reduce((sum, item) => sum + item.maxScore, 0);
    const passingScore = Math.max(1, Math.min(maxScore, Math.round(draft.passingScore || 70)));
    const assignmentId = draft.id ?? nextMockId('asgn');
    const targetLesson =
      normalizedLessons.filter((l) => l.type === 'ASSIGNMENT')[idx] ?? normalizedLessons[0];
    if (targetLesson) {
      targetLesson.assignmentId = assignmentId;
    }
    return {
      id: assignmentId,
      courseId: courseId as string,
      lessonId: targetLesson?.id ?? firstPracticeLessonId,
      title: draft.title.trim() || `Практическое задание ${idx + 1}`,
      instructions:
        draft.instructions?.trim() ||
        'Выполните практический шаг профпробы и прикрепите результат на проверку.',
      checkMode: draft.checkMode,
      maxScore,
      passingScore,
      rubric,
      allowFileUpload: draft.checkMode !== 'AUTO_TEST',
    };
  });
  db.assignments.push(...createdAssignments);

  return {
    ...targetCourse,
    specialtyIds: [...targetCourse.specialtyIds],
    skillTags: [...targetCourse.skillTags],
  };
}

export interface SpecialtyAdmissionQuotaInput {
  specialtyId: string;
  cutoffBudgetGpa: number;
  cutoffPaidGpa: number;
  budgetSeats: number;
  paidSeats: number;
}

export interface SpecialtyQuotaUpdateResult {
  specialty: Specialty;
  paidSeats: number;
}

export function getSpecialtyPaidSeats(specialtyId: string): number {
  const db = getMockDb();
  return db.paidSeatsBySpecialtyId[specialtyId] ?? 25;
}

export async function updateSpecialtyAdmissionQuota(
  input: SpecialtyAdmissionQuotaInput,
): Promise<SpecialtyQuotaUpdateResult> {
  if (
    !Number.isFinite(input.cutoffBudgetGpa) ||
    input.cutoffBudgetGpa < 3.0 ||
    input.cutoffBudgetGpa > 5.0
  ) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      message: 'Проходной балл аттестата (бюджет) должен быть от 3.00 до 5.00',
      statusCode: 400,
    });
  }

  if (
    !Number.isFinite(input.cutoffPaidGpa) ||
    input.cutoffPaidGpa < 3.0 ||
    input.cutoffPaidGpa > 5.0
  ) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      message: 'Проходной балл аттестата (платное) должен быть от 3.00 до 5.00',
      statusCode: 400,
    });
  }

  if (!Number.isInteger(input.budgetSeats) || input.budgetSeats < 0 || input.budgetSeats > 500) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      message: 'Количество бюджетных мест должно быть целым числом от 0 до 500',
      statusCode: 400,
    });
  }

  if (!Number.isInteger(input.paidSeats) || input.paidSeats < 0 || input.paidSeats > 500) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      message: 'Количество платных мест должно быть целым числом от 0 до 500',
      statusCode: 400,
    });
  }

  const db = getMockDb();
  const specialty = db.specialties.find((s) => s.id === input.specialtyId);
  if (!specialty) {
    throw new ApiError({
      code: 'NOT_FOUND',
      message: 'Специальность СПО ГУАП не найдена',
      statusCode: 404,
    });
  }

  specialty.cutoffScoreLastYear = Math.round(input.cutoffBudgetGpa * 100) / 100;
  specialty.cutoffPaidGpa = Math.round(input.cutoffPaidGpa * 100) / 100;
  specialty.budgetPlaces = input.budgetSeats;
  db.paidSeatsBySpecialtyId[specialty.id] = input.paidSeats;

  return {
    specialty: {
      ...specialty,
      requiredExams: [...specialty.requiredExams],
      keySkills: [...specialty.keySkills],
    },
    paidSeats: input.paidSeats,
  };
}
