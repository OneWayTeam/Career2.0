import {
  type AdmissionBaseGrade,
  type EducationStage,
  type EnrollmentRequestStatus,
  type FundingType,
  Prisma,
  type PrismaClient,
  type StudentEnrollmentStatus,
  type SubmissionStatus,
} from '@prisma/client';
import { deterministicUuid, hashPasswordScrypt } from './seed-data';

const MOSCOW_OFFSET_MS = 3 * 60 * 60 * 1000;

function createMoscowTimeHelpers(now: Date) {
  const nowMs = now.getTime();
  const local = new Date(nowMs + MOSCOW_OFFSET_MS);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  const day = local.getUTCDate();

  const monthStartMs = Date.UTC(year, month, 1) - MOSCOW_OFFSET_MS;
  const todayStartMs = Date.UTC(year, month, day) - MOSCOW_OFFSET_MS;

  const inCurrentMonth = (hoursAgo: number): Date => {
    const candidate = nowMs - hoursAgo * 60 * 60 * 1000;
    const clamped = Math.max(monthStartMs + 60_000, Math.min(nowMs - 30_000, candidate));
    return new Date(clamped);
  };

  const inToday = (minutesAgo: number): Date => {
    const candidate = nowMs - minutesAgo * 60 * 1000;
    const clamped = Math.max(todayStartMs + 60_000, Math.min(nowMs - 15_000, candidate));
    return new Date(clamped);
  };

  return { inCurrentMonth, inToday };
}

export interface ShowcaseSeedContext {
  prisma: PrismaClient;
  defaultPassword: string;
  guapOrgId: string;
  diagnosticId: string;
  primaryGroupId: string;
  studentUserId: string;
  student2UserId: string;
  curatorUserId: string;
  reviewerUserId: string;
  admissionsUserId: string;
  orgAdminUserId: string;
  specialtyIdByCode: Record<string, string>;
  trialCourseId: string;
  offlineTrialCourseId: string;
  aiAssignmentId: string;
  aiRubricId: string;
  aiCriteriaIds: [string, string, string];
  offlineManualAssignmentId: string;
  offlineCriteriaIds: [string, string, string];
  now?: Date;
}

interface DemoStudentSpec {
  key: string;
  email: string;
  fullName: string;
  phone: string;
  birthDate: string;
  educationStage: EducationStage;
  gradeOrCourse: string;
  gpa: number;
  interests: string[];
  xp: number;
  level: number;
  streakDays: number;
  longestStreakDays: number;
  goalSpecCode: string;
  recommendedSpecCodes: string[];
  dominantTracks: string[];
  roadmapCompletionPercent: number;
  diagnosticSummary: string;
  hardScores: Record<string, number>;
  softScores: Record<string, number>;
  telemetryProgress: { status: 'IN_PROGRESS' | 'COMPLETED'; percent: number; hoursAgo: number };
  offlineProgress?: { status: 'IN_PROGRESS' | 'COMPLETED'; percent: number; hoursAgo: number };
  enrollmentRequest: {
    specCode: string;
    baseGrade: AdmissionBaseGrade;
    fundingType: FundingType;
    status: EnrollmentRequestStatus;
    reviewerComment: string | null;
    submittedHoursAgo: number;
    decidedHoursAgo?: number;
  };
}

