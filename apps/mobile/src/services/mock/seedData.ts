import type { PaginatedResult, PaginationParams } from '@career-nav/api-contracts';
import { calculateRoadmapProgress, getSoftSkillLevelLabel } from '@career-nav/domain';
import type {
  AccessCode,
  Achievement,
  AiChatMessage,
  AiChatThread,
  AppNotification,
  Assignment,
  AssignmentSubmission,
  AuditLogEntry,
  CareerMarketOverview,
  CareerRoadmap,
  ChildLink,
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
  OrgMember,
  OrgSubRole,
  ParentProfile,
  Session,
  SkillProfile,
  Specialty,
  StudentGroup,
  StudentProfile,
  SubmissionMessage,
  TrialEnrollmentStatus,
  User,
  UserRole,
  Vacancy,
} from '@career-nav/shared-types';

export interface StudentTrialProgressState {
  status: TrialEnrollmentStatus;
  progressPercent: number;
  certificateId?: string;
  completedLessonIds: string[];
}

export interface MockDatabase {
  idCounter: number;
  currentUserId: string | null;
  users: User[];
  emailAliases: Record<string, string>;
  passwordsByUserId: Record<string, string>;
  sessionsByRefreshToken: Record<string, Session>;
  studentProfiles: Record<string, StudentProfile>;
  parentProfiles: Record<string, ParentProfile>;
  accessCodes: AccessCode[];
  childLinks: ChildLink[];
  diagnostic: Diagnostic;
  diagnosticQuestions: DiagnosticQuestion[];
  adaptiveDiagnosticQuestions: DiagnosticQuestion[];
  diagnosticAttempts: DiagnosticAttempt[];
  diagnosticResults: DiagnosticResult[];
  roadmapsByStudentId: Record<string, CareerRoadmap>;
  courses: Course[];
  lessonsByCourseId: Record<string, Lesson[]>;
  assignments: Assignment[];
  autoTestAnswerKeys: Record<string, Record<string, string[]>>;
  trialProgressByStudent: Record<string, Record<string, StudentTrialProgressState>>;
  submissions: AssignmentSubmission[];
  submissionMessages: SubmissionMessage[];
  specialties: Specialty[];
  paidSeatsBySpecialtyId: Record<string, number>;
  courseTargetGradesByCourseId: Record<string, '8-9' | '10-11'>;
  courseFormatByCourseId: Record<string, 'ONLINE' | 'OFFLINE'>;
  enrollmentRequests: EnrollmentRequest[];
  careerMarketOverview: CareerMarketOverview;
  vacancies: Vacancy[];
  savedVacancyIdsByStudent: Record<string, string[]>;
  achievements: Achievement[];
  notifications: AppNotification[];
  notificationPrefsByUserId: Record<string, NotificationChannelPreferences>;
  deviceTokens: Array<{
    userId: string;
    token: string;
    platform: 'ios' | 'android';
    registeredAt: string;
  }>;
  organizations: Organization[];
  orgMembers: OrgMember[];
  studentGroups: StudentGroup[];
  legalDocuments: LegalDocument[];
  consents: Consent[];
  aiThreads: AiChatThread[];
  aiMessages: AiChatMessage[];
  auditLogs: AuditLogEntry[];
}

export const DEMO_IDS = {
  STUDENT_ARTEM: 'user_student_artem',
  STUDENT_DARYA: 'user_student_darya',
  PARENT_ELENA: 'user_parent_elena',
  ORG_ADMIN: 'user_org_admin',
  ORG_METHODIST: 'user_org_methodist',
  ORG_REVIEWER: 'user_org_reviewer',
  ORG_CURATOR: 'user_org_curator',
  ORG_ADMISSIONS: 'user_org_admissions',
  PLATFORM_ADMIN: 'user_admin_volkov',
  ORG_GUAP: 'org_guap',
  ORG_GEOSCAN: 'org_geoscan',
  ORG_NEUROTECH: 'org_neurotech',
  DIAGNOSTIC_MAIN: 'diag_guap_2026',
} as const;

export const DEMO_ACCESS_CODE = 'GUAP26';
export const DEMO_PASSWORD = 'Password123';
export const DEMO_TOTP_CODE = '123456';

function createInitialSkillProfile(studentId: string): SkillProfile {
  const rawSkills: Array<{ name: string; score: number; category: string; softDesc: string }> = [
    {
      name: 'Алгоритмы и программирование',
      score: 84,
      category: 'Инженерия ПО',
      softDesc: 'Умение декомпозировать задачи и строить надёжные алгоритмические решения.',
    },
    {
      name: 'Системное проектирование',
      score: 78,
      category: 'Архитектура систем',
      softDesc: 'Целостное видение взаимосвязей между программными и аппаратными модулями.',
    },
    {
      name: 'Анализ данных и ИИ',
      score: 74,
      category: 'Интеллектуальные системы',
      softDesc: 'Работа с выборками, гипотезами и прикладными моделями машинного обучения.',
    },
    {
      name: 'Информационная безопасность',
      score: 66,
      category: 'Кибербезопасность',
      softDesc: 'Понимание моделей угроз, защиты каналов связи и безопасной разработки.',
    },
    {
      name: 'Электроника и навигация',
      score: 58,
      category: 'Аэрокосмические системы',
      softDesc: 'Базовое понимание датчиков, телеметрии и бортовых контуров управления.',
    },
    {
      name: 'Телекоммуникации и сети',
      score: 52,
      category: 'Сетевые технологии',
      softDesc: 'Знание сетевых протоколов, маршрутизации и передачи данных.',
    },
    {
      name: 'Аналитическое мышление',
      score: 82,
      category: 'Гибкие навыки',
      softDesc: 'Критическая оценка фактов и аргументированный выбор инженерного решения.',
    },
    {
      name: 'Командная работа',
      score: 76,
      category: 'Гибкие навыки',
      softDesc: 'Эффективное распределение ролей и конструктивная коммуникация в проекте.',
    },
  ];

  return {
    studentId,
    updatedAt: '2026-02-10T14:30:00.000Z',
    hardSkills: rawSkills.slice(0, 6).map((item, idx) => ({
      id: `hs_${idx + 1}`,
      name: item.name,
      score: item.score,
      category: item.category,
    })),
    softSkills: rawSkills.slice(4).map((item, idx) => ({
      id: `ss_${idx + 1}`,
      name: item.name,
      score: item.score,
      levelLabel: getSoftSkillLevelLabel(item.score),
      description: item.softDesc,
    })),
    dominantTracks: [
      'Алгоритмы и программирование',
      'Системное проектирование',
      'Анализ данных и ИИ',
    ],
  };
}

