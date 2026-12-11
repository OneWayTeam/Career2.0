import { PrismaClient, Prisma } from '@prisma/client';
import { encryptMfaSecret, sha256Hash } from '../src/common';
import {
  buildDiagnosticQuestionBank,
  deterministicUuid,
  hashPasswordScrypt,
  SEED_GUAP_SPECIALTIES,
  SEED_SKILLS,
} from './seed-data';
import { seedRichDemoShowcase } from './seed-showcase';

const prisma = new PrismaClient();

const DEFAULT_DEMO_PASSWORD = process.env.SEED_DEFAULT_PASSWORD ?? 'DemoPass123!';

async function seedOrganizationsAndUsers() {
  const guapOrgId = deterministicUuid('org:guap');
  const partnerOrgId = deterministicUuid('org:partner-college');

  await prisma.organization.upsert({
    where: { id: guapOrgId },
    update: {
      shortName: 'ГУАП',
      fullName:
        'ФГАОУ ВО «Санкт-Петербургский государственный университет аэрокосмического приборостроения»',
      city: 'Санкт-Петербург',
      verificationStatus: 'APPROVED',
      verifiedAt: new Date('2026-01-15T10:00:00.000Z'),
    },
    create: {
      id: guapOrgId,
      shortName: 'ГУАП',
      fullName:
        'ФГАОУ ВО «Санкт-Петербургский государственный университет аэрокосмического приборостроения»',
      inn: '7812003110',
      ogrn: '1027810232680',
      city: 'Санкт-Петербург',
      verificationStatus: 'APPROVED',
      verifiedAt: new Date('2026-01-15T10:00:00.000Z'),
    },
  });

  await prisma.organization.upsert({
    where: { id: partnerOrgId },
    update: {
      shortName: 'СПб ИТК (Демо)',
      fullName: 'Санкт-Петербургский индустриально-технологический колледж (Демо-организация)',
      city: 'Санкт-Петербург',
      verificationStatus: 'APPROVED',
      verifiedAt: new Date('2026-02-01T10:00:00.000Z'),
    },
    create: {
      id: partnerOrgId,
      shortName: 'СПб ИТК (Демо)',
      fullName: 'Санкт-Петербургский индустриально-технологический колледж (Демо-организация)',
      inn: '7801999901',
      ogrn: '1027800009901',
      city: 'Санкт-Петербург',
      verificationStatus: 'APPROVED',
      verifiedAt: new Date('2026-02-01T10:00:00.000Z'),
    },
  });

  const userDefinitions = [
    {
      key: 'user:student',
      email: 'student@guap-demo.ru',
      fullName: 'Алексей Соколов',
      role: 'STUDENT' as const,
      phone: '+79110000001',
    },
    {
      key: 'user:student-2',
      email: 'student2@guap-demo.ru',
      fullName: 'Мария Соколова',
      role: 'STUDENT' as const,
      phone: '+79110000010',
    },
    {
      key: 'user:parent',
      email: 'parent@guap-demo.ru',
      fullName: 'Елена Соколова',
      role: 'PARENT' as const,
      phone: '+79110000002',
    },
    {
      key: 'user:platform-admin',
      email: 'admin@guap-demo.ru',
      fullName: 'Администратор Платформы ГУАП',
      role: 'PLATFORM_ADMIN' as const,
      phone: '+79110000003',
    },
    {
      key: 'user:org-admin',
      email: 'org.admin@guap-demo.ru',
      fullName: 'Марина Волкова (ORG_ADMIN)',
      role: 'ORG_MEMBER' as const,
      phone: '+79110000004',
    },
    {
      key: 'user:org-methodist',
      email: 'org.methodist@guap-demo.ru',
      fullName: 'Дмитрий Орлов (METHODIST)',
      role: 'ORG_MEMBER' as const,
      phone: '+79110000005',
    },
    {
      key: 'user:org-reviewer',
      email: 'org.reviewer@guap-demo.ru',
      fullName: 'Ирина Морозова (TEACHER_REVIEWER)',
      role: 'ORG_MEMBER' as const,
      phone: '+79110000006',
    },
    {
      key: 'user:org-curator',
      email: 'org.curator@guap-demo.ru',
      fullName: 'Сергей Павлов (CURATOR)',
      role: 'ORG_MEMBER' as const,
      phone: '+79110000007',
    },
    {
      key: 'user:org-admissions',
      email: 'org.admissions@guap-demo.ru',
      fullName: 'Ольга Смирнова (ADMISSIONS_CAREER)',
      role: 'ORG_MEMBER' as const,
      phone: '+79110000008',
    },
    {
      key: 'user:partner-org-admin',
      email: 'org.admin@partner-demo.ru',
      fullName: 'Андрей Кузнецов (Partner ORG_ADMIN)',
      role: 'ORG_MEMBER' as const,
      phone: '+79110000009',
    },
  ];

  const userIds: Record<string, string> = {};

  for (const u of userDefinitions) {
    const id = deterministicUuid(u.key);
    userIds[u.key] = id;
    await prisma.user.upsert({
      where: { id },
      update: {
        fullName: u.fullName,
        role: u.role,
        status: 'ACTIVE',
      },
      create: {
        id,
        email: u.email,
        passwordHash: hashPasswordScrypt(DEFAULT_DEMO_PASSWORD, u.email),
        fullName: u.fullName,
        phone: u.phone,
        role: u.role,
        status: 'ACTIVE',
        emailVerifiedAt: new Date('2026-01-15T10:00:00.000Z'),
      },
    });
  }

  const studentUserId = userIds['user:student']!;
  const student2UserId = userIds['user:student-2']!;
  const parentUserId = userIds['user:parent']!;
  const adminUserId = userIds['user:platform-admin']!;

  const adminMfaPayload = encryptMfaSecret('JBSWY3DPEHPK3PXP');
  await prisma.userMfaSecret.upsert({
    where: { userId: adminUserId },
    update: {
      isEnabled: true,
    },
    create: {
      id: deterministicUuid('mfa:platform-admin'),
      userId: adminUserId,
      secretEncrypted: adminMfaPayload.secretEncrypted,
      iv: adminMfaPayload.iv,
      authTag: adminMfaPayload.authTag,
      backupCodeHashes: [sha256Hash('GUAP-ADMIN-BACKUP-001'), sha256Hash('GUAP-ADMIN-BACKUP-002')],
      isEnabled: true,
      enabledAt: new Date('2026-01-15T10:00:00.000Z'),
    },
  });

  await prisma.studentProfile.upsert({
    where: { userId: studentUserId },
    update: {
      educationStage: 'SCHOOL_9',
      gradeOrCourse: '9 класс',
      city: 'Санкт-Петербург',
      region: 'Санкт-Петербург',
      gpaOrExamScore: new Prisma.Decimal('4.68'),
      onboardingCompleted: true,
    },
    create: {
      userId: studentUserId,
      birthDate: new Date('2010-05-14'),
      isMinor: true,
      educationStage: 'SCHOOL_9',
      gradeOrCourse: '9 класс',
      city: 'Санкт-Петербург',
      region: 'Санкт-Петербург',
      gpaOrExamScore: new Prisma.Decimal('4.68'),
      interests: ['Программирование', 'Кибербезопасность', 'Аэрокосмические системы'],
      onboardingCompleted: true,
      enrollmentStatus: 'NOT_APPLIED',
      xp: 250,
      level: 2,
    },
  });

  await prisma.studentProfile.upsert({
    where: { userId: student2UserId },
    update: {
      educationStage: 'SCHOOL_9',
      gradeOrCourse: '9 класс',
      city: 'Санкт-Петербург',
      region: 'Санкт-Петербург',
      gpaOrExamScore: new Prisma.Decimal('4.82'),
      onboardingCompleted: true,
    },
    create: {
      userId: student2UserId,
      birthDate: new Date('2010-09-20'),
      isMinor: true,
      educationStage: 'SCHOOL_9',
      gradeOrCourse: '9 класс',
      city: 'Санкт-Петербург',
      region: 'Санкт-Петербург',
      gpaOrExamScore: new Prisma.Decimal('4.82'),
      interests: ['Информационная безопасность', 'Сетевые технологии', 'Анализ данных'],
      onboardingCompleted: true,
      enrollmentStatus: 'NOT_APPLIED',
      xp: 420,
      level: 3,
    },
  });

  await prisma.parentAccessCode.upsert({
    where: { code: 'GUAP26' },
    update: {},
    create: {
      id: deterministicUuid('parent-access-code:GUAP26'),
      code: 'GUAP26',
      studentId: student2UserId,
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      visibilityScope: {
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      },
    },
  });

  await prisma.parentProfile.upsert({
    where: { userId: parentUserId },
    update: {},
    create: {
      userId: parentUserId,
      activeChildId: studentUserId,
    },
  });

  await prisma.parentChildLink.upsert({
    where: {
      parentId_studentId: {
        parentId: parentUserId,
        studentId: studentUserId,
      },
    },
    update: {},
    create: {
      id: deterministicUuid('parent-link:demo'),
      parentId: parentUserId,
      studentId: studentUserId,
      status: 'ACTIVE',
      canViewDiagnostics: true,
      canViewTrials: true,
      canViewRoadmap: true,
    },
  });

  const orgMemberConfigs = [
    {
      userId: userIds['user:org-admin']!,
      organizationId: guapOrgId,
      subRoles: ['ORG_ADMIN' as const],
      activeSubRole: 'ORG_ADMIN' as const,
    },
    {
      userId: userIds['user:org-methodist']!,
      organizationId: guapOrgId,
      subRoles: ['METHODIST' as const],
      activeSubRole: 'METHODIST' as const,
    },
    {
      userId: userIds['user:org-reviewer']!,
      organizationId: guapOrgId,
      subRoles: ['TEACHER_REVIEWER' as const],
      activeSubRole: 'TEACHER_REVIEWER' as const,
    },
    {
      userId: userIds['user:org-curator']!,
      organizationId: guapOrgId,
      subRoles: ['CURATOR' as const],
      activeSubRole: 'CURATOR' as const,
    },
    {
      userId: userIds['user:org-admissions']!,
      organizationId: guapOrgId,
      subRoles: ['ADMISSIONS_CAREER' as const],
      activeSubRole: 'ADMISSIONS_CAREER' as const,
    },
    {
      userId: userIds['user:partner-org-admin']!,
      organizationId: partnerOrgId,
      subRoles: ['ORG_ADMIN' as const, 'METHODIST' as const],
      activeSubRole: 'ORG_ADMIN' as const,
    },
  ];

  for (const member of orgMemberConfigs) {
    await prisma.orgMember.upsert({
      where: {
        userId_organizationId: {
          userId: member.userId,
          organizationId: member.organizationId,
        },
      },
      update: {
        subRoles: member.subRoles,
        activeSubRole: member.activeSubRole,
        status: 'ACTIVE',
      },
      create: {
        id: deterministicUuid(`org-member:${member.userId}:${member.organizationId}`),
        userId: member.userId,
        organizationId: member.organizationId,
        subRoles: member.subRoles,
        activeSubRole: member.activeSubRole,
        status: 'ACTIVE',
      },
    });
  }

  // Demo student group for GUAP curator
  const groupId = deterministicUuid('group:guap-proforientation-2026');
  await prisma.studentGroup.upsert({
    where: { id: groupId },
    update: { name: 'ГУАП Старт-2026 (11 класс)' },
    create: {
      id: groupId,
      organizationId: guapOrgId,
      curatorUserId: userIds['user:org-curator']!,
      name: 'ГУАП Старт-2026 (11 класс)',
      inviteCode: 'GUAP2026',
    },
  });

  await prisma.groupMembership.upsert({
    where: {
      groupId_studentId: {
        groupId,
        studentId: studentUserId,
      },
    },
    update: {},
    create: {
      id: deterministicUuid('group-membership:guap-demo-student'),
      groupId,
      studentId: studentUserId,
    },
  });

  return {
    guapOrgId,
    partnerOrgId,
    userIds,
    primaryGroupId: groupId,
    studentUserId,
    student2UserId,
    adminUserId: userIds['user:platform-admin']!,
    orgAdminUserId: userIds['user:org-admin']!,
    methodistUserId: userIds['user:org-methodist']!,
    reviewerUserId: userIds['user:org-reviewer']!,
    curatorUserId: userIds['user:org-curator']!,
    admissionsUserId: userIds['user:org-admissions']!,
  };
}