const SHOWCASE_STUDENTS: readonly DemoStudentSpec[] = [
  {
    key: 'user:student-petrova',
    email: 'student.petrova@guap-demo.ru',
    fullName: 'Дарья Петрова',
    phone: '+79110000101',
    birthDate: '2010-03-18',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9А класс',
    gpa: 4.86,
    interests: ['Программирование', 'Веб-разработка', 'Бортовые системы'],
    xp: 640,
    level: 4,
    streakDays: 9,
    longestStreakDays: 14,
    goalSpecCode: '09.02.07',
    recommendedSpecCodes: ['09.02.07', '09.02.01'],
    dominantTracks: ['ИТ и разработка', 'Аэрокосмическая инженерия'],
    roadmapCompletionPercent: 75,
    diagnosticSummary:
      'Сильный профиль в разработке ПО и алгоритмах; рекомендованы 09.02.07 и онлайн-профпроба по телеметрии.',
    hardScores: { PROG: 92, ALGO: 87, DATA_AI: 81, AERO_NAV: 76 },
    softScores: { ANALYTICAL: 90, TEAMWORK: 84, COMMUNICATION: 79 },
    telemetryProgress: { status: 'IN_PROGRESS', percent: 85, hoursAgo: 42 },
    enrollmentRequest: {
      specCode: '09.02.07',
      baseGrade: 'GRADE_9',
      fundingType: 'BUDGET',
      status: 'PENDING',
      reviewerComment: null,
      submittedHoursAgo: 18,
    },
  },
  {
    key: 'user:student-morozov',
    email: 'student.morozov@guap-demo.ru',
    fullName: 'Кирилл Морозов',
    phone: '+79110000102',
    birthDate: '2010-07-04',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9Б класс',
    gpa: 4.54,
    interests: ['Кибербезопасность', 'Компьютерные сети', 'Linux'],
    xp: 520,
    level: 3,
    streakDays: 6,
    longestStreakDays: 10,
    goalSpecCode: '10.02.05',
    recommendedSpecCodes: ['10.02.05', '09.02.06'],
    dominantTracks: ['Кибербезопасность', 'ИТ и разработка'],
    roadmapCompletionPercent: 60,
    diagnosticSummary:
      'Уверенное понимание сетевой безопасности и диагностики инцидентов; приоритет — 10.02.05.',
    hardScores: { CYBERSEC: 91, PROG: 80, ALGO: 75, MATH_LOGIC: 78 },
    softScores: { ANALYTICAL: 88, TEAMWORK: 76, LEADERSHIP: 74 },
    telemetryProgress: { status: 'IN_PROGRESS', percent: 50, hoursAgo: 72 },
    offlineProgress: { status: 'IN_PROGRESS', percent: 75, hoursAgo: 30 },
    enrollmentRequest: {
      specCode: '10.02.05',
      baseGrade: 'GRADE_9',
      fundingType: 'BUDGET',
      status: 'IN_REVIEW',
      reviewerComment: 'Приёмная комиссия проверяет скан аттестата и диплом олимпиады по ИБ.',
      submittedHoursAgo: 54,
    },
  },
  {
    key: 'user:student-volkova',
    email: 'student.volkova@guap-demo.ru',
    fullName: 'Анна Волкова',
    phone: '+79110000103',
    birthDate: '2008-11-22',
    educationStage: 'SCHOOL_10_11',
    gradeOrCourse: '11 класс',
    gpa: 4.78,
    interests: ['Компьютерные системы', 'Микроконтроллеры', 'Сети'],
    xp: 780,
    level: 5,
    streakDays: 12,
    longestStreakDays: 18,
    goalSpecCode: '09.02.01',
    recommendedSpecCodes: ['09.02.01', '11.02.16'],
    dominantTracks: ['Инженерия и электроника', 'ИТ и разработка'],
    roadmapCompletionPercent: 83,
    diagnosticSummary:
      'Высокая склонность к системной инженерии и аппаратным комплексам; рекомендована 09.02.01.',
    hardScores: { EMBEDDED: 93, PROG: 84, CYBERSEC: 79, MATH_LOGIC: 85 },
    softScores: { ANALYTICAL: 91, LEADERSHIP: 83, TEAMWORK: 86 },
    telemetryProgress: { status: 'COMPLETED', percent: 100, hoursAgo: 68 },
    offlineProgress: { status: 'IN_PROGRESS', percent: 80, hoursAgo: 26 },
    enrollmentRequest: {
      specCode: '09.02.01',
      baseGrade: 'GRADE_11',
      fundingType: 'BUDGET',
      status: 'RECOMMENDED',
      reviewerComment:
        'Балл выше ориентира на +0.33, пройдена онлайн-профпроба. Рекомендована к зачислению в первую волну.',
      submittedHoursAgo: 84,
      decidedHoursAgo: 12,
    },
  },
  {
    key: 'user:student-lebedev',
    email: 'student.lebedev@guap-demo.ru',
    fullName: 'Артём Лебедев',
    phone: '+79110000104',
    birthDate: '2010-01-11',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9А класс',
    gpa: 4.92,
    interests: ['Программирование', 'Алгоритмы', 'Искусственный интеллект'],
    xp: 980,
    level: 6,
    streakDays: 16,
    longestStreakDays: 21,
    goalSpecCode: '09.02.07',
    recommendedSpecCodes: ['09.02.07', '10.02.05'],
    dominantTracks: ['ИТ и разработка', 'Данные и ИИ'],
    roadmapCompletionPercent: 100,
    diagnosticSummary:
      'Лидер потока по разработке и алгоритмам; успешно завершил профпробу на 94/100 и подтвердил зачисление.',
    hardScores: { PROG: 96, ALGO: 94, DATA_AI: 90, CYBERSEC: 82 },
    softScores: { ANALYTICAL: 95, TEAMWORK: 88, COMMUNICATION: 85 },
    telemetryProgress: { status: 'COMPLETED', percent: 100, hoursAgo: 48 },
    enrollmentRequest: {
      specCode: '09.02.07',
      baseGrade: 'GRADE_9',
      fundingType: 'BUDGET',
      status: 'CONFIRMED',
      reviewerComment: 'Зачисление подтверждено приказом приёмной комиссии Колледжа ГУАП.',
      submittedHoursAgo: 110,
      decidedHoursAgo: 20,
    },
  },
  {
    key: 'user:student-kuznetsova',
    email: 'student.kuznetsova@guap-demo.ru',
    fullName: 'Полина Кузнецова',
    phone: '+79110000105',
    birthDate: '2010-08-29',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9А класс',
    gpa: 4.35,
    interests: ['Системное администрирование', 'Сети', 'DevOps'],
    xp: 390,
    level: 3,
    streakDays: 4,
    longestStreakDays: 7,
    goalSpecCode: '09.02.06',
    recommendedSpecCodes: ['09.02.06', '10.02.05'],
    dominantTracks: ['ИТ и разработка', 'Кибербезопасность'],
    roadmapCompletionPercent: 50,
    diagnosticSummary:
      'Хороший практический интерес к сетям и администрированию; требуется доработка расчётов по телеметрии.',
    hardScores: { CYBERSEC: 81, PROG: 74, EMBEDDED: 72, ALGO: 70 },
    softScores: { TEAMWORK: 85, COMMUNICATION: 83, ANALYTICAL: 77 },
    telemetryProgress: { status: 'IN_PROGRESS', percent: 70, hoursAgo: 62 },
    offlineProgress: { status: 'IN_PROGRESS', percent: 60, hoursAgo: 14 },
    enrollmentRequest: {
      specCode: '09.02.06',
      baseGrade: 'GRADE_9',
      fundingType: 'PAID',
      status: 'PENDING',
      reviewerComment: null,
      submittedHoursAgo: 9,
    },
  },
  {
    key: 'user:student-fedorov',
    email: 'student.fedorov@guap-demo.ru',
    fullName: 'Даниил Фёдоров',
    phone: '+79110000106',
    birthDate: '2008-06-15',
    educationStage: 'SCHOOL_10_11',
    gradeOrCourse: '11 класс',
    gpa: 4.61,
    interests: ['Аэрокосмические системы', 'Телеметрия', 'БПЛА'],
    xp: 610,
    level: 4,
    streakDays: 7,
    longestStreakDays: 12,
    goalSpecCode: '24.02.01',
    recommendedSpecCodes: ['24.02.01', '11.02.16'],
    dominantTracks: ['Аэрокосмическая инженерия', 'Инженерия и электроника'],
    roadmapCompletionPercent: 67,
    diagnosticSummary:
      'Выраженный интерес к аэрокосмическому приборостроению и бортовой телеметрии; целевая специальность 24.02.01.',
    hardScores: { AERO_NAV: 94, EMBEDDED: 86, MATH_LOGIC: 84, PROG: 76 },
    softScores: { ANALYTICAL: 87, TEAMWORK: 80, LEADERSHIP: 79 },
    telemetryProgress: { status: 'IN_PROGRESS', percent: 80, hoursAgo: 32 },
    enrollmentRequest: {
      specCode: '24.02.01',
      baseGrade: 'GRADE_11',
      fundingType: 'PAID',
      status: 'IN_REVIEW',
      reviewerComment: 'На проверке договор платного обучения и справка об успеваемости.',
      submittedHoursAgo: 40,
    },
  },
  {
    key: 'user:student-novikova',
    email: 'student.novikova@guap-demo.ru',
    fullName: 'Виктория Новикова',
    phone: '+79110000107',
    birthDate: '2010-12-03',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9Б класс',
    gpa: 4.12,
    interests: ['Электроника', 'Приборостроение', 'Схемотехника'],
    xp: 310,
    level: 2,
    streakDays: 2,
    longestStreakDays: 5,
    goalSpecCode: '11.02.16',
    recommendedSpecCodes: ['11.02.16', '09.02.01'],
    dominantTracks: ['Инженерия и электроника', 'Аэрокосмическая инженерия'],
    roadmapCompletionPercent: 42,
    diagnosticSummary:
      'Интерес к электронным приборам и лабораторной практике; рекомендуется подтянуть средний балл или подать на платное.',
    hardScores: { EMBEDDED: 83, AERO_NAV: 75, MATH_LOGIC: 71, PROG: 68 },
    softScores: { COMMUNICATION: 82, TEAMWORK: 80, ANALYTICAL: 74 },
    telemetryProgress: { status: 'IN_PROGRESS', percent: 65, hoursAgo: 58 },
    offlineProgress: { status: 'IN_PROGRESS', percent: 55, hoursAgo: 46 },
    enrollmentRequest: {
      specCode: '11.02.16',
      baseGrade: 'GRADE_9',
      fundingType: 'BUDGET',
      status: 'REJECTED',
      reviewerComment:
        'Средний балл аттестата (4.12) ниже проходного на бюджет и не приложен скан приложения к аттестату. Рекомендуем повторную подачу на платную основу.',
      submittedHoursAgo: 96,
      decidedHoursAgo: 28,
    },
  },
  {
    key: 'user:student-belov',
    email: 'student.belov@guap-demo.ru',
    fullName: 'Максим Белов',
    phone: '+79110000108',
    birthDate: '2008-04-09',
    educationStage: 'SCHOOL_10_11',
    gradeOrCourse: '11 класс',
    gpa: 4.73,
    interests: ['Кибербезопасность', 'Аудит сетей', 'Криптография'],
    xp: 890,
    level: 5,
    streakDays: 14,
    longestStreakDays: 19,
    goalSpecCode: '10.02.05',
    recommendedSpecCodes: ['10.02.05', '09.02.07'],
    dominantTracks: ['Кибербезопасность', 'ИТ и разработка'],
    roadmapCompletionPercent: 100,
    diagnosticSummary:
      'Сильная практическая подготовка по киберполигону (91/100); подтверждено зачисление на 10.02.05.',
    hardScores: { CYBERSEC: 95, ALGO: 85, PROG: 84, DATA_AI: 79 },
    softScores: { ANALYTICAL: 92, LEADERSHIP: 86, TEAMWORK: 84 },
    telemetryProgress: { status: 'COMPLETED', percent: 100, hoursAgo: 90 },
    offlineProgress: { status: 'COMPLETED', percent: 100, hoursAgo: 44 },
    enrollmentRequest: {
      specCode: '10.02.05',
      baseGrade: 'GRADE_11',
      fundingType: 'PAID',
      status: 'CONFIRMED',
      reviewerComment:
        'Подтверждено зачисление на договорную форму после очной профпробы на киберполигоне ГУАП.',
      submittedHoursAgo: 120,
      decidedHoursAgo: 36,
    },
  },
];

function enrollmentStatusForRequest(status: EnrollmentRequestStatus): StudentEnrollmentStatus {
  if (status === 'CONFIRMED') return 'ENROLLED';
  if (status === 'REJECTED') return 'REJECTED';
  return 'PENDING';
}