export function createSeedDatabase(): MockDatabase {
  const users: User[] = [
    {
      id: DEMO_IDS.STUDENT_ARTEM,
      email: 'artem.sokolov@guap.ru',
      fullName: 'Артём Соколов',
      phone: '+7 (921) 410-26-11',
      role: 'STUDENT',
      orgSubRoles: [],
      emailVerified: true,
      mfaEnabled: false,
      createdAt: '2026-01-12T09:00:00.000Z',
      updatedAt: '2026-02-15T12:00:00.000Z',
    },
    {
      id: DEMO_IDS.STUDENT_DARYA,
      email: 'darya.morozova@guap.ru',
      fullName: 'Дарья Морозова',
      phone: '+7 (921) 554-19-08',
      role: 'STUDENT',
      orgSubRoles: [],
      emailVerified: true,
      mfaEnabled: false,
      createdAt: '2026-01-18T10:20:00.000Z',
      updatedAt: '2026-02-14T16:45:00.000Z',
    },
    {
      id: DEMO_IDS.PARENT_ELENA,
      email: 'elena.sokolova@guap.ru',
      fullName: 'Елена Соколова',
      phone: '+7 (921) 903-44-72',
      role: 'PARENT',
      orgSubRoles: [],
      emailVerified: true,
      mfaEnabled: false,
      createdAt: '2026-01-15T18:10:00.000Z',
      updatedAt: '2026-02-12T19:05:00.000Z',
    },
    {
      id: DEMO_IDS.ORG_ADMIN,
      email: 'org.admin@guap.ru',
      fullName: 'Илья Сергеевич Ковалёв',
      phone: '+7 (812) 494-70-05',
      role: 'ORGANIZATION',
      orgSubRoles: ['ORG_ADMIN', 'METHODIST', 'TEACHER_REVIEWER', 'CURATOR', 'ADMISSIONS_CAREER'],
      activeOrgSubRole: 'ORG_ADMIN',
      organizationId: DEMO_IDS.ORG_GUAP,
      emailVerified: true,
      mfaEnabled: true,
      createdAt: '2025-11-01T08:00:00.000Z',
      updatedAt: '2026-02-01T10:00:00.000Z',
    },
    {
      id: DEMO_IDS.ORG_METHODIST,
      email: 'methodist@guap.ru',
      fullName: 'Ольга Андреевна Ветрова',
      phone: '+7 (812) 494-70-12',
      role: 'ORGANIZATION',
      orgSubRoles: ['METHODIST'],
      activeOrgSubRole: 'METHODIST',
      organizationId: DEMO_IDS.ORG_GUAP,
      emailVerified: true,
      mfaEnabled: false,
      createdAt: '2025-11-10T09:30:00.000Z',
      updatedAt: '2026-02-10T11:20:00.000Z',
    },
    {
      id: DEMO_IDS.ORG_REVIEWER,
      email: 'reviewer@guap.ru',
      fullName: 'Дмитрий Игоревич Громов',
      phone: '+7 (812) 494-70-48',
      role: 'ORGANIZATION',
      orgSubRoles: ['TEACHER_REVIEWER'],
      activeOrgSubRole: 'TEACHER_REVIEWER',
      organizationId: DEMO_IDS.ORG_GUAP,
      emailVerified: true,
      mfaEnabled: false,
      createdAt: '2025-11-12T10:00:00.000Z',
      updatedAt: '2026-02-14T15:10:00.000Z',
    },
    {
      id: DEMO_IDS.ORG_CURATOR,
      email: 'curator@guap.ru',
      fullName: 'Анна Викторовна Белова',
      phone: '+7 (812) 494-70-63',
      role: 'ORGANIZATION',
      orgSubRoles: ['CURATOR'],
      activeOrgSubRole: 'CURATOR',
      organizationId: DEMO_IDS.ORG_GUAP,
      emailVerified: true,
      mfaEnabled: false,
      createdAt: '2025-11-15T10:00:00.000Z',
      updatedAt: '2026-02-11T13:00:00.000Z',
    },
    {
      id: DEMO_IDS.ORG_ADMISSIONS,
      email: 'admissions@guap.ru',
      fullName: 'Максим Олегович Орлов',
      phone: '+7 (812) 312-21-07',
      role: 'ORGANIZATION',
      orgSubRoles: ['ADMISSIONS_CAREER'],
      activeOrgSubRole: 'ADMISSIONS_CAREER',
      organizationId: DEMO_IDS.ORG_GUAP,
      emailVerified: true,
      mfaEnabled: false,
      createdAt: '2025-11-20T09:00:00.000Z',
      updatedAt: '2026-02-15T09:40:00.000Z',
    },
    {
      id: DEMO_IDS.PLATFORM_ADMIN,
      email: 'admin@guap.ru',
      fullName: 'Сергей Николаевич Волков',
      phone: '+7 (812) 494-70-01',
      role: 'PLATFORM_ADMIN',
      orgSubRoles: [],
      emailVerified: true,
      mfaEnabled: true,
      createdAt: '2025-10-01T08:00:00.000Z',
      updatedAt: '2026-02-16T08:00:00.000Z',
    },
  ];

  const passwordsByUserId: Record<string, string> = {};
  for (const user of users) {
    passwordsByUserId[user.id] = DEMO_PASSWORD;
  }

  const emailAliases: Record<string, string> = {
    'student@guap.ru': DEMO_IDS.STUDENT_ARTEM,
    'parent@guap.ru': DEMO_IDS.PARENT_ELENA,
    'org@guap.ru': DEMO_IDS.ORG_ADMIN,
  };

  const studentProfiles: Record<string, StudentProfile> = {
    [DEMO_IDS.STUDENT_ARTEM]: {
      userId: DEMO_IDS.STUDENT_ARTEM,
      birthDate: '2009-05-14',
      isMinor: true,
      educationStage: 'SCHOOL',
      gradeOrCourse: '9 класс (аттестат 4.65)',
      city: 'Санкт-Петербург',
      region: 'Санкт-Петербург',
      gpaOrExamScore: 4.65,
      baseGrade: 9,
      interests: [
        'Информационные системы и программирование',
        'Кибербезопасность',
        'Мехатроника и робототехника',
        'Сетевое администрирование',
      ],
      onboardingCompleted: true,
      enrollmentStatus: 'CONFIRMED',
      enrolledOrganizationId: DEMO_IDS.ORG_GUAP,
      enrolledSpecialtyId: 'spec_09_03_04',
      xp: 420,
      level: 4,
    },
    [DEMO_IDS.STUDENT_DARYA]: {
      userId: DEMO_IDS.STUDENT_DARYA,
      birthDate: '2008-11-03',
      isMinor: true,
      educationStage: 'SPO',
      gradeOrCourse: '9 класс (аттестат 4.45)',
      city: 'Санкт-Петербург',
      region: 'Санкт-Петербург',
      gpaOrExamScore: 4.45,
      baseGrade: 9,
      interests: ['Информационная безопасность', 'Сетевые технологии'],
      onboardingCompleted: true,
      enrollmentStatus: 'NOT_APPLIED',
      xp: 180,
      level: 2,
    },
  };

  const parentProfiles: Record<string, ParentProfile> = {
    [DEMO_IDS.PARENT_ELENA]: {
      userId: DEMO_IDS.PARENT_ELENA,
      linkedChildIds: [DEMO_IDS.STUDENT_ARTEM],
      activeChildId: DEMO_IDS.STUDENT_ARTEM,
    },
  };

  const accessCodes: AccessCode[] = [
    {
      code: DEMO_ACCESS_CODE,
      studentId: DEMO_IDS.STUDENT_ARTEM,
      expiresAt: '2030-12-31T23:59:59.000Z',
    },
    {
      code: 'GUAP27',
      studentId: DEMO_IDS.STUDENT_DARYA,
      expiresAt: '2030-12-31T23:59:59.000Z',
    },
  ];

  const childLinks: ChildLink[] = [
    {
      id: 'clink_1',
      parentId: DEMO_IDS.PARENT_ELENA,
      studentId: DEMO_IDS.STUDENT_ARTEM,
      studentName: 'Артём Соколов',
      studentStage: 'SCHOOL',
      visibilityScope: {
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      },
      status: 'ACTIVE',
      linkedAt: '2026-01-16T18:30:00.000Z',
    },
  ];

  const specialties: Specialty[] = [
    {
      id: 'spec_09_02_07',
      code: '09.02.07',
      title: 'Информационные системы и программирование',
      level: 'SPO',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж ГУАП',
      instituteName: 'Факультет СПО — Колледж ГУАП',
      durationYears: 4,
      budgetPlaces: 50,
      cutoffScoreLastYear: 4.68,
      cutoffPaidGpa: 3.85,
      admissionScale: 'COLLEGE_GPA',
      baseGrades: [9, 11],
      requiredExams: ['Конкурс аттестатов (средний балл 3.00–5.00)'],
      keySkills: [
        'Алгоритмы и программирование',
        'Системное проектирование',
        'Анализ данных и ИИ',
        'Командная работа',
      ],
      averageJuniorSalaryRub: 85000,
    },
    {
      id: 'spec_10_02_05',
      code: '10.02.05',
      title: 'Обеспечение информационной безопасности АС',
      level: 'SPO',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж ГУАП',
      instituteName: 'Факультет СПО — Колледж ГУАП',
      durationYears: 4,
      budgetPlaces: 25,
      cutoffScoreLastYear: 4.62,
      cutoffPaidGpa: 3.8,
      admissionScale: 'COLLEGE_GPA',
      baseGrades: [9, 11],
      requiredExams: ['Конкурс аттестатов (средний балл 3.00–5.00)'],
      keySkills: [
        'Информационная безопасность',
        'Телекоммуникации и сети',
        'Алгоритмы и программирование',
        'Аналитическое мышление',
      ],
      averageJuniorSalaryRub: 88000,
    },
    {
      id: 'spec_09_02_06',
      code: '09.02.06',
      title: 'Сетевое и системное администрирование',
      level: 'SPO',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж ГУАП',
      instituteName: 'Факультет СПО — Колледж ГУАП',
      durationYears: 4,
      budgetPlaces: 0,
      cutoffScoreLastYear: 4.54,
      cutoffPaidGpa: 3.75,
      admissionScale: 'COLLEGE_GPA',
      baseGrades: [9, 11],
      requiredExams: ['Конкурс аттестатов (средний балл 3.00–5.00)'],
      keySkills: [
        'Телекоммуникации и сети',
        'Информационная безопасность',
        'Системное проектирование',
        'Командная работа',
      ],
      averageJuniorSalaryRub: 80000,
    },
    {
      id: 'spec_11_02_16',
      code: '11.02.16',
      title: 'Монтаж, ТО и ремонт электронных приборов',
      level: 'SPO',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж ГУАП',
      instituteName: 'Факультет СПО — Колледж ГУАП',
      durationYears: 4,
      budgetPlaces: 50,
      cutoffScoreLastYear: 4.38,
      cutoffPaidGpa: 3.6,
      admissionScale: 'COLLEGE_GPA',
      baseGrades: [9, 11],
      requiredExams: ['Конкурс аттестатов (средний балл 3.00–5.00)'],
      keySkills: ['Электроника и навигация', 'Системное проектирование', 'Аналитическое мышление'],
      averageJuniorSalaryRub: 75000,
    },
    {
      id: 'spec_15_02_10',
      code: '15.02.10',
      title: 'Мехатроника и робототехника',
      level: 'SPO',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж ГУАП',
      instituteName: 'Факультет СПО — Колледж ГУАП',
      durationYears: 4,
      budgetPlaces: 25,
      cutoffScoreLastYear: 4.48,
      cutoffPaidGpa: 3.7,
      admissionScale: 'COLLEGE_GPA',
      baseGrades: [9, 11],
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
      id: 'spec_27_02_07',
      code: '27.02.07',
      title: 'Управление качеством продукции и систем',
      level: 'SPO',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж ГУАП',
      instituteName: 'Факультет СПО — Колледж ГУАП',
      durationYears: 3,
      budgetPlaces: 0,
      cutoffScoreLastYear: 4.25,
      cutoffPaidGpa: 3.55,
      admissionScale: 'COLLEGE_GPA',
      baseGrades: [9, 11],
      requiredExams: ['Конкурс аттестатов (средний балл 3.00–5.00)'],
      keySkills: [
        'Управление качеством',
        'Аналитическое мышление',
        'Командная работа',
        'Системное проектирование',
      ],
      averageJuniorSalaryRub: 72000,
    },
    {
      id: 'spec_09_03_01',
      code: '09.03.01',
      title: 'Информатика и вычислительная техника',
      level: 'VO_BACHELOR',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'ГУАП',
      instituteName: 'Институт № 1 — Аэрокосмических приборов и систем',
      durationYears: 4,
      budgetPlaces: 145,
      cutoffScoreLastYear: 252,
      admissionScale: 'EGE',
      requiredExams: ['Математика (профиль)', 'Информатика или Физика', 'Русский язык'],
      keySkills: [
        'Алгоритмы и программирование',
        'Системное проектирование',
        'Анализ данных и ИИ',
        'Аналитическое мышление',
      ],
      averageJuniorSalaryRub: 105000,
    },
    {
      id: 'spec_09_03_04',
      code: '09.03.04',
      title: 'Программная инженерия',
      level: 'VO_BACHELOR',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'ГУАП',
      instituteName: 'Институт № 4 — Информационных технологий и программирования',
      durationYears: 4,
      budgetPlaces: 110,
      cutoffScoreLastYear: 268,
      admissionScale: 'EGE',
      requiredExams: ['Математика (профиль)', 'Информатика', 'Русский язык'],
      keySkills: [
        'Алгоритмы и программирование',
        'Системное проектирование',
        'Командная работа',
        'Анализ данных и ИИ',
      ],
      averageJuniorSalaryRub: 115000,
    },
    {
      id: 'spec_10_03_01',
      code: '10.03.01',
      title: 'Информационная безопасность',
      level: 'VO_BACHELOR',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'ГУАП',
      instituteName: 'Институт № 5 — Кибербезопасности и защиты информации',
      durationYears: 4,
      budgetPlaces: 90,
      cutoffScoreLastYear: 258,
      admissionScale: 'EGE',
      requiredExams: ['Математика (профиль)', 'Информатика или Физика', 'Русский язык'],
      keySkills: [
        'Информационная безопасность',
        'Телекоммуникации и сети',
        'Алгоритмы и программирование',
        'Аналитическое мышление',
      ],
      averageJuniorSalaryRub: 110000,
    },
    {
      id: 'spec_24_03_02',
      code: '24.03.02',
      title: 'Системы управления движением и навигация',
      level: 'VO_BACHELOR',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'ГУАП',
      instituteName: 'Институт № 1 — Аэрокосмических приборов и систем',
      durationYears: 4,
      budgetPlaces: 85,
      cutoffScoreLastYear: 226,
      admissionScale: 'EGE',
      requiredExams: ['Математика (профиль)', 'Физика или Информатика', 'Русский язык'],
      keySkills: [
        'Электроника и навигация',
        'Системное проектирование',
        'Аналитическое мышление',
        'Алгоритмы и программирование',
      ],
      averageJuniorSalaryRub: 98000,
    },
    {
      id: 'spec_11_03_02',
      code: '11.03.02',
      title: 'Инфокоммуникационные технологии и системы связи',
      level: 'VO_BACHELOR',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'ГУАП',
      instituteName: 'Институт № 2 — Радиотехники, электроники и связи',
      durationYears: 4,
      budgetPlaces: 95,
      cutoffScoreLastYear: 219,
      admissionScale: 'EGE',
      requiredExams: ['Математика (профиль)', 'Физика или Информатика', 'Русский язык'],
      keySkills: [
        'Телекоммуникации и сети',
        'Электроника и навигация',
        'Информационная безопасность',
        'Командная работа',
      ],
      averageJuniorSalaryRub: 92000,
    },
    {
      id: 'spec_27_03_04',
      code: '27.03.04',
      title: 'Управление в технических системах',
      level: 'VO_BACHELOR',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'ГУАП',
      instituteName: 'Институт № 3 — Киберфизических систем',
      durationYears: 4,
      budgetPlaces: 75,
      cutoffScoreLastYear: 234,
      admissionScale: 'EGE',
      requiredExams: ['Математика (профиль)', 'Информатика или Физика', 'Русский язык'],
      keySkills: [
        'Электроника и навигация',
        'Системное проектирование',
        'Анализ данных и ИИ',
        'Командная работа',
      ],
      averageJuniorSalaryRub: 102000,
    },
  ];

  const paidSeatsBySpecialtyId: Record<string, number> = {
    spec_09_02_07: 45,
    spec_10_02_05: 30,
    spec_09_02_06: 40,
    spec_11_02_16: 0,
    spec_15_02_10: 0,
    spec_27_02_07: 35,
  };

  const courseTargetGradesByCourseId: Record<string, '8-9' | '10-11'> = {
    course_trial_1: '8-9',
    course_trial_2: '8-9',
    course_trial_3: '8-9',
    course_trial_4: '10-11',
    course_5_iot: '10-11',
  };

  const courseFormatByCourseId: Record<string, 'ONLINE' | 'OFFLINE'> = {
    course_trial_1: 'ONLINE',
    course_trial_2: 'OFFLINE',
    course_trial_3: 'ONLINE',
    course_trial_4: 'ONLINE',
    course_5_iot: 'OFFLINE',
  };

  const diagnostic: Diagnostic = {
    id: DEMO_IDS.DIAGNOSTIC_MAIN,
    title: 'Комплексная инженерно-цифровая диагностика ГУАП',
    description:
      'Адаптивная оценка склонностей к программированию, кибербезопасности, сетевому администрированию, электронике, робототехнике и управлению качеством.',
    methodologySummary:
      'Адаптивная методика Колледжа ГУАП (от 7 до 16 вопросов из банка 20 заданий в зависимости от уверенности профиля): базовый срез CORE, динамические уточняющие вопросы CLARIFYING при близких направлениях, профильная проверка SPECIALTY_DEEP и калибровка гибких навыков.',
    estimatedMinutes: 10,
    questionCount: 10,
    version: '3.0.0',
  };

  const diagnosticQuestions: DiagnosticQuestion[] = [
    {
      id: 'dq_1',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 1,
      type: 'SINGLE',
      adaptiveStage: 'CORE',
      targetDirections: ['it_dev', 'embedded', 'cyber', 'networks'],
      prompt: 'Какая задача в командном технологическом проекте привлекает вас сильнее всего?',
      skillDomain: 'Алгоритмы и программирование',
      isPublished: true,
      options: [
        {
          id: 'dq_1_opt_1',
          label: 'Разработка архитектуры бэкенда и алгоритмов обработки данных',
          weightMap: {
            'Алгоритмы и программирование': 30,
            'Системное проектирование': 20,
          },
        },
        {
          id: 'dq_1_opt_2',
          label: 'Настройка бортовых датчиков и контуров навигации дрона',
          weightMap: {
            'Электроника и навигация': 30,
            'Системное проектирование': 15,
          },
        },
        {
          id: 'dq_1_opt_3',
          label: 'Аудит защищённости сервера и перехват сетевых аномалий',
          weightMap: {
            'Информационная безопасность': 30,
            'Телекоммуникации и сети': 20,
          },
        },
        {
          id: 'dq_1_opt_4',
          label: 'Обучение нейросети для распознавания объектов на снимках',
          weightMap: {
            'Анализ данных и ИИ': 30,
            'Аналитическое мышление': 15,
          },
        },
      ],
    },
    {
      id: 'dq_2',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 2,
      type: 'MULTI',
      adaptiveStage: 'CORE',
      targetDirections: ['it_dev', 'cyber', 'embedded', 'networks'],
      prompt: 'Выберите темы, в которых вам интересно разбираться глубже (можно несколько):',
      skillDomain: 'Системное проектирование',
      isPublished: true,
      options: [
        {
          id: 'dq_2_opt_1',
          label: 'Проектирование распределённых веб- и мобильных сервисов',
          weightMap: {
            'Алгоритмы и программирование': 20,
            'Системное проектирование': 20,
          },
        },
        {
          id: 'dq_2_opt_2',
          label: 'Криптография, защита ПДн и поиск уязвимостей (Pentest / SOC)',
          weightMap: {
            'Информационная безопасность': 25,
          },
        },
        {
          id: 'dq_2_opt_3',
          label: 'Автопилотирование, спутниковая навигация и робототехника',
          weightMap: {
            'Электроника и навигация': 25,
          },
        },
        {
          id: 'dq_2_opt_4',
          label: 'Протоколы связи 5G/IoT и программно-конфигурируемые сети',
          weightMap: {
            'Телекоммуникации и сети': 25,
          },
        },
      ],
    },
    {
      id: 'dq_3',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 3,
      type: 'SCALE',
      adaptiveStage: 'CORE',
      targetDirections: ['it_dev'],
      prompt:
        'Насколько уверенно вы чувствуете себя при написании кода и отладке нетривиальных алгоритмов?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Только начинаю знакомство',
      scaleMaxLabel: 'Свободно решаю олимпиадные и прикладные задачи',
      skillDomain: 'Алгоритмы и программирование',
      isPublished: true,
    },
    {
      id: 'dq_4',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 4,
      type: 'CASE',
      adaptiveStage: 'CORE',
      targetDirections: ['embedded', 'networks', 'it_dev', 'cyber'],
      caseContext:
        'Команда студенческого КБ ГУАП готовит беспилотник для мониторинга лесных массивов. На испытаниях связь с аппаратом периодически прерывается при удалении свыше 3 км.',
      prompt: 'С какого шага вы начнёте инженерное расследование проблемы?',
      skillDomain: 'Электроника и навигация',
      isPublished: true,
      options: [
        {
          id: 'dq_4_opt_1',
          label: 'Сниму телеметрию радиоканала, проверю диаграмму направленности антенн и помехи',
          weightMap: {
            'Телекоммуникации и сети': 25,
            'Электроника и навигация': 25,
          },
        },
        {
          id: 'dq_4_opt_2',
          label: 'Реализую автономный буфер маршрута и возврат на точку старта при потере пакета',
          weightMap: {
            'Алгоритмы и программирование': 25,
            'Системное проектирование': 20,
          },
        },
        {
          id: 'dq_4_opt_3',
          label: 'Проверю журнал шифрования канала на предмет спуфинга или глушения сигнала',
          weightMap: {
            'Информационная безопасность': 25,
            'Аналитическое мышление': 15,
          },
        },
      ],
    },
    {
      id: 'dq_5',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 5,
      type: 'SCALE',
      adaptiveStage: 'CORE',
      targetDirections: ['it_dev'],
      prompt:
        'Насколько вам нравится искать закономерности в таблицах, графиках и экспериментальных замерах?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Предпочитаю готовые выводы',
      scaleMaxLabel: 'Обожаю строить модели и проверять гипотезы на данных',
      skillDomain: 'Анализ данных и ИИ',
      isPublished: true,
    },
    {
      id: 'dq_6',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 6,
      type: 'SCENARIO',
      adaptiveStage: 'SOFT_SKILL',
      caseContext:
        'За 24 часа до сдачи хакатона выясняется, что внешний API погоды изменил формат ответа, и приложение команды падает.',
      prompt: 'Как вы поведёте себя в этой ситуации?',
      skillDomain: 'Командная работа',
      isPublished: true,
      options: [
        {
          id: 'dq_6_opt_1',
          label:
            'Быстро напишу адаптер-валидатор схемы данных и синхронизирую контракт с фронтендом',
          weightMap: {
            'Системное проектирование': 25,
            'Командная работа': 25,
          },
        },
        {
          id: 'dq_6_opt_2',
          label: 'Соберу короткий созвон на 10 минут, перераспределю задачи и настрою кэш-фоллбек',
          weightMap: {
            'Командная работа': 30,
            'Аналитическое мышление': 20,
          },
        },
        {
          id: 'dq_6_opt_3',
          label: 'Самостоятельно перепишу весь модуль ночью без обсуждения с командой',
          weightMap: {
            'Алгоритмы и программирование': 15,
            'Командная работа': 5,
          },
        },
      ],
    },
    {
      id: 'dq_7',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 7,
      type: 'SINGLE',
      adaptiveStage: 'CLARIFYING',
      targetDirections: ['cyber', 'embedded', 'it_dev'],
      prompt: 'Какой формат лабораторного практикума даёт вам максимум мотивации?',
      skillDomain: 'Информационная безопасность',
      isPublished: true,
      options: [
        {
          id: 'dq_7_opt_1',
          label: 'Киберполигон CTF: найти уязвимость и закрыть её патчем',
          weightMap: {
            'Информационная безопасность': 30,
            'Телекоммуникации и сети': 15,
          },
        },
        {
          id: 'dq_7_opt_2',
          label: 'Стенд с микроконтроллерами STM32, лидаром и осциллографом',
          weightMap: {
            'Электроника и навигация': 30,
            'Системное проектирование': 15,
          },
        },
        {
          id: 'dq_7_opt_3',
          label: 'Код-ревью продакшен-сервиса с автотестами и CI/CD пайплайном',
          weightMap: {
            'Алгоритмы и программирование': 30,
            'Командная работа': 15,
          },
        },
      ],
    },
    {
      id: 'dq_8',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 8,
      type: 'SCALE',
      adaptiveStage: 'SPECIALTY_DEEP',
      targetDirections: ['networks'],
      prompt: 'Оцените интерес к устройству компьютерных сетей, маршрутизации и радиосвязи:',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Мало интересно',
      scaleMaxLabel: 'Хочу проектировать высоконагруженные сети связи',
      skillDomain: 'Телекоммуникации и сети',
      isPublished: true,
    },
    {
      id: 'dq_9',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 9,
      type: 'CASE',
      adaptiveStage: 'CLARIFYING',
      targetDirections: ['it_dev', 'cyber'],
      caseContext:
        'Университет запускает сервис рекомендаций факультативов для первокурсников на основе их интересов и успеваемости.',
      prompt: 'На чём вы сделаете главный инженерный акцент?',
      skillDomain: 'Анализ данных и ИИ',
      isPublished: true,
      options: [
        {
          id: 'dq_9_opt_1',
          label: 'Прозрачный алгоритм ранжирования с объяснимыми метриками совпадения',
          weightMap: {
            'Анализ данных и ИИ': 30,
            'Аналитическое мышление': 25,
          },
        },
        {
          id: 'dq_9_opt_2',
          label: 'Обезличивание персональных данных и разграничение ролей доступа',
          weightMap: {
            'Информационная безопасность': 30,
            'Системное проектирование': 15,
          },
        },
        {
          id: 'dq_9_opt_3',
          label: 'Удобный интерфейс с мгновенным откликом и офлайн-кэшем',
          weightMap: {
            'Алгоритмы и программирование': 25,
            'Системное проектирование': 20,
          },
        },
      ],
    },
    {
      id: 'dq_10',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 10,
      type: 'SCALE',
      adaptiveStage: 'SOFT_SKILL',
      prompt:
        'Насколько вам комфортно сравнивать альтернативные решения по критериям и защищать свой выбор цифрами?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Решаю интуитивно',
      scaleMaxLabel: 'Всегда опираюсь на критерии и расчёты',
      skillDomain: 'Аналитическое мышление',
      isPublished: true,
    },
  ];

  // Full 20-question adaptive diagnostic bank (5 CORE + 6 CLARIFYING + 6 SPECIALTY_DEEP + 3 SOFT_SKILL)
  const adaptiveDiagnosticQuestions: DiagnosticQuestion[] = [
    // ==================== CORE (5 broad orientation questions) ====================
    {
      id: 'adq_1',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 1,
      type: 'SINGLE',
      adaptiveStage: 'CORE',
      targetDirections: ['it_dev', 'cyber', 'networks', 'embedded', 'robotics', 'quality'],
      prompt: 'Какая задача в командном технологическом проекте привлекает вас сильнее всего?',
      skillDomain: 'Алгоритмы и программирование',
      isPublished: true,
      options: [
        {
          id: 'adq_1_opt_1',
          label: 'Разработка архитектуры приложений, веб-сервисов и алгоритмов обработки данных',
          weightMap: {
            'Алгоритмы и программирование': 35,
            'Системное проектирование': 15,
          },
        },
        {
          id: 'adq_1_opt_2',
          label: 'Аудит защищённости систем, поиск уязвимостей и защита данных от атак',
          weightMap: {
            'Информационная безопасность': 35,
          },
        },
        {
          id: 'adq_1_opt_3',
          label: 'Настройка серверов, локальных сетей, маршрутизаторов и отказоустойчивой связи',
          weightMap: {
            'Телекоммуникации и сети': 35,
          },
        },
        {
          id: 'adq_1_opt_4',
          label: 'Сборка электронных плат, настройка датчиков, приводов и робототехнических узлов',
          weightMap: {
            'Электроника и навигация': 25,
            'Мехатроника и робототехника': 25,
          },
        },
        {
          id: 'adq_1_opt_5',
          label: 'Проверка соответствия стандартам, контроль качества и оптимизация процессов',
          weightMap: {
            'Управление качеством': 35,
            'Аналитическое мышление': 15,
          },
        },
      ],
    },
    {
      id: 'adq_2',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 2,
      type: 'SINGLE',
      adaptiveStage: 'CORE',
      targetDirections: ['it_dev', 'cyber', 'networks', 'embedded', 'robotics', 'quality'],
      prompt: 'Какой формат лабораторного практикума в колледже даёт вам максимум интереса?',
      skillDomain: 'Системное проектирование',
      isPublished: true,
      options: [
        {
          id: 'adq_2_opt_1',
          label: 'Написание кода, работа с базами данных и запуск собственного приложения',
          weightMap: {
            'Алгоритмы и программирование': 35,
          },
        },
        {
          id: 'adq_2_opt_2',
          label: 'Киберполигон CTF: расследование инцидента и закрытие уязвимости патчем',
          weightMap: {
            'Информационная безопасность': 35,
          },
        },
        {
          id: 'adq_2_opt_3',
          label: 'Коммутация сетевой стойки, настройка VLAN, VPN и мониторинга трафика',
          weightMap: {
            'Телекоммуникации и сети': 35,
          },
        },
        {
          id: 'adq_2_opt_4',
          label: 'Паяльная станция, осциллограф, диагностика и ремонт электронных модулей',
          weightMap: {
            'Электроника и навигация': 35,
          },
        },
        {
          id: 'adq_2_opt_5',
          label: 'Сборка и программирование манипуляторов, приводов и автономных роботов',
          weightMap: {
            'Мехатроника и робототехника': 35,
          },
        },
        {
          id: 'adq_2_opt_6',
          label: 'Измерительные стенды, аудит качества изделий и анализ причин брака',
          weightMap: {
            'Управление качеством': 35,
          },
        },
      ],
    },
    {
      id: 'adq_3',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 3,
      type: 'MULTI',
      adaptiveStage: 'CORE',
      targetDirections: ['it_dev', 'cyber', 'networks', 'embedded', 'robotics', 'quality'],
      prompt:
        'Какие рабочие инструменты вам хочется освоить на профессиональном уровне (выберите 1–2)?',
      skillDomain: 'Алгоритмы и программирование',
      isPublished: true,
      options: [
        {
          id: 'adq_3_opt_1',
          label: 'Языки программирования (Python, TypeScript, C#), Git и SQL',
          weightMap: {
            'Алгоритмы и программирование': 30,
          },
        },
        {
          id: 'adq_3_opt_2',
          label: 'Сканеры уязвимостей, SIEM-системы и средства криптозащиты',
          weightMap: {
            'Информационная безопасность': 30,
          },
        },
        {
          id: 'adq_3_opt_3',
          label: 'Linux-серверы, маршрутизаторы, DNS/DHCP и системы виртуализации',
          weightMap: {
            'Телекоммуникации и сети': 30,
          },
        },
        {
          id: 'adq_3_opt_4',
          label: 'Мультиметры, осциллографы, микроконтроллеры и схемы питания',
          weightMap: {
            'Электроника и навигация': 30,
          },
        },
        {
          id: 'adq_3_opt_5',
          label: 'ПЛК-контроллеры, сервоприводы, 3D-кинематика и промышленные роботы',
          weightMap: {
            'Мехатроника и робототехника': 30,
          },
        },
        {
          id: 'adq_3_opt_6',
          label: 'Стандарты ГОСТ/ISO, карты контроля качества и статистический анализ дефектов',
          weightMap: {
            'Управление качеством': 30,
          },
        },
      ],
    },
    {
      id: 'adq_4',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 4,
      type: 'CASE',
      adaptiveStage: 'CORE',
      targetDirections: ['it_dev', 'cyber', 'networks', 'embedded', 'robotics', 'quality'],
      caseContext:
        'На учебном производстве Колледжа ГУАП умный сортировочный стенд начал пропускать часть деталей и отправлять неполные отчёты на сервер.',
      prompt: 'Какую роль в устранении сбоя вы выберете в первую очередь?',
      skillDomain: 'Системное проектирование',
      isPublished: true,
      options: [
        {
          id: 'adq_4_opt_1',
          label: 'Отлажу программу обработки событий и исправлю логику сохранения отчётов в БД',
          weightMap: {
            'Алгоритмы и программирование': 35,
          },
        },
        {
          id: 'adq_4_opt_2',
          label: 'Проверю журнал доступа и защищённость канала передачи данных на подмену пакетов',
          weightMap: {
            'Информационная безопасность': 35,
          },
        },
        {
          id: 'adq_4_opt_3',
          label: 'Продиагностирую сетевое подключение, потери пакетов и настройки шлюза',
          weightMap: {
            'Телекоммуникации и сети': 35,
          },
        },
        {
          id: 'adq_4_opt_4',
          label: 'Прозвоню датчики на плате и проверю питание электронных модулей стенда',
          weightMap: {
            'Электроника и навигация': 35,
          },
        },
        {
          id: 'adq_4_opt_5',
          label: 'Откалибрую привод манипулятора и синхронизирую механику сортировки',
          weightMap: {
            'Мехатроника и робототехника': 35,
          },
        },
        {
          id: 'adq_4_opt_6',
          label:
            'Составлю карту дефектов, проанализирую процент брака и обновлю регламент проверки',
          weightMap: {
            'Управление качеством': 35,
          },
        },
      ],
    },
    {
      id: 'adq_5',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 5,
      type: 'SINGLE',
      adaptiveStage: 'CORE',
      targetDirections: ['it_dev', 'cyber', 'networks', 'embedded', 'robotics', 'quality'],
      prompt: 'Какой результат вашей работы через 3 года принесёт вам наибольшее удовлетворение?',
      skillDomain: 'Аналитическое мышление',
      isPublished: true,
      options: [
        {
          id: 'adq_5_opt_1',
          label:
            'Запущенный цифровой сервис или мобильное приложение, которым пользуются тысячи людей',
          weightMap: {
            'Алгоритмы и программирование': 35,
          },
        },
        {
          id: 'adq_5_opt_2',
          label: 'Отражённая кибератака и надёжно защищённая инфраструктура предприятия',
          weightMap: {
            'Информационная безопасность': 35,
          },
        },
        {
          id: 'adq_5_opt_3',
          label: 'Бесперебойная корпоративная сеть и серверный кластер с аптаймом 99.99%',
          weightMap: {
            'Телекоммуникации и сети': 35,
          },
        },
        {
          id: 'adq_5_opt_4',
          label: 'Собранный и отремонтированный своими руками высокоточный электронный прибор',
          weightMap: {
            'Электроника и навигация': 35,
          },
        },
        {
          id: 'adq_5_opt_5',
          label: 'Автоматизированная роботизированная ячейка, точно выполняющая сложный цикл',
          weightMap: {
            'Мехатроника и робототехника': 35,
          },
        },
        {
          id: 'adq_5_opt_6',
          label:
            'Снижение доли производственного брака в два раза благодаря выстроенной системе качества',
          weightMap: {
            'Управление качеством': 35,
          },
        },
      ],
    },

    // ==================== CLARIFYING (6 cross-direction discriminator questions) ====================
    {
      id: 'adq_6',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 6,
      type: 'CASE',
      adaptiveStage: 'CLARIFYING',
      targetDirections: ['it_dev', 'cyber'],
      caseContext:
        'Команда запускает личный кабинет абитуриента. До релиза осталось два дня, и нужно закрыть две критичные задачи.',
      prompt: 'Что вам ближе: создавать новую функциональность или проверять систему на взлом?',
      skillDomain: 'Алгоритмы и программирование',
      isPublished: true,
      options: [
        {
          id: 'adq_6_opt_1',
          label: 'Спроектировать удобный интерфейс, написать API и ускорить загрузку страниц',
          weightMap: {
            'Алгоритмы и программирование': 40,
            'Системное проектирование': 15,
          },
        },
        {
          id: 'adq_6_opt_2',
          label:
            'Провести пентест, проверить SQL-инъекции, токены и политики разграничения доступа',
          weightMap: {
            'Информационная безопасность': 40,
            'Аналитическое мышление': 15,
          },
        },
      ],
    },
    {
      id: 'adq_7',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 7,
      type: 'CASE',
      adaptiveStage: 'CLARIFYING',
      targetDirections: ['cyber', 'networks'],
      caseContext:
        'В компьютерном классе колледжа зафиксирован резкий скачок трафика и замедление доступа к учебному порталу.',
      prompt: 'С какого аспекта вам интереснее работать в такой ситуации?',
      skillDomain: 'Информационная безопасность',
      isPublished: true,
      options: [
        {
          id: 'adq_7_opt_1',
          label:
            'Найти источник атаки, проанализировать вредоносную активность и настроить правила защиты',
          weightMap: {
            'Информационная безопасность': 40,
          },
        },
        {
          id: 'adq_7_opt_2',
          label:
            'Перенастроить маршрутизацию, балансировку нагрузки и пропускную способность коммутаторов',
          weightMap: {
            'Телекоммуникации и сети': 40,
          },
        },
      ],
    },
    {
      id: 'adq_8',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 8,
      type: 'SINGLE',
      adaptiveStage: 'CLARIFYING',
      targetDirections: ['it_dev', 'networks'],
      prompt: 'Если выбирать ежедневную практику, какой формат задач заряжает вас больше?',
      skillDomain: 'Телекоммуникации и сети',
      isPublished: true,
      options: [
        {
          id: 'adq_8_opt_1',
          label: 'Писать код, проектировать структуры данных и выпускать новые версии программ',
          weightMap: {
            'Алгоритмы и программирование': 40,
          },
        },
        {
          id: 'adq_8_opt_2',
          label:
            'Разворачивать серверы, настраивать сети, резервное копирование и мониторинг сервисов',
          weightMap: {
            'Телекоммуникации и сети': 40,
          },
        },
      ],
    },
    {
      id: 'adq_9',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 9,
      type: 'CASE',
      adaptiveStage: 'CLARIFYING',
      targetDirections: ['embedded', 'robotics'],
      caseContext:
        'В мастерской собирают мобильную платформу для инспекции помещений. Нужно довести прототип до стабильной работы.',
      prompt: 'Какую часть работы вы заберёте себе без колебаний?',
      skillDomain: 'Электроника и навигация',
      isPublished: true,
      options: [
        {
          id: 'adq_9_opt_1',
          label: 'Разводку и пайку печатной платы, подбор компонентов и диагностику цепей питания',
          weightMap: {
            'Электроника и навигация': 40,
          },
        },
        {
          id: 'adq_9_opt_2',
          label:
            'Механику движения, кинематику приводов и алгоритм автономного объезда препятствий',
          weightMap: {
            'Мехатроника и робототехника': 40,
          },
        },
      ],
    },
    {
      id: 'adq_10',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 10,
      type: 'SINGLE',
      adaptiveStage: 'CLARIFYING',
      targetDirections: ['embedded', 'networks'],
      prompt: 'Что для вас интереснее при работе с техническим оборудованием?',
      skillDomain: 'Электроника и навигация',
      isPublished: true,
      options: [
        {
          id: 'adq_10_opt_1',
          label: 'Разбираться в элементной базе, схемах, сигналах и ремонтировать электронные узлы',
          weightMap: {
            'Электроника и навигация': 40,
          },
        },
        {
          id: 'adq_10_opt_2',
          label:
            'Объединять устройства в защищённые сети, настраивать протоколы передачи и серверы',
          weightMap: {
            'Телекоммуникации и сети': 40,
          },
        },
      ],
    },
    {
      id: 'adq_11',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 11,
      type: 'CASE',
      adaptiveStage: 'CLARIFYING',
      targetDirections: ['quality', 'it_dev', 'robotics'],
      caseContext:
        'Партия электронных контроллеров готовится к передаче заказчику. Обнаружены расхождения в показаниях на 4% устройств.',
      prompt: 'Какой подход вам ближе по духу?',
      skillDomain: 'Управление качеством',
      isPublished: true,
      options: [
        {
          id: 'adq_11_opt_1',
          label:
            'Провести аудит технологической цепочки, оформить методику контроля и исключить причину брака',
          weightMap: {
            'Управление качеством': 40,
            'Аналитическое мышление': 15,
          },
        },
        {
          id: 'adq_11_opt_2',
          label:
            'Написать программу автоматической калибровки и тестирования прошивки контроллеров',
          weightMap: {
            'Алгоритмы и программирование': 35,
          },
        },
        {
          id: 'adq_11_opt_3',
          label: 'Перенастроить роботизированный сборочный стенд и датчики позиционирования',
          weightMap: {
            'Мехатроника и робототехника': 35,
          },
        },
      ],
    },

    // ==================== SPECIALTY_DEEP (6 deep specialty confirmation questions) ====================
    {
      id: 'adq_12',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 12,
      type: 'SCALE',
      adaptiveStage: 'SPECIALTY_DEEP',
      targetDirections: ['it_dev'],
      prompt:
        'Насколько вам интересно ежедневно писать код, проектировать базы данных и доводить программные продукты до релиза?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Скорее не моё',
      scaleMaxLabel: 'Точно хочу развиваться в программировании',
      skillDomain: 'Алгоритмы и программирование',
      isPublished: true,
    },
    {
      id: 'adq_13',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 13,
      type: 'SCALE',
      adaptiveStage: 'SPECIALTY_DEEP',
      targetDirections: ['cyber'],
      prompt:
        'Насколько вам близка работа с расследованием киберинцидентов, шифрованием и защитой автоматизированных систем?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Мало интересно',
      scaleMaxLabel: 'Хочу стать специалистом по инфобезопасности',
      skillDomain: 'Информационная безопасность',
      isPublished: true,
    },
    {
      id: 'adq_14',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 14,
      type: 'SCALE',
      adaptiveStage: 'SPECIALTY_DEEP',
      targetDirections: ['networks'],
      prompt:
        'Насколько вам нравится настраивать операционные системы, сетевую маршрутизацию и поддерживать работу серверов?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Предпочитаю другие задачи',
      scaleMaxLabel: 'Хочу администрировать сети и инфраструктуру',
      skillDomain: 'Телекоммуникации и сети',
      isPublished: true,
    },
    {
      id: 'adq_15',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 15,
      type: 'SCALE',
      adaptiveStage: 'SPECIALTY_DEEP',
      targetDirections: ['embedded'],
      prompt:
        'Насколько вас увлекает работа руками с электронными схемами, пайкой, измерительными приборами и ремонтом техники?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Редко сталкивался',
      scaleMaxLabel: 'Обожаю электронику и приборостроение',
      skillDomain: 'Электроника и навигация',
      isPublished: true,
    },
    {
      id: 'adq_16',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 16,
      type: 'SCALE',
      adaptiveStage: 'SPECIALTY_DEEP',
      targetDirections: ['robotics'],
      prompt:
        'Насколько вам интересно объединять механику, датчики и контроллеры для создания умных роботов и станков?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Не планирую заниматься этим',
      scaleMaxLabel: 'Мечтаю проектировать мехатронные системы',
      skillDomain: 'Мехатроника и робототехника',
      isPublished: true,
    },
    {
      id: 'adq_17',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 17,
      type: 'SCALE',
      adaptiveStage: 'SPECIALTY_DEEP',
      targetDirections: ['quality'],
      prompt:
        'Насколько вам комфортно работать со стандартами качества, проверять точность измерений и выстраивать порядок в процессах?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Скучно работать со стандартами',
      scaleMaxLabel: 'Люблю системность, точность и контроль качества',
      skillDomain: 'Управление качеством',
      isPublished: true,
    },

    // ==================== SOFT_SKILL (3 soft-skill calibration questions) ====================
    {
      id: 'adq_18',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 18,
      type: 'SCENARIO',
      adaptiveStage: 'SOFT_SKILL',
      prompt:
        'Как вы действуете, если за сутки до защиты учебного проекта ключевой модуль перестал работать?',
      caseContext:
        'Ваша команда готовит итоговую презентацию на конкурсе Колледжа ГУАП, и на финальном прогоне обнаруживается критическая ошибка.',
      skillDomain: 'Командная работа',
      isPublished: true,
      options: [
        {
          id: 'adq_18_opt_1',
          label:
            'Быстро соберу команду на 10 минут, разделим поиск причины и подготовим резервный сценарий показа',
          weightMap: {
            'Командная работа': 35,
            'Аналитическое мышление': 20,
          },
        },
        {
          id: 'adq_18_opt_2',
          label:
            'Системно проверю логи, локализую ошибку и предложу минимальное надёжное исправление',
          weightMap: {
            'Аналитическое мышление': 35,
            'Командная работа': 15,
          },
        },
        {
          id: 'adq_18_opt_3',
          label: 'Постараюсь молча переписать всё самостоятельно ночью без обсуждения с группой',
          weightMap: {
            'Командная работа': 10,
            'Аналитическое мышление': 15,
          },
        },
      ],
    },
    {
      id: 'adq_19',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 19,
      type: 'SCALE',
      adaptiveStage: 'SOFT_SKILL',
      prompt:
        'Насколько вам комфортно сравнивать альтернативные технические решения по критериям и аргументировать свой выбор цифрами?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Обычно решаю интуитивно',
      scaleMaxLabel: 'Всегда опираюсь на факты, критерии и расчёты',
      skillDomain: 'Аналитическое мышление',
      isPublished: true,
    },
    {
      id: 'adq_20',
      diagnosticId: DEMO_IDS.DIAGNOSTIC_MAIN,
      order: 20,
      type: 'SCALE',
      adaptiveStage: 'SOFT_SKILL',
      prompt:
        'Насколько уверенно вы распределяете роли в команде и договариваетесь при разных точках зрения?',
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Предпочитаю работать в одиночку',
      scaleMaxLabel: 'Легко организую командную работу',
      skillDomain: 'Командная работа',
      isPublished: true,
    },
  ];

  const initialArtemSkillProfile = createInitialSkillProfile(DEMO_IDS.STUDENT_ARTEM);

  const diagnosticResults: DiagnosticResult[] = [
    {
      id: 'res_initial_artem',
      attemptId: 'att_initial_artem',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      summary:
        'Ведущие направления вашего профиля: Алгоритмы и программирование, Аналитическое мышление, Системное проектирование.',
      skillProfile: initialArtemSkillProfile,
      recommendedSpecialtyIds: ['spec_09_03_04', 'spec_09_03_01', 'spec_10_03_01'],
      recommendedTrialIds: ['course_trial_1', 'course_trial_2', 'course_trial_3'],
      calculatedAt: '2026-02-10T14:30:00.000Z',
    },
  ];

  const roadmapSteps = [
    {
      id: 'step_1',
      roadmapId: 'roadmap_artem',
      order: 1,
      title: 'Профориентационная диагностика ГУАП',
      description: 'Определите сильные компетенции и подходящие инженерные треки.',
      category: 'DIAGNOSTIC' as const,
      status: 'COMPLETED' as const,
      targetRoute: 'Diagnostics',
      xpReward: 100,
      completedAt: '2026-02-10T14:30:00.000Z',
    },
    {
      id: 'step_2',
      roadmapId: 'roadmap_artem',
      order: 2,
      title: 'Выбор целевых специальностей Колледжа ГУАП',
      description: 'Изучите специальности СПО и сравните проходные баллы аттестата.',
      category: 'SPECIALTY' as const,
      status: 'COMPLETED' as const,
      targetRoute: 'Specialties',
      xpReward: 80,
      completedAt: '2026-02-12T17:15:00.000Z',
    },
    {
      id: 'step_3',
      roadmapId: 'roadmap_artem',
      order: 3,
      title: 'Профпроба «Архитектура микросервисов и API»',
      description: 'Завершите уроки и сдайте практическое задание на проверку.',
      category: 'TRIAL' as const,
      status: 'ACTIVE' as const,
      targetRoute: 'TrialDetail',
      xpReward: 150,
    },
    {
      id: 'step_4',
      roadmapId: 'roadmap_artem',
      order: 4,
      title: 'Вторая профпроба по смежному профилю',
      description: 'Попробуйте задачу по навигации БПЛА или кибербезопасности для сравнения.',
      category: 'TRIAL' as const,
      status: 'LOCKED' as const,
      targetRoute: 'Trials',
      xpReward: 150,
    },
    {
      id: 'step_5',
      roadmapId: 'roadmap_artem',
      order: 5,
      title: 'Расчёт шансов поступления и подача заявки',
      description:
        'Проверьте средний балл аттестата и шансы на бюджет/контракт в калькуляторе СПО.',
      category: 'ADMISSION' as const,
      status: 'LOCKED' as const,
      targetRoute: 'AdmissionCalculator',
      xpReward: 120,
    },
    {
      id: 'step_6',
      roadmapId: 'roadmap_artem',
      order: 6,
      title: 'Подача документов в Колледж ГУАП',
      description:
        'Соберите аттестат и документы, проверьте проходной балл и подайте заявление в приёмную комиссию Колледжа СПО ГУАП',
      category: 'ADMISSION' as const,
      status: 'LOCKED' as const,
      targetRoute: 'AdmissionCalculator',
      xpReward: 200,
    },
  ];

  const roadmapsByStudentId: Record<string, CareerRoadmap> = {
    [DEMO_IDS.STUDENT_ARTEM]: {
      id: 'roadmap_artem',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      currentGoalTitle: 'Поступление на 09.03.04 «Программная инженерия» ГУАП',
      currentGoalSpecialtyId: 'spec_09_03_04',
      completionPercent: calculateRoadmapProgress(roadmapSteps),
      steps: roadmapSteps,
      updatedAt: '2026-02-15T12:00:00.000Z',
    },
    [DEMO_IDS.STUDENT_DARYA]: {
      id: 'roadmap_darya',
      studentId: DEMO_IDS.STUDENT_DARYA,
      currentGoalTitle: 'Переход на 10.03.01 «Информационная безопасность» ГУАП',
      currentGoalSpecialtyId: 'spec_10_03_01',
      completionPercent: 17,
      steps: roadmapSteps.map((step, index) => ({
        ...step,
        id: `darya_${step.id}`,
        roadmapId: 'roadmap_darya',
        status: index === 0 ? 'COMPLETED' : index === 1 ? 'ACTIVE' : 'LOCKED',
      })),
      updatedAt: '2026-02-14T16:45:00.000Z',
    },
  };

  // 5 courses: 4 PUBLISHED professional trials + 1 REVIEW course for Methodist workflow
  const courses: Course[] = [
    {
      id: 'course_trial_1',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж СПО ГУАП',
      title: 'Профпроба: Веб-сервисы и Python-бот для школы',
      shortDescription:
        'Соберите прототип учебного сервиса и Python-бота, проверьте сценарии работы и получите обратную связь от преподавателя Колледжа ГУАП.',
      level: 'SCHOOL',
      durationHours: 6,
      specialtyIds: ['spec_09_02_07'],
      skillTags: ['Алгоритмы и программирование', 'Системное проектирование'],
      status: 'PUBLISHED',
      lessonsCount: 3,
      hasCertificate: true,
      updatedAt: '2026-02-05T10:00:00.000Z',
    },
    {
      id: 'course_trial_2',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж СПО ГУАП',
      title: 'Профпроба: Робототехника и схема управления БПЛА',
      shortDescription:
        'Спроектируйте схему датчиков и маршрут облёта территории, чтобы примерить профессию специалиста по мехатронике и робототехнике.',
      level: 'SCHOOL',
      durationHours: 5,
      specialtyIds: ['spec_15_02_10', 'spec_11_02_16'],
      skillTags: ['Электроника и навигация', 'Мехатроника и робототехника'],
      status: 'PUBLISHED',
      lessonsCount: 3,
      hasCertificate: true,
      updatedAt: '2026-02-07T11:30:00.000Z',
    },
    {
      id: 'course_trial_3',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж СПО ГУАП',
      title: 'Профпроба: Аудит защищённости школьной сети',
      shortDescription:
        'Разберите учебный инцидент безопасности, найдите уязвимости в конфигурации и подготовьте краткий отчёт киберзащитника.',
      level: 'SCHOOL',
      durationHours: 4,
      specialtyIds: ['spec_10_02_05', 'spec_09_02_06'],
      skillTags: ['Информационная безопасность', 'Телекоммуникации и сети'],
      status: 'PUBLISHED',
      lessonsCount: 3,
      hasCertificate: true,
      updatedAt: '2026-02-08T09:15:00.000Z',
    },
    {
      id: 'course_trial_4',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж СПО ГУАП',
      title: 'Профпроба: Анализ данных и контроль качества систем',
      shortDescription:
        'Изучите показатели работы цифрового сервиса, найдите отклонения и предложите план повышения качества.',
      level: 'SCHOOL',
      durationHours: 5,
      specialtyIds: ['spec_27_02_07', 'spec_09_02_07'],
      skillTags: ['Анализ данных и ИИ', 'Аналитическое мышление'],
      status: 'PUBLISHED',
      lessonsCount: 3,
      hasCertificate: true,
      updatedAt: '2026-02-11T14:00:00.000Z',
    },
    {
      id: 'course_5_iot',
      organizationId: DEMO_IDS.ORG_GUAP,
      organizationName: 'Колледж СПО ГУАП',
      title: 'Профпроба: Умный класс и настройка сетевых узлов',
      shortDescription:
        'Черновик практической пробы по сборке сетевой схемы, диагностике датчиков и контролю передачи данных.',
      level: 'SCHOOL',
      durationHours: 6,
      specialtyIds: ['spec_09_02_06', 'spec_11_02_16'],
      skillTags: ['Телекоммуникации и сети', 'Электроника и навигация'],
      status: 'DRAFT',
      lessonsCount: 3,
      hasCertificate: true,
      updatedAt: '2026-02-14T12:00:00.000Z',
    },
  ];

  const lessonsByCourseId: Record<string, Lesson[]> = {
    course_trial_1: [
      {
        id: 'les_c1_1',
        courseId: 'course_trial_1',
        order: 1,
        title: 'Принципы проектирования контрактов REST API',
        type: 'THEORY',
        durationMinutes: 20,
        theoryMarkdown:
          '# Архитектура API\nРазберём ресурсы, идемпотентность HTTP-методов, коды ответов и валидацию входных DTO на примере авиационного табло.',
        isCompleted: true,
      },
      {
        id: 'les_c1_2',
        courseId: 'course_trial_1',
        order: 2,
        title: 'Чек-лист отказоустойчивости и логирования сервиса',
        type: 'CHECKLIST',
        durationMinutes: 15,
        checklistItems: [
          { id: 'chk_1', text: 'Проверить обработку 400/404/429 ошибок', checked: true },
          { id: 'chk_2', text: 'Исключить утечку токенов в логах', checked: true },
          { id: 'chk_3', text: 'Описать схему пагинации ответа', checked: false },
        ],
        isCompleted: false,
      },
      {
        id: 'les_c1_3',
        courseId: 'course_trial_1',
        order: 3,
        title: 'Практическое задание: Спроектировать эндпоинт бронирования слота лаборатории',
        type: 'ASSIGNMENT',
        durationMinutes: 40,
        assignmentId: 'asgn_c1_manual',
        isCompleted: false,
      },
    ],
    course_trial_2: [
      {
        id: 'les_c2_1',
        courseId: 'course_trial_2',
        order: 1,
        title: 'Системы координат и бортовая телеметрия БПЛА',
        type: 'VIDEO',
        durationMinutes: 18,
        videoUrl: 'https://navigator.guap.ru/media/uav-telemetry-intro.mp4',
        videoTranscript:
          'В этом видео инженеры Геоскана и ГУАП показывают работу инерциального модуля IMU и приёмника ГЛОНАСС/GPS.',
        isCompleted: true,
      },
      {
        id: 'les_c2_2',
        courseId: 'course_trial_2',
        order: 2,
        title: 'Фильтрация шума датчиков высоты',
        type: 'THEORY',
        durationMinutes: 22,
        theoryMarkdown:
          '# Сглаживание измерений\nСравним скользящее среднее и базовый фильтр Калмана при резких порывах ветра.',
        isCompleted: true,
      },
      {
        id: 'les_c2_3',
        courseId: 'course_trial_2',
        order: 3,
        title: 'Автотест по расчёту путевых точек маршрута',
        type: 'ASSIGNMENT',
        durationMinutes: 25,
        assignmentId: 'asgn_c2_autotest',
        isCompleted: true,
      },
    ],
    course_trial_3: [
      {
        id: 'les_c3_1',
        courseId: 'course_trial_3',
        order: 1,
        title: 'Модель угроз и индикаторы компрометации (IoC)',
        type: 'THEORY',
        durationMinutes: 20,
        theoryMarkdown:
          '# Аналитика защищённости\nКак отличить легитимный всплеск трафика от перебора учётных данных и эксфильтрации.',
        isCompleted: false,
      },
      {
        id: 'les_c3_2',
        courseId: 'course_trial_3',
        order: 2,
        title: 'Разбор логов межсетевого экрана',
        type: 'VIDEO',
        durationMinutes: 20,
        videoUrl: 'https://navigator.guap.ru/media/soc-firewall-logs.mp4',
        videoTranscript: 'Пошаговый разбор журнала событий SIEM-системы учебного полигона ГУАП.',
        isCompleted: false,
      },
      {
        id: 'les_c3_3',
        courseId: 'course_trial_3',
        order: 3,
        title: 'Кейс с ИИ-проверкой: План локализации сетевого инцидента',
        type: 'ASSIGNMENT',
        durationMinutes: 35,
        assignmentId: 'asgn_c3_ai',
        isCompleted: false,
      },
    ],
    course_trial_4: [
      {
        id: 'les_c4_1',
        courseId: 'course_trial_4',
        order: 1,
        title: 'Структура телеметрического кадра малого космического аппарата',
        type: 'THEORY',
        durationMinutes: 20,
        theoryMarkdown:
          '# Орбитальная телеметрия\nДатчики температуры солнечных панелей, токи заряда АКБ и угловая скорость.',
        isCompleted: false,
      },
      {
        id: 'les_c4_2',
        courseId: 'course_trial_4',
        order: 2,
        title: 'Чек-лист предобработки временных рядов',
        type: 'CHECKLIST',
        durationMinutes: 15,
        checklistItems: [
          { id: 'chk_c4_1', text: 'Удалить дубликаты пакетов по timestamp', checked: false },
          { id: 'chk_c4_2', text: 'Интерполировать короткие пропуски связи', checked: false },
        ],
        isCompleted: false,
      },
      {
        id: 'les_c4_3',
        courseId: 'course_trial_4',
        order: 3,
        title: 'Практикум: Детекция перегрева узла по порогам и Z-score',
        type: 'ASSIGNMENT',
        durationMinutes: 35,
        assignmentId: 'asgn_c4_ai',
        isCompleted: false,
      },
    ],
    course_5_iot: [
      {
        id: 'les_c5_1',
        courseId: 'course_5_iot',
        order: 1,
        title: 'Архитектура Pub/Sub и уровни качества доставки QoS в MQTT',
        type: 'THEORY',
        durationMinutes: 25,
        theoryMarkdown:
          '# Протокол MQTT\nРазбор топиков телеметрии, уровней QoS 0/1/2 и механизма Last Will.',
        isCompleted: false,
      },
      {
        id: 'les_c5_2',
        courseId: 'course_5_iot',
        order: 2,
        title: 'Безопасная аутентификация датчиков по mTLS',
        type: 'VIDEO',
        durationMinutes: 20,
        videoUrl: 'https://navigator.guap.ru/media/iot-mtls.mp4',
        isCompleted: false,
      },
      {
        id: 'les_c5_3',
        courseId: 'course_5_iot',
        order: 3,
        title: 'Задание: Схема топиков умной лаборатории ГУАП',
        type: 'ASSIGNMENT',
        durationMinutes: 40,
        assignmentId: 'asgn_c5_manual',
        isCompleted: false,
      },
    ],
  };

  const assignments: Assignment[] = [
    {
      id: 'asgn_c1_manual',
      courseId: 'course_trial_1',
      lessonId: 'les_c1_3',
      title: 'Спроектировать REST-контракт бронирования стенда лаборатории ГУАП',
      instructions:
        'Опишите JSON-схему запроса/ответа для POST /api/v1/lab-slots/book, правила предотвращения двойного бронирования и коды ошибок.',
      checkMode: 'MANUAL_REVIEW',
      maxScore: 100,
      passingScore: 65,
      allowFileUpload: true,
      rubric: [
        {
          id: 'rub_c1_1',
          title: 'Корректность структуры DTO и типов данных',
          description: 'Поля времени (ISO-8601), идентификатор стенда и валидация границ слота.',
          maxScore: 40,
        },
        {
          id: 'rub_c1_2',
          title: 'Обработка конфликтов (409 Conflict) и идемпотентность',
          description: 'Защита от одновременной записи двух участников на один слот.',
          maxScore: 35,
        },
        {
          id: 'rub_c1_3',
          title: 'Понятность документации и безопасность',
          description: 'Проверка авторизации и отсутствие избыточных персональных данных в ответе.',
          maxScore: 25,
        },
      ],
    },
    {
      id: 'asgn_c2_autotest',
      courseId: 'course_trial_2',
      lessonId: 'les_c2_3',
      title: 'Контрольный автотест: Навигация и телеметрия БПЛА',
      instructions:
        'Ответьте на 3 проверочных вопроса по расчёту путевых точек и фильтрации показаний барометра.',
      checkMode: 'AUTO_TEST',
      maxScore: 100,
      passingScore: 60,
      allowFileUpload: false,
      rubric: [
        {
          id: 'rub_c2_1',
          title: 'Расчёт координат и высоты',
          description: 'Точность выбора параметров полётного задания.',
          maxScore: 100,
        },
      ],
    },
    {
      id: 'asgn_c3_ai',
      courseId: 'course_trial_3',
      lessonId: 'les_c3_3',
      title: 'Составить план реагирования на подозрительную активность в подсети',
      instructions:
        'На основе логов опишите: 1) какие узлы изолировать в первую очередь, 2) какие правила фильтрации добавить, 3) как зафиксировать артефакты.',
      checkMode: 'AI_RUBRIC',
      maxScore: 100,
      passingScore: 60,
      allowFileUpload: false,
      rubric: [
        {
          id: 'rub_c3_1',
          title: 'Локализация источника угрозы',
          description: 'Верно определён скомпрометированный узел и порт.',
          maxScore: 50,
        },
        {
          id: 'rub_c3_2',
          title: 'Полнота мер сдерживания и восстановления',
          description: 'Указаны ротация ключей, сохранение логов и проверка бэкапов.',
          maxScore: 50,
        },
      ],
    },
    {
      id: 'asgn_c4_ai',
      courseId: 'course_trial_4',
      lessonId: 'les_c4_3',
      title: 'Описание алгоритма детекции тепловых аномалий спутника',
      instructions:
        'Предложите пороговое и статистическое правило (Z-score / IQR) для раннего предупреждения оператора ЦУП.',
      checkMode: 'AI_RUBRIC',
      maxScore: 100,
      passingScore: 60,
      allowFileUpload: true,
      rubric: [
        {
          id: 'rub_c4_1',
          title: 'Корректность статистического критерия',
          description: 'Учтён теневой и солнечный участок витка орбиты.',
          maxScore: 60,
        },
        {
          id: 'rub_c4_2',
          title: 'Снижение ложных срабатываний',
          description: 'Описана фильтрация единичных сбоев АЦП.',
          maxScore: 40,
        },
      ],
    },
    {
      id: 'asgn_c5_manual',
      courseId: 'course_5_iot',
      lessonId: 'les_c5_3',
      title: 'Иерархия MQTT-топиков и ACL-правил умной аудитории',
      instructions:
        'Спроектируйте дерево топиков для датчиков CO2, освещения и контроллеров доступа с разделением прав чтения/записи.',
      checkMode: 'MANUAL_REVIEW',
      maxScore: 100,
      passingScore: 70,
      allowFileUpload: true,
      rubric: [
        {
          id: 'rub_c5_1',
          title: 'Структура именования топиков',
          description: 'Масштабируемость по корпусам и аудиториям.',
          maxScore: 50,
        },
        {
          id: 'rub_c5_2',
          title: 'Выбор уровня QoS и безопасности ACL',
          description: 'Корректное разграничение прав публикации команд.',
          maxScore: 50,
        },
      ],
    },
  ];

  const autoTestAnswerKeys: Record<string, Record<string, string[]>> = {
    asgn_c2_autotest: {
      q1: ['kalman'],
      q2: ['glonass_imu'],
      q3: ['rtl_safe'],
    },
  };

  const trialProgressByStudent: Record<string, Record<string, StudentTrialProgressState>> = {
    [DEMO_IDS.STUDENT_ARTEM]: {
      course_trial_1: {
        status: 'IN_PROGRESS',
        progressPercent: 33,
        completedLessonIds: ['les_c1_1'],
      },
      course_trial_2: {
        status: 'COMPLETED',
        progressPercent: 100,
        certificateId: 'ach_cert_uav',
        completedLessonIds: ['les_c2_1', 'les_c2_2', 'les_c2_3'],
      },
      course_trial_3: {
        status: 'NOT_STARTED',
        progressPercent: 0,
        completedLessonIds: [],
      },
      course_trial_4: {
        status: 'NOT_STARTED',
        progressPercent: 0,
        completedLessonIds: [],
      },
    },
    [DEMO_IDS.STUDENT_DARYA]: {
      course_trial_3: {
        status: 'IN_PROGRESS',
        progressPercent: 67,
        completedLessonIds: ['les_c3_1', 'les_c3_2'],
      },
    },
  };

  const submissions: AssignmentSubmission[] = [
    {
      id: 'sub_pending_1',
      assignmentId: 'asgn_c1_manual',
      studentId: DEMO_IDS.STUDENT_DARYA,
      studentName: 'Дарья Морозова',
      attemptNumber: 1,
      textAnswer:
        'POST /api/v1/lab-slots/book принимает { standId, startIso, endIso, idempotencyKey }. При пересечении интервалов в БД возвращается 409 Conflict с кодом SLOT_ALREADY_BOOKED.',
      attachmentUrls: ['https://navigator.guap.ru/uploads/darya-cyber-audit-report.pdf'],
      status: 'MANUAL_PENDING',
      rubricScores: [],
      submittedAt: '2026-02-15T14:20:00.000Z',
    },
    {
      id: 'sub_accepted_uav',
      assignmentId: 'asgn_c2_autotest',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      studentName: 'Артём Соколов',
      attemptNumber: 1,
      textAnswer: 'Практическая работа и автотест по профпробе выполнены на 100 баллов.',
      attachmentUrls: [
        'https://navigator.guap.ru/uploads/artem-python-bot-trial.zip',
        'https://navigator.guap.ru/uploads/maxim-robotics-scheme.pdf',
      ],
      status: 'ACCEPTED',
      totalScore: 100,
      rubricScores: [
        {
          criterionId: 'rub_c2_1',
          score: 100,
          comment: 'Все расчёты путевых точек и фильтрации верны.',
        },
      ],
      feedbackComment: 'Отличный результат! Сертификат профпробы сформирован.',
      submittedAt: '2026-02-13T16:00:00.000Z',
      reviewedAt: '2026-02-13T16:01:00.000Z',
    },
  ];

  const submissionMessages: SubmissionMessage[] = [
    {
      id: 'smsg_1',
      submissionId: 'sub_pending_1',
      senderId: DEMO_IDS.STUDENT_DARYA,
      senderName: 'Дарья Морозова',
      senderRole: 'STUDENT',
      body: 'Здравствуйте! Прикрепила отчёт по практическому заданию профпробы в PDF-вложении.',
      createdAt: '2026-02-15T14:22:00.000Z',
    },
    {
      id: 'smsg_2',
      submissionId: 'sub_pending_1',
      senderId: DEMO_IDS.ORG_REVIEWER,
      senderName: 'Дмитрий Игоревич Громов',
      senderRole: 'TEACHER_REVIEWER',
      body: 'Принято в работу, проверю отчёт сегодня до конца дня.',
      createdAt: '2026-02-15T15:05:00.000Z',
    },
  ];

  const vacancies: Vacancy[] = [
    {
      id: 'vac_1',
      title: 'Стажёр-разработчик TypeScript / Node.js (Инженерный центр)',
      employerName: 'АО «Геоскан»',
      city: 'Санкт-Петербург',
      format: 'HYBRID',
      employmentType: 'INTERNSHIP',
      salaryFromRub: 55000,
      salaryToRub: 75000,
      specialtyCodes: ['09.03.04', '09.03.01'],
      requiredSkills: ['Алгоритмы и программирование', 'Системное проектирование'],
      isSaved: true,
      publishedAt: '2026-02-10T10:00:00.000Z',
    },
    {
      id: 'vac_2',
      title: 'Младший аналитик центра мониторинга кибербезопасности (Junior SOC)',
      employerName: 'Positive Technologies × Партнёрский трек ГУАП',
      city: 'Санкт-Петербург',
      format: 'HYBRID',
      employmentType: 'INTERNSHIP',
      salaryFromRub: 60000,
      salaryToRub: 85000,
      specialtyCodes: ['10.03.01', '11.03.02'],
      requiredSkills: ['Информационная безопасность', 'Телекоммуникации и сети'],
      isSaved: false,
      publishedAt: '2026-02-11T12:00:00.000Z',
    },
    {
      id: 'vac_3',
      title: 'Стажёр-инженер алгоритмов навигации и БПЛА',
      employerName: 'НПП «Радар ммс»',
      city: 'Санкт-Петербург',
      format: 'OFFICE',
      employmentType: 'PART_TIME',
      salaryFromRub: 58000,
      salaryToRub: 78000,
      specialtyCodes: ['24.03.02', '27.03.04'],
      requiredSkills: ['Электроника и навигация', 'Системное проектирование'],
      isSaved: true,
      publishedAt: '2026-02-12T09:30:00.000Z',
    },
    {
      id: 'vac_4',
      title: 'Junior Data / ML Engineer (Речевые и мультимодальные технологии)',
      employerName: 'Группа ЦРТ',
      city: 'Санкт-Петербург',
      format: 'HYBRID',
      employmentType: 'PART_TIME',
      salaryFromRub: 70000,
      salaryToRub: 95000,
      specialtyCodes: ['09.03.01', '09.03.04'],
      requiredSkills: ['Анализ данных и ИИ', 'Алгоритмы и программирование'],
      isSaved: false,
      publishedAt: '2026-02-13T11:15:00.000Z',
    },
    {
      id: 'vac_5',
      title: 'Инженер-стажёр встраиваемых систем и телеметрии IoT',
      employerName: 'Газпром нефть — Цифровые решения',
      city: 'Санкт-Петербург',
      format: 'REMOTE',
      employmentType: 'INTERNSHIP',
      salaryFromRub: 65000,
      salaryToRub: 85000,
      specialtyCodes: ['27.03.04', '11.03.02'],
      requiredSkills: ['Электроника и навигация', 'Телекоммуникации и сети'],
      isSaved: false,
      publishedAt: '2026-02-14T14:00:00.000Z',
    },
    {
      id: 'vac_6',
      title: 'Junior Frontend / React Native разработчик цифровых сервисов',
      employerName: 'Яндекс (Образовательные и облачные сервисы)',
      city: 'Санкт-Петербург',
      format: 'HYBRID',
      employmentType: 'FULL_TIME',
      salaryFromRub: 95000,
      salaryToRub: 130000,
      specialtyCodes: ['09.03.04', '09.03.01'],
      requiredSkills: ['Алгоритмы и программирование', 'Командная работа'],
      isSaved: false,
      publishedAt: '2026-02-15T10:30:00.000Z',
    },
  ];

  const savedVacancyIdsByStudent: Record<string, string[]> = {
    [DEMO_IDS.STUDENT_ARTEM]: ['vac_1', 'vac_3'],
    [DEMO_IDS.STUDENT_DARYA]: [],
  };

  const careerMarketOverview: CareerMarketOverview = {
    updatedAt: '2026-02-15T00:00:00.000Z',
    topDemandTracks: [
      {
        trackName: 'Программная инженерия и облачные сервисы',
        openVacanciesCount: 1420,
        juniorSalaryRub: 115000,
        middleSalaryRub: 235000,
        seniorSalaryRub: 390000,
        yoyGrowthPercent: 18,
      },
      {
        trackName: 'Информационная безопасность (SOC / AppSec)',
        openVacanciesCount: 680,
        juniorSalaryRub: 110000,
        middleSalaryRub: 225000,
        seniorSalaryRub: 370000,
        yoyGrowthPercent: 24,
      },
      {
        trackName: 'Беспилотные авиационные и навигационные системы',
        openVacanciesCount: 490,
        juniorSalaryRub: 98000,
        middleSalaryRub: 195000,
        seniorSalaryRub: 320000,
        yoyGrowthPercent: 31,
      },
      {
        trackName: 'Искусственный интеллект и анализ данных',
        openVacanciesCount: 830,
        juniorSalaryRub: 120000,
        middleSalaryRub: 250000,
        seniorSalaryRub: 420000,
        yoyGrowthPercent: 27,
      },
    ],
  };

  const achievements: Achievement[] = [
    {
      id: 'ach_cert_uav',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      type: 'CERTIFICATE',
      title: 'Сертификат профпробы «Алгоритмы автономной навигации БПЛА»',
      subtitle: 'Успешно сдан контрольный практикум с результатом 100/100 баллов',
      issuedBy: 'АО «Геоскан» × ГУАП',
      certificateDownloadUrl: 'https://navigator.guap.ru/certificates/ach_cert_uav.pdf',
      earnedAt: '2026-02-13T16:05:00.000Z',
      progressPercent: 100,
    },
    {
      id: 'ach_diag_complete',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      type: 'DIAGNOSTIC_MILESTONE',
      title: 'Цифровой профиль компетенций сформирован',
      subtitle: 'Пройдена комплексная диагностика ГУАП по 8 инженерным шкалам',
      issuedBy: 'Карьерный навигатор ГУАП',
      earnedAt: '2026-02-10T14:30:00.000Z',
      progressPercent: 100,
    },
    {
      id: 'ach_roadmap_start',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      type: 'ROADMAP_BADGE',
      title: 'Осознанный выбор цели',
      subtitle: 'Закреплено приоритетное направление 09.03.04 «Программная инженерия»',
      issuedBy: 'Инженерная школа ГУАП',
      earnedAt: '2026-02-12T17:15:00.000Z',
      progressPercent: 100,
    },
    {
      id: 'ach_api_architect',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      type: 'CERTIFICATE',
      title: 'Сертификат «Проектирование REST API и микросервисов»',
      subtitle: 'Завершите урок-чек-лист и сдайте контракт API преподавателю',
      issuedBy: 'Инженерная школа ГУАП',
      progressPercent: 33,
    },
    {
      id: 'ach_cyber_defender',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      type: 'CERTIFICATE',
      title: 'Сертификат «Расследование инцидента в защищённой сети»',
      subtitle: 'Пройдите практикум Института кибербезопасности ГУАП',
      issuedBy: 'Институт № 5 ГУАП',
      progressPercent: 0,
    },
    {
      id: 'ach_admission_ready',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      type: 'ROADMAP_BADGE',
      title: 'Абитуриент ГУАП 2026',
      subtitle: 'Статус поступления верифицирован приёмной комиссией',
      issuedBy: 'Приёмная комиссия ГУАП',
      earnedAt: '2026-02-14T11:00:00.000Z',
      progressPercent: 100,
    },
  ];

  // 8 notifications for Student Artem + contextual notifications for Parent/Org/Admin
  const notifications: AppNotification[] = [
    {
      id: 'notif_1',
      userId: DEMO_IDS.STUDENT_ARTEM,
      category: 'LEARNING',
      title: 'Продолжите профпробу по архитектуре REST API',
      body: 'Осталось отметить 1 пункт чек-листа и отправить практическое задание на проверку.',
      status: 'UNREAD',
      deepLink: 'careernav://student/trials/course_trial_1',
      createdAt: '2026-02-16T08:30:00.000Z',
    },
    {
      id: 'notif_2',
      userId: DEMO_IDS.STUDENT_ARTEM,
      category: 'ADMISSION',
      title: 'Статус абитуриента ГУАП подтверждён',
      body: 'Приёмная комиссия ГУАП подтвердила вашу заявку по направлению 09.03.04. Открыт каталог стажировок!',
      status: 'UNREAD',
      deepLink: 'careernav://student/specialties/spec_09_03_04',
      createdAt: '2026-02-15T16:40:00.000Z',
    },
    {
      id: 'notif_3',
      userId: DEMO_IDS.STUDENT_ARTEM,
      category: 'LEARNING',
      title: 'Выдан сертификат АО «Геоскан» × ГУАП',
      body: 'Поздравляем! Сертификат по автономной навигации БПЛА доступен в разделе достижений.',
      status: 'READ',
      deepLink: 'careernav://student/trials/course_trial_2',
      createdAt: '2026-02-13T16:06:00.000Z',
    },
    {
      id: 'notif_4',
      userId: DEMO_IDS.STUDENT_ARTEM,
      category: 'PARENT_CONSENT',
      title: 'Родитель подписал согласие',
      body: 'Елена Соколова подтвердила согласие на обработку данных несовершеннолетнего.',
      status: 'READ',
      createdAt: '2026-02-11T19:15:00.000Z',
    },
    {
      id: 'notif_5',
      userId: DEMO_IDS.STUDENT_ARTEM,
      category: 'ADMISSION',
      title: 'День открытых дверей Института № 4 ГУАП',
      body: 'В субботу в 15:00 пройдёт разбор правил приёма 2026 года и экскурсия по лабораториям.',
      status: 'UNREAD',
      deepLink: 'careernav://student/specialties/spec_09_03_04',
      createdAt: '2026-02-15T11:00:00.000Z',
    },
    {
      id: 'notif_6',
      userId: DEMO_IDS.STUDENT_ARTEM,
      category: 'LEARNING',
      title: 'ИИ-навигатор «Нави» подготовил план на март',
      body: 'Посмотрите персональный план усиления профильной информатики и подготовки портфолио.',
      status: 'READ',
      deepLink: 'careernav://student/navi/thread_1',
      createdAt: '2026-02-12T13:20:00.000Z',
    },
    {
      id: 'notif_7',
      userId: DEMO_IDS.STUDENT_ARTEM,
      category: 'SYSTEM',
      title: 'Код доступа для родителя активен',
      body: 'Код GUAP26 позволяет родителю просматривать прогресс по выбранным вами разделам.',
      status: 'READ',
      createdAt: '2026-02-09T10:00:00.000Z',
    },
    {
      id: 'notif_8',
      userId: DEMO_IDS.STUDENT_ARTEM,
      category: 'ADMISSION',
      title: 'Открыт расчёт шансов в Колледж ГУАП 2026',
      body: 'Проверьте средний балл аттестата в калькуляторе и сравните проходные баллы специальностей СПО.',
      status: 'ACTION_REQUIRED',
      createdAt: '2026-02-16T09:10:00.000Z',
    },
    {
      id: 'notif_parent_1',
      userId: DEMO_IDS.PARENT_ELENA,
      category: 'PARENT_CONSENT',
      title: 'Требуется подтверждение уведомления об ИИ-обработке',
      body: 'Ознакомьтесь с документом об использовании ИИ-навигатора «Нави» в обучении Артёма.',
      status: 'ACTION_REQUIRED',
      deepLink: 'careernav://parent/consents/cons_parent_ai',
      createdAt: '2026-02-15T18:00:00.000Z',
    },
    {
      id: 'notif_parent_2',
      userId: DEMO_IDS.PARENT_ELENA,
      category: 'LEARNING',
      title: 'Артём получил сертификат профпробы ГУАП',
      body: 'Завершена профпроба «Алгоритмы автономной навигации БПЛА» с результатом 100%.',
      status: 'UNREAD',
      createdAt: '2026-02-13T16:10:00.000Z',
    },
  ];

  const defaultNotificationPrefs: NotificationChannelPreferences = {
    learning: true,
    admission: true,
    parentConsent: true,
    system: true,
    pushEnabled: true,
    emailEnabled: true,
  };

  const notificationPrefsByUserId: Record<string, NotificationChannelPreferences> = {};
  for (const user of users) {
    notificationPrefsByUserId[user.id] = { ...defaultNotificationPrefs };
  }

  const organizations: Organization[] = [
    {
      id: DEMO_IDS.ORG_GUAP,
      shortName: 'СПб ГУАП',
      fullName:
        'ФГАОУ ВО «Санкт-Петербургский государственный университет аэрокосмического приборостроения»',
      inn: '7812003110',
      ogrn: '1027810232680',
      city: 'Санкт-Петербург',
      authorityDocumentUrl: 'https://navigator.guap.ru/docs/guap-charter-verified.pdf',
      verificationStatus: 'APPROVED',
      verifiedAt: '2025-11-02T10:00:00.000Z',
    },
    {
      id: DEMO_IDS.ORG_GEOSCAN,
      shortName: 'АО «Геоскан»',
      fullName: 'Акционерное общество «Геоскан»',
      inn: '7801297036',
      ogrn: '1157847412436',
      city: 'Санкт-Петербург',
      authorityDocumentUrl: 'https://navigator.guap.ru/docs/geoscan-partner-agreement.pdf',
      verificationStatus: 'APPROVED',
      verifiedAt: '2025-12-05T14:00:00.000Z',
    },
    {
      id: DEMO_IDS.ORG_NEUROTECH,
      shortName: 'ООО «НейроТех СПб»',
      fullName: 'Общество с ограниченной ответственностью «НейроТех Санкт-Петербург»',
      inn: '7813654912',
      city: 'Санкт-Петербург',
      authorityDocumentUrl: 'https://navigator.guap.ru/docs/neurotech-application.pdf',
      verificationStatus: 'PENDING',
    },
    {
      id: 'org_college_spb',
      shortName: 'СПб КЭП',
      fullName: 'СПб ГБПОУ «Колледж электроники и приборостроения»',
      inn: '7807026319',
      city: 'Санкт-Петербург',
      authorityDocumentUrl: 'https://navigator.guap.ru/docs/kep-partner-request.pdf',
      verificationStatus: 'PENDING',
    },
  ];

  const orgMembers: OrgMember[] = [
    {
      id: 'mem_1',
      userId: DEMO_IDS.ORG_ADMIN,
      organizationId: DEMO_IDS.ORG_GUAP,
      fullName: 'Илья Сергеевич Ковалёв',
      email: 'org.admin@guap.ru',
      subRoles: ['ORG_ADMIN', 'ADMISSIONS_CAREER'],
      status: 'ACTIVE',
      invitedAt: '2025-11-01T08:00:00.000Z',
    },
    {
      id: 'mem_2',
      userId: DEMO_IDS.ORG_METHODIST,
      organizationId: DEMO_IDS.ORG_GUAP,
      fullName: 'Ольга Андреевна Ветрова',
      email: 'methodist@guap.ru',
      subRoles: ['METHODIST'],
      status: 'ACTIVE',
      invitedAt: '2025-11-10T09:30:00.000Z',
    },
    {
      id: 'mem_3',
      userId: DEMO_IDS.ORG_REVIEWER,
      organizationId: DEMO_IDS.ORG_GUAP,
      fullName: 'Дмитрий Игоревич Громов',
      email: 'reviewer@guap.ru',
      subRoles: ['TEACHER_REVIEWER'],
      status: 'ACTIVE',
      invitedAt: '2025-11-12T10:00:00.000Z',
    },
    {
      id: 'mem_4',
      userId: DEMO_IDS.ORG_CURATOR,
      organizationId: DEMO_IDS.ORG_GUAP,
      fullName: 'Анна Викторовна Белова',
      email: 'curator@guap.ru',
      subRoles: ['CURATOR'],
      status: 'ACTIVE',
      invitedAt: '2025-11-15T10:00:00.000Z',
    },
    {
      id: 'mem_5',
      userId: DEMO_IDS.ORG_ADMISSIONS,
      organizationId: DEMO_IDS.ORG_GUAP,
      fullName: 'Максим Олегович Орлов',
      email: 'admissions@guap.ru',
      subRoles: ['ADMISSIONS_CAREER'],
      status: 'ACTIVE',
      invitedAt: '2025-11-20T09:00:00.000Z',
    },
  ];

  const studentGroups: StudentGroup[] = [
    {
      id: 'grp_1',
      organizationId: DEMO_IDS.ORG_GUAP,
      curatorId: DEMO_IDS.ORG_CURATOR,
      name: 'ГБОУ СОШ № 321 · 9А',
      inviteCode: 'SCH321A',
      studentCount: 24,
      averageProgressPercent: 72,
      createdAt: '2025-09-05T09:00:00.000Z',
    },
    {
      id: 'grp_2',
      organizationId: DEMO_IDS.ORG_GUAP,
      curatorId: DEMO_IDS.ORG_CURATOR,
      name: 'Лицей № 369 · 9Б',
      inviteCode: 'LIC369B',
      studentCount: 21,
      averageProgressPercent: 64,
      createdAt: '2025-09-10T10:00:00.000Z',
    },
    {
      id: 'grp_3',
      organizationId: DEMO_IDS.ORG_GUAP,
      curatorId: DEMO_IDS.ORG_CURATOR,
      name: 'Инженерный класс ГУАП · 8–9 кл.',
      inviteCode: 'GUAP89',
      studentCount: 18,
      averageProgressPercent: 69,
      createdAt: '2025-10-01T11:00:00.000Z',
    },
  ];

  const enrollmentRequests: EnrollmentRequest[] = [
    {
      id: 'enr_artem_confirmed',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      studentName: 'Артём Соколов',
      organizationId: DEMO_IDS.ORG_GUAP,
      specialtyId: 'spec_09_02_07',
      specialtyCode: '09.02.07',
      specialtyTitle: 'Информационные системы и программирование',
      examScore: 4.65,
      status: 'CONFIRMED',
      documentUrl: 'https://navigator.guap.ru/uploads/artem-attestat-9.pdf',
      reviewerComment: 'Подтверждён средний балл аттестата и завершение профпробы Колледжа ГУАП.',
      submittedAt: '2026-02-13T10:00:00.000Z',
      decidedAt: '2026-02-14T11:00:00.000Z',
    },
    {
      id: 'enr_darya_pending',
      studentId: DEMO_IDS.STUDENT_DARYA,
      studentName: 'Дарья Морозова',
      organizationId: DEMO_IDS.ORG_GUAP,
      specialtyId: 'spec_10_02_05',
      specialtyCode: '10.02.05',
      specialtyTitle: 'Обеспечение информационной безопасности АС',
      examScore: 4.58,
      status: 'PENDING',
      documentUrl: 'https://navigator.guap.ru/uploads/darya-attestat-9.pdf',
      submittedAt: '2026-02-15T12:30:00.000Z',
    },
  ];

  const legalDocuments: LegalDocument[] = [
    {
      id: 'leg_privacy_v2',
      type: 'PRIVACY_POLICY',
      version: '2.1',
      title: 'Политика обработки данных',
      contentMarkdown:
        '# Политика обработки ПДн\nОпределяет порядок сбора, хранения и защиты персональных данных пользователей платформы «Карьерный навигатор ГУАП».',
      effectiveFrom: '2026-01-01T00:00:00.000Z',
      isCurrent: true,
      publishedByAdminId: DEMO_IDS.PLATFORM_ADMIN,
    },
    {
      id: 'leg_terms_v2',
      type: 'TERMS_OF_USE',
      version: '2.0',
      title: 'Пользовательское соглашение платформы «Карьерный навигатор ГУАП»',
      contentMarkdown:
        '# Пользовательское соглашение\nРегламентирует правила прохождения диагностики, профпроб и взаимодействия с вузами и работодателями.',
      effectiveFrom: '2026-01-01T00:00:00.000Z',
      isCurrent: true,
      publishedByAdminId: DEMO_IDS.PLATFORM_ADMIN,
    },
    {
      id: 'leg_minor_v1',
      type: 'MINOR_DATA_CONSENT',
      version: '1.3',
      title: 'Согласие законного представителя на обработку ПДн несовершеннолетнего',
      contentMarkdown:
        '# Согласие родителя (законного представителя)\nПодтверждает разрешение на формирование профиля компетенций, участие в профпробах и передачу анкеты в приёмную комиссию по запросу ученика.',
      effectiveFrom: '2026-01-01T00:00:00.000Z',
      isCurrent: true,
      publishedByAdminId: DEMO_IDS.PLATFORM_ADMIN,
    },
    {
      id: 'leg_ai_v1',
      type: 'AI_PROCESSING_NOTICE',
      version: '1.1',
      title: 'Положение о рекомендательных алгоритмах и ИИ-навигаторе «Нави»',
      contentMarkdown:
        '# Рекомендательные технологии и ИИ\nОписывает принципы работы ассистента «Нави» и обезличивание запросов при генерации учебных рекомендаций.',
      effectiveFrom: '2026-01-15T00:00:00.000Z',
      isCurrent: true,
      publishedByAdminId: DEMO_IDS.PLATFORM_ADMIN,
    },
  ];

  const consents: Consent[] = [
    {
      id: 'cons_parent_minor',
      documentId: 'leg_minor_v1',
      documentType: 'MINOR_DATA_CONSENT',
      documentVersion: '1.3',
      subjectUserId: DEMO_IDS.STUDENT_ARTEM,
      signerUserId: DEMO_IDS.PARENT_ELENA,
      status: 'SIGNED',
      signedAt: '2026-02-11T19:14:00.000Z',
    },
    {
      id: 'cons_parent_privacy',
      documentId: 'leg_privacy_v2',
      documentType: 'PRIVACY_POLICY',
      documentVersion: '2.1',
      subjectUserId: DEMO_IDS.STUDENT_ARTEM,
      signerUserId: DEMO_IDS.PARENT_ELENA,
      status: 'SIGNED',
      signedAt: '2026-01-16T18:35:00.000Z',
    },
    {
      id: 'cons_parent_ai',
      documentId: 'leg_ai_v1',
      documentType: 'AI_PROCESSING_NOTICE',
      documentVersion: '1.1',
      subjectUserId: DEMO_IDS.STUDENT_ARTEM,
      signerUserId: DEMO_IDS.PARENT_ELENA,
      status: 'PENDING',
    },
    {
      id: 'cons_student_terms',
      documentId: 'leg_terms_v2',
      documentType: 'TERMS_OF_USE',
      documentVersion: '2.0',
      subjectUserId: DEMO_IDS.STUDENT_ARTEM,
      signerUserId: DEMO_IDS.STUDENT_ARTEM,
      status: 'SIGNED',
      signedAt: '2026-01-12T09:02:00.000Z',
    },
  ];

  const aiThreads: AiChatThread[] = [
    {
      id: 'thread_1',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      title: 'Как повысить шансы на 09.02.07 в Колледже ГУАП по аттестату?',
      lastMessagePreview:
        'Собрал для вас пошаговый план на ближайшие 6 недель с учётом аттестата 4.48.',
      updatedAt: '2026-02-12T13:20:00.000Z',
    },
    {
      id: 'thread_2',
      studentId: DEMO_IDS.STUDENT_ARTEM,
      title: 'Сравнение 09.02.07 и 10.02.05 в Колледже ГУАП',
      lastMessagePreview:
        'Обе специальности СПО готовят к практике у ИТ-партнёров Санкт-Петербурга.',
      updatedAt: '2026-02-14T18:45:00.000Z',
    },
  ];

  const aiMessages: AiChatMessage[] = [
    {
      id: 'aimsg_1',
      threadId: 'thread_1',
      sender: 'USER',
      content:
        'Привет, Нави! У меня сейчас средний балл аттестата 4.48, хочу поступить на 09.02.07 в Колледж ГУАП (проходной бюджет 4.68). Что делать?',
      status: 'SENT',
      createdAt: '2026-02-12T13:19:10.000Z',
    },
    {
      id: 'aimsg_2',
      threadId: 'thread_1',
      sender: 'ASSISTANT',
      content:
        'Отличная цель! До прошлогоднего бюджетного ориентира на **09.02.07 «Информационные системы и программирование»** (4.68) не хватает **0.20 балла** аттестата, при этом на платную основу (ориентир 3.85) вы уже проходите уверенно. Улучшение 3–4 итоговых оценок и аттестат с отличием (+0.05 при равенстве) существенно усилят позицию в конкурсе.',
      structuredPlan: [
        {
          order: 1,
          title: 'Завершить профпробу «Проектирование REST API и микросервисов» для портфолио',
          timeframe: 'На этой неделе',
          actionRoute: 'Trials',
        },
        {
          order: 2,
          title: 'Проверить средний балл аттестата и шансы на бюджет/контракт в калькуляторе',
          timeframe: 'За 15 минут',
          actionRoute: 'AdmissionCalculator',
        },
        {
          order: 3,
          title:
            'Добавить 15.02.10 «Мехатроника и робототехника» (4.48) как надёжный второй приоритет СПО',
          timeframe: 'До подачи документов',
          actionRoute: 'Specialties',
        },
      ],
      status: 'SENT',
      latencyMs: 640,
      createdAt: '2026-02-12T13:20:00.000Z',
    },
    {
      id: 'aimsg_3',
      threadId: 'thread_2',
      sender: 'USER',
      content: 'Чем отличаются задачи стажёров с 09.03.01 и 24.03.02 в Геоскане?',
      status: 'SENT',
      createdAt: '2026-02-14T18:44:10.000Z',
    },
    {
      id: 'aimsg_4',
      threadId: 'thread_2',
      sender: 'ASSISTANT',
      content:
        'На **09.03.01** студенты чаще занимаются наземным ПО планирования полётов, обработкой фотограмметрии и веб/облачными сервисами. На **24.03.02** фокус смещён на алгоритмы автопилота, комплексирование ИНС/ГНСС и бортовую электронику.',
      status: 'SENT',
      latencyMs: 580,
      createdAt: '2026-02-14T18:45:00.000Z',
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud_1',
      actorUserId: DEMO_IDS.PLATFORM_ADMIN,
      actorRole: 'PLATFORM_ADMIN',
      action: 'ORGANIZATION_VERIFIED',
      targetType: 'ORGANIZATION',
      targetId: DEMO_IDS.ORG_GEOSCAN,
      severity: 'INFO',
      metadata: { inn: '7801297036', decision: 'APPROVED' },
      createdAt: '2025-12-05T14:00:00.000Z',
    },
    {
      id: 'aud_2',
      actorUserId: DEMO_IDS.PLATFORM_ADMIN,
      actorRole: 'PLATFORM_ADMIN',
      action: 'LEGAL_VERSION_PUBLISHED',
      targetType: 'LEGAL_DOCUMENT',
      targetId: 'leg_ai_v1',
      severity: 'INFO',
      metadata: { documentType: 'AI_PROCESSING_NOTICE', version: '1.1' },
      createdAt: '2026-01-15T00:00:00.000Z',
    },
    {
      id: 'aud_3',
      actorUserId: DEMO_IDS.PARENT_ELENA,
      actorRole: 'PARENT',
      action: 'CONSENT_SIGNED',
      targetType: 'CONSENT',
      targetId: 'cons_parent_minor',
      severity: 'INFO',
      metadata: { subjectStudentId: DEMO_IDS.STUDENT_ARTEM, documentVersion: '1.3' },
      createdAt: '2026-02-11T19:14:00.000Z',
    },
    {
      id: 'aud_4',
      actorUserId: DEMO_IDS.ORG_ADMISSIONS,
      actorRole: 'ORGANIZATION',
      action: 'ENROLLMENT_CONFIRMED',
      targetType: 'USER',
      targetId: DEMO_IDS.STUDENT_ARTEM,
      severity: 'INFO',
      metadata: { specialtyCode: '09.03.04', certificateGpa: 4.75 },
      createdAt: '2026-02-14T11:00:00.000Z',
    },
    {
      id: 'aud_5',
      actorUserId: DEMO_IDS.PLATFORM_ADMIN,
      actorRole: 'PLATFORM_ADMIN',
      action: 'AI_GUARDRAIL_TRIGGERED',
      targetType: 'AI_REQUEST',
      targetId: 'aimsg_2',
      severity: 'WARNING',
      metadata: { piiRedacted: true, latencyMs: 640 },
      createdAt: '2026-02-15T09:12:00.000Z',
    },
  ];

  return {
    idCounter: 1000,
    currentUserId: DEMO_IDS.STUDENT_ARTEM,
    users,
    emailAliases,
    passwordsByUserId,
    sessionsByRefreshToken: {},
    studentProfiles,
    parentProfiles,
    accessCodes,
    childLinks,
    diagnostic,
    diagnosticQuestions,
    adaptiveDiagnosticQuestions,
    diagnosticAttempts: [],
    diagnosticResults,
    roadmapsByStudentId,
    courses,
    lessonsByCourseId,
    assignments,
    autoTestAnswerKeys,
    trialProgressByStudent,
    submissions,
    submissionMessages,
    specialties,
    paidSeatsBySpecialtyId,
    courseTargetGradesByCourseId,
    courseFormatByCourseId,
    enrollmentRequests,
    careerMarketOverview,
    vacancies,
    savedVacancyIdsByStudent,
    achievements,
    notifications,
    notificationPrefsByUserId,
    deviceTokens: [],
    organizations,
    orgMembers,
    studentGroups,
    legalDocuments,
    consents,
    aiThreads,
    aiMessages,
    auditLogs,
  };
}