async function seedSkillsAndDiagnostics() {
  const skillIdByCode: Record<string, string> = {};

  for (const s of SEED_SKILLS) {
    const id = deterministicUuid(`skill:${s.code}`);
    skillIdByCode[s.code] = id;
    await prisma.skill.upsert({
      where: { code: s.code },
      update: {
        name: s.name,
        kind: s.kind,
        category: s.category,
        description: s.description,
      },
      create: {
        id,
        code: s.code,
        name: s.name,
        kind: s.kind,
        category: s.category,
        description: s.description,
      },
    });
  }

  const diagnosticId = deterministicUuid('diagnostic:guap-career-v2.2');
  await prisma.diagnostic.upsert({
    where: {
      slug_version: {
        slug: 'guap-career-diagnostic',
        version: '2.2.0',
      },
    },
    update: {
      title: 'Комплексная профориентационная диагностика ГУАП v2.2',
      isActive: true,
    },
    create: {
      id: diagnosticId,
      slug: 'guap-career-diagnostic',
      title: 'Комплексная профориентационная диагностика ГУАП v2.2',
      description:
        'Банк из 104 вопросов по 4 блокам (CORE, CROSS, SPECIALTY_DEEP, SOFT_SKILL) для точного подбора направлений СПО и ВО ГУАП.',
      methodologySummary:
        'Детерминированная матрица весов по 12 компетенциям (8 hard + 4 soft) с автоматическим сопоставлением со специальностями и профпробами.',
      estimatedMinutes: 35,
      version: '2.2.0',
      isActive: true,
    },
  });

  const questions = buildDiagnosticQuestionBank();

  for (const q of questions) {
    const questionId = deterministicUuid(`diag-q:${diagnosticId}:${q.orderIndex}`);
    await prisma.diagnosticQuestion.upsert({
      where: {
        diagnosticId_orderIndex: {
          diagnosticId,
          orderIndex: q.orderIndex,
        },
      },
      update: {
        category: q.category,
        type: q.type,
        prompt: q.prompt,
        caseContext: q.caseContext ?? null,
        scaleMin: q.scaleMin ?? null,
        scaleMax: q.scaleMax ?? null,
        scaleMinLabel: q.scaleMinLabel ?? null,
        scaleMaxLabel: q.scaleMaxLabel ?? null,
        primarySkillId: skillIdByCode[q.primarySkillCode] ?? null,
        isPublished: true,
      },
      create: {
        id: questionId,
        diagnosticId,
        orderIndex: q.orderIndex,
        category: q.category,
        type: q.type,
        prompt: q.prompt,
        caseContext: q.caseContext ?? null,
        scaleMin: q.scaleMin ?? null,
        scaleMax: q.scaleMax ?? null,
        scaleMinLabel: q.scaleMinLabel ?? null,
        scaleMaxLabel: q.scaleMaxLabel ?? null,
        primarySkillId: skillIdByCode[q.primarySkillCode] ?? null,
        isPublished: true,
      },
    });

    for (const opt of q.options) {
      const optionId = deterministicUuid(`diag-opt:${questionId}:${opt.orderIndex}`);
      await prisma.diagnosticOption.upsert({
        where: {
          questionId_orderIndex: {
            questionId,
            orderIndex: opt.orderIndex,
          },
        },
        update: {
          label: opt.label,
          description: opt.description ?? null,
        },
        create: {
          id: optionId,
          questionId,
          orderIndex: opt.orderIndex,
          label: opt.label,
          description: opt.description ?? null,
        },
      });

      for (const w of opt.weights) {
        const skillId = skillIdByCode[w.skillCode];
        if (!skillId) continue;
        await prisma.diagnosticWeightMatrix.upsert({
          where: {
            optionId_skillId: {
              optionId,
              skillId,
            },
          },
          update: {
            weight: new Prisma.Decimal(w.weight.toFixed(2)),
          },
          create: {
            id: deterministicUuid(`diag-w:${optionId}:${skillId}`),
            optionId,
            skillId,
            weight: new Prisma.Decimal(w.weight.toFixed(2)),
          },
        });
      }
    }
  }

  return { diagnosticId, questionCount: questions.length };
}

