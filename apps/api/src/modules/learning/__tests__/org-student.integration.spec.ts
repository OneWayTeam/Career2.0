import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { deterministicUuid } from '../../../../prisma/seed-data';

interface PassingScore {
  year: number;
  baseGrade: string;
  studyForm: string;
  fundingType: 'BUDGET' | 'PAID';
  passingScore: number;
  placesCount: number;
}

interface SpecialtyItem {
  id: string;
  code: string;
  passingScores: PassingScore[];
}

// Requires a disposable, migrated PostgreSQL database populated by db:seed.
const dbUrl = process.env.ORG_STUDENT_INTEGRATION_DATABASE_URL;
const describeIntegration = dbUrl ? describe : describe.skip;
const orgId = deterministicUuid('org:guap');

describeIntegration('Org-to-Student integration (Career2.0)', () => {
  let app: INestApplication;
  let prevDatabaseUrl: string | undefined;
  let methodistToken: string;
  let admissionsToken: string;
  let studentToken: string;

  const api = (method: 'get' | 'post' | 'patch' | 'delete', path: string, token?: string) => {
    const req = request(app.getHttpServer())[method](`/api/v1${path}`);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  const login = async (localPart: string, password: string): Promise<string> => {
    const res = await api('post', '/auth/login')
      .send({ email: `${localPart}@guap-demo.ru`, password })
      .expect(200);
    expect(res.body).toEqual(expect.objectContaining({ success: true }));
    expect(res.body.data).toEqual(expect.objectContaining({ accessToken: expect.any(String) }));
    return res.body.data.accessToken;
  };

  beforeAll(async () => {
    prevDatabaseUrl = process.env.DATABASE_URL;
    const password = process.env.ORG_STUDENT_INTEGRATION_PASSWORD;
    if (!dbUrl || !password)
      throw new Error('Integration database URL and seed password are required');
    process.env.DATABASE_URL = dbUrl;
    const [{ AppModule }, { configureApp }] = await Promise.all([
      import('../../../app.module'),
      import('../../../main'),
    ]);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    [methodistToken, admissionsToken, studentToken] = await Promise.all([
      login('org.methodist', password),
      login('org.admissions', password),
      login('student', password),
    ]);
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      if (prevDatabaseUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prevDatabaseUrl;
    }
  });

  it('publishes an offline pro-trial course and lesson to student endpoints and cleans up', async () => {
    const title = `Offline Trial ${Date.now()}`;
    const lessonPayload = {
      title: 'Introductory Offline Session',
      type: 'THEORY',
      orderIndex: 1,
      moduleOrder: 1,
      moduleTitle: 'Getting Started',
      durationMinutes: 5,
      description: 'Overview of the offline career trial.',
      theoryMarkdown: '# Welcome\n\nSynthetic theory lesson body.',
      imageUrls: ['https://media.example.test/trials/cover.png'],
      attachments: [
        {
          name: 'guide.pdf',
          url: 'https://files.example.test/trials/guide.pdf',
          kind: 'FILE',
          mimeType: 'application/pdf',
        },
      ],
    };
    let courseId: string | undefined;
    let published = false;

    try {
      const courseRes = await api('post', `/org/${orgId}/courses`, methodistToken)
        .send({
          title,
          shortDescription: 'Practical offline trial course for 9th grade.',
          level: 'SCHOOL_9',
          durationHours: 1,
          isProTrial: true,
          deliveryFormat: 'OFFLINE',
        })
        .expect(201);
      courseId = courseRes.body.data.id;

      const lessonRes = await api(
        'post',
        `/org/${orgId}/courses/${courseId}/lessons`,
        methodistToken,
      )
        .send(lessonPayload)
        .expect(201);
      const lessonId: string = lessonRes.body.data.id;

      const hiddenRes = await api(
        'get',
        `/trials?search=${encodeURIComponent(title)}`,
        studentToken,
      ).expect(200);
      expect(hiddenRes.body).toEqual(
        expect.objectContaining({ success: true, meta: expect.any(Object) }),
      );
      expect(hiddenRes.body.data).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ id: courseId })]),
      );
      await api('get', `/lessons/${lessonId}`, studentToken).expect(403);

      await api('post', `/org/${orgId}/courses/${courseId}/publish`, methodistToken).expect(201);
      published = true;

      const listedRes = await api(
        'get',
        `/trials?search=${encodeURIComponent(title)}`,
        studentToken,
      ).expect(200);
      expect(listedRes.body).toEqual(
        expect.objectContaining({ success: true, meta: expect.any(Object) }),
      );
      expect(listedRes.body.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: courseId, title, deliveryFormat: 'OFFLINE' }),
        ]),
      );

      const detailRes = await api('get', `/trials/${courseId}`, studentToken).expect(200);
      expect(detailRes.body).toEqual(expect.objectContaining({ success: true }));
      expect(detailRes.body.meta).toBeUndefined();
      expect(detailRes.body.data).toEqual(
        expect.objectContaining({
          id: courseId,
          title,
          deliveryFormat: 'OFFLINE',
          lessons: expect.arrayContaining([
            expect.objectContaining({ id: lessonId, title: lessonPayload.title }),
          ]),
        }),
      );

      const studentLessonRes = await api('get', `/lessons/${lessonId}`, studentToken).expect(200);
      expect(studentLessonRes.body).toEqual(expect.objectContaining({ success: true }));
      expect(studentLessonRes.body.meta).toBeUndefined();
      expect(studentLessonRes.body.data).toEqual(
        expect.objectContaining({
          id: lessonId,
          title: lessonPayload.title,
          type: lessonPayload.type,
          description: lessonPayload.description,
          theoryMarkdown: lessonPayload.theoryMarkdown,
          imageUrls: lessonPayload.imageUrls,
        }),
      );
      expect(studentLessonRes.body.data.attachments).toMatchObject(lessonPayload.attachments);
    } finally {
      if (courseId && published) {
        await api('post', `/org/${orgId}/courses/${courseId}/unpublish`, methodistToken).expect(
          201,
        );
      }
      if (courseId) {
        await api('delete', `/org/${orgId}/courses/${courseId}`, methodistToken).expect(200);
      }
    }
  });

  it('updates specialty quota, reflects changes in public list and calculator, and restores baseline', async () => {
    const orgRes = await api('get', `/org/${orgId}/specialties`, admissionsToken).expect(200);
    const specialties: SpecialtyItem[] = orgRes.body.data;
    const specialty = specialties.find((item) => item.code === '09.02.07');
    if (!specialty) throw new Error('Seeded specialty 09.02.07 not found');

    const matchesSpo = (score: PassingScore, fundingType: 'BUDGET' | 'PAID') =>
      score.baseGrade === 'GRADE_9' &&
      score.studyForm === 'FULL_TIME' &&
      score.fundingType === fundingType &&
      score.placesCount > 0;
    const paid = specialty.passingScores.find(
      (s) =>
        matchesSpo(s, 'PAID') &&
        specialty.passingScores.some((b) => b.year === s.year && matchesSpo(b, 'BUDGET')),
    );
    const budget =
      paid && specialty.passingScores.find((b) => b.year === paid.year && matchesSpo(b, 'BUDGET'));
    if (!paid || !budget)
      throw new Error('Expected GRADE_9 FULL_TIME BUDGET and PAID scores in same year');

    const year = paid.year;
    const listPath = `/specialties?organizationId=${orgId}&search=09.02.07`;
    const chancePath = (fundingType: 'BUDGET' | 'PAID') =>
      `/specialties/${specialty.id}/admission-chance?baseGrade=GRADE_9&fundingType=${fundingType}&gpa=4.2&year=${year}`;

    const baseList = await api('get', listPath, studentToken).expect(200);
    expect(baseList.body).toEqual(
      expect.objectContaining({ success: true, meta: expect.any(Object) }),
    );
    expect(baseList.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: specialty.id, code: '09.02.07' })]),
    );

    const baseChance = await api('get', chancePath('PAID'), studentToken).expect(200);
    expect(baseChance.body).toEqual(expect.objectContaining({ success: true }));
    expect(baseChance.body.meta).toBeUndefined();
    expect(baseChance.body.data).toEqual(
      expect.objectContaining({
        cutoffScore: paid.passingScore,
        placesCount: paid.placesCount,
        fundingType: 'PAID',
        referenceYear: year,
      }),
    );

    const updatedPaidGpa = paid.passingScore === 4.5 ? 4.4 : 4.5;
    try {
      await api('patch', `/org/${orgId}/specialties/${specialty.id}/quota`, admissionsToken)
        .send({
          year,
          baseGrade: 'GRADE_9',
          studyForm: 'FULL_TIME',
          cutoffPaidGpa: updatedPaidGpa,
          cutoffBudgetGpa: budget.passingScore,
          budgetSeats: 0,
          paidSeats: paid.placesCount,
        })
        .expect(200);

      const updatedList = await api('get', listPath, studentToken).expect(200);
      expect(updatedList.body).toEqual(
        expect.objectContaining({ success: true, meta: expect.any(Object) }),
      );
      expect(updatedList.body.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: specialty.id,
            passingScores: expect.arrayContaining([
              expect.objectContaining({
                year,
                baseGrade: 'GRADE_9',
                studyForm: 'FULL_TIME',
                fundingType: 'PAID',
                passingScore: updatedPaidGpa,
                placesCount: paid.placesCount,
              }),
              expect.objectContaining({
                year,
                baseGrade: 'GRADE_9',
                studyForm: 'FULL_TIME',
                fundingType: 'BUDGET',
                passingScore: budget.passingScore,
                placesCount: 0,
              }),
            ]),
          }),
        ]),
      );

      const paidChance = await api('get', chancePath('PAID'), studentToken).expect(200);
      expect(paidChance.body).toEqual(expect.objectContaining({ success: true }));
      expect(paidChance.body.data).toEqual(
        expect.objectContaining({
          cutoffScore: updatedPaidGpa,
          placesCount: paid.placesCount,
          fundingType: 'PAID',
          referenceYear: year,
        }),
      );

      const budgetChance = await api('get', chancePath('BUDGET'), studentToken).expect(200);
      expect(budgetChance.body).toEqual(expect.objectContaining({ success: true }));
      expect(budgetChance.body.data).toEqual(
        expect.objectContaining({
          cutoffScore: budget.passingScore,
          placesCount: 0,
          fundingType: 'BUDGET',
          referenceYear: year,
        }),
      );
    } finally {
      await api('patch', `/org/${orgId}/specialties/${specialty.id}/quota`, admissionsToken)
        .send({
          year,
          baseGrade: 'GRADE_9',
          studyForm: 'FULL_TIME',
          cutoffPaidGpa: paid.passingScore,
          cutoffBudgetGpa: budget.passingScore,
          budgetSeats: budget.placesCount,
          paidSeats: paid.placesCount,
        })
        .expect(200);
    }
  });
});
