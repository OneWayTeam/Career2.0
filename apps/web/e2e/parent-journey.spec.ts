import { expect, test, type Page } from '@playwright/test';

const PARENT_EMAIL = 'parent@guap-demo.ru';
const PARENT_NAME = 'Елена Соколова';
const ACCESS_CODE = 'GUAP26';

const ALEXEY_ID = '11111111-1111-4111-8111-111111111111';
const MARIA_ID = '22222222-2222-4222-8222-222222222222';

const FORBIDDEN_LEGAL_RE = new RegExp(
  '152-?\\s*фз|фз-?\\s*152|федеральн[\\p{L}\\w]*\\s+закон|ст\\.\\s*9',
  'iu',
);

interface MockChildSummary {
  linkId: string;
  studentId: string;
  status: string;
  linkedAt: string;
  visibilityScope: {
    canViewDiagnostics: boolean;
    canViewTrials: boolean;
    canViewRoadmap: boolean;
  };
  student: {
    id: string;
    fullName: string;
    email: string;
    educationStage: string;
    gradeOrCourse: string;
    city: string;
    gpa: number;
    enrollmentStatus: string;
    xp: number;
    level: number;
  };
}

interface MockConsentRecord {
  id: string;
  documentId: string;
  documentType: string;
  subjectUserId: string;
  subjectName: string;
  status: 'PENDING' | 'SIGNED' | 'REVOKED';
  friendlyTitle: string;
  purpose: string;
  isRequired: boolean;
  documentVersion: string;
  documentBody: string;
  signedAt: string | null;
  revokedAt: string | null;
  withdrawalReason: string | null;
  updatedAt: string;
}