const additionalTrialSpecialties = [
  {
    code: '15.02.10',
    title: 'Мехатроника и робототехника',
    instituteName: 'Факультет СПО — Колледж ГУАП',
    durationYears: 4,
    requiredExams: ['Конкурс аттестатов (средний балл 3.00–5.00)'],
    keySkills: [
      'Мехатроника и робототехника',
      'Электроника и навигация',
      'Алгоритмы и программирование',
      'Системное проектирование',
    ],
    averageJuniorSalaryRub: 82000,
  },
  {
    code: '27.02.07',
    title: 'Управление качеством продукции и систем',
    instituteName: 'Факультет СПО — Колледж ГУАП',
    durationYears: 3,
    requiredExams: ['Конкурс аттестатов (средний балл 3.00–5.00)'],
    keySkills: [
      'Управление качеством',
      'Аналитическое мышление',
      'Командная работа',
      'Системное проектирование',
    ],
    averageJuniorSalaryRub: 72000,
  },
];

async function seedSpecialties(guapOrgId: string) {
  const specialtyIdByCode: Record<string, string> = {};

  for (const spec of SEED_GUAP_SPECIALTIES) {
    const id = deterministicUuid(`specialty:guap:${spec.code}`);
    specialtyIdByCode[spec.code] = id;

    await prisma.specialty.upsert({
      where: { id },
      update: {
        title: spec.title,
        directionName: spec.directionName,
        level: spec.level,
        instituteName: spec.instituteName,
        durationYears: new Prisma.Decimal(spec.durationYears.toFixed(1)),
        requiredExams: spec.requiredExams,
        keySkills: spec.keySkills,
        averageJuniorSalaryRub: spec.averageJuniorSalaryRub,
        isActive: true,
      },
      create: {
        id,
        organizationId: guapOrgId,
        code: spec.code,
        title: spec.title,
        directionName: spec.directionName,
        level: spec.level,
        instituteName: spec.instituteName,
        durationYears: new Prisma.Decimal(spec.durationYears.toFixed(1)),
        requiredExams: spec.requiredExams,
        keySkills: spec.keySkills,
        averageJuniorSalaryRub: spec.averageJuniorSalaryRub,
        isActive: true,
      },
    });

    for (const ps of spec.passingScores) {
      await prisma.specialtyPassingScore.upsert({
        where: {
          specialtyId_year_baseGrade_fundingType_studyForm: {
            specialtyId: id,
            year: ps.year,
            baseGrade: ps.baseGrade,
            fundingType: ps.fundingType,
            studyForm: ps.studyForm,
          },
        },
        update: {
          passingScore: new Prisma.Decimal(ps.passingScore.toFixed(2)),
          placesCount: ps.placesCount,
          tuitionPerYearRub: ps.tuitionPerYearRub ?? null,
        },
        create: {
          id: deterministicUuid(
            `passing:${id}:${ps.year}:${ps.baseGrade}:${ps.fundingType}:${ps.studyForm}`,
          ),
          specialtyId: id,
          year: ps.year,
          baseGrade: ps.baseGrade,
          fundingType: ps.fundingType,
          studyForm: ps.studyForm,
          passingScore: new Prisma.Decimal(ps.passingScore.toFixed(2)),
          placesCount: ps.placesCount,
          tuitionPerYearRub: ps.tuitionPerYearRub ?? null,
        },
      });
    }
  }

  for (const specialty of additionalTrialSpecialties) {
    const where = { organizationId: guapOrgId, code: specialty.code, level: 'SPO' as const };
    const existing = await prisma.specialty.findFirst({ where, select: { id: true } });
    if (existing) {
      specialtyIdByCode[specialty.code] = existing.id;
      continue;
    }
    const id = deterministicUuid(`specialty:guap:${specialty.code}`);
    await prisma.specialty.createMany({
      data: { ...specialty, ...where, id },
      skipDuplicates: true,
    });
    specialtyIdByCode[specialty.code] = id;
  }

  return specialtyIdByCode;
}