let mockDb: MockDatabase = createSeedDatabase();

export function getMockDb(): MockDatabase {
  return mockDb;
}

export function resetMockDatabase(): void {
  mockDb = createSeedDatabase();
}

export function nextMockId(prefix: string): string {
  mockDb.idCounter += 1;
  return `${prefix}_${mockDb.idCounter}`;
}

export function setMockCurrentUser(userId: string | null): void {
  mockDb.currentUserId = userId;
}

export function createSessionForUser(user: User, mfaVerified: boolean = user.mfaEnabled): Session {
  const tokenSuffix = nextMockId('tok');
  const expiresMs = user.role === 'PLATFORM_ADMIN' ? 30 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  const session: Session = {
    accessToken: `mock_access_${user.id}_${tokenSuffix}`,
    refreshToken: `mock_refresh_${user.id}_${tokenSuffix}`,
    expiresAt: new Date(Date.now() + expiresMs).toISOString(),
    user: { ...user, orgSubRoles: [...user.orgSubRoles] },
    mfaVerified,
    idleTimeoutMinutes: user.role === 'PLATFORM_ADMIN' ? 30 : 1440,
  };
  mockDb.sessionsByRefreshToken[session.refreshToken] = session;
  return session;
}

export function getDemoUserForRole(role: UserRole, orgSubRole?: OrgSubRole): User | null {
  if (role === 'GUEST') {
    return null;
  }
  if (role === 'STUDENT') {
    return mockDb.users.find((u) => u.id === DEMO_IDS.STUDENT_ARTEM) ?? null;
  }
  if (role === 'PARENT') {
    return mockDb.users.find((u) => u.id === DEMO_IDS.PARENT_ELENA) ?? null;
  }
  if (role === 'PLATFORM_ADMIN') {
    return mockDb.users.find((u) => u.id === DEMO_IDS.PLATFORM_ADMIN) ?? null;
  }

  const targetSubRole: OrgSubRole = orgSubRole ?? 'ORG_ADMIN';
  const subRoleToUserId: Record<OrgSubRole, string> = {
    ORG_ADMIN: DEMO_IDS.ORG_ADMIN,
    METHODIST: DEMO_IDS.ORG_METHODIST,
    TEACHER_REVIEWER: DEMO_IDS.ORG_REVIEWER,
    CURATOR: DEMO_IDS.ORG_CURATOR,
    ADMISSIONS_CAREER: DEMO_IDS.ORG_ADMISSIONS,
  };
  const found = mockDb.users.find((u) => u.id === subRoleToUserId[targetSubRole]);
  if (!found) {
    return null;
  }
  found.activeOrgSubRole = targetSubRole;
  return found;
}