interface MockNotificationRecord {
  id: string;
  category: 'LEARNING' | 'ADMISSION' | 'PARENT_CONSENT' | 'SYSTEM';
  status: 'UNREAD' | 'READ' | 'ACTION_REQUIRED';
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

interface ApiRecord {
  method: string;
  path: string;
}

const CHILD_ALEXEY: MockChildSummary = {
  linkId: 'link-alexey',
  studentId: ALEXEY_ID,
  status: 'ACTIVE',
  linkedAt: '2026-09-01T10:00:00.000Z',
  visibilityScope: {
    canViewDiagnostics: true,
    canViewTrials: true,
    canViewRoadmap: true,
  },
  student: {
    id: ALEXEY_ID,
    fullName: 'Алексей Соколов',
    email: 'student@guap-demo.ru',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9 класс',
    city: 'Санкт-Петербург',
    gpa: 4.68,
    enrollmentStatus: 'NOT_APPLIED',
    xp: 480,
    level: 4,
  },
};

const CHILD_MARIA: MockChildSummary = {
  linkId: 'link-maria',
  studentId: MARIA_ID,
  status: 'ACTIVE',
  linkedAt: '2026-09-12T11:30:00.000Z',
  visibilityScope: {
    canViewDiagnostics: true,
    canViewTrials: true,
    canViewRoadmap: true,
  },
  student: {
    id: MARIA_ID,
    fullName: 'Мария Соколова',
    email: 'student2@guap-demo.ru',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9 класс',
    city: 'Санкт-Петербург',
    gpa: 4.85,
    enrollmentStatus: 'PENDING',
    xp: 640,
    level: 5,
  },
};

const CHILD_OVERVIEWS: Record<string, Record<string, unknown>> = {
  [ALEXEY_ID]: {
    student: { ...CHILD_ALEXEY.student, streakDays: 6 },
    visibilityScope: CHILD_ALEXEY.visibilityScope,
    goalSpecialty: {
      id: 'spec-09-02-07',
      code: '09.02.07',
      title: 'Информационные системы и программирование',
      instituteName: 'Колледж (ФПТИ) СПО ГУАП',
      organizationName: 'ГУАП',
      level: 'SPO',
      passingGpa: 4.55,
      passingConditions: {
        year: 2025,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        placesCount: 75,
      },
    },
    roadmap: {
      id: 'roadmap-alexey',
      currentGoalTitle: 'Поступление в Колледж ГУАП на 09.02.07',
      completionPercent: 60,
      steps: [
        {
          id: 'step-1',
          order: 1,
          title: 'Пройти профориентационную диагностику ГУАП',
          description: 'Определить инженерные и ИТ-склонности для выбора специальности СПО.',
          status: 'COMPLETED',
          xpReward: 120,
          completedAt: '2026-09-05T14:20:00.000Z',
        },
        {
          id: 'step-2',
          order: 2,
          title: 'Рассчитать шансы по среднему баллу аттестата',
          description: 'Сверить текущий средний балл 4.68 с проходными баллами Колледжа ГУАП.',
          status: 'COMPLETED',
          xpReward: 80,
          completedAt: '2026-09-08T16:10:00.000Z',
        },
        {
          id: 'step-3',
          order: 3,
          title: 'Завершить онлайн-профпробу по разработке интерфейсов',
          description: 'Выполнить практическое задание и получить обратную связь от преподавателя.',
          status: 'ACTIVE',
          xpReward: 150,
          completedAt: null,
        },
        {
          id: 'step-4',
          order: 4,
          title: 'Посетить очную лабораторию телеметрии ГУАП',
          description: 'Пройти очную практику в кампусе Колледжа ГУАП и собрать сертификаты.',
          status: 'LOCKED',
          xpReward: 150,
          completedAt: null,
        },
        {
          id: 'step-5',
          order: 5,
          title: 'Подать документы в приёмную комиссию Колледжа ГУАП',
          description: 'Подготовить аттестат и отправить заявку на бюджетное место СПО.',
          status: 'LOCKED',
          xpReward: 200,
          completedAt: null,
        },
      ],
    },
    trials: [
      {
        id: 'trial-alexey-1',
        courseId: 'course-web-ui',
        title: 'Онлайн-профпроба: Разработка веб-интерфейсов',
        shortDescription: 'Создание адаптивной страницы и разбор типовых сценариев верстки.',
        organizationName: 'Колледж ГУАП',
        format: 'ONLINE',
        status: 'IN_PROGRESS',
        progressPercent: 65,
        durationHours: 8,
        lessonsCount: 6,
        skillTags: ['HTML/CSS', 'TypeScript', 'UI'],
      },
      {
        id: 'trial-alexey-2',
        courseId: 'course-telemetry-lab',
        title: 'Очная лаборатория: Телеметрия и бортовые сети БПЛА',
        shortDescription: 'Практикум на лабораторном стенде в учебном корпусе ГУАП.',
        organizationName: 'Колледж ГУАП',
        format: 'OFFLINE',
        status: 'COMPLETED',
        progressPercent: 100,
        durationHours: 6,
        lessonsCount: 4,
        skillTags: ['Телеметрия', 'Сети', 'Практикум'],
      },
    ],
    latestDiagnosticSummary: {
      id: 'diag-alexey',
      summary:
        'Выраженный интерес к алгоритмам, разработке программных модулей и системному проектированию.',
      dominantTracks: ['Разработка ПО', 'Информационные системы', 'Системный анализ'],
      calculatedAt: '2026-09-05T14:20:00.000Z',
    },
  },
  [MARIA_ID]: {
    student: { ...CHILD_MARIA.student, streakDays: 11 },
    visibilityScope: CHILD_MARIA.visibilityScope,
    goalSpecialty: {
      id: 'spec-10-02-05',
      code: '10.02.05',
      title: 'Обеспечение информационной безопасности автоматизированных систем',
      instituteName: 'Колледж (ФПТИ) СПО ГУАП',
      organizationName: 'ГУАП',
      level: 'SPO',
      passingGpa: 4.62,
      passingConditions: {
        year: 2025,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        placesCount: 50,
      },
    },
    roadmap: {
      id: 'roadmap-maria',
      currentGoalTitle: 'Поступление в Колледж ГУАП на 10.02.05',
      completionPercent: 80,
      steps: [
        {
          id: 'm-step-1',
          order: 1,
          title: 'Пройти диагностику компетенций ГУАП',
          description: 'Выявлен высокий потенциал в информационной безопасности и криптографии.',
          status: 'COMPLETED',
          xpReward: 120,
          completedAt: '2026-09-02T12:00:00.000Z',
        },
        {
          id: 'm-step-2',
          order: 2,
          title: 'Завершить профпробу по анализу сетевого трафика',
          description: 'Успешно выполнена практическая работа и получен сертификат ГУАП.',
          status: 'COMPLETED',
          xpReward: 150,
          completedAt: '2026-09-10T15:40:00.000Z',
        },
        {
          id: 'm-step-3',
          order: 3,
          title: 'Подтвердить заявку на поступление в Колледж ГУАП',
          description: 'Проверить перечень документов и статус заявки в приёмной кампании.',
          status: 'ACTIVE',
          xpReward: 200,
          completedAt: null,
        },
      ],
    },
    trials: [
      {
        id: 'trial-maria-1',
        courseId: 'course-cybersec',
        title: 'Онлайн-профпроба: Защита сетей и анализ пакетов',
        shortDescription: 'Поиск уязвимостей в тестовом контуре и настройка правил фильтрации.',
        organizationName: 'Колледж ГУАП',
        format: 'ONLINE',
        status: 'COMPLETED',
        progressPercent: 100,
        durationHours: 10,
        lessonsCount: 8,
        skillTags: ['Кибербезопасность', 'Сети'],
      },
      {
        id: 'trial-maria-2',
        courseId: 'course-cyber-lab',
        title: 'Очная смена: Киберполигон Колледжа ГУАП',
        shortDescription: 'Командная защита учебной инфраструктуры в лаборатории ГУАП.',
        organizationName: 'Колледж ГУАП',
        format: 'OFFLINE',
        status: 'IN_PROGRESS',
        progressPercent: 50,
        durationHours: 6,
        lessonsCount: 4,
        skillTags: ['Киберполигон', 'Офлайн'],
      },
    ],
    latestDiagnosticSummary: {
      id: 'diag-maria',
      summary: 'Сильная склонность к анализу защищённости систем, сетевым протоколам и аудиту.',
      dominantTracks: ['Кибербезопасность', 'Сетевая инженерия'],
      calculatedAt: '2026-09-02T12:00:00.000Z',
    },
  },
};

const CHILD_DIAGNOSTIC_REPORTS: Record<string, Record<string, unknown>> = {
  [ALEXEY_ID]: {
    result: {
      summary:
        'Выраженный интерес к алгоритмам, разработке программных модулей и системному проектированию.',
      dominantTracks: ['Разработка ПО', 'Информационные системы', 'Системный анализ'],
      calculatedAt: '2026-09-05T14:20:00.000Z',
    },
    skillProfile: {
      dominantTracks: ['Разработка ПО', 'Информационные системы', 'Системный анализ'],
      hardSkills: [
        { id: 'hs-1', name: 'Алгоритмическое мышление', score: 86 },
        { id: 'hs-2', name: 'Веб-разработка и интерфейсы', score: 78 },
        { id: 'hs-3', name: 'Базы данных и SQL', score: 71 },
      ],
      softSkills: [
        {
          id: 'ss-1',
          name: 'Командная работа',
          score: 82,
          levelLabel: 'Высокий уровень',
          description: 'Уверенно распределяет задачи в проектной группе.',
        },
        {
          id: 'ss-2',
          name: 'Самоорганизация',
          score: 74,
          levelLabel: 'Уверенный уровень',
          description: 'Стабильно придерживается графика подготовки и дедлайнов.',
        },
      ],
    },
    recommendedSpecialties: [
      {
        id: 'spec-09-02-07',
        code: '09.02.07',
        title: 'Информационные системы и программирование',
        instituteName: 'Колледж (ФПТИ) СПО ГУАП',
        organizationName: 'ГУАП',
        level: 'SPO',
        passingGpa: 4.55,
      },
      {
        id: 'spec-10-02-05',
        code: '10.02.05',
        title: 'Обеспечение информационной безопасности автоматизированных систем',
        instituteName: 'Колледж (ФПТИ) СПО ГУАП',
        organizationName: 'ГУАП',
        level: 'SPO',
        passingGpa: 4.62,
      },
    ],
  },
  [MARIA_ID]: {
    result: {
      summary: 'Сильная склонность к анализу защищённости систем, сетевым протоколам и аудиту.',
      dominantTracks: ['Кибербезопасность', 'Сетевая инженерия'],
      calculatedAt: '2026-09-02T12:00:00.000Z',
    },
    skillProfile: {
      dominantTracks: ['Кибербезопасность', 'Сетевая инженерия'],
      hardSkills: [
        { id: 'm-hs-1', name: 'Анализ сетевого трафика', score: 92 },
        { id: 'm-hs-2', name: 'Основы криптографии', score: 85 },
      ],
      softSkills: [
        {
          id: 'm-ss-1',
          name: 'Внимание к деталям',
          score: 91,
          levelLabel: 'Высокий уровень',
          description: 'Точно выявляет несоответствия и риски в технических заданиях.',
        },
      ],
    },
    recommendedSpecialties: [
      {
        id: 'spec-10-02-05',
        code: '10.02.05',
        title: 'Обеспечение информационной безопасности автоматизированных систем',
        instituteName: 'Колледж (ФПТИ) СПО ГУАП',
        organizationName: 'ГУАП',
        level: 'SPO',
        passingGpa: 4.62,
      },
    ],
  },
};

function buildAlexeyReport(consents: readonly MockConsentRecord[]): Record<string, unknown> {
  const alexeyConsents = consents.filter((item) => item.subjectUserId === ALEXEY_ID);
  const pending = alexeyConsents.filter((item) => item.status === 'PENDING');
  return {
    generatedAt: '2026-09-18T10:00:00.000Z',
    student: {
      ...CHILD_ALEXEY.student,
      baseGrade: 'GRADE_9',
      streakDays: 6,
    },
    visibilityScope: CHILD_ALEXEY.visibilityScope,
    targetSpecialty: {
      id: 'spec-09-02-07',
      code: '09.02.07',
      title: 'Информационные системы и программирование',
      instituteName: 'Колледж (ФПТИ) СПО ГУАП',
      organizationName: 'ГУАП',
      level: 'SPO',
      campaignYear: 2025,
      baseGrade: 'GRADE_9',
      activePassingGpa: 4.55,
      activePassingConditions: {
        year: 2025,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        placesCount: 75,
      },
      budget: {
        year: 2025,
        studyForm: 'FULL_TIME',
        passingGpa: 4.55,
        placesCount: 75,
        available: true,
        tuitionPerYearRub: null,
      },
      paid: {
        year: 2025,
        studyForm: 'FULL_TIME',
        passingGpa: 3.95,
        placesCount: 40,
        available: true,
        tuitionPerYearRub: 145000,
      },
      allConditions: [
        {
          year: 2025,
          baseGrade: 'GRADE_9',
          fundingType: 'BUDGET',
          studyForm: 'FULL_TIME',
          passingGpa: 4.55,
          placesCount: 75,
          available: true,
          tuitionPerYearRub: null,
        },
        {
          year: 2025,
          baseGrade: 'GRADE_9',
          fundingType: 'PAID',
          studyForm: 'FULL_TIME',
          passingGpa: 3.95,
          placesCount: 40,
          available: true,
          tuitionPerYearRub: 145000,
        },
      ],
      admissionChance: {
        band: 'HIGH',
        delta: 0.13,
        readinessPercent: 100,
        comparedAgainst: 'BUDGET',
      },
    },
    activeApplication: null,
    roadmapSummary: {
      id: 'roadmap-alexey',
      currentGoalTitle: 'Поступление в Колледж ГУАП на 09.02.07',
      completionPercent: 60,
      totalSteps: 5,
      completedSteps: 2,
      activeStepTitle: 'Завершить онлайн-профпробу по разработке интерфейсов',
      steps: [
        {
          id: 'step-1',
          order: 1,
          title: 'Пройти профориентационную диагностику ГУАП',
          status: 'COMPLETED',
          completedAt: '2026-09-05T14:20:00.000Z',
        },
        {
          id: 'step-2',
          order: 2,
          title: 'Рассчитать шансы по среднему баллу аттестата',
          status: 'COMPLETED',
          completedAt: '2026-09-08T16:10:00.000Z',
        },
        {
          id: 'step-3',
          order: 3,
          title: 'Завершить онлайн-профпробу по разработке интерфейсов',
          status: 'ACTIVE',
          completedAt: null,
        },
      ],
    },
    trialsSummary: {
      totalCount: 2,
      completedCount: 1,
      inProgressCount: 1,
      onlineCount: 1,
      offlineCount: 1,
      certificatesCount: 1,
      items: [
        {
          id: 'trial-alexey-1',
          courseId: 'course-web-ui',
          title: 'Онлайн-профпроба: Разработка веб-интерфейсов',
          organizationName: 'Колледж ГУАП',
          format: 'ONLINE',
          status: 'IN_PROGRESS',
          progressPercent: 65,
          durationHours: 8,
          lessonsCount: 6,
        },
        {
          id: 'trial-alexey-2',
          courseId: 'course-telemetry-lab',
          title: 'Очная лаборатория: Телеметрия и бортовые сети БПЛА',
          organizationName: 'Колледж ГУАП',
          format: 'OFFLINE',
          status: 'COMPLETED',
          progressPercent: 100,
          durationHours: 6,
          lessonsCount: 4,
        },
      ],
    },
    diagnosticsSummary: {
      calculatedAt: '2026-09-05T14:20:00.000Z',
      summary:
        'Выраженный интерес к алгоритмам, разработке программных модулей и системному проектированию.',
      dominantTracks: ['Разработка ПО', 'Информационные системы', 'Системный анализ'],
      topHardSkills: [
        { id: 'hs-1', name: 'Алгоритмическое мышление', score: 86 },
        { id: 'hs-2', name: 'Веб-разработка и интерфейсы', score: 78 },
      ],
      topSoftSkills: [{ id: 'ss-1', name: 'Командная работа', score: 82 }],
      recommendedSpecialties: [
        {
          id: 'spec-09-02-07',
          code: '09.02.07',
          title: 'Информационные системы и программирование',
          instituteName: 'Колледж (ФПТИ) СПО ГУАП',
          organizationName: 'ГУАП',
          level: 'SPO',
          passingGpa: 4.55,
          budgetPlaces: 75,
          paidPlaces: 40,
        },
      ],
    },
    consentsSummary: {
      pendingCount: pending.length,
      signedCount: alexeyConsents.filter((item) => item.status === 'SIGNED').length,
      revokedCount: alexeyConsents.filter((item) => item.status === 'REVOKED').length,
      pendingTitles: pending.map((item) => item.friendlyTitle),
    },
    recommendations: [
      {
        id: 'rec-alexey-gpa',
        category: 'GPA',
        priority: 'MEDIUM',
        title: 'Удержать запас среднего балла аттестата для 09.02.07',
        description:
          'Текущий балл 4.68 превышает бюджетный ориентир 4.55 на +0.13. Стабильные итоговые оценки сохранят уверенную позицию в конкурсе аттестатов.',
        timeframe: 'До старта приёма',
        actionRoute: null,
      },
      {
        id: 'rec-alexey-consents',
        category: 'CONSENTS',
        priority: 'HIGH',
        title: 'Подтвердить ожидающее согласие родителя',
        description: 'Ожидает подписи согласие на участие в профпробах и передачу анкеты.',
        timeframe: 'Занимает 2 минуты',
        actionRoute: '/parent/consents',
      },
    ],
  };
}

function buildMariaReport(consents: readonly MockConsentRecord[]): Record<string, unknown> {
  const mariaConsents = consents.filter((item) => item.subjectUserId === MARIA_ID);
  const pending = mariaConsents.filter((item) => item.status === 'PENDING');
  return {
    generatedAt: '2026-09-18T10:00:00.000Z',
    student: {
      ...CHILD_MARIA.student,
      baseGrade: 'GRADE_9',
      streakDays: 11,
    },
    visibilityScope: CHILD_MARIA.visibilityScope,
    targetSpecialty: {
      id: 'spec-10-02-05',
      code: '10.02.05',
      title: 'Обеспечение информационной безопасности автоматизированных систем',
      instituteName: 'Колледж (ФПТИ) СПО ГУАП',
      organizationName: 'ГУАП',
      level: 'SPO',
      campaignYear: 2025,
      baseGrade: 'GRADE_9',
      activePassingGpa: 4.62,
      activePassingConditions: {
        year: 2025,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        placesCount: 50,
      },
      budget: {
        year: 2025,
        studyForm: 'FULL_TIME',
        passingGpa: 4.62,
        placesCount: 50,
        available: true,
        tuitionPerYearRub: null,
      },
      paid: {
        year: 2025,
        studyForm: 'FULL_TIME',
        passingGpa: 4.1,
        placesCount: 25,
        available: true,
        tuitionPerYearRub: 152000,
      },
      allConditions: [],
      admissionChance: {
        band: 'HIGH',
        delta: 0.23,
        readinessPercent: 100,
        comparedAgainst: 'BUDGET',
      },
    },
    activeApplication: null,
    roadmapSummary: {
      id: 'roadmap-maria',
      currentGoalTitle: 'Поступление в Колледж ГУАП на 10.02.05',
      completionPercent: 80,
      totalSteps: 3,
      completedSteps: 2,
      activeStepTitle: 'Подтвердить заявку на поступление в Колледж ГУАП',
      steps: [],
    },
    trialsSummary: {
      totalCount: 2,
      completedCount: 1,
      inProgressCount: 1,
      onlineCount: 1,
      offlineCount: 1,
      certificatesCount: 1,
      items: [],
    },
    diagnosticsSummary: null,
    consentsSummary: {
      pendingCount: pending.length,
      signedCount: mariaConsents.filter((item) => item.status === 'SIGNED').length,
      revokedCount: mariaConsents.filter((item) => item.status === 'REVOKED').length,
      pendingTitles: pending.map((item) => item.friendlyTitle),
    },
    recommendations: [
      {
        id: 'rec-maria-roadmap',
        category: 'ROADMAP',
        priority: 'MEDIUM',
        title: 'Сверить комплект документов к подаче оригинала аттестата',
        description: 'Заявка на 10.02.05 уже создана и находится на рассмотрении.',
        timeframe: 'До 20 июня',
        actionRoute: '/parent/progress',
      },
    ],
  };
}

function computeConsentsCounts(consents: readonly MockConsentRecord[]) {
  return {
    all: consents.length,
    pending: consents.filter((item) => item.status === 'PENDING').length,
    signed: consents.filter((item) => item.status === 'SIGNED').length,
    revoked: consents.filter((item) => item.status === 'REVOKED').length,
  };
}

function parseJsonBody(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function setupParentMockApi(page: Page) {
  let authenticated = false;
  let activeChildId: string | null = ALEXEY_ID;
  const linkedChildren: MockChildSummary[] = [structuredClone(CHILD_ALEXEY)];
  const apiCalls: ApiRecord[] = [];

  let consents: MockConsentRecord[] = [
    {
      id: 'consent-alexey-minor',
      documentId: 'doc-minor-data-v2',
      documentType: 'MINOR_DATA_CONSENT',
      subjectUserId: ALEXEY_ID,
      subjectName: 'Алексей Соколов',
      status: 'PENDING',
      friendlyTitle: 'Участие в профпробах и передача анкеты в приёмную комиссию',
      purpose:
        'Позволяет ребёнку участвовать в профориентационных профпробах Колледжа ГУАП и сохранять результаты в портфолио.',
      isRequired: true,
      documentVersion: '2.0',
      documentBody:
        'Настоящим подтверждаю согласие на участие ребёнка в онлайн- и очных профориентационных пробах, сохранение выполненных заданий, сертификатов и передачу анкеты абитуриента в приёмную комиссию при подаче заявки.',
      signedAt: null,
      revokedAt: null,
      withdrawalReason: null,
      updatedAt: '2026-09-16T09:00:00.000Z',
    },
    {
      id: 'consent-alexey-privacy',
      documentId: 'doc-privacy-v1',
      documentType: 'PRIVACY_POLICY',
      subjectUserId: ALEXEY_ID,
      subjectName: 'Алексей Соколов',
      status: 'SIGNED',
      friendlyTitle: 'Правила обработки данных профиля абитуриента',
      purpose:
        'Определяет порядок хранения анкеты школьника, среднего балла аттестата и этапов маршрута поступления.',
      isRequired: true,
      documentVersion: '1.2',
      documentBody:
        'Данные профиля используются исключительно для сопровождения профориентации, расчёта готовности к поступлению и отображения прогресса в кабинете родителя и школьника.',
      signedAt: '2026-09-01T10:15:00.000Z',
      revokedAt: null,
      withdrawalReason: null,
      updatedAt: '2026-09-01T10:15:00.000Z',
    },
    {
      id: 'consent-maria-ai',
      documentId: 'doc-ai-notice-v1',
      documentType: 'AI_PROCESSING_NOTICE',
      subjectUserId: MARIA_ID,
      subjectName: 'Мария Соколова',
      status: 'REVOKED',
      friendlyTitle: 'Персональные рекомендации по специальностям',
      purpose:
        'Позволяет подбирать подходящие направления СПО и ВО на основе интересов и результатов диагностики.',
      isRequired: false,
      documentVersion: '1.0',
      documentBody:
        'Дополнительное согласие на автоматический подбор рекомендованных специальностей и образовательных маршрутов по результатам профориентационной диагностики.',
      signedAt: '2026-09-02T11:00:00.000Z',
      revokedAt: '2026-09-12T15:30:00.000Z',
      withdrawalReason: 'Временно отключено до завершения выбора основного направления',
      updatedAt: '2026-09-12T15:30:00.000Z',
    },
  ];

  let notifications: MockNotificationRecord[] = [
    {
      id: 'notif-1',
      category: 'PARENT_CONSENT',
      status: 'UNREAD',
      title: 'Ожидает подписи согласие родителя',
      body: 'Подтвердите разрешение на участие Алексея в профпробах Колледжа ГУАП.',
      createdAt: '2026-09-17T10:30:00.000Z',
      readAt: null,
    },
    {
      id: 'notif-2',
      category: 'LEARNING',
      status: 'UNREAD',
      title: 'Профпроба выполнена на 65%',
      body: 'Алексей прошёл практический модуль по веб-интерфейсам.',
      createdAt: '2026-09-16T15:00:00.000Z',
      readAt: null,
    },
    {
      id: 'notif-3',
      category: 'SYSTEM',
      status: 'READ',
      title: 'Профиль родителя подключён',
      body: 'Добро пожаловать в кабинет сопровождения абитуриента ГУАП.',
      createdAt: '2026-09-01T09:00:00.000Z',
      readAt: '2026-09-01T09:10:00.000Z',
    },
  ];

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = url.pathname.slice('/api/v1'.length);
    const headers = {
      'Access-Control-Allow-Origin': request.headers().origin ?? 'http://localhost:3001',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-correlation-id,idempotency-key,x-expected-user-id',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    };

    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }

    apiCalls.push({ method, path });
    const body = parseJsonBody(request.postData());

    const fulfillOk = async (data: unknown, status = 200) => {
      await route.fulfill({ status, headers, json: { success: true, data } });
    };

    const fulfillError = async (status: number, code: string, message: string) => {
      await route.fulfill({
        status,
        headers,
        json: { success: false, error: { code, message } },
      });
    };

    if (method === 'POST' && path === '/auth/login') {
      authenticated = true;
      await fulfillOk({
        accessToken: 'parent-e2e-token',
        expiresIn: 900,
        user: { id: 'parent-user-1', role: 'PARENT' },
      });
      return;
    }

    if (method === 'POST' && path === '/auth/logout') {
      authenticated = false;
      await fulfillOk({ success: true });
      return;
    }

    if (!authenticated) {
      await fulfillError(401, 'UNAUTHORIZED', 'Authentication required');
      return;
    }

    if (method === 'GET' && path === '/me') {
      await fulfillOk({
        id: 'parent-user-1',
        email: PARENT_EMAIL,
        fullName: PARENT_NAME,
        role: 'PARENT',
        status: 'ACTIVE',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        parentProfile: { activeChildId },
        orgMemberships: [],
      });
      return;
    }

    if (method === 'GET' && path === '/parent/children') {
      await fulfillOk(linkedChildren);
      return;
    }

    if (method === 'POST' && path === '/parent/children/link') {
      const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
      if (code !== ACCESS_CODE) {
        await fulfillError(404, 'NOT_FOUND', 'Код доступа не найден');
        return;
      }
      if (!linkedChildren.some((child) => child.studentId === MARIA_ID)) {
        linkedChildren.push(structuredClone(CHILD_MARIA));
      }
      activeChildId = MARIA_ID;
      await fulfillOk(CHILD_MARIA);
      return;
    }

    if (path === '/parent/active-child') {
      if (method === 'PATCH' && typeof body.studentId === 'string') {
        activeChildId = body.studentId;
      }
      await fulfillOk({ activeChildId });
      return;
    }

    const overviewMatch = /^\/parent\/children\/([^/]+)\/overview$/.exec(path);
    if (method === 'GET' && overviewMatch) {
      const studentId = decodeURIComponent(overviewMatch[1] ?? '');
      const overview = CHILD_OVERVIEWS[studentId];
      if (!overview) {
        await fulfillError(404, 'NOT_FOUND', 'Ученик не найден');
        return;
      }
      await fulfillOk(overview);
      return;
    }

    const diagnosticMatch = /^\/parent\/children\/([^/]+)\/diagnostic-report$/.exec(path);
    if (method === 'GET' && diagnosticMatch) {
      const studentId = decodeURIComponent(diagnosticMatch[1] ?? '');
      const diagnostic = CHILD_DIAGNOSTIC_REPORTS[studentId];
      if (!diagnostic) {
        await fulfillError(404, 'NOT_FOUND', 'Отчёт диагностики не найден');
        return;
      }
      await fulfillOk(diagnostic);
      return;
    }

    const reportMatch = /^\/parent\/children\/([^/]+)\/report$/.exec(path);
    if (method === 'GET' && reportMatch) {
      const studentId = decodeURIComponent(reportMatch[1] ?? '');
      const report =
        studentId === MARIA_ID ? buildMariaReport(consents) : buildAlexeyReport(consents);
      await fulfillOk(report);
      return;
    }

    if (method === 'GET' && path === '/parent/consents') {
      await fulfillOk({
        consents,
        counts: computeConsentsCounts(consents),
      });
      return;
    }

    const signMatch = /^\/parent\/consents\/([^/]+)\/sign$/.exec(path);
    if (method === 'POST' && signMatch) {
      const consentId = decodeURIComponent(signMatch[1] ?? '');
      const target = consents.find((item) => item.id === consentId);
      if (!target) {
        await fulfillError(404, 'NOT_FOUND', 'Согласие не найдено');
        return;
      }
      const nowIso = '2026-09-19T10:00:00.000Z';
      const updated: MockConsentRecord = {
        ...target,
        status: 'SIGNED',
        signedAt: nowIso,
        revokedAt: null,
        withdrawalReason: null,
        updatedAt: nowIso,
      };
      consents = consents.map((item) => (item.id === consentId ? updated : item));
      await fulfillOk({ consent: updated });
      return;
    }

    const withdrawMatch = /^\/parent\/consents\/([^/]+)\/withdraw$/.exec(path);
    if (method === 'POST' && withdrawMatch) {
      const consentId = decodeURIComponent(withdrawMatch[1] ?? '');
      const target = consents.find((item) => item.id === consentId);
      if (!target) {
        await fulfillError(404, 'NOT_FOUND', 'Согласие не найдено');
        return;
      }
      const nowIso = '2026-09-20T12:00:00.000Z';
      const reason =
        typeof body.reason === 'string' && body.reason.trim().length > 0
          ? body.reason.trim()
          : 'Отозвано родителем в веб-кабинете';
      const updated: MockConsentRecord = {
        ...target,
        status: 'REVOKED',
        revokedAt: nowIso,
        withdrawalReason: reason,
        updatedAt: nowIso,
      };
      consents = consents.map((item) => (item.id === consentId ? updated : item));
      await fulfillOk({ consent: updated });
      return;
    }

    if (method === 'GET' && path === '/notifications') {
      const unreadCount = notifications.filter((item) => item.status !== 'READ').length;
      await fulfillOk({
        items: notifications,
        unreadCount,
        pagination: {
          page: 1,
          limit: 20,
          total: notifications.length,
          totalPages: 1,
        },
      });
      return;
    }

    if (method === 'POST' && path === '/notifications/read-all') {
      const nowIso = '2026-09-20T13:00:00.000Z';
      let updatedCount = 0;
      notifications = notifications.map((item) => {
        if (item.status !== 'READ') {
          updatedCount += 1;
          return { ...item, status: 'READ', readAt: nowIso };
        }
        return item;
      });
      await fulfillOk({ updatedCount });
      return;
    }

    const readOneMatch = /^\/notifications\/([^/]+)\/read$/.exec(path);
    if (method === 'PATCH' && readOneMatch) {
      const notifId = decodeURIComponent(readOneMatch[1] ?? '');
      const nowIso = '2026-09-20T13:00:00.000Z';
      notifications = notifications.map((item) =>
        item.id === notifId ? { ...item, status: 'READ', readAt: nowIso } : item,
      );
      const updated = notifications.find((item) => item.id === notifId);
      if (!updated) {
        await fulfillError(404, 'NOT_FOUND', 'Уведомление не найдено');
        return;
      }
      await fulfillOk(updated);
      return;
    }

    await fulfillError(404, 'NOT_FOUND', `Unhandled mock route: ${method} ${path}`);
  });