async function seedCoursesAndAssignments(
  guapOrgId: string,
  methodistUserId: string,
  specialtyIdByCode: Record<string, string>,
) {
  // 1. Professional Trial with AI_RUBRIC assignment (ONLINE)
  const trialCourseId = deterministicUuid('course:guap-telemetry-trial');
  await prisma.course.upsert({
    where: { id: trialCourseId },
    update: {
      title: 'Профпроба: Инженер-разработчик систем телеметрии ГУАП',
      status: 'PUBLISHED',
      deliveryFormat: 'ONLINE',
      isProTrial: true,
    },
    create: {
      id: trialCourseId,
      organizationId: guapOrgId,
      title: 'Профпроба: Инженер-разработчик систем телеметрии ГУАП',
      shortDescription:
        'Практическая профессиональная проба от лаборатории ГУАП: разбор бортовой телеметрии, видеоразбор архитектуры и практический кейс с ИИ-проверкой по рубрике.',
      level: 'SCHOOL_10_11',
      durationHours: new Prisma.Decimal('6.0'),
      skillTags: ['PROG', 'AERO_NAV', 'EMBEDDED'],
      status: 'PUBLISHED',
      hasCertificate: true,
      deliveryFormat: 'ONLINE',
      isProTrial: true,
      createdByUserId: methodistUserId,
      publishedAt: new Date('2026-02-10T10:00:00.000Z'),
    },
  });

  // 1b. Offline Laboratory Professional Trial (OFFLINE)
  const offlineTrialCourseId = deterministicUuid('course:guap-cyberpolygon-offline');
  await prisma.course.upsert({
    where: { id: offlineTrialCourseId },
    update: {
      title: 'Очная лаборатория: Киберполигон и сетевые стенды ГУАП',
      status: 'PUBLISHED',
      deliveryFormat: 'OFFLINE',
      isProTrial: true,
    },
    create: {
      id: offlineTrialCourseId,
      organizationId: guapOrgId,
      title: 'Очная лаборатория: Киберполигон и сетевые стенды ГУАП',
      shortDescription:
        'Очная практическая проба в кампусе Колледжа ГУАП: настройка защищённого сетевого стенда и разбор инцидентов с преподавателем.',
      level: 'SCHOOL_9',
      durationHours: new Prisma.Decimal('8.0'),
      skillTags: ['CYBERSEC', 'NETWORK', 'PRACTICE'],
      status: 'PUBLISHED',
      hasCertificate: true,
      deliveryFormat: 'OFFLINE',
      isProTrial: true,
      createdByUserId: methodistUserId,
      publishedAt: new Date('2026-02-11T10:00:00.000Z'),
    },
  });

  const offlineTrialLessons = [
    {
      id: deterministicUuid('lesson:offline-trial:1'),
      moduleOrder: 1,
      moduleTitle: 'Модуль 1. Введение в лабораторный стенд',
      orderIndex: 1,
      title: 'Инструктаж и архитектура сетевого стенда ГУАП',
      type: 'THEORY' as const,
      durationMinutes: 20,
      theoryMarkdown:
        '# Лабораторный стенд киберполигона\n\nНа очной практике разбираются маршрутизация, фильтрация трафика и диагностика сетевых узлов.',
    },
    {
      id: deterministicUuid('lesson:offline-trial:2'),
      moduleOrder: 1,
      moduleTitle: 'Модуль 1. Введение в лабораторный стенд',
      orderIndex: 2,
      title: 'Практический разбор сетевого инцидента на стенде',
      type: 'ASSIGNMENT' as const,
      durationMinutes: 45,
      theoryMarkdown:
        '# Практическое задание\n\nПроведите аудит журналов и зафиксируйте меры защиты сетевого сегмента.',
    },
  ];
  for (const lesson of offlineTrialLessons) {
    await prisma.lesson.upsert({
      where: { id: lesson.id },
      update: { title: lesson.title, moduleTitle: lesson.moduleTitle },
      create: {
        id: lesson.id,
        courseId: offlineTrialCourseId,
        moduleOrder: lesson.moduleOrder,
        moduleTitle: lesson.moduleTitle,
        orderIndex: lesson.orderIndex,
        title: lesson.title,
        type: lesson.type,
        durationMinutes: lesson.durationMinutes,
        theoryMarkdown: lesson.theoryMarkdown,
      },
    });
  }

  const offlineManualAssignmentId = deterministicUuid('assignment:offline-trial:manual');
  await prisma.assignment.upsert({
    where: { id: offlineManualAssignmentId },
    update: { evaluationMode: 'MANUAL' },
    create: {
      id: offlineManualAssignmentId,
      courseId: offlineTrialCourseId,
      lessonId: offlineTrialLessons[1]!.id,
      title: 'Аудит сетевого инцидента и настройка межсетевого экрана',
      instructions:
        'Проведите анализ журналов лабораторного стенда киберполигона, определите источник атаки и опишите правила фильтрации и сегментации VLAN.',
      evaluationMode: 'MANUAL',
      maxScore: new Prisma.Decimal('100.00'),
      passingScore: new Prisma.Decimal('70.00'),
      allowFileUpload: true,
    },
  });

  const offlineRubricId = deterministicUuid('rubric:offline-trial:manual:v1');
  await prisma.rubric.upsert({
    where: { assignmentId_version: { assignmentId: offlineManualAssignmentId, version: 1 } },
    update: { isActive: true },
    create: {
      id: offlineRubricId,
      assignmentId: offlineManualAssignmentId,
      version: 1,
      isActive: true,
    },
  });

  const offlineCriteria = [
    {
      orderIndex: 1,
      title: 'Анализ логов и выявление источника атаки',
      description: 'Точно определены индикаторы компрометации, хост-источник и хронология.',
      maxScore: 35,
    },
    {
      orderIndex: 2,
      title: 'Конфигурация правил фильтрации и сегментации',
      description: 'Корректно настроены VLAN ACL, правила межсетевого экрана и rate-limit.',
      maxScore: 40,
    },
    {
      orderIndex: 3,
      title: 'Отчёт и рекомендации по защите стенда',
      description: 'Структурированный отчёт с практическими мерами предотвращения повторения.',
      maxScore: 25,
    },
  ];
  const offlineCriteriaIds: string[] = [];
  for (const c of offlineCriteria) {
    const criterionId = deterministicUuid(`criterion:${offlineRubricId}:${c.orderIndex}`);
    offlineCriteriaIds.push(criterionId);
    await prisma.rubricCriterion.upsert({
      where: { rubricId_orderIndex: { rubricId: offlineRubricId, orderIndex: c.orderIndex } },
      update: { title: c.title, maxScore: new Prisma.Decimal(c.maxScore.toFixed(2)) },
      create: {
        id: criterionId,
        rubricId: offlineRubricId,
        orderIndex: c.orderIndex,
        title: c.title,
        description: c.description,
        maxScore: new Prisma.Decimal(c.maxScore.toFixed(2)),
      },
    });
  }

  // 2. Educational Course with AUTO and MANUAL assignments
  const algoCourseId = deterministicUuid('course:guap-algo-cybersec');
  await prisma.course.upsert({
    where: { id: algoCourseId },
    update: {
      title: 'Курс: Алгоритмы, архитектура ПО и основы кибербезопасности',
      status: 'PUBLISHED',
      deliveryFormat: 'ONLINE',
      isProTrial: false,
    },
    create: {
      id: algoCourseId,
      organizationId: guapOrgId,
      title: 'Курс: Алгоритмы, архитектура ПО и основы кибербезопасности',
      shortDescription:
        'Подготовительный курс для поступающих на 09.02.07 и 10.02.05: автотесты по алгоритмам и ручная проверка архитектурного проекта преподавателем.',
      level: 'SCHOOL_10_11',
      durationHours: new Prisma.Decimal('12.5'),
      skillTags: ['ALGO', 'PROG', 'CYBERSEC'],
      status: 'PUBLISHED',
      hasCertificate: true,
      deliveryFormat: 'ONLINE',
      isProTrial: false,
      createdByUserId: methodistUserId,
      publishedAt: new Date('2026-02-12T10:00:00.000Z'),
    },
  });

  // Link courses to specialties
  const links: Array<{ courseId: string; specCode: string }> = [
    { courseId: trialCourseId, specCode: '24.02.01' },
    { courseId: trialCourseId, specCode: '09.02.06' },
    { courseId: offlineTrialCourseId, specCode: '10.02.05' },
    { courseId: offlineTrialCourseId, specCode: '09.02.07' },
    { courseId: algoCourseId, specCode: '09.02.07' },
    { courseId: algoCourseId, specCode: '10.02.05' },
  ];
  for (const link of links) {
    const specId = specialtyIdByCode[link.specCode];
    if (!specId) continue;
    await prisma.courseSpecialty.upsert({
      where: {
        courseId_specialtyId: {
          courseId: link.courseId,
          specialtyId: specId,
        },
      },
      update: {},
      create: {
        id: deterministicUuid(`course-spec:${link.courseId}:${specId}`),
        courseId: link.courseId,
        specialtyId: specId,
      },
    });
  }

  // Lessons for Professional Trial (2 modules, 4 lessons)
  const trialLessons = [
    {
      id: deterministicUuid('lesson:trial:1'),
      moduleOrder: 1,
      moduleTitle: 'Модуль 1. Введение в бортовую телеметрию',
      orderIndex: 1,
      title: 'Как устроены каналы передачи телеметрии',
      type: 'THEORY' as const,
      durationMinutes: 20,
      description:
        'Разбираем состав телеметрического пакета, проверку контрольной суммы CRC-16 и устройство лабораторных каналов передачи данных Колледжа (ФПТИ) ГУАП.',
      imageUrls: ['asset://guap-robotics-practice', 'asset://guap-aerospace-lab'],
      theoryMarkdown: [
        '# Бортовая телеметрия',
        '',
        'Телеметрия позволяет в реальном времени отслеживать состояние датчиков, траекторию и энергопотребление аппарата.',
        '',
        '## Структура пакета данных',
        '- `packet_id` — порядковый номер кадра для обнаружения потерь и дубликатов',
        '- `timestamp_ms` — метка времени бортовых часов',
        '- `crc16` — контрольная сумма полезной нагрузки',
        '',
        '> Совет наставника ГУАП: всегда проверяйте контрольную сумму и диапазон показаний датчика до записи кадра в буфер.',
        '',
        '```python',
        'def is_valid_packet(pkt: dict) -> bool:',
        '    return 0 <= pkt["battery_percent"] <= 100 and pkt["altitude_m"] >= 0',
        '```',
      ].join('\n'),
      attachmentsJson: [
        {
          id: 'att-telemetry-guide',
          name: 'Методичка по бортовой телеметрии ГУАП.txt',
          url: '/materials/guap-telemetry-guide.txt',
          mimeType: 'text/plain',
          sizeBytes: 1887,
          kind: 'FILE',
        },
        {
          id: 'att-guap-fpti-link',
          name: 'Факультет СПО (Колледж ГУАП) — направления подготовки',
          url: 'https://guap.ru/fpti',
          kind: 'LINK',
        },
      ],
    },
    {
      id: deterministicUuid('lesson:trial:2'),
      moduleOrder: 1,
      moduleTitle: 'Модуль 1. Введение в бортовую телеметрию',
      orderIndex: 2,
      title: 'Видеоразбор стенда лаборатории ГУАП',
      type: 'VIDEO' as const,
      durationMinutes: 15,
      description:
        'Пошаговый разбор лабораторного генератора телеметрии и диагностики потерь кадров.',
      videoUrl: 'https://cdn.guap-demo.ru/videos/telemetry-lab-overview.mp4',
      videoTranscript: 'Обзор архитектуры стенда и протоколов обмена данными.',
      attachmentsJson: [
        {
          id: 'att-telemetry-checklist',
          name: 'Памятка по видеоразбору стенда ГУАП.txt',
          url: '/materials/guap-telemetry-lab-checklist.txt',
          mimeType: 'text/plain',
          sizeBytes: 763,
          kind: 'FILE',
        },
      ],
    },
    {
      id: deterministicUuid('lesson:trial:3'),
      moduleOrder: 2,
      moduleTitle: 'Модуль 2. Практическая диагностика пакетов',
      orderIndex: 3,
      title: 'Чек-лист проверки целостности пакета',
      type: 'CHECKLIST' as const,
      durationMinutes: 10,
      checklistItems: [
        { id: 'c1', label: 'Проверить контрольную сумму CRC-16' },
        { id: 'c2', label: 'Сверить временную метку пакета' },
        { id: 'c3', label: 'Зафиксировать потерю кадров в журнале' },
      ],
    },
    {
      id: deterministicUuid('lesson:trial:4'),
      moduleOrder: 2,
      moduleTitle: 'Модуль 2. Практическая диагностика пакетов',
      orderIndex: 4,
      title: 'Практический кейс: восстановление потерянных кадров (AI-проверка)',
      type: 'ASSIGNMENT' as const,
      durationMinutes: 45,
    },
  ];

  for (const l of trialLessons) {
    await prisma.lesson.upsert({
      where: { id: l.id },
      update: {
        moduleOrder: l.moduleOrder,
        moduleTitle: l.moduleTitle,
        orderIndex: l.orderIndex,
        title: l.title,
        type: l.type,
        durationMinutes: l.durationMinutes,
        description: 'description' in l ? (l.description ?? null) : null,
        theoryMarkdown: l.theoryMarkdown ?? null,
        videoUrl: l.videoUrl ?? null,
        videoTranscript: l.videoTranscript ?? null,
        imageUrls: 'imageUrls' in l && l.imageUrls ? l.imageUrls : [],
        attachmentsJson:
          'attachmentsJson' in l && l.attachmentsJson
            ? (l.attachmentsJson as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        checklistItems: l.checklistItems ?? Prisma.JsonNull,
      },
      create: {
        id: l.id,
        courseId: trialCourseId,
        moduleOrder: l.moduleOrder,
        moduleTitle: l.moduleTitle,
        orderIndex: l.orderIndex,
        title: l.title,
        type: l.type,
        durationMinutes: l.durationMinutes,
        description: 'description' in l ? (l.description ?? null) : null,
        theoryMarkdown: l.theoryMarkdown ?? null,
        videoUrl: l.videoUrl ?? null,
        videoTranscript: l.videoTranscript ?? null,
        imageUrls: 'imageUrls' in l && l.imageUrls ? l.imageUrls : [],
        attachmentsJson:
          'attachmentsJson' in l && l.attachmentsJson
            ? (l.attachmentsJson as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        checklistItems: l.checklistItems ?? Prisma.JsonNull,
      },
    });
  }

  // AI_RUBRIC Assignment + Rubric + 3 Criteria
  const aiAssignmentId = deterministicUuid('assignment:trial:ai-rubric');
  await prisma.assignment.upsert({
    where: { id: aiAssignmentId },
    update: { evaluationMode: 'AI_RUBRIC' },
    create: {
      id: aiAssignmentId,
      courseId: trialCourseId,
      lessonId: trialLessons[3]!.id,
      title: 'Проектирование алгоритма буферизации телеметрии',
      instructions:
        'Опишите формат пакета, стратегию повторной передачи при потере 15% кадров и защиту от дублирования данных.',
      evaluationMode: 'AI_RUBRIC',
      maxScore: new Prisma.Decimal('100.00'),
      passingScore: new Prisma.Decimal('65.00'),
      allowFileUpload: true,
    },
  });

  const aiRubricId = deterministicUuid('rubric:trial:ai-rubric:v1');
  await prisma.rubric.upsert({
    where: { assignmentId_version: { assignmentId: aiAssignmentId, version: 1 } },
    update: { isActive: true },
    create: {
      id: aiRubricId,
      assignmentId: aiAssignmentId,
      version: 1,
      aiSystemPrompt:
        'Оцени инженерный ответ студента строго по критериям рубрики. Верни баллы и конструктивные комментарии на русском языке.',
      isActive: true,
    },
  });

  const aiCriteria = [
    {
      orderIndex: 1,
      title: 'Структура пакета и контрольная сумма',
      description: 'Чётко описаны поля заголовка, полезной нагрузки и контроля целостности.',
      maxScore: 35,
    },
    {
      orderIndex: 2,
      title: 'Обработка потерь и ретрансляция',
      description: 'Предложен корректный механизм буферизации и восстановления кадров.',
      maxScore: 35,
    },
    {
      orderIndex: 3,
      title: 'Ясность и инженерная аргументация',
      description: 'Логичное обоснование компромиссов по задержке и памяти.',
      maxScore: 30,
    },
  ];
  const aiCriteriaIds: string[] = [];
  for (const c of aiCriteria) {
    const criterionId = deterministicUuid(`criterion:${aiRubricId}:${c.orderIndex}`);
    aiCriteriaIds.push(criterionId);
    await prisma.rubricCriterion.upsert({
      where: { rubricId_orderIndex: { rubricId: aiRubricId, orderIndex: c.orderIndex } },
      update: { title: c.title, maxScore: new Prisma.Decimal(c.maxScore.toFixed(2)) },
      create: {
        id: criterionId,
        rubricId: aiRubricId,
        orderIndex: c.orderIndex,
        title: c.title,
        description: c.description,
        maxScore: new Prisma.Decimal(c.maxScore.toFixed(2)),
      },
    });
  }

  // Lessons for Algo/Cybersec Course (AUTO + MANUAL assignments)
  const algoAutoLessonId = deterministicUuid('lesson:algo:auto-test');
  const algoManualLessonId = deterministicUuid('lesson:algo:manual-review');

  await prisma.lesson.upsert({
    where: { id: algoAutoLessonId },
    update: { title: 'Автотест: сложность алгоритмов и структуры данных' },
    create: {
      id: algoAutoLessonId,
      courseId: algoCourseId,
      moduleOrder: 1,
      moduleTitle: 'Модуль 1. Алгоритмы и структуры данных',
      orderIndex: 1,
      title: 'Автотест: сложность алгоритмов и структуры данных',
      type: 'ASSIGNMENT',
      durationMinutes: 25,
    },
  });

  await prisma.lesson.upsert({
    where: { id: algoManualLessonId },
    update: { title: 'Проектная работа: модель угроз веб-сервиса (ручная проверка)' },
    create: {
      id: algoManualLessonId,
      courseId: algoCourseId,
      moduleOrder: 2,
      moduleTitle: 'Модуль 2. Практика информационной безопасности',
      orderIndex: 2,
      title: 'Проектная работа: модель угроз веб-сервиса (ручная проверка)',
      type: 'ASSIGNMENT',
      durationMinutes: 60,
    },
  });

  const autoAssignmentId = deterministicUuid('assignment:algo:auto');
  await prisma.assignment.upsert({
    where: { id: autoAssignmentId },
    update: { evaluationMode: 'AUTO' },
    create: {
      id: autoAssignmentId,
      courseId: algoCourseId,
      lessonId: algoAutoLessonId,
      title: 'Блиц-тест по оценке сложности O(n)',
      instructions: 'Выберите верные ответы для каждого из 3 вопросов.',
      evaluationMode: 'AUTO',
      maxScore: new Prisma.Decimal('30.00'),
      passingScore: new Prisma.Decimal('20.00'),
      allowFileUpload: false,
      autoTestSchema: {
        questions: [
          {
            id: 'q1',
            prompt: 'Сложность бинарного поиска в отсортированном массиве?',
            correctOption: 'O(log n)',
            points: 10,
          },
          {
            id: 'q2',
            prompt: 'Средняя сложность поиска по ключу в хэш-таблице?',
            correctOption: 'O(1)',
            points: 10,
          },
          {
            id: 'q3',
            prompt: 'Худшая сложность сортировки слиянием (Merge Sort)?',
            correctOption: 'O(n log n)',
            points: 10,
          },
        ],
      },
    },
  });

  const manualAssignmentId = deterministicUuid('assignment:algo:manual');
  await prisma.assignment.upsert({
    where: { id: manualAssignmentId },
    update: { evaluationMode: 'MANUAL' },
    create: {
      id: manualAssignmentId,
      courseId: algoCourseId,
      lessonId: algoManualLessonId,
      title: 'Архитектурный аудит и модель угроз STRIDE',
      instructions:
        'Подготовьте разбор угроз для учебного портала (аутентификация, хранение файлов, роли) и меры защиты.',
      evaluationMode: 'MANUAL',
      maxScore: new Prisma.Decimal('100.00'),
      passingScore: new Prisma.Decimal('70.00'),
      allowFileUpload: true,
    },
  });

  const manualRubricId = deterministicUuid('rubric:algo:manual:v1');
  await prisma.rubric.upsert({
    where: { assignmentId_version: { assignmentId: manualAssignmentId, version: 1 } },
    update: { isActive: true },
    create: {
      id: manualRubricId,
      assignmentId: manualAssignmentId,
      version: 1,
      isActive: true,
    },
  });

  const manualCriteria = [
    {
      orderIndex: 1,
      title: 'Полнота модели угроз STRIDE',
      description: 'Рассмотрены все ключевые векторы атак.',
      maxScore: 40,
    },
    {
      orderIndex: 2,
      title: 'Практичность мер защиты',
      description: 'Предложены реалистичные технические контрмеры.',
      maxScore: 40,
    },
    {
      orderIndex: 3,
      title: 'Оформление и структура отчёта',
      description: 'Чёткая структура, диаграмма или таблица рисков.',
      maxScore: 20,
    },
  ];
  for (const c of manualCriteria) {
    await prisma.rubricCriterion.upsert({
      where: { rubricId_orderIndex: { rubricId: manualRubricId, orderIndex: c.orderIndex } },
      update: { title: c.title, maxScore: new Prisma.Decimal(c.maxScore.toFixed(2)) },
      create: {
        id: deterministicUuid(`criterion:${manualRubricId}:${c.orderIndex}`),
        rubricId: manualRubricId,
        orderIndex: c.orderIndex,
        title: c.title,
        description: c.description,
        maxScore: new Prisma.Decimal(c.maxScore.toFixed(2)),
      },
    });
  }

  return {
    trialCourseId,
    offlineTrialCourseId,
    algoCourseId,
    aiAssignmentId,
    aiRubricId,
    aiCriteriaIds: aiCriteriaIds as [string, string, string],
    offlineManualAssignmentId,
    offlineCriteriaIds: offlineCriteriaIds as [string, string, string],
  };
}

async function seedRoadmapGamificationLegalAiAndMarket(
  studentUserId: string,
  student2UserId: string,
  adminUserId: string,
  specialtyIdByCode: Record<string, string>,
  courseIds: { trialCourseId: string; offlineTrialCourseId: string; algoCourseId: string },
) {
  // Career Roadmap (3 units, 6 nodes)
  const roadmapId = deterministicUuid(`roadmap:${studentUserId}`);
  await prisma.careerRoadmap.upsert({
    where: { studentId: studentUserId },
    update: {
      currentGoalTitle: 'Поступление в Колледж ГУАП (09.02.07)',
      currentGoalSpecialtyId: specialtyIdByCode['09.02.07'] ?? null,
    },
    create: {
      id: roadmapId,
      studentId: studentUserId,
      currentGoalTitle: 'Поступление в Колледж ГУАП (09.02.07)',
      currentGoalSpecialtyId: specialtyIdByCode['09.02.07'] ?? null,
      completionPercent: 17,
    },
  });

  const roadmapSteps = [
    {
      unitOrder: 1,
      unitTitle: 'Этап 1. Самопознание',
      orderIndex: 1,
      title: 'Завершить профиль и онбординг',
      description: 'Заполнить класс, интересы и целевые баллы.',
      category: 'DIAGNOSTIC' as const,
      status: 'COMPLETED' as const,
      targetRoute: '/student/profile',
      xpReward: 100,
    },
    {
      unitOrder: 1,
      unitTitle: 'Этап 1. Самопознание',
      orderIndex: 2,
      title: 'Пройти диагностику ГУАП (104 вопроса)',
      description: 'Получить карту hard и soft компетенций.',
      category: 'DIAGNOSTIC' as const,
      status: 'ACTIVE' as const,
      targetRoute: '/diagnostics',
      xpReward: 250,
    },
    {
      unitOrder: 2,
      unitTitle: 'Этап 2. Практика и выбор',
      orderIndex: 3,
      title: 'Сравнить специальности и баллы 9/11 кл.',
      description: 'Рассчитать шансы на бюджет и платное обучение.',
      category: 'SPECIALTY' as const,
      status: 'LOCKED' as const,
      targetRoute: '/career/specialties',
      xpReward: 120,
    },
    {
      unitOrder: 2,
      unitTitle: 'Этап 2. Практика и выбор',
      orderIndex: 4,
      title: 'Пройти первую профпробу с сертификатом',
      description: 'Выполнить практическое задание и получить разбор.',
      category: 'TRIAL' as const,
      status: 'LOCKED' as const,
      targetRoute: '/trials',
      xpReward: 300,
    },
    {
      unitOrder: 3,
      unitTitle: 'Этап 3. Поступление в Колледж ГУАП',
      orderIndex: 5,
      title: 'Рассчитать шансы по среднему баллу аттестата',
      description: 'Оценить запас по баллу аттестата на бюджет и контракт в калькуляторе СПО.',
      category: 'ADMISSION' as const,
      status: 'LOCKED' as const,
      targetRoute: '/career/admission',
      xpReward: 200,
    },
    {
      unitOrder: 3,
      unitTitle: 'Этап 3. Поступление в Колледж ГУАП',
      orderIndex: 6,
      title: 'Подать документы в Колледж ГУАП',
      description: 'Подготовить оригинал аттестата и подать заявление в приёмную комиссию СПО.',
      category: 'ADMISSION' as const,
      status: 'LOCKED' as const,
      targetRoute: '/career/admission',
      xpReward: 350,
    },
  ];

  for (const step of roadmapSteps) {
    await prisma.roadmapStep.upsert({
      where: { roadmapId_orderIndex: { roadmapId, orderIndex: step.orderIndex } },
      update: {
        title: step.title,
        description: step.description,
        category: step.category,
        targetRoute: step.targetRoute,
        xpReward: step.xpReward,
        unitTitle: step.unitTitle,
        unitOrder: step.unitOrder,
      },
      create: {
        id: deterministicUuid(`roadmap-step:${roadmapId}:${step.orderIndex}`),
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
        completedAt: step.status === 'COMPLETED' ? new Date('2026-02-01T12:00:00.000Z') : null,
      },
    });
  }

  // Idempotent XP + Streak
  await prisma.xpTransaction.upsert({
    where: {
      studentId_sourceType_sourceId: {
        studentId: studentUserId,
        sourceType: 'ONBOARDING',
        sourceId: 'onboarding-complete',
      },
    },
    update: {},
    create: {
      id: deterministicUuid(`xp:${studentUserId}:onboarding`),
      studentId: studentUserId,
      amount: 100,
      sourceType: 'ONBOARDING',
      sourceId: 'onboarding-complete',
      description: 'Бонус за завершение онбординга',
    },
  });

  await prisma.studentStreak.upsert({
    where: { studentId: studentUserId },
    update: {},
    create: {
      studentId: studentUserId,
      currentStreakDays: 3,
      longestStreakDays: 5,
      lastActivityDate: new Date('2026-12-04'),
    },
  });

  await prisma.courseEnrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: studentUserId,
        courseId: courseIds.trialCourseId,
      },
    },
    update: {},
    create: {
      id: deterministicUuid(`enrollment:${studentUserId}:${courseIds.trialCourseId}`),
      studentId: studentUserId,
      courseId: courseIds.trialCourseId,
      status: 'IN_PROGRESS',
      progressPercent: 60,
    },
  });

  await prisma.courseEnrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: studentUserId,
        courseId: courseIds.offlineTrialCourseId,
      },
    },
    update: {},
    create: {
      id: deterministicUuid(`enrollment:${studentUserId}:${courseIds.offlineTrialCourseId}`),
      studentId: studentUserId,
      courseId: courseIds.offlineTrialCourseId,
      status: 'NOT_STARTED',
      progressPercent: 0,
    },
  });

  // 2nd demo student (Мария Соколова) roadmap, streak & trial enrollment
  const student2RoadmapId = deterministicUuid(`roadmap:${student2UserId}`);
  await prisma.careerRoadmap.upsert({
    where: { studentId: student2UserId },
    update: {
      currentGoalTitle: 'Поступление в Колледж ГУАП (10.02.05)',
      currentGoalSpecialtyId: specialtyIdByCode['10.02.05'] ?? null,
    },
    create: {
      id: student2RoadmapId,
      studentId: student2UserId,
      currentGoalTitle: 'Поступление в Колледж ГУАП (10.02.05)',
      currentGoalSpecialtyId: specialtyIdByCode['10.02.05'] ?? null,
      completionPercent: 67,
    },
  });

  const student2RoadmapSteps = [
    {
      unitOrder: 1,
      unitTitle: 'Этап 1. Самопознание',
      orderIndex: 1,
      title: 'Пройти диагностику компетенций ГУАП',
      description: 'Выявлен высокий потенциал в информационной безопасности и сетевых системах.',
      category: 'DIAGNOSTIC' as const,
      status: 'COMPLETED' as const,
      targetRoute: '/diagnostics',
      xpReward: 120,
    },
    {
      unitOrder: 2,
      unitTitle: 'Этап 2. Практика и выбор',
      orderIndex: 2,
      title: 'Пройти практическую профпробу ГУАП',
      description: 'Освоить базовые инженерные задачи на лабораторном стенде.',
      category: 'TRIAL' as const,
      status: 'COMPLETED' as const,
      targetRoute: '/trials',
      xpReward: 150,
    },
    {
      unitOrder: 3,
      unitTitle: 'Этап 3. Поступление и карьера',
      orderIndex: 3,
      title: 'Подать заявку в Колледж ГУАП на 10.02.05',
      description: 'Подтвердить статус заявки и средний балл аттестата в приёмной комиссии.',
      category: 'ADMISSION' as const,
      status: 'ACTIVE' as const,
      targetRoute: '/career/admission',
      xpReward: 200,
    },
  ];

  for (const step of student2RoadmapSteps) {
    await prisma.roadmapStep.upsert({
      where: {
        roadmapId_orderIndex: { roadmapId: student2RoadmapId, orderIndex: step.orderIndex },
      },
      update: { title: step.title, unitTitle: step.unitTitle, unitOrder: step.unitOrder },
      create: {
        id: deterministicUuid(`roadmap-step:${student2RoadmapId}:${step.orderIndex}`),
        roadmapId: student2RoadmapId,
        unitOrder: step.unitOrder,
        unitTitle: step.unitTitle,
        orderIndex: step.orderIndex,
        title: step.title,
        description: step.description,
        category: step.category,
        status: step.status,
        targetRoute: step.targetRoute,
        xpReward: step.xpReward,
        completedAt: step.status === 'COMPLETED' ? new Date('2026-09-10T12:00:00.000Z') : null,
      },
    });
  }

  await prisma.studentStreak.upsert({
    where: { studentId: student2UserId },
    update: {},
    create: {
      studentId: student2UserId,
      currentStreakDays: 11,
      longestStreakDays: 14,
      lastActivityDate: new Date('2026-12-04'),
    },
  });

  await prisma.courseEnrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: student2UserId,
        courseId: courseIds.trialCourseId,
      },
    },
    update: {},
    create: {
      id: deterministicUuid(`enrollment:${student2UserId}:${courseIds.trialCourseId}`),
      studentId: student2UserId,
      courseId: courseIds.trialCourseId,
      status: 'COMPLETED',
      progressPercent: 100,
      completedAt: new Date('2026-09-15T14:00:00.000Z'),
    },
  });

  await prisma.courseEnrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: student2UserId,
        courseId: courseIds.offlineTrialCourseId,
      },
    },
    update: {},
    create: {
      id: deterministicUuid(`enrollment:${student2UserId}:${courseIds.offlineTrialCourseId}`),
      studentId: student2UserId,
      courseId: courseIds.offlineTrialCourseId,
      status: 'IN_PROGRESS',
      progressPercent: 50,
    },
  });

  await prisma.courseEnrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: student2UserId,
        courseId: courseIds.algoCourseId,
      },
    },
    update: {},
    create: {
      id: deterministicUuid(`enrollment:${student2UserId}:${courseIds.algoCourseId}`),
      studentId: student2UserId,
      courseId: courseIds.algoCourseId,
      status: 'IN_PROGRESS',
      progressPercent: 60,
    },
  });

  const student2HardSkills = [
    {
      skillId: deterministicUuid('skill:CYBERSEC'),
      code: 'CYBERSEC',
      name: 'Информационная безопасность',
      category: 'Кибербезопасность',
      score: 91,
    },
    {
      skillId: deterministicUuid('skill:PROG'),
      code: 'PROG',
      name: 'Программирование и разработка ПО',
      category: 'ИТ и разработка',
      score: 86,
    },
    {
      skillId: deterministicUuid('skill:DATA_AI'),
      code: 'DATA_AI',
      name: 'Анализ данных и искусственный интеллект',
      category: 'Данные и ИИ',
      score: 82,
    },
    {
      skillId: deterministicUuid('skill:ALGO'),
      code: 'ALGO',
      name: 'Алгоритмы и системная архитектура',
      category: 'ИТ и разработка',
      score: 79,
    },
  ];

  const student2SoftSkills = [
    {
      skillId: deterministicUuid('skill:ANALYTICAL'),
      code: 'ANALYTICAL',
      name: 'Критическое и аналитическое мышление',
      category: 'Гибкие навыки',
      score: 89,
    },
    {
      skillId: deterministicUuid('skill:TEAMWORK'),
      code: 'TEAMWORK',
      name: 'Командное взаимодействие',
      category: 'Гибкие навыки',
      score: 84,
    },
    {
      skillId: deterministicUuid('skill:COMMUNICATION'),
      code: 'COMMUNICATION',
      name: 'Деловая коммуникация и презентация',
      category: 'Гибкие навыки',
      score: 78,
    },
  ];

  const student2DominantTracks = ['Кибербезопасность', 'ИТ и разработка', 'Данные и ИИ'];

  await prisma.studentSkillProfile.upsert({
    where: { studentId: student2UserId },
    update: {
      hardSkills: student2HardSkills,
      softSkills: student2SoftSkills,
      dominantTracks: student2DominantTracks,
    },
    create: {
      studentId: student2UserId,
      hardSkills: student2HardSkills,
      softSkills: student2SoftSkills,
      dominantTracks: student2DominantTracks,
    },
  });

  // Achievements
  const achievements = [
    {
      code: 'FIRST_ONBOARDING',
      type: 'ROADMAP_BADGE' as const,
      title: 'Старт траектории',
      subtitle: 'Успешно завершён онбординг профиля.',
      xpBonus: 50,
      criteriaJson: { event: 'onboarding_completed' },
    },
    {
      code: 'DIAGNOSTIC_MASTER',
      type: 'DIAGNOSTIC_MILESTONE' as const,
      title: 'Карта компетенций',
      subtitle: 'Пройдена полная диагностика ГУАП (104 вопроса).',
      xpBonus: 150,
      criteriaJson: { event: 'diagnostic_completed' },
    },
    {
      code: 'FIRST_TRIAL_CERT',
      type: 'CERTIFICATE' as const,
      title: 'Первая профпроба',
      subtitle: 'Получен первый подтверждённый сертификат профпробы.',
      xpBonus: 200,
      criteriaJson: { event: 'certificate_issued', count: 1 },
    },
    {
      code: 'STREAK_7_DAYS',
      type: 'ROADMAP_BADGE' as const,
      title: 'Неделя в ритме',
      subtitle: '7 дней непрерывной учебной активности.',
      xpBonus: 100,
      criteriaJson: { event: 'streak_days', min: 7 },
    },
    {
      code: 'GUAP_ENROLLED',
      type: 'ROADMAP_BADGE' as const,
      title: 'Студент ГУАП',
      subtitle: 'Подтверждён статус зачисления ENROLLED.',
      xpBonus: 300,
      criteriaJson: { event: 'enrollment_confirmed' },
    },
  ];
  for (const a of achievements) {
    await prisma.achievement.upsert({
      where: { code: a.code },
      update: { title: a.title, subtitle: a.subtitle, xpBonus: a.xpBonus },
      create: {
        id: deterministicUuid(`achievement:${a.code}`),
        code: a.code,
        type: a.type,
        title: a.title,
        subtitle: a.subtitle,
        xpBonus: a.xpBonus,
        criteriaJson: a.criteriaJson,
        isActive: true,
      },
    });
  }

  // Legal Documents (152-FZ)
  const legalDocs = [
    {
      type: 'PRIVACY_POLICY' as const,
      version: '1.0.0',
      title: 'Политика обработки персональных данных (152-ФЗ)',
      contentMarkdown:
        '# Политика обработки персональных данных\n\nОбработка ПДн осуществляется в соответствии с Федеральным законом № 152-ФЗ.',
    },
    {
      type: 'TERMS_OF_USE' as const,
      version: '1.0.0',
      title: 'Пользовательское соглашение платформы Карьерный навигатор ГУАП',
      contentMarkdown:
        '# Пользовательское соглашение\n\nУсловия использования образовательной и профориентационной платформы.',
    },
    {
      type: 'MINOR_DATA_CONSENT' as const,
      version: '1.0.0',
      title: 'Согласие законного представителя на обработку ПДн несовершеннолетнего',
      contentMarkdown:
        '# Согласие законного представителя\n\nТребуется для пользователей младше 18 лет в соответствии со ст. 9 152-ФЗ.',
    },
    {
      type: 'AI_PROCESSING_NOTICE' as const,
      version: '1.0.0',
      title: 'Уведомление об использовании ИИ-ассистента «Нави» и ИИ-оценивания',
      contentMarkdown:
        '# Уведомление об ИИ\n\nИИ-рекомендации носят справочный характер; студент имеет право на апелляцию и проверку преподавателем.',
    },
  ];
  for (const doc of legalDocs) {
    await prisma.legalDocument.upsert({
      where: { type_version: { type: doc.type, version: doc.version } },
      update: { title: doc.title, isCurrent: true },
      create: {
        id: deterministicUuid(`legal:${doc.type}:${doc.version}`),
        type: doc.type,
        version: doc.version,
        title: doc.title,
        contentMarkdown: doc.contentMarkdown,
        effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
        isCurrent: true,
        publishedByAdminId: adminUserId,
      },
    });
  }

  // Versioned AI System Prompts
  const aiPrompts = [
    {
      slug: 'navi-career-assistant',
      version: 1,
      purpose: 'NAVI_CHAT' as const,
      systemPrompt:
        'Ты — «Нави», официальный ИИ-навигатор Карьерного навигатора ГУАП. Помогай абитуриентам и студентам с выбором направлений СПО/ВО, профпробами и планом подготовки. Не запрашивай лишние ПДн и опирайся только на проверенные данные платформы.',
      modelConfig: { temperature: 0.4, maxTokens: 1200 },
    },
    {
      slug: 'rubric-assignment-grader',
      version: 1,
      purpose: 'ASSIGNMENT_GRADING' as const,
      systemPrompt:
        'Ты — экспертный ИИ-проверяющий практических работ ГУАП. Выставляй баллы строго в пределах maxScore каждого критерия рубрики и возвращай валидный JSON.',
      modelConfig: { temperature: 0.1, maxTokens: 1500, responseFormat: 'json_object' },
    },
    {
      slug: 'student-memory-summarizer',
      version: 1,
      purpose: 'MEMORY_SUMMARY' as const,
      systemPrompt:
        'Извлеки краткие карьерные цели и учебные предпочтения студента без персональных данных (без ФИО, телефонов, адресов).',
      modelConfig: { temperature: 0.2, maxTokens: 400 },
    },
  ];
  for (const prompt of aiPrompts) {
    await prisma.aiPromptTemplate.upsert({
      where: { slug_version: { slug: prompt.slug, version: prompt.version } },
      update: { systemPrompt: prompt.systemPrompt, isActive: true },
      create: {
        id: deterministicUuid(`ai-prompt:${prompt.slug}:v${prompt.version}`),
        slug: prompt.slug,
        version: prompt.version,
        purpose: prompt.purpose,
        systemPrompt: prompt.systemPrompt,
        modelConfig: prompt.modelConfig,
        isActive: true,
        createdByAdminId: adminUserId,
      },
    });
  }

  // Labor Market Analytics Snapshots
  const snapshots = [
    {
      region: 'Санкт-Петербург',
      snapshotDate: new Date('2026-12-01'),
      source: 'HH_RU_AGGREGATE',
      topDemandTracks: [
        {
          track: 'Программная инженерия',
          demandIndex: 94,
          juniorSalaryRub: 130000,
          middleSalaryRub: 230000,
          yoyGrowthPercent: 18,
        },
        {
          track: 'Информационная безопасность',
          demandIndex: 91,
          juniorSalaryRub: 125000,
          middleSalaryRub: 225000,
          yoyGrowthPercent: 22,
        },
        {
          track: 'Встраиваемые и аэрокосмические системы',
          demandIndex: 86,
          juniorSalaryRub: 115000,
          middleSalaryRub: 205000,
          yoyGrowthPercent: 15,
        },
      ],
    },
    {
      region: 'Москва',
      snapshotDate: new Date('2026-12-01'),
      source: 'HH_RU_AGGREGATE',
      topDemandTracks: [
        {
          track: 'Программная инженерия',
          demandIndex: 96,
          juniorSalaryRub: 145000,
          middleSalaryRub: 260000,
          yoyGrowthPercent: 19,
        },
        {
          track: 'Анализ данных и ИИ',
          demandIndex: 93,
          juniorSalaryRub: 140000,
          middleSalaryRub: 255000,
          yoyGrowthPercent: 25,
        },
      ],
    },
  ];
  for (const snap of snapshots) {
    await prisma.marketAnalyticsSnapshot.upsert({
      where: { region_snapshotDate: { region: snap.region, snapshotDate: snap.snapshotDate } },
      update: { topDemandTracks: snap.topDemandTracks },
      create: {
        id: deterministicUuid(`market-snap:${snap.region}:2026-12-01`),
        region: snap.region,
        snapshotDate: snap.snapshotDate,
        topDemandTracks: snap.topDemandTracks,
        source: snap.source,
      },
    });
  }

  // Feature Flags & System Settings
  const featureFlags = [
    {
      key: 'ai.navi_chat.enabled',
      description: 'Включение ИИ-ассистента Нави для студентов',
      isEnabled: true,
    },
    {
      key: 'ai.rubric_grading.enabled',
      description: 'Асинхронная ИИ-проверка заданий по рубрикам',
      isEnabled: true,
    },
    {
      key: 'labor_market.hh_sync.enabled',
      description: 'Фоновая синхронизация рыночной аналитики hh.ru',
      isEnabled: true,
    },
  ];
  for (const ff of featureFlags) {
    await prisma.featureFlag.upsert({
      where: { key: ff.key },
      update: { description: ff.description },
      create: {
        id: deterministicUuid(`ff:${ff.key}`),
        key: ff.key,
        description: ff.description,
        isEnabled: ff.isEnabled,
        updatedByAdminId: adminUserId,
      },
    });
  }

  const systemSettings = [
    {
      key: 'admission.active_year',
      valueJson: { year: 2026 },
      description: 'Активный год приёмной кампании',
    },
    {
      key: 'parent_code.ttl_hours',
      valueJson: { hours: 24 },
      description: 'Срок действия одноразового кода родителя',
    },
    {
      key: 'ai.daily_token_limit',
      valueJson: { tokens: 50000 },
      description: 'Суточный лимит токенов ИИ на пользователя',
    },
  ];
  for (const setting of systemSettings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: { description: setting.description },
      create: {
        id: deterministicUuid(`setting:${setting.key}`),
        key: setting.key,
        valueJson: setting.valueJson,
        description: setting.description,
        updatedByAdminId: adminUserId,
      },
    });
  }
}

