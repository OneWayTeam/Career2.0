import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { hashPassword } from '../src/common';
import { type BootstrappedE2eContext, createE2eTestApp } from './helpers/in-memory-prisma';

const IDS = {
  studentA: '11111111-1111-4111-8111-111111111111',
  studentB: '22222222-2222-4222-8222-222222222222',
  studentEnrolled: '33333333-3333-4333-8333-333333333333',
  parentLinked: '44444444-4444-4444-8444-444444444444',
  orgAdminA: '55555555-5555-4555-8555-555555555555',
  methodistA: '66666666-6666-4666-8666-666666666666',
  curatorA: '77777777-7777-4777-8777-777777777777',
  reviewerA: '88888888-8888-4888-8888-888888888888',
  platformAdmin: '99999999-9999-4999-8999-999999999999',
  orgA: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  orgB: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  orgPending: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  memberReviewerRecord: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  diagnostic: 'e1111111-1111-4111-8111-111111111111',
  attemptB: 'e2222222-2222-4222-8222-222222222222',
  resultB: 'e3333333-3333-4333-8333-333333333333',
  courseA: 'f1111111-1111-4111-8111-111111111111',
  lessonAutoA: 'f2222222-2222-4222-8222-222222222222',
  assignmentAutoA: 'f3333333-3333-4333-8333-333333333333',
  lessonManualA: 'f4444444-4444-4444-8444-444444444444',
  assignmentManualA: 'f5555555-5555-4555-8555-555555555555',
  submissionB: 'f6666666-6666-4666-8666-666666666666',
  fileB: 'f7777777-7777-4777-8777-777777777777',
  vacancy1: 'f8888888-8888-4888-8888-888888888888',
  specialtyGuap: 'f9999999-9999-4999-8999-999999999999',
} as const;