  return { apiCalls };
}

test('полный сценарий кабинета родителя от входа до выхода без ошибок консоли', async ({
  page,
}) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', (error) => {
    pageErrors.push(error);
  });

  await page.addInitScript(() => {
    const win = window as Window & { __parentReportPrintCalls?: number };
    win.__parentReportPrintCalls = 0;
    window.print = () => {
      win.__parentReportPrintCalls = (win.__parentReportPrintCalls ?? 0) + 1;
    };
  });

  const { apiCalls } = await setupParentMockApi(page);
  const mainNav = page.getByRole('navigation', { name: 'Основная навигация' });
  const toasts = page.getByRole('list', { name: 'Уведомления' });
  const summary = page.getByRole('region', { name: 'Сводка по ребёнку' });

  await test.step('1. Вход под ролью PARENT через /login -> кабинет /parent', async () => {
    await page.goto('/login');
    await page.getByLabel('Электронная почта').fill(PARENT_EMAIL);
    await page.getByLabel('Пароль', { exact: true }).fill('GuapDemo2026!');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();

    await expect(page).toHaveURL(/\/parent$/);
    await expect(
      page.getByRole('heading', { name: 'Кабинет родителя', exact: true }),
    ).toBeVisible();
    await expect(
      summary.getByRole('heading', { name: 'Алексей Соколов', exact: true }),
    ).toBeVisible();
    await expect(
      summary.getByText('09.02.07 · Информационные системы и программирование'),
    ).toBeVisible();
    await expect(summary.getByText('4.68', { exact: true })).toBeVisible();
  });

  await test.step('2. Привязка второго ребёнка по коду GUAP26 через LinkChildModal', async () => {
    const switcher = page.getByRole('region', { name: 'Выбор ребёнка' });
    await switcher.getByRole('button', { name: 'Добавить ребёнка' }).click();

    const modal = page.getByRole('dialog', { name: 'Добавить профиль ребёнка' });
    await expect(modal).toBeVisible();
    await modal.getByLabel('Код доступа из профиля ученика').fill(ACCESS_CODE);
    await modal.getByRole('button', { name: 'Добавить профиль' }).click();

    await expect(modal).toBeHidden();
    await expect(toasts.getByText('Профиль добавлен: Мария Соколова')).toBeVisible();
    await expect(switcher.getByRole('button', { name: /Мария Соколова/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(
      summary.getByRole('heading', { name: 'Мария Соколова', exact: true }),
    ).toBeVisible();
    await expect(summary.getByText('4.85', { exact: true })).toBeVisible();
    expect(apiCalls).toContainEqual({ method: 'POST', path: '/parent/children/link' });
  });

  await test.step('3. Переключение между детьми в ChildSwitcherBar обновляет GPA, цель и маршрут', async () => {
    const switcher = page.getByRole('region', { name: 'Выбор ребёнка' });
    const alexeyBtn = switcher.getByRole('button', { name: /Алексей Соколов/ });
    const mariaBtn = switcher.getByRole('button', { name: /Мария Соколова/ });

    await alexeyBtn.click();
    await expect(alexeyBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(mariaBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(
      summary.getByRole('heading', { name: 'Алексей Соколов', exact: true }),
    ).toBeVisible();
    await expect(summary.getByText('4.68', { exact: true })).toBeVisible();
    await expect(
      summary.getByText('09.02.07 · Информационные системы и программирование'),
    ).toBeVisible();
    await expect(summary.getByText('Выполнено 2 из 5 этапов')).toBeVisible();

    await mariaBtn.click();
    await expect(mariaBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(alexeyBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(
      summary.getByRole('heading', { name: 'Мария Соколова', exact: true }),
    ).toBeVisible();
    await expect(summary.getByText('4.85', { exact: true })).toBeVisible();
    await expect(
      summary.getByText(
        '10.02.05 · Обеспечение информационной безопасности автоматизированных систем',
      ),
    ).toBeVisible();
    await expect(summary.getByText('Выполнено 2 из 3 этапов')).toBeVisible();

    await alexeyBtn.click();
    await expect(alexeyBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(
      summary.getByRole('heading', { name: 'Алексей Соколов', exact: true }),
    ).toBeVisible();
  });

  await test.step('4. Раздел /parent/progress: все 3 вкладки (Маршрут, Диагностика, Профпробы)', async () => {
    await mainNav.getByRole('link', { name: 'Прогресс', exact: true }).click();
    await expect(page).toHaveURL(/\/parent\/progress/);
    await expect(
      page.getByRole('heading', { name: 'Прогресс ребёнка', exact: true }),
    ).toBeVisible();

    const roadmapTab = page.getByRole('tab', { name: 'Маршрут', exact: true });
    const diagnosticsTab = page.getByRole('tab', { name: 'Диагностика', exact: true });
    const trialsTab = page.getByRole('tab', { name: 'Профпробы', exact: true });

    await expect(roadmapTab).toHaveAttribute('aria-selected', 'true');
    await expect(
      page.getByRole('heading', { name: 'Поступление в Колледж ГУАП на 09.02.07' }),
    ).toBeVisible();
    await expect(page.getByText('Выполнено 2 из 5 этапов')).toBeVisible();
    await expect(page.getByText('Набрано 200 XP')).toBeVisible();

    await diagnosticsTab.click();
    await expect(diagnosticsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/\/parent\/progress\?tab=diagnostics$/);
    await expect(page.getByRole('heading', { name: 'Итоги диагностики' })).toBeVisible();
    await expect(page.getByText('Алгоритмическое мышление')).toBeVisible();
    await expect(page.getByText('86%')).toBeVisible();
    await expect(page.getByText('Командная работа')).toBeVisible();
    await expect(page.getByText('Разработка ПО')).toBeVisible();

    await trialsTab.click();
    await expect(trialsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/\/parent\/progress\?tab=trials$/);
    await expect(
      page.getByRole('heading', { name: 'Онлайн-профпроба: Разработка веб-интерфейсов' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Очная лаборатория: Телеметрия и бортовые сети БПЛА' }),
    ).toBeVisible();
    await expect(page.getByText('Онлайн', { exact: true })).toBeVisible();
    await expect(page.getByText('Офлайн', { exact: true })).toBeVisible();
    await expect(page.getByText('65%')).toBeVisible();
    await expect(page.getByText('100%')).toBeVisible();
  });

  await test.step('5. Сводный отчёт /parent/reports: квоты, готовность GPA, рекомендации и печать', async () => {
    await mainNav.getByRole('link', { name: 'Главная', exact: true }).click();
    await expect(page).toHaveURL(/\/parent$/);
    await page.getByRole('link', { name: 'Сводный отчёт', exact: true }).click();

    await expect(page).toHaveURL(/\/parent\/reports$/);
    await expect(page.getByRole('heading', { name: 'Сводный отчёт', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Бюджет', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Платное', exact: true })).toBeVisible();
    await expect(page.getByText('4.55', { exact: true })).toBeVisible();
    await expect(page.getByText('3.95', { exact: true })).toBeVisible();
    await expect(page.getByText(/145\s?000 ₽ \/ год/)).toBeVisible();
    await expect(page.getByText('Высокие шансы')).toBeVisible();
    await expect(page.getByText(/Готовность 100%/)).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'План поддержки для родителя', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Удержать запас среднего балла аттестата для 09.02.07' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Распечатать отчёт' }).click();
    const printCalls = await page.evaluate(
      () =>
        (window as Window & { __parentReportPrintCalls?: number }).__parentReportPrintCalls ?? 0,
    );
    expect(printCalls).toBe(1);
  });

  await test.step('6. Согласия /parent/consents: фильтры, подписание, отзыв и отсутствие юр. ссылок', async () => {
    await mainNav.getByRole('link', { name: 'Согласия', exact: true }).click();
    await expect(page).toHaveURL(/\/parent\/consents$/);
    await expect(
      page.getByRole('heading', { name: 'Согласия родителей', exact: true }),
    ).toBeVisible();

    const assertNoForbiddenLegalText = async () => {
      const bodyText = await page.evaluate(() => document.body.textContent ?? '');
      expect(bodyText).not.toMatch(FORBIDDEN_LEGAL_RE);
    };

    await expect(page.getByRole('tab', { name: /Все\s*\(3\)/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('tab', { name: /Ожидают\s*\(1\)/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Подписаны\s*\(1\)/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Отозваны\s*\(1\)/ })).toBeVisible();
    await assertNoForbiddenLegalText();

    await page.getByRole('tab', { name: /Ожидают\s*\(1\)/ }).click();
    await expect(
      page.getByRole('heading', {
        name: 'Участие в профпробах и передача анкеты в приёмную комиссию',
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Персональные рекомендации по специальностям' }),
    ).toHaveCount(0);

    await page.getByRole('tab', { name: /Все\s*\(3\)/ }).click();

    const pendingCard = page
      .getByRole('listitem')
      .filter({ hasText: 'Участие в профпробах и передача анкеты в приёмную комиссию' });
    await pendingCard.getByRole('button', { name: 'Подписать', exact: true }).click();

    const signModal = page.getByRole('dialog', {
      name: 'Участие в профпробах и передача анкеты в приёмную комиссию',
    });
    await expect(signModal).toBeVisible();
    await assertNoForbiddenLegalText();

    const signSubmit = signModal.getByRole('button', { name: 'Подписать согласие' });
    await expect(signSubmit).toBeDisabled();
    await signModal
      .getByRole('checkbox', {
        name: 'Я ознакомился(ась) с условиями и подтверждаю согласие законного представителя',
      })
      .check();
    await expect(signSubmit).toBeEnabled();
    await signSubmit.click();

    await expect(signModal).toBeHidden();
    await expect(toasts.getByText('Согласие подписано')).toBeVisible();
    await expect(pendingCard.getByText('Подписано', { exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Ожидают\s*\(0\)/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Подписаны\s*\(2\)/ })).toBeVisible();
    expect(apiCalls).toContainEqual({
      method: 'POST',
      path: '/parent/consents/consent-alexey-minor/sign',
    });

    const signedCard = page
      .getByRole('listitem')
      .filter({ hasText: 'Правила обработки данных профиля абитуриента' });
    await signedCard.getByRole('button', { name: 'Отозвать', exact: true }).click();

    const withdrawModal = page.getByRole('dialog', { name: 'Отозвать согласие?' });
    await expect(withdrawModal).toBeVisible();
    await expect(
      withdrawModal.getByText('Что изменится после отзыва подтверждения политики данных'),
    ).toBeVisible();
    await assertNoForbiddenLegalText();

    await withdrawModal
      .getByLabel('Причина отзыва (необязательно)')
      .fill('Временно приостанавливаем участие');
    await withdrawModal.getByRole('button', { name: 'Отозвать согласие' }).click();

    await expect(withdrawModal).toBeHidden();
    await expect(toasts.getByText('Согласие отозвано')).toBeVisible();
    await expect(signedCard.getByText('Отозвано', { exact: true })).toBeVisible();
    await expect(signedCard.getByText('Причина: Временно приостанавливаем участие')).toBeVisible();
    await expect(page.getByRole('tab', { name: /Подписаны\s*\(1\)/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Отозваны\s*\(2\)/ })).toBeVisible();
    expect(apiCalls).toContainEqual({
      method: 'POST',
      path: '/parent/consents/consent-alexey-privacy/withdraw',
    });

    await assertNoForbiddenLegalText();
  });

  await test.step('7. Уведомления /parent/notifications: бейдж > 0 -> Прочитать все -> сброс до 0', async () => {
    const unreadBell = page.getByRole('link', { name: 'Уведомления, непрочитанных: 2' });
    await expect(unreadBell).toBeVisible();
    await expect(unreadBell.locator('.session-bell-badge')).toHaveText('2');
    await unreadBell.click();

    await expect(page).toHaveURL(/\/parent\/notifications$/);
    await expect(page.getByRole('heading', { name: 'Уведомления', exact: true })).toBeVisible();
    await expect(page.getByText('Непрочитанных: 2')).toBeVisible();

    const readAllBtn = page.getByRole('button', { name: 'Прочитать все' });
    await expect(readAllBtn).toBeEnabled();
    await readAllBtn.click();

    await expect(toasts.getByText('Все уведомления прочитаны')).toBeVisible();
    await expect(page.getByText('Все прочитано')).toBeVisible();
    await expect(readAllBtn).toBeDisabled();
    const cleanBell = page.getByRole('link', { name: 'Уведомления', exact: true });
    await expect(cleanBell).toBeVisible();
    await expect(cleanBell.locator('.session-bell-badge')).toHaveCount(0);
    expect(apiCalls).toContainEqual({ method: 'POST', path: '/notifications/read-all' });
  });

  await test.step('8. Раздел «Сервисы» открывает /parent/more с профилем и меню родителя', async () => {
    await mainNav.getByRole('link', { name: 'Сервисы', exact: true }).click();
    await expect(page).toHaveURL(/\/parent\/more$/);
    expect(new URL(page.url()).pathname).not.toBe('/parent/notifications');

    const mainContent = page.getByRole('main');
    await expect(mainContent.getByRole('heading', { name: 'Сервисы', exact: true })).toBeVisible();
    await expect(mainContent.getByText(PARENT_NAME, { exact: true })).toBeVisible();
    await expect(mainContent.getByText(PARENT_EMAIL, { exact: true })).toBeVisible();
    await expect(mainContent.getByText('Подключено профилей: 2')).toBeVisible();
    await expect(mainContent.getByRole('link', { name: /Настройки/ })).toHaveAttribute(
      'href',
      '/parent/settings',
    );
    await expect(mainContent.getByRole('button', { name: 'Выйти из аккаунта' })).toBeVisible();
  });

  await test.step('9. Выход из аккаунта через модальное подтверждение -> редирект на /login', async () => {
    await page.getByRole('button', { name: 'Выйти из аккаунта' }).click();
    const logoutModal = page.getByRole('dialog', { name: 'Выход из аккаунта' });
    await expect(logoutModal).toBeVisible();
    await logoutModal.getByRole('button', { name: 'Выйти из аккаунта' }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Вход', exact: true })).toBeVisible();
    expect(apiCalls).toContainEqual({ method: 'POST', path: '/auth/logout' });

    await page.goto('/parent');
    await expect(page).toHaveURL(/\/login$/);
  });

  expect(pageErrors).toEqual([]);
});