async function main() {
  console.log('[seed] Starting idempotent Career Navigator 2.0 database seed...');
  const {
    guapOrgId,
    primaryGroupId,
    studentUserId,
    student2UserId,
    adminUserId,
    orgAdminUserId,
    methodistUserId,
    reviewerUserId,
    curatorUserId,
    admissionsUserId,
  } = await seedOrganizationsAndUsers();
  const { diagnosticId, questionCount } = await seedSkillsAndDiagnostics();
  const specialtyIdByCode = await seedSpecialties(guapOrgId);
  const courseIds = await seedCoursesAndAssignments(guapOrgId, methodistUserId, specialtyIdByCode);
  await seedRoadmapGamificationLegalAiAndMarket(
    studentUserId,
    student2UserId,
    adminUserId,
    specialtyIdByCode,
    courseIds,
  );
  const showcaseStats = await seedRichDemoShowcase({
    prisma,
    defaultPassword: DEFAULT_DEMO_PASSWORD,
    guapOrgId,
    diagnosticId,
    primaryGroupId,
    studentUserId,
    student2UserId,
    curatorUserId,
    reviewerUserId,
    admissionsUserId,
    orgAdminUserId,
    specialtyIdByCode,
    trialCourseId: courseIds.trialCourseId,
    offlineTrialCourseId: courseIds.offlineTrialCourseId,
    aiAssignmentId: courseIds.aiAssignmentId,
    aiRubricId: courseIds.aiRubricId,
    aiCriteriaIds: courseIds.aiCriteriaIds,
    offlineManualAssignmentId: courseIds.offlineManualAssignmentId,
    offlineCriteriaIds: courseIds.offlineCriteriaIds,
  });
  console.log(
    `[seed] Completed successfully! Seeded 2 organizations, ${10 + showcaseStats.extraStudentsCount} demo accounts, ${1 + showcaseStats.extraGroupsCount} student groups, ${showcaseStats.submissionsCount} pro-trial submissions, ${showcaseStats.enrollmentRequestsCount} admission applications, ${SEED_GUAP_SPECIALTIES.length + additionalTrialSpecialties.length} GUAP specialties, and ${questionCount} diagnostic questions.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('[seed] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