describe('Backend Security & RBAC/IDOR E2E Suite (Section 13)', () => {
  let ctx: BootstrappedE2eContext;
  let tokens: {
    studentA: string;
    studentB: string;
    studentEnrolled: string;
    parentLinked: string;
    orgAdminA: string;
    methodistA: string;
    curatorA: string;
    reviewerA: string;
    platformAdmin: string;
  };

  beforeAll(async () => {
    ctx = await createE2eTestApp();
    const { prisma, signAccessToken } = ctx;
    const passwordHash = await hashPassword('GuapSecurePass123!');

    // Organizations: Org A (APPROVED), Org B (APPROVED), Org Pending (PENDING)
    await prisma.organization.create({
      data: {
        id: IDS.orgA,
        shortName: 'ГУАП',
        fullName:
          'Санкт-Петербургский государственный университет аэрокосмического приборостроения',
        inn: '7812003110',
        ogrn: '1027810232680',
        city: 'Санкт-Петербург',
        verificationStatus: 'APPROVED',
        verifiedAt: new Date(),
      },
    });
    await prisma.organization.create({
      data: {
        id: IDS.orgB,
        shortName: 'Колледж Партнёр Б',
        fullName: 'Технический колледж Партнёр Б',
        inn: '7801123456',
        city: 'Москва',
        verificationStatus: 'APPROVED',
        verifiedAt: new Date(),
      },
    });
    await prisma.organization.create({
      data: {
        id: IDS.orgPending,
        shortName: 'Новый ВУЗ',
        fullName: 'Новая образовательная организация на проверке',
        inn: '7802654321',
        city: 'Казань',
        verificationStatus: 'PENDING',
      },
    });

    prisma.specialties.set(IDS.specialtyGuap, {
      id: IDS.specialtyGuap,
      organizationId: IDS.orgA,
      code: '09.03.04',
      title: 'Программная инженерия',
      level: 'VO_BACHELOR',
      directionName: 'Информатика и вычислительная техника',
      instituteName: 'Институт №4 ГУАП',
      durationYears: new Prisma.Decimal('4.0'),
      description: 'Разработка программных систем',
      requiredExams: ['Математика', 'Информатика', 'Русский язык'],
      keySkills: ['TypeScript', 'Python', 'SQL'],
      averageJuniorSalaryRub: 135000,
      isActive: true,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Users & Profiles
    await prisma.user.create({
      data: {
        id: IDS.studentA,
        email: 'student.a@guap.test',
        passwordHash,
        fullName: 'Студент А (Не зачислен)',
        role: 'STUDENT',
      },
    });
    await prisma.studentProfile.create({
      data: {
        userId: IDS.studentA,
        enrollmentStatus: 'NOT_APPLIED',
        isMinor: true,
        educationStage: 'SCHOOL_10_11',
        xp: 0,
        level: 1,
      },
    });

    await prisma.user.create({
      data: {
        id: IDS.studentB,
        email: 'student.b@guap.test',
        passwordHash,
        fullName: 'Студент Б (Чужой профиль)',
        role: 'STUDENT',
      },
    });
    await prisma.studentProfile.create({
      data: {
        userId: IDS.studentB,
        enrollmentStatus: 'PENDING',
        isMinor: true,
        educationStage: 'SCHOOL_10_11',
        xp: 120,
        level: 1,
      },
    });

    await prisma.user.create({
      data: {
        id: IDS.studentEnrolled,
        email: 'student.enrolled@guap.test',
        passwordHash,
        fullName: 'Студент В (Зачислен в ГУАП)',
        role: 'STUDENT',
      },
    });
    await prisma.studentProfile.create({
      data: {
        userId: IDS.studentEnrolled,
        enrollmentStatus: 'ENROLLED',
        enrolledOrganizationId: IDS.orgA,
        enrolledSpecialtyId: IDS.specialtyGuap,
        educationStage: 'UNIVERSITY',
        xp: 500,
        level: 3,
      },
    });

    // Parent linked ONLY to Student A (NOT linked to Student B)
    await prisma.user.create({
      data: {
        id: IDS.parentLinked,
        email: 'parent.a@guap.test',
        passwordHash,
        fullName: 'Родитель Студента А',
        role: 'PARENT',
      },
    });
    await prisma.parentProfile.create({
      data: {
        userId: IDS.parentLinked,
        activeChildId: IDS.studentA,
      },
    });
    await prisma.parentChildLink.create({
      data: {
        parentId: IDS.parentLinked,
        studentId: IDS.studentA,
        status: 'ACTIVE',
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      },
    });

    // Org A Staff Members across distinct sub-roles
    await prisma.user.create({
      data: {
        id: IDS.orgAdminA,
        email: 'org.admin.a@guap.test',
        passwordHash,
        fullName: 'Администратор ГУАП',
        role: 'ORG_MEMBER',
      },
    });
    await prisma.orgMember.create({
      data: {
        userId: IDS.orgAdminA,
        organizationId: IDS.orgA,
        subRoles: ['ORG_ADMIN'],
        activeSubRole: 'ORG_ADMIN',
        status: 'ACTIVE',
      },
    });

    await prisma.user.create({
      data: {
        id: IDS.methodistA,
        email: 'methodist.a@guap.test',
        passwordHash,
        fullName: 'Методист ГУАП',
        role: 'ORG_MEMBER',
      },
    });
    await prisma.orgMember.create({
      data: {
        userId: IDS.methodistA,
        organizationId: IDS.orgA,
        subRoles: ['METHODIST'],
        activeSubRole: 'METHODIST',
        status: 'ACTIVE',
      },
    });

    await prisma.user.create({
      data: {
        id: IDS.curatorA,
        email: 'curator.a@guap.test',
        passwordHash,
        fullName: 'Куратор ГУАП',
        role: 'ORG_MEMBER',
      },
    });
    await prisma.orgMember.create({
      data: {
        userId: IDS.curatorA,
        organizationId: IDS.orgA,
        subRoles: ['CURATOR'],
        activeSubRole: 'CURATOR',
        status: 'ACTIVE',
      },
    });

    await prisma.user.create({
      data: {
        id: IDS.reviewerA,
        email: 'reviewer.a@guap.test',
        passwordHash,
        fullName: 'Преподаватель-проверяющий ГУАП',
        role: 'ORG_MEMBER',
      },
    });
    await prisma.orgMember.create({
      data: {
        id: IDS.memberReviewerRecord,
        userId: IDS.reviewerA,
        organizationId: IDS.orgA,
        subRoles: ['TEACHER_REVIEWER'],
        activeSubRole: 'TEACHER_REVIEWER',
        status: 'ACTIVE',
      },
    });

    await prisma.user.create({
      data: {
        id: IDS.platformAdmin,
        email: 'root.admin@guap.test',
        passwordHash,
        fullName: 'Платформенный Администратор',
        role: 'PLATFORM_ADMIN',
      },
    });

    // Seed Student B diagnostic attempt & result
    prisma.diagnostics.set(IDS.diagnostic, {
      id: IDS.diagnostic,
      slug: 'guap-career-104',
      title: 'Профориентационная диагностика ГУАП',
      version: 1,
      estimatedMinutes: 25,
      isActive: true,
      updatedAt: new Date(),
    });
    prisma.diagnosticAttempts.set(IDS.attemptB, {
      id: IDS.attemptB,
      diagnosticId: IDS.diagnostic,
      studentId: IDS.studentB,
      status: 'COMPLETED',
      currentQuestionIndex: 104,
      startedAt: new Date(),
      pausedAt: null,
      completedAt: new Date(),
    });
    prisma.diagnosticResults.set(IDS.resultB, {
      id: IDS.resultB,
      attemptId: IDS.attemptB,
      studentId: IDS.studentB,
      summary: 'Сильный инженерно-программный профиль',
      scoresSnapshot: { hardSkillScores: [], softSkillScores: [] },
      dominantTracks: ['Программная инженерия'],
      recommendedSpecialtyIds: [IDS.specialtyGuap],
      recommendedTrialIds: [IDS.courseA],
      calculatedAt: new Date(),
    });

    // Seed Course, AUTO Assignment (for idempotency test), MANUAL Assignment, and Student B Submission
    prisma.courses.set(IDS.courseA, {
      id: IDS.courseA,
      organizationId: IDS.orgA,
      createdByUserId: IDS.methodistA,
      title: 'Профпроба: Архитектура БПЛА и встроенных систем ГУАП',
      shortDescription: 'Практическое введение в программирование бортовых систем.',
      level: 'SCHOOL_10_11',
      durationHours: new Prisma.Decimal('6.0'),
      skillTags: ['C++', 'Python', 'Telemetry'],
      status: 'PUBLISHED',
      hasCertificate: false,
      isProTrial: true,
      publishedAt: new Date(),
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prisma.lessons.set(IDS.lessonAutoA, {
      id: IDS.lessonAutoA,
      courseId: IDS.courseA,
      moduleOrder: 1,
      moduleTitle: 'Модуль 1',
      orderIndex: 1,
      title: 'Автотест по телеметрии',
      type: 'ASSIGNMENT',
      durationMinutes: 20,
      theoryMarkdown: null,
      videoUrl: null,
      videoTranscript: null,
      checklistItems: null,
      deletedAt: null,
    });
    prisma.assignments.set(IDS.assignmentAutoA, {
      id: IDS.assignmentAutoA,
      courseId: IDS.courseA,
      lessonId: IDS.lessonAutoA,
      title: 'Контрольный квиз по протоколам БПЛА',
      instructions: 'Выберите верный ответ',
      evaluationMode: 'AUTO',
      maxScore: new Prisma.Decimal('100.00'),
      passingScore: new Prisma.Decimal('60.00'),
      allowFileUpload: false,
      autoTestSchema: {
        questions: [
          {
            id: 'q1',
            prompt: 'Какой протокол часто используется для телеметрии БПЛА?',
            options: ['MAVLink', 'SMTP', 'POP3'],
            correctOption: 'MAVLink',
            points: 100,
          },
        ],
      },
      deletedAt: null,
    });
    prisma.lessons.set(IDS.lessonManualA, {
      id: IDS.lessonManualA,
      courseId: IDS.courseA,
      moduleOrder: 1,
      moduleTitle: 'Модуль 1',
      orderIndex: 2,
      title: 'Практический кейс',
      type: 'ASSIGNMENT',
      durationMinutes: 40,
      theoryMarkdown: null,
      videoUrl: null,
      videoTranscript: null,
      checklistItems: null,
      deletedAt: null,
    });
    prisma.assignments.set(IDS.assignmentManualA, {
      id: IDS.assignmentManualA,
      courseId: IDS.courseA,
      lessonId: IDS.lessonManualA,
      title: 'Инженерный расчёт траектории',
      instructions: 'Опишите алгоритм посадки',
      evaluationMode: 'MANUAL',
      maxScore: new Prisma.Decimal('100.00'),
      passingScore: new Prisma.Decimal('70.00'),
      allowFileUpload: true,
      autoTestSchema: null,
      deletedAt: null,
    });
    prisma.assignmentSubmissions.set(IDS.submissionB, {
      id: IDS.submissionB,
      assignmentId: IDS.assignmentManualA,
      studentId: IDS.studentB,
      organizationId: IDS.orgA,
      attemptNumber: 1,
      idempotencyKey: 'seed-sub-b',
      textAnswer: 'Решение студента Б по посадке дрона',
      autoTestAnswers: null,
      attachmentFileIds: [],
      status: 'MANUAL_PENDING',
      totalScore: null,
      feedbackComment: null,
      appealReason: null,
      reviewerUserId: null,
      submittedAt: new Date(),
      reviewedAt: null,
    });

    // Seed Student B private file asset in S3/MinIO metadata
    await prisma.fileAsset.create({
      data: {
        id: IDS.fileB,
        ownerUserId: IDS.studentB,
        organizationId: null,
        bucket: 'career-nav-uploads',
        storageKey: `submission_attachment/${IDS.studentB}/${IDS.fileB}-portfolio.pdf`,
        originalFilename: 'portfolio.pdf',
        mimeType: 'application/pdf',
        sizeBytes: BigInt(128_000),
        sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        status: 'UPLOADED',
      },
    });

    // Seed VacancyCache for CareerController gating check
    prisma.vacancies.set(IDS.vacancy1, {
      id: IDS.vacancy1,
      source: 'HH_RU',
      externalId: 'hh-guap-intern-1',
      title: 'Стажёр-разработчик C++/Python (Аэрокосмические системы)',
      employerName: 'Индустриальный партнёр ГУАП',
      city: 'Санкт-Петербург',
      format: 'HYBRID',
      employmentType: 'INTERNSHIP',
      salaryFromRub: 75000,
      salaryToRub: 110000,
      specialtyCodes: ['09.03.04'],
      requiredSkills: ['Python', 'C++', 'Git'],
      externalUrl: 'https://spb.hh.ru/vacancy/1000001',
      isActive: true,
      publishedAt: new Date(),
      syncedAt: new Date(),
    });

    tokens = {
      studentA: await signAccessToken({
        id: IDS.studentA,
        email: 'student.a@guap.test',
        role: 'STUDENT',
      }),
      studentB: await signAccessToken({
        id: IDS.studentB,
        email: 'student.b@guap.test',
        role: 'STUDENT',
      }),
      studentEnrolled: await signAccessToken({
        id: IDS.studentEnrolled,
        email: 'student.enrolled@guap.test',
        role: 'STUDENT',
      }),
      parentLinked: await signAccessToken({
        id: IDS.parentLinked,
        email: 'parent.a@guap.test',
        role: 'PARENT',
      }),
      orgAdminA: await signAccessToken({
        id: IDS.orgAdminA,
        email: 'org.admin.a@guap.test',
        role: 'ORG_MEMBER',
      }),
      methodistA: await signAccessToken({
        id: IDS.methodistA,
        email: 'methodist.a@guap.test',
        role: 'ORG_MEMBER',
      }),
      curatorA: await signAccessToken({
        id: IDS.curatorA,
        email: 'curator.a@guap.test',
        role: 'ORG_MEMBER',
      }),
      reviewerA: await signAccessToken({
        id: IDS.reviewerA,
        email: 'reviewer.a@guap.test',
        role: 'ORG_MEMBER',
      }),
      platformAdmin: await signAccessToken({
        id: IDS.platformAdmin,
        email: 'root.admin@guap.test',
        role: 'PLATFORM_ADMIN',
      }),
    };
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('enforces global JwtAuthGuard + GlobalExceptionFilter + Helmet headers on unauthenticated requests', async () => {
    const res = await request(ctx.app.getHttpServer()).get('/api/v1/me');

    expect(res.status).toBe(401);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-correlation-id']).toBeDefined();
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
      },
      correlationId: res.headers['x-correlation-id'],
    });
  });

  it('(1) STUDENT A cannot access STUDENT B profile, diagnostic attempt/result, submission, or roadmap node (IDOR blocked -> 403)', async () => {
    const server = ctx.app.getHttpServer();

    // Student B roadmap initialized so Student B has real roadmap nodes
    const studentBRoadmapRes = await request(server)
      .get('/api/v1/roadmap')
      .set('Authorization', `Bearer ${tokens.studentB}`);
    expect(studentBRoadmapRes.status).toBe(200);
    const studentBNodeId: string = studentBRoadmapRes.body.data.nodes[0].id;

    // 1a. Student A tries to read Student B's diagnostic attempt -> 403
    const attemptRes = await request(server)
      .get(`/api/v1/diagnostics/attempts/${IDS.attemptB}`)
      .set('Authorization', `Bearer ${tokens.studentA}`);
    expect(attemptRes.status).toBe(403);
    expect(attemptRes.body).toMatchObject({
      success: false,
      error: { code: 'FORBIDDEN' },
    });

    // 1b. Student A tries to read Student B's diagnostic result -> 403
    const resultRes = await request(server)
      .get(`/api/v1/diagnostics/results/${IDS.resultB}`)
      .set('Authorization', `Bearer ${tokens.studentA}`);
    expect(resultRes.status).toBe(403);
    expect(resultRes.body.error.code).toBe('FORBIDDEN');

    // 1c. Student A tries to read Student B's assignment submission -> 403
    const submissionRes = await request(server)
      .get(`/api/v1/submissions/${IDS.submissionB}`)
      .set('Authorization', `Bearer ${tokens.studentA}`);
    expect(submissionRes.status).toBe(403);
    expect(submissionRes.body.error.code).toBe('FORBIDDEN');

    // 1d. Student A tries to view or complete Student B's roadmap node -> 403
    const roadmapNodeRes = await request(server)
      .get(`/api/v1/roadmap/nodes/${studentBNodeId}`)
      .set('Authorization', `Bearer ${tokens.studentA}`);
    expect(roadmapNodeRes.status).toBe(403);

    // 1e. Student A cannot read Student B's child overview via parent endpoint -> 403
    const profileViaParentRes = await request(server)
      .get(`/api/v1/parent/children/${IDS.studentB}/overview`)
      .set('Authorization', `Bearer ${tokens.studentA}`);
    expect(profileViaParentRes.status).toBe(403);
  });

  it('(2) PARENT cannot view unlinked child overview or diagnostic report (ParentChildGuard -> 403)', async () => {
    const server = ctx.app.getHttpServer();

    // Unlinked Student B -> 403 on overview
    const unlinkedOverview = await request(server)
      .get(`/api/v1/parent/children/${IDS.studentB}/overview`)
      .set('Authorization', `Bearer ${tokens.parentLinked}`);
    expect(unlinkedOverview.status).toBe(403);
    expect(unlinkedOverview.body).toMatchObject({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'No active parent-child link found',
      },
    });

    // Unlinked Student B -> 403 on diagnostic-report
    const unlinkedReport = await request(server)
      .get(`/api/v1/parent/children/${IDS.studentB}/diagnostic-report`)
      .set('Authorization', `Bearer ${tokens.parentLinked}`);
    expect(unlinkedReport.status).toBe(403);
    expect(unlinkedReport.body.error.code).toBe('FORBIDDEN');

    // Positive control: actively linked Student A -> 200 on overview
    const linkedOverview = await request(server)
      .get(`/api/v1/parent/children/${IDS.studentA}/overview`)
      .set('Authorization', `Bearer ${tokens.parentLinked}`);
    expect(linkedOverview.status).toBe(200);
    expect(linkedOverview.body.success).toBe(true);
    expect(linkedOverview.body.data.student.id).toBe(IDS.studentA);
  });

  it('(3) ORG_MEMBER of Org A cannot access Org B data (OrgMembershipGuard tenant isolation -> 403)', async () => {
    const server = ctx.app.getHttpServer();

    // Org A admin attempting to read Org B analytics -> 403
    const crossTenantRes = await request(server)
      .get(`/api/v1/org/${IDS.orgB}/analytics/overview`)
      .set('Authorization', `Bearer ${tokens.orgAdminA}`);
    expect(crossTenantRes.status).toBe(403);
    expect(crossTenantRes.body).toMatchObject({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Active organization membership is required',
      },
    });

    // Positive control: Org A admin reading own Org A analytics -> 200
    const ownOrgRes = await request(server)
      .get(`/api/v1/org/${IDS.orgA}/analytics/overview`)
      .set('Authorization', `Bearer ${tokens.orgAdminA}`);
    expect(ownOrgRes.status).toBe(200);
    expect(ownOrgRes.body.success).toBe(true);
    expect(ownOrgRes.body.data.organizationId).toBe(IDS.orgA);
  });

  it('(4) METHODIST cannot call PLATFORM_ADMIN endpoint GET /api/v1/admin/organizations/pending (RolesGuard -> 403)', async () => {
    const server = ctx.app.getHttpServer();

    const forbiddenRes = await request(server)
      .get('/api/v1/admin/organizations/pending')
      .set('Authorization', `Bearer ${tokens.methodistA}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body).toMatchObject({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Insufficient role permissions',
      },
    });

    // Positive control: PLATFORM_ADMIN succeeds -> 200
    const adminRes = await request(server)
      .get('/api/v1/admin/organizations/pending')
      .set('Authorization', `Bearer ${tokens.platformAdmin}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.success).toBe(true);
    expect(Array.isArray(adminRes.body.data)).toBe(true);
  });

  it('(5) CURATOR cannot evaluate submissions POST /api/v1/org/:orgId/submissions/:id/evaluate (OrgSubRoles -> 403)', async () => {
    const res = await request(ctx.app.getHttpServer())
      .post(`/api/v1/org/${IDS.orgA}/submissions/${IDS.submissionB}/evaluate`)
      .set('Authorization', `Bearer ${tokens.curatorA}`)
      .send({
        decision: 'ACCEPTED',
        totalScore: 95,
        feedbackComment: 'Попытка оценки куратором без роли проверяющего',
      });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Insufficient organization sub-role permissions',
      },
    });
  });

  it('(6) TEACHER_REVIEWER cannot manage org member roles PATCH /api/v1/org/:orgId/members/:memberId/roles (OrgSubRoles -> 403)', async () => {
    const res = await request(ctx.app.getHttpServer())
      .patch(`/api/v1/org/${IDS.orgA}/members/${IDS.memberReviewerRecord}/roles`)
      .set('Authorization', `Bearer ${tokens.reviewerA}`)
      .send({
        subRoles: ['ORG_ADMIN', 'TEACHER_REVIEWER'],
        activeSubRole: 'ORG_ADMIN',
      });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Insufficient organization sub-role permissions',
      },
    });
  });

  it('(7) Non-ENROLLED student gets HTTP 403 on GET /api/v1/career/vacancies, while ENROLLED student gets HTTP 200', async () => {
    const server = ctx.app.getHttpServer();

    // NOT_APPLIED Student A -> 403
    const notAppliedRes = await request(server)
      .get('/api/v1/career/vacancies')
      .set('Authorization', `Bearer ${tokens.studentA}`);
    expect(notAppliedRes.status).toBe(403);
    expect(notAppliedRes.body.success).toBe(false);
    expect(notAppliedRes.body.error.code).toBe('FORBIDDEN');

    // PENDING Student B -> 403
    const pendingRes = await request(server)
      .get('/api/v1/career/vacancies')
      .set('Authorization', `Bearer ${tokens.studentB}`);
    expect(pendingRes.status).toBe(403);

    // ENROLLED Student -> 200 with real vacancies list
    const enrolledRes = await request(server)
      .get('/api/v1/career/vacancies')
      .set('Authorization', `Bearer ${tokens.studentEnrolled}`);
    expect(enrolledRes.status).toBe(200);
    expect(enrolledRes.body.success).toBe(true);
    expect(enrolledRes.body.data.items).toHaveLength(1);
    expect(enrolledRes.body.data.items[0].id).toBe(IDS.vacancy1);
  });

  it('(8) Substituted file ID returns HTTP 403 on GET /api/v1/storage/files/:id/download-url (IDOR blocked)', async () => {
    const server = ctx.app.getHttpServer();

    // Student A requests presigned download URL for Student B's private file -> 403
    const idorRes = await request(server)
      .get(`/api/v1/storage/files/${IDS.fileB}/download-url`)
      .set('Authorization', `Bearer ${tokens.studentA}`);
    expect(idorRes.status).toBe(403);
    expect(idorRes.body).toMatchObject({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Access denied: you do not own this private file asset',
      },
    });

    // Positive control: file owner Student B gets presigned URL -> 200
    const ownerRes = await request(server)
      .get(`/api/v1/storage/files/${IDS.fileB}/download-url`)
      .set('Authorization', `Bearer ${tokens.studentB}`);
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body.success).toBe(true);
    expect(ownerRes.body.data.fileId).toBe(IDS.fileB);
    expect(typeof ownerRes.body.data.downloadUrl).toBe('string');
  });

  it('(9) Duplicate request with same idempotency key or roadmap node does NOT double-create or double-award XP', async () => {
    const server = ctx.app.getHttpServer();

    // Part 9a: Assignment submission with identical Idempotency-Key
    const idemKey = 'idem-security-auto-quiz-001';
    const payload = {
      autoTestAnswers: { q1: 'MAVLink' },
    };

    const firstSubmit = await request(server)
      .post(`/api/v1/assignments/${IDS.assignmentAutoA}/submit`)
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .set('Idempotency-Key', idemKey)
      .send(payload);
    expect(firstSubmit.status).toBe(201);
    expect(firstSubmit.body.data.status).toBe('ACCEPTED');
    const createdSubmissionId: string = firstSubmit.body.data.id;

    const xpAfterFirstSubmit = ctx.prisma.studentProfiles.get(IDS.studentA)?.xp ?? 0;
    expect(xpAfterFirstSubmit).toBe(80);

    const duplicateSubmit = await request(server)
      .post(`/api/v1/assignments/${IDS.assignmentAutoA}/submit`)
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .set('Idempotency-Key', idemKey)
      .send(payload);
    expect(duplicateSubmit.status).toBe(201);
    expect(duplicateSubmit.body.data.id).toBe(createdSubmissionId);
    expect(duplicateSubmit.body.data.attemptNumber).toBe(1);

    const studentASubmissions = [...ctx.prisma.assignmentSubmissions.values()].filter(
      (s) => s.studentId === IDS.studentA && s.assignmentId === IDS.assignmentAutoA,
    );
    expect(studentASubmissions).toHaveLength(1);
    expect(ctx.prisma.studentProfiles.get(IDS.studentA)?.xp).toBe(80);

    // Part 9b: Roadmap node completion called twice does NOT double-award XP
    const roadmapRes = await request(server)
      .get('/api/v1/roadmap')
      .set('Authorization', `Bearer ${tokens.studentA}`);
    expect(roadmapRes.status).toBe(200);
    const firstNodeId: string = roadmapRes.body.data.nodes[0].id;
    const nodeReward: number = roadmapRes.body.data.nodes[0].xpReward;

    const firstComplete = await request(server)
      .post(`/api/v1/roadmap/nodes/${firstNodeId}/complete`)
      .set('Authorization', `Bearer ${tokens.studentA}`);
    expect(firstComplete.status).toBe(201);
    expect(firstComplete.body.data.xpAwarded).toBe(true);
    expect(firstComplete.body.data.xpAdded).toBe(nodeReward);
    expect(firstComplete.body.data.totalXp).toBe(80 + nodeReward);

    const duplicateComplete = await request(server)
      .post(`/api/v1/roadmap/nodes/${firstNodeId}/complete`)
      .set('Authorization', `Bearer ${tokens.studentA}`);
    expect(duplicateComplete.status).toBe(201);
    expect(duplicateComplete.body.data.xpAwarded).toBe(false);
    expect(duplicateComplete.body.data.xpAdded).toBe(0);
    expect(duplicateComplete.body.data.totalXp).toBe(80 + nodeReward);
  });
});
