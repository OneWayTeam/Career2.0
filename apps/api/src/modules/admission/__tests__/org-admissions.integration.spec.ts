import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { PrismaService } from '../../../database/prisma.service';

const dbUrl = process.env.ORG_ADMISSIONS_INTEGRATION_DATABASE_URL;
const testPassword = process.env.ORG_ADMISSIONS_INTEGRATION_PASSWORD;
const describeIf = dbUrl ? describe : describe.skip;

describeIf('Org admissions integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let orgId: string;
  let admissionsToken: string;
  let studentToken: string;
  let studentId: string;
  let studentName: string;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  let spo090207Id: string;
  let spo090201Id: string;
  const createdAppIds: string[] = [];

  const api = (
    method: 'get' | 'post' | 'patch',
    path: string,
    token?: string,
    body?: Record<string, unknown>,
  ) => {
    const req = request(app.getHttpServer())[method](`/api/v1${path}`);
    if (token) req.set('Authorization', `Bearer ${token}`);
    return body ? req.send(body) : req;
  };
  const unwrap = (res: request.Response) => res.body?.data ?? res.body;

  beforeAll(async () => {
    if (!dbUrl || !testPassword)
      throw new Error('Integration database URL and seed password are required');
    process.env.DATABASE_URL = dbUrl;
    const [{ AppModule }, { configureApp }, { PrismaService: PrismaSvc }, { deterministicUuid }] =
      await Promise.all([
        import('../../../app.module'),
        import('../../../main'),
        import('../../../database/prisma.service'),
        import('../../../../prisma/seed-data'),
      ]);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaSvc);
    orgId = deterministicUuid('org:guap');

    const [admLogin, stuLogin, student, specialties] = await Promise.all([
      api('post', '/auth/login', undefined, {
        email: 'org.admissions@guap-demo.ru',
        password: testPassword,
      }).expect(200),
      api('post', '/auth/login', undefined, {
        email: 'student@guap-demo.ru',
        password: testPassword,
      }).expect(200),
      prisma.user.findFirstOrThrow({
        where: { email: 'student@guap-demo.ru' },
        select: { id: true, fullName: true },
      }),
      prisma.specialty.findMany({
        where: { organizationId: orgId, code: { in: ['09.02.07', '09.02.01'] }, deletedAt: null },
        select: { id: true, code: true },
      }),
    ]);
    admissionsToken = admLogin.body.data.accessToken;
    studentToken = stuLogin.body.data.accessToken;
    studentId = student.id;
    studentName = student.fullName;
    spo090207Id = specialties.find((s) => s.code === '09.02.07')!.id;
    spo090201Id = specialties.find((s) => s.code === '09.02.01')!.id;
  }, 30_000);

  afterAll(async () => {
    if (prisma && createdAppIds.length > 0) {
      await prisma.enrollmentRequest.deleteMany({ where: { id: { in: createdAppIds } } });
    }
    await app?.close();
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
  });

  it('verifies enrollment lifecycle, counts, audits/notifications, reopen conflict, and ENROLLED guard', async () => {
    const startedAt = new Date();
    const dashBefore = unwrap(
      await api('get', `/org/${orgId}/dashboard`, admissionsToken).expect(200),
    );
    const overBefore = unwrap(
      await api('get', `/org/${orgId}/analytics/overview`, admissionsToken).expect(200),
    );

    const createRes = await api('post', '/admission/enrollment', studentToken, {
      organizationId: orgId,
      specialtyId: spo090207Id,
      baseGrade: 'GRADE_9',
      fundingType: 'BUDGET',
      gpa: 4.6,
      comment: 'Initial integration request',
    }).expect(201);
    const appId: string = unwrap(createRes).id;
    createdAppIds.push(appId);

    const listRes = await api(
      'get',
      `/org/${orgId}/applications?status=PENDING&specialtyId=${spo090207Id}&search=${encodeURIComponent(studentName)}`,
      admissionsToken,
    ).expect(200);
    const items = unwrap(listRes).items ?? unwrap(listRes);
    expect(items.some((item: { id: string }) => item.id === appId)).toBe(true);

    for (const [expectedStatus, status] of [
      ['PENDING', 'IN_REVIEW'],
      ['IN_REVIEW', 'RECOMMENDED'],
    ]) {
      await api('patch', `/org/${orgId}/applications/${appId}`, admissionsToken, {
        expectedStatus,
        status,
        comment: 'Application reviewed',
      }).expect(200);
      const [dashboard, overview] = await Promise.all([
        api('get', `/org/${orgId}/dashboard`, admissionsToken).expect(200),
        api('get', `/org/${orgId}/analytics/overview`, admissionsToken).expect(200),
      ]);
      expect(unwrap(dashboard).admissionApplications).toBe(dashBefore.admissionApplications + 1);
      expect(unwrap(overview).admissions.pendingAdmissions).toBe(
        overBefore.admissions.pendingAdmissions + 1,
      );
    }

    await api('patch', `/org/${orgId}/applications/${appId}`, admissionsToken, {
      expectedStatus: 'RECOMMENDED',
      status: 'REJECTED',
      comment: 'Missing scan',
    }).expect(200);
    await api('patch', `/org/${orgId}/applications/${appId}`, admissionsToken, {
      expectedStatus: 'PENDING',
      status: 'REJECTED',
      comment: 'Stale status check',
    }).expect(409);

    const dashRejected = unwrap(
      await api('get', `/org/${orgId}/dashboard`, admissionsToken).expect(200),
    );
    const overRejected = unwrap(
      await api('get', `/org/${orgId}/analytics/overview`, admissionsToken).expect(200),
    );
    expect(dashRejected.admissionApplications).toBe(dashBefore.admissionApplications);
    expect(overRejected.admissions.pendingAdmissions).toBe(overBefore.admissions.pendingAdmissions);
    expect(
      unwrap(await api('get', '/admission/status', studentToken).expect(200)).enrollmentStatus,
    ).toBe('REJECTED');

    const [notif, audit] = await Promise.all([
      prisma.notification.findFirst({
        where: { userId: studentId, createdAt: { gte: startedAt } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.findFirst({
        where: { organizationId: orgId, targetId: appId, createdAt: { gte: startedAt } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    expect(notif?.metadata).toMatchObject({ applicationId: appId, status: 'REJECTED' });
    expect(audit).toMatchObject({
      action: 'ADMISSION_APPLICATION_STATUS_UPDATED',
      metadata: { nextStatus: 'REJECTED' },
    });

    await api('patch', `/org/${orgId}/applications/${appId}`, admissionsToken, {
      expectedStatus: 'REJECTED',
      status: 'PENDING',
      comment: 'Reopened for review',
    }).expect(200);
    expect(
      unwrap(await api('get', `/org/${orgId}/dashboard`, admissionsToken).expect(200))
        .admissionApplications,
    ).toBe(dashBefore.admissionApplications + 1);

    await api('patch', `/org/${orgId}/applications/${appId}`, admissionsToken, {
      expectedStatus: 'PENDING',
      status: 'REJECTED',
      comment: 'Reject before concurrent reopen',
    }).expect(200);

    const [raceSubmit, raceReopen] = await Promise.all([
      api('post', '/admission/enrollment', studentToken, {
        organizationId: orgId,
        specialtyId: spo090207Id,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        gpa: 4.5,
      }),
      api('patch', `/org/${orgId}/applications/${appId}`, admissionsToken, {
        expectedStatus: 'REJECTED',
        status: 'PENDING',
        comment: 'Race reopen',
      }),
    ]);
    if (raceSubmit.status === 201) createdAppIds.push(unwrap(raceSubmit).id);
    expect([raceSubmit.status, raceReopen.status].sort()).toEqual([
      raceSubmit.status === 201 ? 201 : 200,
      409,
    ]);
    expect(await prisma.enrollmentRequest.count({ where: { studentId, status: 'PENDING' } })).toBe(
      1,
    );
    const activeId = raceSubmit.status === 201 ? unwrap(raceSubmit).id : appId;
    if (raceSubmit.status === 201) {
      await api('patch', `/org/${orgId}/applications/${appId}`, admissionsToken, {
        expectedStatus: 'REJECTED',
        status: 'PENDING',
        comment: 'Blocked reopen',
      }).expect(409);
    }
    await api('patch', `/org/${orgId}/applications/${activeId}`, admissionsToken, {
      expectedStatus: 'PENDING',
      status: 'REJECTED',
      comment: 'Clear active',
    }).expect(200);

    const profile = await prisma.studentProfile.findUniqueOrThrow({
      where: { userId: studentId },
      select: { enrollmentStatus: true },
    });
    await prisma.studentProfile.update({
      where: { userId: studentId },
      data: { enrollmentStatus: 'ENROLLED' },
    });
    try {
      await api('patch', `/org/${orgId}/applications/${appId}`, admissionsToken, {
        expectedStatus: 'REJECTED',
        status: 'PENDING',
        comment: 'Cannot reopen for an enrolled student',
      }).expect(409);
      const blocked = await api('post', '/admission/enrollment', studentToken, {
        organizationId: orgId,
        specialtyId: spo090207Id,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        gpa: 4.5,
      });
      expect([403, 409]).toContain(blocked.status);
    } finally {
      await prisma.studentProfile.update({
        where: { userId: studentId },
        data: { enrollmentStatus: profile.enrollmentStatus },
      });
    }
  });

  it('includes formerly hidden specialty in analytics and updates/restores quota via PATCH alias', async () => {
    const analytics = unwrap(
      await api('get', `/org/${orgId}/analytics`, admissionsToken).expect(200),
    );
    expect(analytics.specialties.map((s: { code: string }) => s.code)).toEqual(
      expect.arrayContaining(['09.02.07', '09.02.01']),
    );

    const quota = await prisma.specialtyPassingScore.findFirstOrThrow({
      where: {
        specialtyId: spo090201Id,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
      },
    });
    try {
      await api('patch', `/org/${orgId}/specialties/${spo090201Id}/admission`, admissionsToken, {
        year: quota.year,
        baseGrade: quota.baseGrade,
        budgetSeats: quota.placesCount + 1,
      }).expect(200);
      const pub = unwrap(await api('get', `/specialties/${spo090201Id}`).expect(200));
      const updated = pub.passingScores.find((q: { id: string }) => q.id === quota.id);
      expect(updated?.placesCount).toBe(quota.placesCount + 1);
    } finally {
      await api('patch', `/org/${orgId}/specialties/${spo090201Id}/admission`, admissionsToken, {
        year: quota.year,
        baseGrade: quota.baseGrade,
        budgetSeats: quota.placesCount,
      }).expect(200);
    }
  });
});