export function getActiveStudentId(): string {
  const current = mockDb.users.find((u) => u.id === mockDb.currentUserId);
  if (current && current.role === 'STUDENT') {
    return current.id;
  }
  return DEMO_IDS.STUDENT_ARTEM;
}

export function getActiveParentId(): string {
  const current = mockDb.users.find((u) => u.id === mockDb.currentUserId);
  if (current && current.role === 'PARENT') {
    return current.id;
  }
  return DEMO_IDS.PARENT_ELENA;
}

export function getActiveOrganizationId(): string {
  const current = mockDb.users.find((u) => u.id === mockDb.currentUserId);
  if (current?.organizationId) {
    return current.organizationId;
  }
  return DEMO_IDS.ORG_GUAP;
}

export function getActiveReviewerUser(): User {
  const current = mockDb.users.find((u) => u.id === mockDb.currentUserId);
  if (current && current.role === 'ORGANIZATION') {
    return current;
  }
  return (
    mockDb.users.find((u) => u.id === DEMO_IDS.ORG_REVIEWER) ?? {
      id: DEMO_IDS.ORG_REVIEWER,
      email: 'reviewer@guap.ru',
      fullName: 'Дмитрий Игоревич Громов',
      role: 'ORGANIZATION',
      orgSubRoles: ['TEACHER_REVIEWER'],
      activeOrgSubRole: 'TEACHER_REVIEWER',
      organizationId: DEMO_IDS.ORG_GUAP,
      emailVerified: true,
      mfaEnabled: false,
      createdAt: '2025-11-12T10:00:00.000Z',
      updatedAt: '2026-02-14T15:10:00.000Z',
    }
  );
}

export function getActiveAdminId(): string {
  const current = mockDb.users.find((u) => u.id === mockDb.currentUserId);
  if (current && current.role === 'PLATFORM_ADMIN') {
    return current.id;
  }
  return DEMO_IDS.PLATFORM_ADMIN;
}

export function paginateItems<T>(
  allItems: readonly T[],
  params: PaginationParams,
  matchesSearch?: (item: T, normalizedQuery: string) => boolean,
): PaginatedResult<T> {
  const page = Math.max(1, Math.trunc(params.page || 1));
  const pageSize = Math.min(100, Math.max(1, Math.trunc(params.pageSize || 20)));
  const normalizedSearch = params.search?.trim().toLowerCase();

  const filtered =
    normalizedSearch && matchesSearch
      ? allItems.filter((item) => matchesSearch(item, normalizedSearch))
      : [...allItems];

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIndex = (page - 1) * pageSize;
  const items = filtered.slice(startIndex, startIndex + pageSize);

  return {
    items,
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
  };
}