export async function seedRichDemoShowcase(ctx: ShowcaseSeedContext) {
  const { prisma, guapOrgId, specialtyIdByCode } = ctx;
  const { inCurrentMonth, inToday } = createMoscowTimeHelpers(ctx.now ?? new Date());

  // 1. Seed 8 additional realistic demo school students with profiles, diagnostics, roadmaps & enrollments
  const showcaseUserIds: Record<string, string> = {};

  for (const spec of SHOWCASE_STUDENTS) {
    const userId = deterministicUuid(spec.key);
    showcaseUserIds[spec.key] = userId;
    const goalSpecId = specialtyIdByCode[spec.goalSpecCode] ?? null;
    const reqSpecId = specialtyIdByCode[spec.enrollmentRequest.specCode] ?? goalSpecId;
    const profileEnrollmentStatus = enrollmentStatusForRequest(spec.enrollmentRequest.status);

    await prisma.user.upsert({
      where: { id: userId },
      update: {
        fullName: spec.fullName,
        role: 'STUDENT',
        status: 'ACTIVE',
      },
      create: {
        id: userId,
        email: spec.email,
        passwordHash: hashPasswordScrypt(ctx.defaultPassword, spec.email),
        fullName: spec.fullName,
        phone: spec.phone,
        role: 'STUDENT',
        status: 'ACTIVE',
        emailVerifiedAt: new Date('2026-09-01T09:00:00.000Z'),
      },
    });

    await prisma.studentProfile.upsert({
      where: { userId },
      update: {
        educationStage: spec.educationStage,
        gradeOrCourse: spec.gradeOrCourse,
        city: 'Санкт-Петербург',
        region: 'Санкт-Петербург',
        gpaOrExamScore: new Prisma.Decimal(spec.gpa.toFixed(2)),
        onboardingCompleted: true,
      },
      create: {
        userId,
        birthDate: new Date(spec.birthDate),
        isMinor: spec.educationStage === 'SCHOOL_9',
        educationStage: spec.educationStage,
        gradeOrCourse: spec.gradeOrCourse,
        city: 'Санкт-Петербург',
        region: 'Санкт-Петербург',
        gpaOrExamScore: new Prisma.Decimal(spec.gpa.toFixed(2)),
        interests: spec.interests,
        onboardingCompleted: true,
        enrollmentStatus: profileEnrollmentStatus,
        enrolledOrganizationId: profileEnrollmentStatus === 'ENROLLED' ? guapOrgId : null,
        enrolledSpecialtyId: profileEnrollmentStatus === 'ENROLLED' ? reqSpecId : null,
        xp: spec.xp,
        level: spec.level,
      },
    });

    await prisma.studentStreak.upsert({
      where: { studentId: userId },
      update: {
        lastActivityDate: inCurrentMonth(12),
      },
      create: {
        studentId: userId,
        currentStreakDays: spec.streakDays,
        longestStreakDays: spec.longestStreakDays,
        lastActivityDate: inCurrentMonth(12),
      },
    });

    // Career roadmap
    const roadmapId = deterministicUuid(`roadmap:${userId}`);
    await prisma.careerRoadmap.upsert({
      where: { studentId: userId },
      update: {
        currentGoalTitle: `Поступление в Колледж ГУАП (${spec.goalSpecCode})`,
        currentGoalSpecialtyId: goalSpecId,
      },
      create: {
        id: roadmapId,
        studentId: userId,
        currentGoalTitle: `Поступление в Колледж ГУАП (${spec.goalSpecCode})`,
        currentGoalSpecialtyId: goalSpecId,
        completionPercent: spec.roadmapCompletionPercent,
      },
    });

    const stepDefs = [
      {
        unitOrder: 1,
        unitTitle: 'Этап 1. Самопознание',
        orderIndex: 1,
        title: 'Пройти диагностику компетенций ГУАП',
        description: 'Получена карта сильных сторон и рекомендации направлений СПО.',
        category: 'DIAGNOSTIC' as const,
        status: 'COMPLETED' as const,
        targetRoute: '/diagnostics',
        xpReward: 250,
      },
      {
        unitOrder: 2,
        unitTitle: 'Этап 2. Практика и выбор',
        orderIndex: 2,
        title: 'Выполнить практическую профпробу ГУАП',
        description: 'Решить инженерный кейс и получить обратную связь от эксперта.',
        category: 'TRIAL' as const,
        status:
          spec.telemetryProgress.status === 'COMPLETED' ||
          spec.offlineProgress?.status === 'COMPLETED'
            ? ('COMPLETED' as const)
            : ('ACTIVE' as const),
        targetRoute: '/trials',
        xpReward: 300,
      },
      {
        unitOrder: 3,
        unitTitle: 'Этап 3. Поступление и карьера',
        orderIndex: 3,
        title: `Подать заявку в Колледж ГУАП (${spec.goalSpecCode})`,
        description: 'Отслеживать решение приёмной комиссии и статус зачисления.',
        category: 'ADMISSION' as const,
        status:
          spec.enrollmentRequest.status === 'CONFIRMED'
            ? ('COMPLETED' as const)
            : ('ACTIVE' as const),
        targetRoute: '/career/admission',
        xpReward: 350,
      },
    ];
    for (const step of stepDefs) {
      const stepId = deterministicUuid(`roadmap-step:${roadmapId}:${step.orderIndex}`);
      const existingStep = await prisma.roadmapStep.findUnique({
        where: { roadmapId_orderIndex: { roadmapId, orderIndex: step.orderIndex } },
        select: { id: true },
      });
      if (existingStep && existingStep.id !== stepId) {
        continue;
      }
      if (!existingStep) {
        await prisma.roadmapStep.create({
          data: {
            id: stepId,
            roadmapId,
            unitOrder: step.unitOrder,
            unitTitle: step.unitTitle,
            orderIndex: step.orderIndex,
            title: step.title,
            description: step.description,
            category: step.category,
            status: step.status,
            targetRoute: step.targetRoute,
            xpReward: step.xpReward,
            completedAt: step.status === 'COMPLETED' ? inCurrentMonth(48) : null,
          },
        });
      } else {
        await prisma.roadmapStep.update({
          where: { id: stepId },
          data: {
            title: step.title,
            completedAt: step.status === 'COMPLETED' ? inCurrentMonth(48) : null,
          },
        });
      }
    }

    // Completed diagnostic attempt + result + skill profile
    const attemptId = deterministicUuid(`diag-attempt:showcase:${spec.key}`);
    const resultId = deterministicUuid(`diag-result:showcase:${spec.key}`);
    const recommendedSpecialtyIds = spec.recommendedSpecCodes
      .map((code) => specialtyIdByCode[code])
      .filter((id): id is string => Boolean(id));

    await prisma.diagnosticAttempt.upsert({
      where: { id: attemptId },
      update: {
        startedAt: inCurrentMonth(96),
        completedAt: inCurrentMonth(94),
      },
      create: {
        id: attemptId,
        diagnosticId: ctx.diagnosticId,
        studentId: userId,
        status: 'COMPLETED',
        currentQuestionIndex: 104,
        startedAt: inCurrentMonth(96),
        completedAt: inCurrentMonth(94),
      },
    });

    await prisma.diagnosticResult.upsert({
      where: { attemptId },
      update: {
        recommendedSpecialtyIds,
        dominantTracks: spec.dominantTracks,
        calculatedAt: inCurrentMonth(94),
      },
      create: {
        id: resultId,
        attemptId,
        studentId: userId,
        summary: spec.diagnosticSummary,
        scoresSnapshot: { ...spec.hardScores, ...spec.softScores },
        dominantTracks: spec.dominantTracks,
        recommendedSpecialtyIds,
        recommendedTrialIds: [ctx.trialCourseId, ctx.offlineTrialCourseId],
        calculatedAt: inCurrentMonth(94),
      },
    });

    const hardSkillsJson = Object.entries(spec.hardScores).map(([code, score]) => ({
      skillId: deterministicUuid(`skill:${code}`),
      code,
      name: code,
      category: 'Профильные навыки',
      score,
    }));
    const softSkillsJson = Object.entries(spec.softScores).map(([code, score]) => ({
      skillId: deterministicUuid(`skill:${code}`),
      code,
      name: code,
      category: 'Гибкие навыки',
      score,
    }));

    await prisma.studentSkillProfile.upsert({
      where: { studentId: userId },
      update: {
        hardSkills: hardSkillsJson,
        softSkills: softSkillsJson,
        dominantTracks: spec.dominantTracks,
        lastResultId: resultId,
      },
      create: {
        studentId: userId,
        hardSkills: hardSkillsJson,
        softSkills: softSkillsJson,
        dominantTracks: spec.dominantTracks,
        lastResultId: resultId,
      },
    });

    // Course enrollments (inside current Moscow month so /org/analytics is always populated)
    const telemetryEnrollmentId = deterministicUuid(`enrollment:${userId}:${ctx.trialCourseId}`);
    const telemetryStartedAt = inCurrentMonth(spec.telemetryProgress.hoursAgo + 8);
    const telemetryCompletedAt =
      spec.telemetryProgress.status === 'COMPLETED'
        ? inCurrentMonth(spec.telemetryProgress.hoursAgo)
        : null;
    const existingTelemetryEnrollment = await prisma.courseEnrollment.findUnique({
      where: { studentId_courseId: { studentId: userId, courseId: ctx.trialCourseId } },
      select: { id: true, status: true, progressPercent: true, completedAt: true },
    });
    const ownsTelemetryEnrollment =
      !existingTelemetryEnrollment || existingTelemetryEnrollment.id === telemetryEnrollmentId;

    if (!existingTelemetryEnrollment) {
      await prisma.courseEnrollment.create({
        data: {
          id: telemetryEnrollmentId,
          studentId: userId,
          courseId: ctx.trialCourseId,
          status: spec.telemetryProgress.status,
          progressPercent: spec.telemetryProgress.percent,
          startedAt: telemetryStartedAt,
          completedAt: telemetryCompletedAt,
        },
      });
    } else if (
      existingTelemetryEnrollment.id === telemetryEnrollmentId &&
      existingTelemetryEnrollment.status === spec.telemetryProgress.status &&
      existingTelemetryEnrollment.progressPercent === spec.telemetryProgress.percent &&
      (spec.telemetryProgress.status === 'COMPLETED'
        ? existingTelemetryEnrollment.completedAt !== null
        : existingTelemetryEnrollment.completedAt === null)
    ) {
      await prisma.courseEnrollment.update({
        where: { id: telemetryEnrollmentId },
        data: {
          startedAt: telemetryStartedAt,
          completedAt: telemetryCompletedAt,
        },
      });
    }

    if (spec.telemetryProgress.status === 'COMPLETED' && ownsTelemetryEnrollment) {
      const telemetryCertId = deterministicUuid(`cert:${telemetryEnrollmentId}`);
      const existingCert = await prisma.certificate.findUnique({
        where: { enrollmentId: telemetryEnrollmentId },
        select: { id: true },
      });
      if (!existingCert) {
        await prisma.certificate.create({
          data: {
            id: telemetryCertId,
            enrollmentId: telemetryEnrollmentId,
            studentId: userId,
            courseId: ctx.trialCourseId,
            organizationId: guapOrgId,
            certificateNumber: `GUAP-2026-TEL-${spec.key.slice(-4).toUpperCase()}`,
            issuedAt: inCurrentMonth(spec.telemetryProgress.hoursAgo),
          },
        });
      } else if (existingCert.id === telemetryCertId) {
        await prisma.certificate.update({
          where: { id: telemetryCertId },
          data: {
            issuedAt: inCurrentMonth(spec.telemetryProgress.hoursAgo),
          },
        });
      }
    }

    if (spec.offlineProgress) {
      const offlineEnrollmentId = deterministicUuid(
        `enrollment:${userId}:${ctx.offlineTrialCourseId}`,
      );
      const offlineStartedAt = inCurrentMonth(spec.offlineProgress.hoursAgo + 6);
      const offlineCompletedAt =
        spec.offlineProgress.status === 'COMPLETED'
          ? inCurrentMonth(spec.offlineProgress.hoursAgo)
          : null;
      const existingOfflineEnrollment = await prisma.courseEnrollment.findUnique({
        where: { studentId_courseId: { studentId: userId, courseId: ctx.offlineTrialCourseId } },
        select: { id: true, status: true, progressPercent: true, completedAt: true },
      });
      const ownsOfflineEnrollment =
        !existingOfflineEnrollment || existingOfflineEnrollment.id === offlineEnrollmentId;

      if (!existingOfflineEnrollment) {
        await prisma.courseEnrollment.create({
          data: {
            id: offlineEnrollmentId,
            studentId: userId,
            courseId: ctx.offlineTrialCourseId,
            status: spec.offlineProgress.status,
            progressPercent: spec.offlineProgress.percent,
            startedAt: offlineStartedAt,
            completedAt: offlineCompletedAt,
          },
        });
      } else if (
        existingOfflineEnrollment.id === offlineEnrollmentId &&
        existingOfflineEnrollment.status === spec.offlineProgress.status &&
        existingOfflineEnrollment.progressPercent === spec.offlineProgress.percent &&
        (spec.offlineProgress.status === 'COMPLETED'
          ? existingOfflineEnrollment.completedAt !== null
          : existingOfflineEnrollment.completedAt === null)
      ) {
        await prisma.courseEnrollment.update({
          where: { id: offlineEnrollmentId },
          data: {
            startedAt: offlineStartedAt,
            completedAt: offlineCompletedAt,
          },
        });
      }

      if (spec.offlineProgress.status === 'COMPLETED' && ownsOfflineEnrollment) {
        const offlineCertId = deterministicUuid(`cert:${offlineEnrollmentId}`);
        const existingOfflineCert = await prisma.certificate.findUnique({
          where: { enrollmentId: offlineEnrollmentId },
          select: { id: true },
        });
        if (!existingOfflineCert) {
          await prisma.certificate.create({
            data: {
              id: offlineCertId,
              enrollmentId: offlineEnrollmentId,
              studentId: userId,
              courseId: ctx.offlineTrialCourseId,
              organizationId: guapOrgId,
              certificateNumber: `GUAP-2026-CYB-${spec.key.slice(-4).toUpperCase()}`,
              issuedAt: inCurrentMonth(spec.offlineProgress.hoursAgo),
            },
          });
        } else if (existingOfflineCert.id === offlineCertId) {
          await prisma.certificate.update({
            where: { id: offlineCertId },
            data: {
              issuedAt: inCurrentMonth(spec.offlineProgress.hoursAgo),
            },
          });
        }
      }
    }

    // Seed EnrollmentRequest for this demo student (never touches student@guap-demo.ru!)
    if (reqSpecId) {
      const reqId = deterministicUuid(`enrollment-req:showcase:${spec.key}`);
      const isDecided =
        spec.enrollmentRequest.status === 'RECOMMENDED' ||
        spec.enrollmentRequest.status === 'CONFIRMED' ||
        spec.enrollmentRequest.status === 'REJECTED';
      const submittedAt = inCurrentMonth(spec.enrollmentRequest.submittedHoursAgo);
      const decidedAt = isDecided
        ? inCurrentMonth(spec.enrollmentRequest.decidedHoursAgo ?? 12)
        : null;
      const existingReq = await prisma.enrollmentRequest.findUnique({
        where: { id: reqId },
        select: { id: true, status: true, decidedAt: true },
      });
      if (!existingReq) {
        await prisma.enrollmentRequest.create({
          data: {
            id: reqId,
            studentId: userId,
            organizationId: guapOrgId,
            specialtyId: reqSpecId,
            baseGrade: spec.enrollmentRequest.baseGrade,
            fundingType: spec.enrollmentRequest.fundingType,
            examScore: new Prisma.Decimal(spec.gpa.toFixed(2)),
            certificateGpa: new Prisma.Decimal(spec.gpa.toFixed(2)),
            status: spec.enrollmentRequest.status,
            reviewerUserId:
              spec.enrollmentRequest.status !== 'PENDING' ? ctx.admissionsUserId : null,
            reviewerComment: spec.enrollmentRequest.reviewerComment,
            submittedAt,
            decidedAt,
          },
        });
      } else if (
        existingReq.status === spec.enrollmentRequest.status &&
        (isDecided ? existingReq.decidedAt !== null : existingReq.decidedAt === null)
      ) {
        await prisma.enrollmentRequest.update({
          where: { id: reqId },
          data: {
            submittedAt,
            decidedAt,
          },
        });
      }
    }
  }

  // Also ensure existing demo student2 has a certificate for completed telemetry trial
  const student2TelemetryEnrollmentId = deterministicUuid(
    `enrollment:${ctx.student2UserId}:${ctx.trialCourseId}`,
  );
  const student2TelemetryEnrollment = await prisma.courseEnrollment.findUnique({
    where: {
      studentId_courseId: { studentId: ctx.student2UserId, courseId: ctx.trialCourseId },
    },
    select: { id: true },
  });
  if (student2TelemetryEnrollment?.id === student2TelemetryEnrollmentId) {
    const student2CertId = deterministicUuid(`cert:${student2TelemetryEnrollmentId}`);
    const existingStudent2Cert = await prisma.certificate.findUnique({
      where: { enrollmentId: student2TelemetryEnrollmentId },
      select: { id: true },
    });
    if (!existingStudent2Cert) {
      await prisma.certificate.create({
        data: {
          id: student2CertId,
          enrollmentId: student2TelemetryEnrollmentId,
          studentId: ctx.student2UserId,
          courseId: ctx.trialCourseId,
          organizationId: guapOrgId,
          certificateNumber: 'GUAP-2026-TEL-SOK2',
          issuedAt: inCurrentMonth(36),
        },
      });
    } else if (existingStudent2Cert.id === student2CertId) {
      await prisma.certificate.update({
        where: { id: student2CertId },
        data: { issuedAt: inCurrentMonth(36) },
      });
    }
  }

  // 2. Seed 3 additional StudentGroups (4 total with existing primaryGroupId) + memberships + curator notes
  const groupIt9AId = deterministicUuid('group:guap-school321-9a');
  const groupCyber9BId = deterministicUuid('group:guap-lyceum144-9b');
  const groupEng11Id = deterministicUuid('group:guap-gym52-eng');

  const extraGroups = [
    {
      id: groupIt9AId,
      name: 'ГБОУ СОШ № 321 · 9А (ИТ-класс)',
      inviteCode: 'SPB3219A',
    },
    {
      id: groupCyber9BId,
      name: 'Лицей № 144 · 9Б (Кибербезопасность)',
      inviteCode: 'LIC1449B',
    },
    {
      id: groupEng11Id,
      name: 'Гимназия № 52 · Инженерный поток',
      inviteCode: 'GIM52ING',
    },
  ];

  for (const g of extraGroups) {
    await prisma.studentGroup.upsert({
      where: { id: g.id },
      update: { name: g.name },
      create: {
        id: g.id,
        organizationId: guapOrgId,
        curatorUserId: ctx.curatorUserId,
        name: g.name,
        inviteCode: g.inviteCode,
      },
    });
  }

  const memberships: Array<{ groupId: string; studentId: string; hoursAgo: number }> = [
    // Primary group: ГУАП Старт-2026 (11 класс) (student@guap-demo.ru already in it)
    {
      groupId: ctx.primaryGroupId,
      studentId: showcaseUserIds['user:student-volkova']!,
      hoursAgo: 90,
    },
    {
      groupId: ctx.primaryGroupId,
      studentId: showcaseUserIds['user:student-fedorov']!,
      hoursAgo: 76,
    },
    {
      groupId: ctx.primaryGroupId,
      studentId: showcaseUserIds['user:student-belov']!,
      hoursAgo: 108,
    },
    // Group 2: ГБОУ СОШ № 321 · 9А (ИТ-класс)
    { groupId: groupIt9AId, studentId: showcaseUserIds['user:student-petrova']!, hoursAgo: 88 },
    { groupId: groupIt9AId, studentId: showcaseUserIds['user:student-lebedev']!, hoursAgo: 112 },
    { groupId: groupIt9AId, studentId: showcaseUserIds['user:student-kuznetsova']!, hoursAgo: 64 },
    // Group 3: Лицей № 144 · 9Б (Кибербезопасность)
    { groupId: groupCyber9BId, studentId: ctx.student2UserId, hoursAgo: 80 },
    { groupId: groupCyber9BId, studentId: showcaseUserIds['user:student-morozov']!, hoursAgo: 70 },
    { groupId: groupCyber9BId, studentId: showcaseUserIds['user:student-novikova']!, hoursAgo: 66 },
    // Group 4: Гимназия № 52 · Инженерный поток
    { groupId: groupEng11Id, studentId: showcaseUserIds['user:student-volkova']!, hoursAgo: 52 },
    { groupId: groupEng11Id, studentId: showcaseUserIds['user:student-fedorov']!, hoursAgo: 48 },
  ];

  for (const m of memberships) {
    const membershipId = deterministicUuid(`group-membership:${m.groupId}:${m.studentId}`);
    const existingMembership = await prisma.groupMembership.findUnique({
      where: { groupId_studentId: { groupId: m.groupId, studentId: m.studentId } },
      select: { id: true },
    });
    if (!existingMembership) {
      await prisma.groupMembership.create({
        data: {
          id: membershipId,
          groupId: m.groupId,
          studentId: m.studentId,
          joinedAt: inCurrentMonth(m.hoursAgo),
        },
      });
    } else if (existingMembership.id === membershipId) {
      await prisma.groupMembership.update({
        where: { id: membershipId },
        data: { joinedAt: inCurrentMonth(m.hoursAgo) },
      });
    }
  }

  const curatorNotes: Array<{
    key: string;
    groupId: string;
    studentId: string;
    authorUserId: string;
    content: string;
  }> = [
    {
      key: 'note:start2026:student:curator',
      groupId: ctx.primaryGroupId,
      studentId: ctx.studentUserId,
      authorUserId: ctx.curatorUserId,
      content:
        'Проявляет интерес к телеметрии и разработке ПО. Напомнить завершить диагностику до пятницы.',
    },
    {
      key: 'note:start2026:volkova:curator',
      groupId: ctx.primaryGroupId,
      studentId: showcaseUserIds['user:student-volkova']!,
      authorUserId: ctx.curatorUserId,
      content: 'Сильный кандидат на 09.02.01 (бюджет), уже рекомендована приёмной комиссией.',
    },
    {
      key: 'note:start2026:belov:admin',
      groupId: ctx.primaryGroupId,
      studentId: showcaseUserIds['user:student-belov']!,
      authorUserId: ctx.orgAdminUserId,
      content: 'Зачисление подтверждено, выданы сертификаты по обеим профпробам ГУАП.',
    },
    {
      key: 'note:school321:petrova:curator',
      groupId: groupIt9AId,
      studentId: showcaseUserIds['user:student-petrova']!,
      authorUserId: ctx.curatorUserId,
      content:
        'Подала апелляцию на ИИ-оценку телеметрии — попросить преподавателя приоритетно разобрать работу.',
    },
    {
      key: 'note:school321:lebedev:curator',
      groupId: groupIt9AId,
      studentId: showcaseUserIds['user:student-lebedev']!,
      authorUserId: ctx.curatorUserId,
      content:
        'Отличный темп (94/100 по профпробе, зачислен на 09.02.07). Можно пригласить на День открытых дверей.',
    },
    {
      key: 'note:school321:kuznetsova:curator',
      groupId: groupIt9AId,
      studentId: showcaseUserIds['user:student-kuznetsova']!,
      authorUserId: ctx.curatorUserId,
      content: 'Направлена на доработку по CRC-16, но хорошо справляется с очным сетевым стендом.',
    },
    {
      key: 'note:lyceum144:morozov:curator',
      groupId: groupCyber9BId,
      studentId: showcaseUserIds['user:student-morozov']!,
      authorUserId: ctx.curatorUserId,
      content: 'Активный участник киберполигона; ждём решение по заявке на 10.02.05.',
    },
    {
      key: 'note:lyceum144:novikova:curator',
      groupId: groupCyber9BId,
      studentId: showcaseUserIds['user:student-novikova']!,
      authorUserId: ctx.curatorUserId,
      content:
        'Провести консультацию с родителями по платной форме обучения и повторной сдаче практики.',
    },
  ];

  for (const note of curatorNotes) {
    await prisma.curatorNote.upsert({
      where: { id: deterministicUuid(note.key) },
      update: { content: note.content },
      create: {
        id: deterministicUuid(note.key),
        organizationId: guapOrgId,
        groupId: note.groupId,
        studentId: note.studentId,
        authorUserId: note.authorUserId,
        content: note.content,
      },
    });
  }

  // 3. Seed 12 AssignmentSubmissions across BOTH pro-trials covering ALL review statuses
  const [aiC1, aiC2, aiC3] = ctx.aiCriteriaIds;
  const [offC1, offC2, offC3] = ctx.offlineCriteriaIds;

  interface SeedSubmissionSpec {
    key: string;
    assignmentId: string;
    studentId: string;
    status: SubmissionStatus;
    textAnswer: string;
    totalScore: number | null;
    feedbackComment: string | null;
    appealReason: string | null;
    reviewerUserId: string | null;
    submittedAt: Date;
    reviewedAt: Date | null;
    withAiJob?: boolean;
    rubricScores?: Array<{
      criterionId: string;
      scoredByType: 'AI' | 'HUMAN';
      score: number;
      comment: string;
    }>;
    messages?: Array<{
      key: string;
      senderUserId: string;
      senderRole: 'STUDENT' | 'TEACHER_REVIEWER';
      body: string;
      createdAt: Date;
    }>;
  }

  const submissions: SeedSubmissionSpec[] = [
    // 1. APPEALED (AI_RUBRIC) — Дарья Петрова
    {
      key: 'sub:telemetry:petrova:1',
      assignmentId: ctx.aiAssignmentId,
      studentId: showcaseUserIds['user:student-petrova']!,
      status: 'APPEALED',
      textAnswer:
        'Формат пакета: SYNC (2 байта 0xAA55), SEQ_ID (uint16), TIMESTAMP_MS (uint32), PAYLOAD_LEN (uint8), PAYLOAD (до 128 байт), CRC-16/CCITT (2 байта). Для компенсации 15% потерь реализовано скользящее окно на 16 кадров с выборочным подтверждением SACK и кольцевым буфером на 64 КБ. Дубликаты отбрасываются по монотонно растущему SEQ_ID в скользящей битовой маске.',
      totalScore: 62,
      feedbackComment:
        'ИИ-проверка: структура пакета и CRC-16 описаны корректно, но не указан таймаут повторной отправки (RTO) и ограничение числа ретрансляций при обрыве канала.',
      appealReason:
        'Прошу пересмотреть оценку преподавателем: в третьем абзаце указан размер окна 16 кадров и ограничение буфера 64 КБ, а при потере 15% кадров SACK с экспоненциальным таймаутом 150–600 мс полностью предотвращает переполнение канала.',
      reviewerUserId: null,
      submittedAt: inCurrentMonth(22),
      reviewedAt: null,
      withAiJob: true,
      rubricScores: [
        {
          criterionId: aiC1,
          scoredByType: 'AI',
          score: 30,
          comment: 'Чёткая бинарная раскладка полей и CRC-16/CCITT.',
        },
        {
          criterionId: aiC2,
          scoredByType: 'AI',
          score: 18,
          comment: 'SACK и дедупликация есть, но не хватает политики таймаутов.',
        },
        {
          criterionId: aiC3,
          scoredByType: 'AI',
          score: 14,
          comment: 'Не приведена оценка задержки на 15% потерь.',
        },
      ],
      messages: [
        {
          key: 'msg:sub:petrova:1',
          senderUserId: showcaseUserIds['user:student-petrova']!,
          senderRole: 'STUDENT',
          body: 'Добавила пояснение в апелляции: расчёт задержки при RTT 40 мс даёт не более 160 мс на восстановление кадра.',
          createdAt: inCurrentMonth(10),
        },
      ],
    },
    // 2. MANUAL_PENDING + appealReason (OFFLINE MANUAL) — Кирилл Морозов (also surfaces in Appeals!)
    {
      key: 'sub:cyber:morozov:1',
      assignmentId: ctx.offlineManualAssignmentId,
      studentId: showcaseUserIds['user:student-morozov']!,
      status: 'MANUAL_PENDING',
      textAnswer:
        'По логам /var/log/auth.log и tcpdump выявлен перебор SSH и сканирование портов с узла 10.20.4.18 (420 SYN-пакетов за 12 секунд). Сегмент лабораторного стенда изолирован в VLAN 20, добавлены правила nftables: default drop на INPUT, разрешены только 10.20.1.0/24 -> 22/tcp с rate-limit 5/min и мониторинг 9100/tcp с Prometheus-сервера.',
      totalScore: 66,
      feedbackComment:
        'Предварительная проверка: источник атаки найден верно, но не приложена проверка правила для исходящего трафика (EGRESS).',
      appealReason:
        'На очном стенде мы дополнительно закрыли EGRESS кроме DNS 53/udp и NTP 123/udp — прошу учесть конфигурацию стенда №4.',
      reviewerUserId: null,
      submittedAt: inCurrentMonth(26),
      reviewedAt: null,
      messages: [
        {
          key: 'msg:sub:morozov:1',
          senderUserId: showcaseUserIds['user:student-morozov']!,
          senderRole: 'STUDENT',
          body: 'Конфигурация nftables сохранена на стенде №4 в /etc/nftables.conf, скриншот вывода nft list ruleset готов показать.',
          createdAt: inCurrentMonth(14),
        },
      ],
    },
    // 3. MANUAL_PENDING (OFFLINE MANUAL) — Анна Волкова
    {
      key: 'sub:cyber:volkova:1',
      assignmentId: ctx.offlineManualAssignmentId,
      studentId: showcaseUserIds['user:student-volkova']!,
      status: 'MANUAL_PENDING',
      textAnswer:
        'Проведён аудит журналов маршрутизатора и хостов стенда: обнаружен ARP-spoofing в подсети 192.168.50.0/24 и несанкционированный HTTP-сервер на порту 8081. Включён Dynamic ARP Inspection на коммутаторе, сегментированы VLAN для управления и пользователей, настроены правила iptables + fail2ban с блокировкой после 3 неудачных попыток.',
      totalScore: null,
      feedbackComment: null,
      appealReason: null,
      reviewerUserId: null,
      submittedAt: inCurrentMonth(16),
      reviewedAt: null,
    },
    // 4. SUBMITTED (OFFLINE MANUAL) — Полина Кузнецова
    {
      key: 'sub:cyber:kuznetsova:1',
      assignmentId: ctx.offlineManualAssignmentId,
      studentId: showcaseUserIds['user:student-kuznetsova']!,
      status: 'SUBMITTED',
      textAnswer:
        'Зафиксированы аномальные подключения к порту 3306 из гостевой подсети. Предложена схема разделения на 3 VLAN (DMZ, лабораторные рабочие станции, администрирование), закрыт прямой доступ к БД и включено логирование отброшенных пакетов в rsyslog.',
      totalScore: null,
      feedbackComment: null,
      appealReason: null,
      reviewerUserId: null,
      submittedAt: inCurrentMonth(8),
      reviewedAt: null,
    },
    // 5. MANUAL_PENDING (AI_RUBRIC routed to manual) — Даниил Фёдоров
    {
      key: 'sub:telemetry:fedorov:1',
      assignmentId: ctx.aiAssignmentId,
      studentId: showcaseUserIds['user:student-fedorov']!,
      status: 'MANUAL_PENDING',
      textAnswer:
        'Пакет телеметрии БПЛА включает 2-байтный маркер синхронизации, номер сессии, 16-битный счётчик кадра, битовую маску датчиков (IMU, GNSS, батарея), полезную нагрузку и CRC-16/XMODEM. Для устойчивости при потере 15% пакетов используется приоритетная очередь: критические кадры аварий и питания дублируются с FEC (Reed-Solomon), а обычные перепосылаются по NACK в окне 800 мс.',
      totalScore: null,
      feedbackComment: null,
      appealReason: null,
      reviewerUserId: null,
      submittedAt: inCurrentMonth(6),
      reviewedAt: null,
    },
    // 6. AI_SCORED (AI_RUBRIC) — Алексей Соколов (main demo student!)
    {
      key: 'sub:telemetry:student:1',
      assignmentId: ctx.aiAssignmentId,
      studentId: ctx.studentUserId,
      status: 'AI_SCORED',
      textAnswer:
        'Заголовок пакета: Preamble (0x7E7E), PacketID (uint16), FrameType (uint8), Timestamp (uint32), Length (uint16), Payload, CRC-16. При потере 15% кадров применяется Selective Repeat ARQ с окном 8 пакетов, буфером на 32 КБ и таблицей последних 128 PacketID для фильтрации дублей.',
      totalScore: 81,
      feedbackComment:
        'ИИ-проверка: грамотное применение Selective Repeat ARQ и CRC-16. Для максимального балла стоит уточнить поведение при переполнении буфера и переходе PacketID через 65535.',
      appealReason: null,
      reviewerUserId: null,
      submittedAt: inCurrentMonth(28),
      reviewedAt: null,
      withAiJob: true,
      rubricScores: [
        {
          criterionId: aiC1,
          scoredByType: 'AI',
          score: 31,
          comment: 'Полный заголовок и корректная контрольная сумма CRC-16.',
        },
        {
          criterionId: aiC2,
          scoredByType: 'AI',
          score: 27,
          comment: 'Selective Repeat и защита от дублей описаны верно, не описан wrap-around.',
        },
        {
          criterionId: aiC3,
          scoredByType: 'AI',
          score: 23,
          comment: 'Хорошая инженерная аргументация по памяти.',
        },
      ],
    },
    // 7. AI_SCORED (AI_RUBRIC) — Виктория Новикова
    {
      key: 'sub:telemetry:novikova:1',
      assignmentId: ctx.aiAssignmentId,
      studentId: showcaseUserIds['user:student-novikova']!,
      status: 'AI_SCORED',
      textAnswer:
        'В пакете передаём идентификатор датчика, время, показания и контрольную сумму CRC-16. При отсутствии ACK в течение 300 мс кадр отправляется повторно до 3 раз, а на приёмнике сравнивается последний принятый номер пакета.',
      totalScore: 68,
      feedbackComment:
        'ИИ-проверка: базовая схема Stop-and-Wait ARQ работоспособна, но при 15% потерь снижает пропускную способность и сравнение только последнего номера не защищает от переупорядочивания.',
      appealReason: null,
      reviewerUserId: null,
      submittedAt: inCurrentMonth(34),
      reviewedAt: null,
      withAiJob: true,
      rubricScores: [
        {
          criterionId: aiC1,
          scoredByType: 'AI',
          score: 26,
          comment: 'Базовые поля указаны, не хватает явных размеров в байтах.',
        },
        {
          criterionId: aiC2,
          scoredByType: 'AI',
          score: 22,
          comment: 'Есть ретрансляция по таймауту, но простая дедупликация уязвима к reordering.',
        },
        {
          criterionId: aiC3,
          scoredByType: 'AI',
          score: 20,
          comment: 'Логичное изложение, можно усилить расчётом буфера.',
        },
      ],
    },
    // 8. REVISION_REQUIRED (AI_RUBRIC, checked today) — Полина Кузнецова
    {
      key: 'sub:telemetry:kuznetsova:1',
      assignmentId: ctx.aiAssignmentId,
      studentId: showcaseUserIds['user:student-kuznetsova']!,
      status: 'REVISION_REQUIRED',
      textAnswer:
        'Данные датчиков отправляются в JSON-строках с полем id и timestamp. Если пакет потерялся, станция запрашивает повтор всего блока за последние 10 секунд.',
      totalScore: 54,
      feedbackComment:
        'JSON-формат избыточен для бортового канала с узкой полосой, а повтор 10-секундного блока создаст лавинообразную нагрузку при 15% потерь. Переведите пакет в бинарный формат с CRC-16 и опишите выборочный повтор отдельных кадров.',
      appealReason: null,
      reviewerUserId: ctx.reviewerUserId,
      submittedAt: inCurrentMonth(38),
      reviewedAt: inToday(95),
      withAiJob: true,
      rubricScores: [
        {
          criterionId: aiC1,
          scoredByType: 'AI',
          score: 18,
          comment: 'Нет контрольной суммы и компактной бинарной структуры.',
        },
        {
          criterionId: aiC2,
          scoredByType: 'AI',
          score: 17,
          comment: 'Повтор 10-секундного блока неэффективен.',
        },
        {
          criterionId: aiC3,
          scoredByType: 'AI',
          score: 19,
          comment: 'Понятное описание, но нет оценки трафика.',
        },
        {
          criterionId: aiC1,
          scoredByType: 'HUMAN',
          score: 18,
          comment: 'Нужно добавить CRC-16 и фиксированные поля заголовка.',
        },
        {
          criterionId: aiC2,
          scoredByType: 'HUMAN',
          score: 18,
          comment: 'Замените повтор всего окна на Selective Repeat / NACK.',
        },
        {
          criterionId: aiC3,
          scoredByType: 'HUMAN',
          score: 18,
          comment: 'Добавьте расчёт размера кольцевого буфера.',
        },
      ],
      messages: [
        {
          key: 'msg:sub:kuznetsova:1',
          senderUserId: ctx.reviewerUserId,
          senderRole: 'TEACHER_REVIEWER',
          body: 'Полина, посмотрите пример раскладки кадра в уроке 1 — после перехода на бинарный заголовок и CRC-16 с удовольствием приму работу!',
          createdAt: inToday(90),
        },
      ],
    },
    // 9. REVISION_REQUIRED (OFFLINE MANUAL) — Виктория Новикова
    {
      key: 'sub:cyber:novikova:1',
      assignmentId: ctx.offlineManualAssignmentId,
      studentId: showcaseUserIds['user:student-novikova']!,
      status: 'REVISION_REQUIRED',
      textAnswer:
        'В журнале видны ошибки входа на SSH, поэтому предлагаю сменить порт 22 на 2222 и перезагрузить маршрутизатор.',
      totalScore: 58,
      feedbackComment:
        'Смена порта не защищает сегмент от сканирования. Добавьте правила фильтрации по подсетям, ограничение частоты подключений (rate-limit) и описание изоляции VLAN.',
      appealReason: null,
      reviewerUserId: ctx.reviewerUserId,
      submittedAt: inCurrentMonth(44),
      reviewedAt: inCurrentMonth(20),
      rubricScores: [
        {
          criterionId: offC1,
          scoredByType: 'HUMAN',
          score: 24,
          comment: 'Инцидент в auth.log найден, но не указан IP-источник и временной интервал.',
        },
        {
          criterionId: offC2,
          scoredByType: 'HUMAN',
          score: 18,
          comment: 'Недостаточно мер фильтрации — нужны правила межсетевого экрана.',
        },
        {
          criterionId: offC3,
          scoredByType: 'HUMAN',
          score: 16,
          comment: 'Добавьте таблицу рисков и конкретные команды настройки.',
        },
      ],
    },
    // 10. ACCEPTED (AI_RUBRIC, checked today) — Артём Лебедев
    {
      key: 'sub:telemetry:lebedev:1',
      assignmentId: ctx.aiAssignmentId,
      studentId: showcaseUserIds['user:student-lebedev']!,
      status: 'ACCEPTED',
      textAnswer:
        'Бинарный кадр (12 байт заголовка + payload + CRC-16/CCITT-FALSE): MAGIC 0xA55A, VERSION/FLAGS, SEQ uint32 (исключает переполнение за весь полёт), TS_US uint32, LEN uint16. Буферизация на кольцевом буфере 128 КБ с приоритетами: телеметрия аварии с FEC + Selective Repeat ARQ (окно 32 кадра, адаптивный RTO по алгоритму Якобсона). Дедупликация через скользящее 64-битное окно принятых SEQ.',
      totalScore: 94,
      feedbackComment:
        'Отличная инженерная работа! Продуман 32-битный счётчик кадров, адаптивный RTO и разделение критических и фоновых данных.',
      appealReason: null,
      reviewerUserId: ctx.reviewerUserId,
      submittedAt: inCurrentMonth(50),
      reviewedAt: inToday(55),
      withAiJob: true,
      rubricScores: [
        {
          criterionId: aiC1,
          scoredByType: 'AI',
          score: 34,
          comment: 'Эталонная спецификация кадра и CRC-16.',
        },
        {
          criterionId: aiC2,
          scoredByType: 'AI',
          score: 33,
          comment: 'FEC + Selective Repeat и 64-битная маска дедупликации.',
        },
        {
          criterionId: aiC3,
          scoredByType: 'AI',
          score: 26,
          comment: 'Сильное инженерное обоснование.',
        },
        {
          criterionId: aiC1,
          scoredByType: 'HUMAN',
          score: 34,
          comment: 'Отлично продумано отсутствие wrap-around для SEQ.',
        },
        {
          criterionId: aiC2,
          scoredByType: 'HUMAN',
          score: 33,
          comment: 'Грамотный баланс между FEC и ретрансляцией.',
        },
        {
          criterionId: aiC3,
          scoredByType: 'HUMAN',
          score: 27,
          comment: 'Ясная и структурированная аргументация.',
        },
      ],
    },
    // 11. ACCEPTED (AI_RUBRIC, checked today) — Мария Соколова
    {
      key: 'sub:telemetry:student2:1',
      assignmentId: ctx.aiAssignmentId,
      studentId: ctx.student2UserId,
      status: 'ACCEPTED',
      textAnswer:
        'Кадр телеметрии: SYNC (0x55AA), SEQ (uint16), EPOCH (uint8), PAYLOAD_TYPE, LEN, PAYLOAD, CRC-16. При потере до 15% пакетов работает NACK-ретрансляция с буфером на 256 кадров (SRAM 48 КБ) и проверкой (EPOCH, SEQ) в кольцевой хеш-таблице для исключения дублирования и переполнения счётчика.',
      totalScore: 89,
      feedbackComment:
        'Прекрасная работа, особенно удачна связка (EPOCH, SEQ) для защиты от переполнения счётчика.',
      appealReason: null,
      reviewerUserId: ctx.reviewerUserId,
      submittedAt: inCurrentMonth(46),
      reviewedAt: inToday(35),
      withAiJob: true,
      rubricScores: [
        {
          criterionId: aiC1,
          scoredByType: 'AI',
          score: 32,
          comment: 'Чёткий формат кадра и защита эпохой.',
        },
        {
          criterionId: aiC2,
          scoredByType: 'AI',
          score: 31,
          comment: 'Продуманный NACK и дедупликация.',
        },
        {
          criterionId: aiC3,
          scoredByType: 'AI',
          score: 25,
          comment: 'Указана оценка памяти SRAM.',
        },
        {
          criterionId: aiC1,
          scoredByType: 'HUMAN',
          score: 32,
          comment: 'Верное решение для ограниченной памяти.',
        },
        {
          criterionId: aiC2,
          scoredByType: 'HUMAN',
          score: 31,
          comment: 'Надёжная обработка потерь и дубликатов.',
        },
        {
          criterionId: aiC3,
          scoredByType: 'HUMAN',
          score: 26,
          comment: 'Лаконично и по делу.',
        },
      ],
    },
    // 12. ACCEPTED (OFFLINE MANUAL) — Максим Белов
    {
      key: 'sub:cyber:belov:1',
      assignmentId: ctx.offlineManualAssignmentId,
      studentId: showcaseUserIds['user:student-belov']!,
      status: 'ACCEPTED',
      textAnswer:
        'Полный разбор инцидента на стенде №2: по логам Suricata и systemd-journald выявлен lateral movement через незащищённый сервис Redis (6379/tcp) и брутфорс SSH. Выполнена сегментация сети на 3 VLAN с ACL на маршрутизаторе, настроены правила nftables (default drop, stateful ESTABLISHED/RELATED, rate-limit SSH), отключена парольная аутентификация SSH в пользу ed25519-ключей и привязана привязка Redis к 127.0.0.1.',
      totalScore: 91,
      feedbackComment:
        'Работа выполнена на уровне олимпиадного финалиста: найдены обе точки входа и применены корректные контрмеры на стенде.',
      appealReason: null,
      reviewerUserId: ctx.reviewerUserId,
      submittedAt: inCurrentMonth(52),
      reviewedAt: inCurrentMonth(32),
      rubricScores: [
        {
          criterionId: offC1,
          scoredByType: 'HUMAN',
          score: 33,
          comment: 'Коррелированы логи Suricata и journald, точная хронология.',
        },
        {
          criterionId: offC2,
          scoredByType: 'HUMAN',
          score: 36,
          comment: 'Безупречная конфигурация VLAN ACL и nftables.',
        },
        {
          criterionId: offC3,
          scoredByType: 'HUMAN',
          score: 22,
          comment: 'Понятный отчёт с чек-листом проверки.',
        },
      ],
    },
  ];

  for (const sub of submissions) {
    const submissionId = deterministicUuid(sub.key);

    const existing = await prisma.assignmentSubmission.findUnique({
      where: {
        assignmentId_studentId_attemptNumber: {
          assignmentId: sub.assignmentId,
          studentId: sub.studentId,
          attemptNumber: 1,
        },
      },
      select: { id: true, status: true, reviewedAt: true },
    });

    if (existing && existing.id !== submissionId) {
      // Existing submission belongs to a real user action, not showcase seed — skip completely
      // so we never overwrite it or attach showcase AI jobs, rubric scores, or messages to it.
      continue;
    }

    if (!existing) {
      await prisma.assignmentSubmission.create({
        data: {
          id: submissionId,
          assignmentId: sub.assignmentId,
          studentId: sub.studentId,
          organizationId: guapOrgId,
          attemptNumber: 1,
          textAnswer: sub.textAnswer,
          status: sub.status,
          totalScore:
            sub.totalScore !== null ? new Prisma.Decimal(sub.totalScore.toFixed(2)) : null,
          feedbackComment: sub.feedbackComment,
          appealReason: sub.appealReason,
          reviewerUserId: sub.reviewerUserId,
          submittedAt: sub.submittedAt,
          reviewedAt: sub.reviewedAt,
        },
      });
    } else if (
      existing.status === sub.status &&
      (sub.reviewedAt !== null ? existing.reviewedAt !== null : existing.reviewedAt === null)
    ) {
      await prisma.assignmentSubmission.update({
        where: { id: submissionId },
        data: {
          submittedAt: sub.submittedAt,
          ...(sub.reviewedAt !== null ? { reviewedAt: sub.reviewedAt } : {}),
        },
      });
    }

    if (sub.withAiJob) {
      const aiJobId = deterministicUuid(`ai-job:${sub.key}`);
      const existingAiJob = await prisma.aiGradingJob.findUnique({
        where: { submissionId },
        select: { id: true },
      });
      if (!existingAiJob) {
        await prisma.aiGradingJob.create({
          data: {
            id: aiJobId,
            submissionId,
            rubricId: ctx.aiRubricId,
            provider: 'gigachat',
            model: 'GigaChat-2-Pro',
            status: 'COMPLETED',
            attempts: 1,
            startedAt: sub.submittedAt,
            completedAt: new Date(sub.submittedAt.getTime() + 45_000),
          },
        });
      } else if (existingAiJob.id === aiJobId) {
        await prisma.aiGradingJob.update({
          where: { id: aiJobId },
          data: {
            startedAt: sub.submittedAt,
            completedAt: new Date(sub.submittedAt.getTime() + 45_000),
          },
        });
      }
    }

    for (const rs of sub.rubricScores ?? []) {
      const scoreId = deterministicUuid(
        `sub-score:${sub.key}:${rs.criterionId}:${rs.scoredByType}`,
      );
      const existingScore = await prisma.submissionRubricScore.findUnique({
        where: {
          submissionId_criterionId_scoredByType: {
            submissionId,
            criterionId: rs.criterionId,
            scoredByType: rs.scoredByType,
          },
        },
        select: { id: true },
      });
      if (!existingScore) {
        await prisma.submissionRubricScore.create({
          data: {
            id: scoreId,
            submissionId,
            criterionId: rs.criterionId,
            scoredByType: rs.scoredByType,
            score: new Prisma.Decimal(rs.score.toFixed(2)),
            comment: rs.comment,
          },
        });
      }
    }

    for (const msg of sub.messages ?? []) {
      const msgId = deterministicUuid(msg.key);
      await prisma.submissionMessage.upsert({
        where: { id: msgId },
        update: {
          createdAt: msg.createdAt,
        },
        create: {
          id: msgId,
          submissionId,
          senderUserId: msg.senderUserId,
          senderRole: msg.senderRole,
          body: msg.body,
          createdAt: msg.createdAt,
        },
      });
    }
  }

  return {
    extraStudentsCount: SHOWCASE_STUDENTS.length,
    extraGroupsCount: extraGroups.length,
    submissionsCount: submissions.length,
    enrollmentRequestsCount: SHOWCASE_STUDENTS.length,
  };
}
