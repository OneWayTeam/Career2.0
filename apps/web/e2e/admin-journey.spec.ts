import { expect, test, type Page } from '@playwright/test';

const ADMIN_ID = 'admin-user-1';
const ADMIN_EMAIL = 'admin@guap-demo.ru';
const ADMIN_NAME = 'Сергей Волков';
const DEMO_DIAGNOSTIC_ID = '11111111-1111-4111-8111-111111111111';

const FORBIDDEN_LEGAL_RE = new RegExp(
  `${'152'}-?\\s*${'фз'}|${'фз'}-?\\s*${'152'}|федеральн[\\p{L}\\w]*\\s+закон|ст\\.\\s*9`,
  'iu',
);

const SECRET_LEAK_RE = new RegExp(
  `${'sk'}-[A-Za-z0-9_-]{4,}|${'Bearer'}\\s+[A-Za-z0-9._-]+|${'AIza'}[A-Za-z0-9_-]{4,}`,
  'i',
);

const SYNTHETIC_UPSTREAM_ERROR = [
  'Код ответа 429 от внешнего провайдера:',
  `${'Bearer'} tok_e2e_synthetic_991122`,
  `${'sk'}-proj-syntheticDemoKey12345`,
  `${'AIza'}SySyntheticDemoKey67890`,
].join(' ');

interface ApiRecord {
  method: string;
  path: string;
}

interface MockOrganization {
  id: string;
  shortName: string;
  fullName: string;
  inn: string;
  ogrn: string | null;
  city: string;
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  verifiedAt: string | null;
  rejectionReason: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  membersCount: number;
  specialtiesCount: number;
  coursesCount: number;
  programsCount: number;
  createdAt: string;
  updatedAt: string;
}

interface MockUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: 'STUDENT' | 'PARENT' | 'ORG_MEMBER' | 'PLATFORM_ADMIN';
  status: string;
  isBlocked: boolean;
  organizationName: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

interface MockDiagnosticSkill {
  id: string;
  code: string;
  name: string;
  kind: 'HARD' | 'SOFT';
  category: string;
}

interface MockDiagnosticOption {
  id: string;
  orderIndex: number;
  label: string;
  description: string | null;
  weights: Array<{
    skillId: string;
    weight: number;
    skillCode: string | null;
    skillName?: string | null;
  }>;
}

interface MockDiagnosticQuestion {
  id: string;
  code: string;
  diagnosticId: string;
  orderIndex: number;
  category: 'CORE' | 'CROSS' | 'SPECIALTY_DEEP' | 'SOFT_SKILL';
  phase: 'CORE' | 'CLARIFYING';
  type: 'SINGLE' | 'MULTI' | 'SCALE' | 'CASE' | 'SCENARIO';
  prompt: string;
  track: string;
  caseContext: string | null;
  scaleMin: number | null;
  scaleMax: number | null;
  scaleMinLabel: string | null;
  scaleMaxLabel: string | null;
  primarySkillId: string | null;
  primarySkill: {
    id: string;
    code: string;
    name: string;
    category: string;
  } | null;
  isPublished: boolean;
  isActive: boolean;
  options: MockDiagnosticOption[];
  createdAt: string;
  updatedAt: string;
}

interface MockLegalDocument {
  id: string;
  type: 'PRIVACY_POLICY' | 'TERMS_OF_USE' | 'MINOR_DATA_CONSENT' | 'AI_PROCESSING_NOTICE';
  version: string;
  title: string;
  friendlyTypeLabel: string;
  contentMarkdown: string;
  isCurrent: boolean;
  effectiveFrom: string;
  publishedAt: string;
  signaturesCount: number;
  createdAt: string;
  updatedAt: string;
}

interface MockAuditLog {
  id: string;
  createdAt: string;
  action: string;
  actionLabel: string;
  category: 'AUTH' | 'ORGANIZATIONS' | 'CONTENT' | 'DOCUMENTS' | 'ADMIN';
  categoryLabel: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  actorUserId: string | null;
  actorName: string;
  actorEmail: string | null;
  actorRole: string | null;
  ipAddress: string | null;
  targetType: string | null;
  targetId: string | null;
  details: Record<string, unknown>;
}

const LEGAL_TYPE_LABELS: Record<MockLegalDocument['type'], string> = {
  PRIVACY_POLICY: 'Политика обработки данных',
  TERMS_OF_USE: 'Условия использования платформы',
  MINOR_DATA_CONSENT: 'Согласие родителя на участие школьника',
  AI_PROCESSING_NOTICE: 'Уведомление об использовании ИИ-помощника',
};

const DIAGNOSTIC_SKILLS: readonly MockDiagnosticSkill[] = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    code: 'PROG',
    name: 'Программирование и разработка ПО',
    kind: 'HARD',
    category: 'ИТ и разработка',
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    code: 'AERO_NAV',
    name: 'Аэрокосмические системы и навигация',
    kind: 'HARD',
    category: 'Аэрокосмическая инженерия',
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    code: 'CYBERSEC',
    name: 'Информационная безопасность',
    kind: 'HARD',
    category: 'Кибербезопасность',
  },
];

function parseJsonBody(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function setupAdminMockApi(page: Page) {
  let authenticated = false;
  let questionSeq = 4;
  let legalDocSeq = 10;
  const apiCalls: ApiRecord[] = [];

  let organizations: MockOrganization[] = [
    {
      id: 'org-guap-college',
      shortName: 'Колледж ГУАП',
      fullName: 'Факультет среднего профессионального образования — Колледж ГУАП',
      inn: '7812003110',
      ogrn: '1027810232680',
      city: 'Санкт-Петербург',
      verificationStatus: 'APPROVED',
      verifiedAt: '2026-09-12T10:15:00.000Z',
      rejectionReason: null,
      contactName: 'Марина Волкова',
      contactEmail: 'college@guap.ru',
      contactPhone: '+7 (812) 494-70-15',
      membersCount: 14,
      specialtiesCount: 9,
      coursesCount: 6,
      programsCount: 15,
      createdAt: '2026-09-01T09:00:00.000Z',
      updatedAt: '2026-11-20T12:00:00.000Z',
    },
    {
      id: 'org-nevsky-it',
      shortName: 'ИТ-Колледж Невского района',
      fullName: 'СПб ГБПОУ «Колледж информационных технологий Невского района»',
      inn: '7811456789',
      ogrn: '1157847012345',
      city: 'Санкт-Петербург',
      verificationStatus: 'PENDING',
      verifiedAt: null,
      rejectionReason: null,
      contactName: 'Алексей Морозов',
      contactEmail: 'admissions@nevsky-it.edu.ru',
      contactPhone: '+7 (812) 560-44-12',
      membersCount: 4,
      specialtiesCount: 3,
      coursesCount: 2,
      programsCount: 5,
      createdAt: '2026-12-02T14:20:00.000Z',
      updatedAt: '2026-12-02T14:20:00.000Z',
    },
    {
      id: 'org-pribor',
      shortName: 'Техникум приборостроения',
      fullName: 'ГАПОУ «Техникум приборостроения и бортовой автоматики»',
      inn: '7805987654',
      ogrn: '1037811044321',
      city: 'Санкт-Петербург',
      verificationStatus: 'PENDING',
      verifiedAt: null,
      rejectionReason: null,
      contactName: 'Елена Соколова',
      contactEmail: 'office@pribor-spo.ru',
      contactPhone: '+7 (812) 784-11-90',
      membersCount: 3,
      specialtiesCount: 2,
      coursesCount: 1,
      programsCount: 3,
      createdAt: '2026-12-05T11:10:00.000Z',
      updatedAt: '2026-12-05T11:10:00.000Z',
    },
    {
      id: 'org-orbita',
      shortName: 'Учебный центр «Орбита»',
      fullName: 'АНО ДПО «Инженерный учебный центр Орбита»',
      inn: '7840112233',
      ogrn: '1197847088912',
      city: 'Гатчина',
      verificationStatus: 'REJECTED',
      verifiedAt: null,
      rejectionReason: 'Не приложена скан-копия лицензии на образовательную деятельность',
      contactName: 'Игорь Фёдоров',
      contactEmail: 'info@orbita-center.ru',
      contactPhone: '+7 (813) 719-33-05',
      membersCount: 1,
      specialtiesCount: 0,
      coursesCount: 0,
      programsCount: 0,
      createdAt: '2026-11-24T15:45:00.000Z',
      updatedAt: '2026-11-26T09:15:00.000Z',
    },
  ];

  const users: MockUser[] = [
    {
      id: ADMIN_ID,
      fullName: ADMIN_NAME,
      email: ADMIN_EMAIL,
      phone: '+7 (812) 494-70-02',
      role: 'PLATFORM_ADMIN',
      status: 'ACTIVE',
      isBlocked: false,
      organizationName: null,
      lastLoginAt: '2026-12-07T07:55:00.000Z',
      createdAt: '2026-08-20T10:15:00.000Z',
    },
    {
      id: 'admin-user-2',
      fullName: 'Ирина Морозова',
      email: 'irina.admin@guap-demo.ru',
      phone: '+7 (812) 494-70-09',
      role: 'PLATFORM_ADMIN',
      status: 'ACTIVE',
      isBlocked: false,
      organizationName: null,
      lastLoginAt: '2026-12-06T19:10:00.000Z',
      createdAt: '2026-08-22T09:30:00.000Z',
    },
    {
      id: 'student-1',
      fullName: 'Алина Соколова',
      email: 'alina.sokolova@school9.ru',
      phone: '+7 (921) 412-18-04',
      role: 'STUDENT',
      status: 'ACTIVE',
      isBlocked: false,
      organizationName: null,
      lastLoginAt: '2026-12-06T19:12:00.000Z',
      createdAt: '2026-09-10T11:30:00.000Z',
    },
    {
      id: 'student-2',
      fullName: 'Максим Орлов',
      email: 'm.orlov@lyceum239.ru',
      phone: '+7 (911) 834-55-20',
      role: 'STUDENT',
      status: 'ACTIVE',
      isBlocked: false,
      organizationName: null,
      lastLoginAt: '2026-12-05T16:40:00.000Z',
      createdAt: '2026-09-18T14:05:00.000Z',
    },
    {
      id: 'parent-1',
      fullName: 'Елена Соколова',
      email: 'elena.sokolova@mail-demo.ru',
      phone: '+7 (921) 412-18-01',
      role: 'PARENT',
      status: 'ACTIVE',
      isBlocked: false,
      organizationName: null,
      lastLoginAt: '2026-12-06T18:05:00.000Z',
      createdAt: '2026-09-10T11:45:00.000Z',
    },
    {
      id: 'org-member-1',
      fullName: 'Марина Волкова',
      email: 'college@guap.ru',
      phone: '+7 (812) 494-70-15',
      role: 'ORG_MEMBER',
      status: 'ACTIVE',
      isBlocked: false,
      organizationName: 'Колледж ГУАП',
      lastLoginAt: '2026-12-07T06:50:00.000Z',
      createdAt: '2026-09-01T09:10:00.000Z',
    },
  ];

  let diagnosticQuestions: MockDiagnosticQuestion[] = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      code: 'Q-001',
      diagnosticId: DEMO_DIAGNOSTIC_ID,
      orderIndex: 1,
      category: 'CORE',
      phase: 'CORE',
      type: 'SINGLE',
      prompt: 'Какая роль при создании цифрового сервиса с нуля вызывает наибольший интерес?',
      track: 'ИТ и разработка',
      caseContext: null,
      scaleMin: null,
      scaleMax: null,
      scaleMinLabel: null,
      scaleMaxLabel: null,
      primarySkillId: DIAGNOSTIC_SKILLS[0]!.id,
      primarySkill: {
        id: DIAGNOSTIC_SKILLS[0]!.id,
        code: DIAGNOSTIC_SKILLS[0]!.code,
        name: DIAGNOSTIC_SKILLS[0]!.name,
        category: DIAGNOSTIC_SKILLS[0]!.category,
      },
      isPublished: true,
      isActive: true,
      options: [
        {
          id: '44444444-4444-4444-8444-444444444101',
          orderIndex: 0,
          label: 'Проектировать архитектуру и писать серверный код',
          description: null,
          weights: [{ skillId: DIAGNOSTIC_SKILLS[0]!.id, weight: 10, skillCode: 'PROG' }],
        },
        {
          id: '44444444-4444-4444-8444-444444444102',
          orderIndex: 1,
          label: 'Проверять защищённость и анализировать трафик',
          description: null,
          weights: [{ skillId: DIAGNOSTIC_SKILLS[2]!.id, weight: 8, skillCode: 'CYBERSEC' }],
        },
      ],
      createdAt: '2026-09-01T10:00:00.000Z',
      updatedAt: '2026-11-12T10:00:00.000Z',
    },
    {
      id: '33333333-3333-4333-8333-333333333302',
      code: 'Q-002',
      diagnosticId: DEMO_DIAGNOSTIC_ID,
      orderIndex: 2,
      category: 'SPECIALTY_DEEP',
      phase: 'CLARIFYING',
      type: 'CASE',
      prompt:
        'Бортовой контроллер беспилотника теряет 15% пакетов телеметрии. Что проверишь первым?',
      track: 'Аэрокосмическая инженерия',
      caseContext: 'Испытания проходят на дистанции 2 км при переменном уровне радиопомех.',
      scaleMin: null,
      scaleMax: null,
      scaleMinLabel: null,
      scaleMaxLabel: null,
      primarySkillId: DIAGNOSTIC_SKILLS[1]!.id,
      primarySkill: {
        id: DIAGNOSTIC_SKILLS[1]!.id,
        code: DIAGNOSTIC_SKILLS[1]!.code,
        name: DIAGNOSTIC_SKILLS[1]!.name,
        category: DIAGNOSTIC_SKILLS[1]!.category,
      },
      isPublished: true,
      isActive: true,
      options: [
        {
          id: '44444444-4444-4444-8444-444444444201',
          orderIndex: 0,
          label: 'Настроить помехоустойчивое кодирование и буферизацию кадров',
          description: null,
          weights: [{ skillId: DIAGNOSTIC_SKILLS[1]!.id, weight: 10, skillCode: 'AERO_NAV' }],
        },
      ],
      createdAt: '2026-09-02T11:00:00.000Z',
      updatedAt: '2026-11-14T11:00:00.000Z',
    },
    {
      id: '33333333-3333-4333-8333-333333333303',
      code: 'Q-003',
      diagnosticId: DEMO_DIAGNOSTIC_ID,
      orderIndex: 3,
      category: 'CORE',
      phase: 'CORE',
      type: 'SCALE',
      prompt: 'Насколько тебе интересно защищать цифровые сервисы от сетевых атак?',
      track: 'Кибербезопасность',
      caseContext: null,
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Совсем не близко',
      scaleMaxLabel: 'Хочу заниматься этим постоянно',
      primarySkillId: DIAGNOSTIC_SKILLS[2]!.id,
      primarySkill: {
        id: DIAGNOSTIC_SKILLS[2]!.id,
        code: DIAGNOSTIC_SKILLS[2]!.code,
        name: DIAGNOSTIC_SKILLS[2]!.name,
        category: DIAGNOSTIC_SKILLS[2]!.category,
      },
      isPublished: true,
      isActive: true,
      options: [],
      createdAt: '2026-09-03T09:00:00.000Z',
      updatedAt: '2026-11-15T09:00:00.000Z',
    },
  ];

  let legalDocuments: MockLegalDocument[] = [
    {
      id: '55555555-5555-4555-8555-555555555501',
      type: 'PRIVACY_POLICY',
      version: '2.0',
      title: 'Политика обработки данных платформы ГУАП',
      friendlyTypeLabel: 'Политика обработки данных',
      contentMarkdown:
        'Мы бережно храним сведения школьников и родителей и используем их для профориентации и записи на образовательные программы.',
      isCurrent: true,
      effectiveFrom: '2026-09-01T09:00:00.000Z',
      publishedAt: '2026-09-01T09:00:00.000Z',
      signaturesCount: 1184,
      createdAt: '2026-09-01T09:00:00.000Z',
      updatedAt: '2026-09-01T09:00:00.000Z',
    },
    {
      id: '55555555-5555-4555-8555-555555555502',
      type: 'MINOR_DATA_CONSENT',
      version: '1.4',
      title: 'Согласие родителя на участие школьника в профориентации',
      friendlyTypeLabel: 'Согласие родителя на участие школьника',
      contentMarkdown:
        'Родитель подтверждает участие школьника в диагностике, профпробах и мероприятиях Колледжа ГУАП.',
      isCurrent: true,
      effectiveFrom: '2026-09-15T10:00:00.000Z',
      publishedAt: '2026-09-15T10:00:00.000Z',
      signaturesCount: 794,
      createdAt: '2026-09-15T10:00:00.000Z',
      updatedAt: '2026-09-15T10:00:00.000Z',
    },
  ];

  const auditLogs: MockAuditLog[] = [
    {
      id: 'audit-001',
      createdAt: '2026-12-07T07:10:00.000Z',
      action: 'AUTH_LOGIN_SUCCESS',
      actionLabel: 'Успешный вход оператора в панель управления',
      category: 'AUTH',
      categoryLabel: 'Авторизация',
      severity: 'INFO',
      actorUserId: ADMIN_ID,
      actorName: ADMIN_NAME,
      actorEmail: ADMIN_EMAIL,
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'SESSION',
      targetId: 'sess-9a41c2',
      details: {
        mfaVerified: true,
        channel: 'web-operator',
      },
    },
    {
      id: 'audit-002',
      createdAt: '2026-12-07T06:30:00.000Z',
      action: 'ORGANIZATION_APPROVED',
      actionLabel: 'Верификация организации одобрена',
      category: 'ORGANIZATIONS',
      categoryLabel: 'Организации',
      severity: 'INFO',
      actorUserId: ADMIN_ID,
      actorName: ADMIN_NAME,
      actorEmail: ADMIN_EMAIL,
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'ORGANIZATION',
      targetId: 'org-guap-college',
      details: {
        shortName: 'Колледж ГУАП',
        inn: '7812003110',
        previousStatus: 'PENDING',
        newStatus: 'APPROVED',
      },
    },
    {
      id: 'audit-003',
      createdAt: '2026-12-06T15:20:00.000Z',
      action: 'ORGANIZATION_REJECTED',
      actionLabel: 'Заявка организации на верификацию отклонена',
      category: 'ORGANIZATIONS',
      categoryLabel: 'Организации',
      severity: 'WARNING',
      actorUserId: ADMIN_ID,
      actorName: ADMIN_NAME,
      actorEmail: ADMIN_EMAIL,
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'ORGANIZATION',
      targetId: 'org-orbita',
      details: {
        shortName: 'Учебный центр «Орбита»',
        reason: 'Не приложена скан-копия лицензии на образовательную деятельность',
      },
    },
    {
      id: 'audit-004',
      createdAt: '2026-12-06T12:00:00.000Z',
      action: 'DIAGNOSTIC_QUESTION_UPDATED',
      actionLabel: 'Обновлён вопрос банка адаптивной диагностики',
      category: 'CONTENT',
      categoryLabel: 'Контент',
      severity: 'INFO',
      actorUserId: ADMIN_ID,
      actorName: ADMIN_NAME,
      actorEmail: ADMIN_EMAIL,
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'DIAGNOSTIC_QUESTION',
      targetId: 'Q-002',
      details: {
        phase: 'CLARIFYING',
        track: 'Аэрокосмическая инженерия',
      },
    },
    {
      id: 'audit-005',
      createdAt: '2026-12-05T14:40:00.000Z',
      action: 'LEGAL_VERSION_PUBLISHED',
      actionLabel: 'Опубликована новая редакция документа платформы',
      category: 'DOCUMENTS',
      categoryLabel: 'Документы и согласия',
      severity: 'INFO',
      actorUserId: ADMIN_ID,
      actorName: ADMIN_NAME,
      actorEmail: ADMIN_EMAIL,
      actorRole: 'PLATFORM_ADMIN',
      ipAddress: '10.42.18.104',
      targetType: 'LEGAL_DOCUMENT',
      targetId: 'PRIVACY_POLICY:v2.0',
      details: {
        documentType: 'PRIVACY_POLICY',
        version: '2.0',
        title: 'Политика обработки данных платформы ГУАП',
      },
    },
  ];

  const notificationPreferences = {
    learning: true,
    admission: true,
    parentConsent: true,
    system: true,
    pushEnabled: true,
    emailEnabled: true,
  };

  function computeOrgCounts() {
    return {
      all: organizations.length,
      pending: organizations.filter((item) => item.verificationStatus === 'PENDING').length,
      approved: organizations.filter((item) => item.verificationStatus === 'APPROVED').length,
      rejected: organizations.filter((item) => item.verificationStatus === 'REJECTED').length,
    };
  }

  function computeQuestionCounts() {
    let core = 0;
    let clarifying = 0;
    let active = 0;
    for (const item of diagnosticQuestions) {
      if (item.phase === 'CORE') core += 1;
      else clarifying += 1;
      if (item.isPublished) active += 1;
    }
    return {
      all: diagnosticQuestions.length,
      core,
      clarifying,
      active,
    };
  }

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
      await fulfillError(
        403,
        'MFA_REQUIRED',
        'Two-factor authentication code is required for operator login',
      );
      return;
    }

    if (method === 'POST' && path === '/auth/operator/login') {
      if (body.totpCode !== '123456') {
        await fulfillError(401, 'INVALID_TOTP_CODE', 'Invalid TOTP verification code');
        return;
      }
      authenticated = true;
      await fulfillOk({
        accessToken: 'admin-e2e-access-token',
        expiresIn: 1800,
        mfaVerified: true,
        user: { id: ADMIN_ID, role: 'PLATFORM_ADMIN' },
      });
      return;
    }

    if (method === 'POST' && path === '/auth/refresh') {
      if (!authenticated) {
        await fulfillError(401, 'UNAUTHORIZED', 'Authentication required');
        return;
      }
      await fulfillOk({
        accessToken: 'admin-e2e-refreshed-token',
        expiresIn: 1800,
        user: {
          id: ADMIN_ID,
          email: ADMIN_EMAIL,
          fullName: ADMIN_NAME,
          role: 'PLATFORM_ADMIN',
        },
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
        id: ADMIN_ID,
        email: ADMIN_EMAIL,
        fullName: ADMIN_NAME,
        role: 'PLATFORM_ADMIN',
        status: 'ACTIVE',
        createdAt: '2026-08-20T10:15:00.000Z',
        updatedAt: '2026-12-07T07:55:00.000Z',
        orgMemberships: [],
      });
      return;
    }

    if (method === 'GET' && path === '/notifications') {
      await fulfillOk({
        items: [],
        unreadCount: 0,
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });
      return;
    }

    if (path === '/notifications/preferences') {
      if (method === 'PATCH') {
        Object.assign(notificationPreferences, body);
      }
      await fulfillOk({ ...notificationPreferences });
      return;
    }

    if (method === 'GET' && path === '/admin/dashboard') {
      const orgCounts = computeOrgCounts();
      await fulfillOk({
        generatedAt: '2026-12-07T08:00:00.000Z',
        users: {
          total: 1248,
          active: 1236,
          blocked: 12,
          byRole: {
            STUDENT: 842,
            PARENT: 318,
            ORG_MEMBER: 81,
            PLATFORM_ADMIN: 7,
          },
          activeStudents: 794,
        },
        organizations: {
          total: orgCounts.all,
          pending: orgCounts.pending,
          approved: orgCounts.approved,
          rejected: orgCounts.rejected,
        },
        ai: {
          totalRequests: 4820,
          requestsLast7Days: 612,
          avgLatencyMs: 640,
          fallbackRatePercent: 2.4,
          errorCount: 5,
        },
        content: {
          diagnosticQuestionsCount: diagnosticQuestions.length,
          activeLegalDocumentsCount: legalDocuments.filter((doc) => doc.isCurrent).length,
        },
        audit: {
          totalLast24h: 184,
          criticalLast24h: 1,
        },
        sessionTtlMinutes: 15,
      });
      return;
    }

    if (method === 'GET' && path === '/admin/organizations') {
      const statusParam = url.searchParams.get('status');
      const searchParam = (url.searchParams.get('search') ?? '').trim().toLowerCase();
      const filtered = organizations.filter((org) => {
        if (statusParam && org.verificationStatus !== statusParam) return false;
        if (!searchParam) return true;
        return (
          org.shortName.toLowerCase().includes(searchParam) ||
          org.fullName.toLowerCase().includes(searchParam) ||
          org.inn.toLowerCase().includes(searchParam) ||
          org.city.toLowerCase().includes(searchParam)
        );
      });
      await fulfillOk({
        items: filtered,
        total: filtered.length,
        page: 1,
        pageSize: 50,
        counts: computeOrgCounts(),
      });
      return;
    }

    const approveOrgMatch = /^\/admin\/organizations\/([^/]+)\/approve$/.exec(path);
    if (method === 'POST' && approveOrgMatch) {
      const orgId = decodeURIComponent(approveOrgMatch[1] ?? '');
      const existing = organizations.find((item) => item.id === orgId);
      if (!existing) {
        await fulfillError(404, 'NOT_FOUND', 'Организация не найдена');
        return;
      }
      const nowIso = '2026-12-07T08:15:00.000Z';
      const updated: MockOrganization = {
        ...existing,
        verificationStatus: 'APPROVED',
        verifiedAt: nowIso,
        rejectionReason: null,
        updatedAt: nowIso,
      };
      organizations = organizations.map((item) => (item.id === orgId ? updated : item));
      await fulfillOk({
        ...updated,
        counts: computeOrgCounts(),
      });
      return;
    }

    if (method === 'GET' && path === '/admin/users') {
      const roleParam = url.searchParams.get('role');
      const statusParam = url.searchParams.get('status');
      const searchParam = (url.searchParams.get('search') ?? '').trim().toLowerCase();
      const pageNum = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1);
      const pageSize = Math.max(
        1,
        Number.parseInt(url.searchParams.get('pageSize') ?? '10', 10) || 10,
      );

      const filtered = users.filter((item) => {
        if (roleParam && item.role !== roleParam) return false;
        if (statusParam === 'ACTIVE' && item.isBlocked) return false;
        if (statusParam === 'BLOCKED' && !item.isBlocked) return false;
        if (!searchParam) return true;
        return (
          item.fullName.toLowerCase().includes(searchParam) ||
          item.email.toLowerCase().includes(searchParam)
        );
      });

      const total = filtered.length;
      const totalPages = total === 0 ? 1 : Math.ceil(total / pageSize);
      const safePage = Math.min(pageNum, totalPages);
      const start = (safePage - 1) * pageSize;

      const blockedCount = users.filter((item) => item.isBlocked).length;
      await fulfillOk({
        items: filtered.slice(start, start + pageSize),
        total,
        page: safePage,
        pageSize,
        totalPages,
        countsByRole: {
          ALL: users.length,
          STUDENT: users.filter((item) => item.role === 'STUDENT').length,
          PARENT: users.filter((item) => item.role === 'PARENT').length,
          ORG_MEMBER: users.filter((item) => item.role === 'ORG_MEMBER').length,
          PLATFORM_ADMIN: users.filter((item) => item.role === 'PLATFORM_ADMIN').length,
        },
        countsByStatus: {
          ALL: users.length,
          ACTIVE: users.length - blockedCount,
          BLOCKED: blockedCount,
        },
      });
      return;
    }

    if (method === 'GET' && path === '/admin/diagnostic-questions') {
      const tracks = Array.from(new Set(diagnosticQuestions.map((item) => item.track))).sort(
        (a, b) => a.localeCompare(b, 'ru'),
      );
      await fulfillOk({
        items: diagnosticQuestions,
        total: diagnosticQuestions.length,
        page: 1,
        limit: 200,
        counts: computeQuestionCounts(),
        tracks,
        skills: DIAGNOSTIC_SKILLS,
        diagnosticId: DEMO_DIAGNOSTIC_ID,
      });
      return;
    }

    if (method === 'POST' && path === '/admin/diagnostic-questions') {
      const orderIndex =
        typeof body.orderIndex === 'number' && Number.isFinite(body.orderIndex)
          ? body.orderIndex
          : questionSeq;
      const primarySkillId = typeof body.primarySkillId === 'string' ? body.primarySkillId : null;
      const matchedSkill = DIAGNOSTIC_SKILLS.find((skill) => skill.id === primarySkillId) ?? null;
      const category = (
        typeof body.category === 'string' ? body.category : 'CORE'
      ) as MockDiagnosticQuestion['category'];
      const phase = (
        typeof body.phase === 'string' ? body.phase : category === 'CORE' ? 'CORE' : 'CLARIFYING'
      ) as MockDiagnosticQuestion['phase'];
      const type = (
        typeof body.type === 'string' ? body.type : 'SINGLE'
      ) as MockDiagnosticQuestion['type'];
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      const track =
        typeof body.track === 'string' && body.track.trim().length > 0
          ? body.track.trim()
          : (matchedSkill?.category ?? 'ИТ и разработка');
      const isPublished = typeof body.isPublished === 'boolean' ? body.isPublished : true;
      const rawOptions = Array.isArray(body.options) ? body.options : [];
      const createdOptions: MockDiagnosticOption[] = rawOptions.map((entry, idx) => {
        const rec =
          typeof entry === 'object' && entry !== null ? (entry as Record<string, unknown>) : {};
        const rawWeights = Array.isArray(rec.weights) ? rec.weights : [];
        return {
          id: `44444444-4444-4444-8444-${String(questionSeq * 10 + idx).padStart(12, '0')}`,
          orderIndex: typeof rec.orderIndex === 'number' ? rec.orderIndex : idx,
          label: typeof rec.label === 'string' ? rec.label : `Вариант ${idx + 1}`,
          description: typeof rec.description === 'string' ? rec.description : null,
          weights: rawWeights.map((w) => {
            const wRec = typeof w === 'object' && w !== null ? (w as Record<string, unknown>) : {};
            const skillId =
              typeof wRec.skillId === 'string' ? wRec.skillId : DIAGNOSTIC_SKILLS[0]!.id;
            const skillRef = DIAGNOSTIC_SKILLS.find((s) => s.id === skillId);
            return {
              skillId,
              weight: typeof wRec.weight === 'number' ? wRec.weight : 5,
              skillCode: skillRef?.code ?? null,
              skillName: skillRef?.name ?? null,
            };
          }),
        };
      });

      const code = `Q-${String(orderIndex).padStart(3, '0')}`;
      const nowIso = '2026-12-07T08:25:00.000Z';
      const created: MockDiagnosticQuestion = {
        id: `33333333-3333-4333-8333-${String(questionSeq).padStart(12, '0')}`,
        code,
        diagnosticId: DEMO_DIAGNOSTIC_ID,
        orderIndex,
        category,
        phase,
        type,
        prompt,
        track,
        caseContext: typeof body.caseContext === 'string' ? body.caseContext : null,
        scaleMin: typeof body.scaleMin === 'number' ? body.scaleMin : null,
        scaleMax: typeof body.scaleMax === 'number' ? body.scaleMax : null,
        scaleMinLabel: typeof body.scaleMinLabel === 'string' ? body.scaleMinLabel : null,
        scaleMaxLabel: typeof body.scaleMaxLabel === 'string' ? body.scaleMaxLabel : null,
        primarySkillId,
        primarySkill: matchedSkill
          ? {
              id: matchedSkill.id,
              code: matchedSkill.code,
              name: matchedSkill.name,
              category: matchedSkill.category,
            }
          : null,
        isPublished,
        isActive: isPublished,
        options: createdOptions,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      questionSeq += 1;
      diagnosticQuestions = [...diagnosticQuestions, created];
      await fulfillOk({ ...created, counts: computeQuestionCounts() }, 201);
      return;
    }

    if (method === 'GET' && path === '/admin/legal-documents') {
      await fulfillOk(legalDocuments);
      return;
    }

    if (method === 'GET' && path === '/admin/legal-versions') {
      const activeCount = legalDocuments.filter((doc) => doc.isCurrent).length;
      await fulfillOk({
        items: legalDocuments,
        total: legalDocuments.length,
        activeCount,
        archivedCount: legalDocuments.length - activeCount,
      });
      return;
    }

    if (method === 'POST' && path === '/admin/legal-versions') {
      const docType = (
        typeof body.type === 'string' ? body.type : 'PRIVACY_POLICY'
      ) as MockLegalDocument['type'];
      const version = typeof body.version === 'string' ? body.version.trim() : '2.1';
      const title = typeof body.title === 'string' ? body.title.trim() : LEGAL_TYPE_LABELS[docType];
      const contentMarkdown =
        typeof body.contentMarkdown === 'string' ? body.contentMarkdown.trim() : '';
      const nowIso = '2026-12-07T08:30:00.000Z';

      legalDocuments = legalDocuments.map((doc) =>
        doc.type === docType && doc.isCurrent
          ? { ...doc, isCurrent: false, updatedAt: nowIso }
          : doc,
      );

      legalDocSeq += 1;
      const created: MockLegalDocument = {
        id: `55555555-5555-4555-8555-${String(legalDocSeq).padStart(12, '0')}`,
        type: docType,
        version,
        title,
        friendlyTypeLabel: LEGAL_TYPE_LABELS[docType],
        contentMarkdown,
        isCurrent: true,
        effectiveFrom: nowIso,
        publishedAt: nowIso,
        signaturesCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      legalDocuments = [created, ...legalDocuments];
      await fulfillOk(created, 201);
      return;
    }

    if (method === 'GET' && path === '/admin/ai/monitor') {
      const daysParam = Number.parseInt(url.searchParams.get('days') ?? '7', 10) || 7;
      await fulfillOk({
        generatedAt: '2026-12-07T08:35:00.000Z',
        periodDays: daysParam,
        kpi: {
          totalRequests: 612,
          avgLatencyMs: 640,
          fallbackRatePercent: 2.4,
          errorCount: 5,
          totalTokens: 486240,
        },
        providers: [
          {
            id: 'openai',
            name: 'OpenAI',
            status: 'ACTIVE',
            configured: true,
            model: 'gpt-4o-mini',
            requestsCount: 398,
            avgLatencyMs: 615,
            errorRatePercent: 0.8,
          },
          {
            id: 'gemini',
            name: 'Gemini',
            status: 'ACTIVE',
            configured: true,
            model: 'gemini-2.0-flash',
            requestsCount: 164,
            avgLatencyMs: 540,
            errorRatePercent: 1.2,
          },
          {
            id: 'gigachat',
            name: 'GigaChat',
            status: 'NOT_CONFIGURED',
            configured: false,
            model: 'GigaChat-2-Pro',
            requestsCount: 0,
            avgLatencyMs: 0,
            errorRatePercent: 0,
          },
          {
            id: 'mock',
            name: 'Local/Mock',
            status: 'FALLBACK_ONLY',
            configured: true,
            model: 'navi-local-rules-v2',
            requestsCount: 50,
            avgLatencyMs: 42,
            errorRatePercent: 0,
          },
        ],
        dailyRequests: [
          { date: '2026-12-01', dayLabel: 'Вт', total: 74, fallback: 2, errors: 0 },
          { date: '2026-12-02', dayLabel: 'Ср', total: 88, fallback: 2, errors: 1 },
          { date: '2026-12-03', dayLabel: 'Чт', total: 81, fallback: 1, errors: 0 },
          { date: '2026-12-04', dayLabel: 'Пт', total: 96, fallback: 3, errors: 1 },
          { date: '2026-12-05', dayLabel: 'Сб', total: 109, fallback: 4, errors: 2 },
          { date: '2026-12-06', dayLabel: 'Вс', total: 78, fallback: 1, errors: 0 },
          { date: '2026-12-07', dayLabel: 'Пн', total: 86, fallback: 2, errors: 1 },
        ],
        recentRequests: [
          {
            id: 'ai-req-001',
            createdAt: '2026-12-07T08:25:00.000Z',
            scenario: 'NAVI_CHAT',
            provider: 'openai',
            model: 'gpt-4o-mini',
            status: 'SUCCESS',
            fallbackUsed: false,
            promptTokens: 540,
            completionTokens: 312,
            totalTokens: 852,
            latencyMs: 584,
            actorLabel: 'Школьник · А. Смирнова',
            errorSummary: null,
          },
          {
            id: 'ai-req-002',
            createdAt: '2026-12-07T08:10:00.000Z',
            scenario: 'ASSIGNMENT_GRADING',
            provider: 'gemini',
            model: 'gemini-2.0-flash',
            status: 'ERROR',
            fallbackUsed: false,
            promptTokens: 980,
            completionTokens: 0,
            totalTokens: 980,
            latencyMs: 3820,
            actorLabel: 'Школьник · Е. Лебедева',
            errorSummary: SYNTHETIC_UPSTREAM_ERROR,
          },
          {
            id: 'ai-req-003',
            createdAt: '2026-12-07T07:45:00.000Z',
            scenario: 'NAVI_CHAT',
            provider: 'mock',
            model: 'navi-local-rules-v2',
            status: 'FALLBACK',
            fallbackUsed: true,
            promptTokens: 310,
            completionTokens: 185,
            totalTokens: 495,
            latencyMs: 48,
            actorLabel: 'Школьник · М. Козлов',
            errorSummary: 'Таймаут внешнего шлюза; ответ сформирован резервным контуром',
          },
        ],
      });
      return;
    }

    if (method === 'GET' && path === '/admin/audit-logs') {
      const categoryParam = url.searchParams.get('category');
      const searchParam = (url.searchParams.get('search') ?? '').trim().toLowerCase();
      const pageNum = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1);
      const pageSize = Math.max(
        1,
        Number.parseInt(url.searchParams.get('pageSize') ?? '25', 10) || 25,
      );

      const searchFiltered = auditLogs.filter((item) => {
        if (!searchParam) return true;
        const haystack = [
          item.action,
          item.actionLabel,
          item.categoryLabel,
          item.actorName,
          item.actorEmail ?? '',
          item.ipAddress ?? '',
          item.targetId ?? '',
          JSON.stringify(item.details),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(searchParam);
      });

      const countsByCategory = {
        ALL: searchFiltered.length,
        AUTH: 0,
        ORGANIZATIONS: 0,
        CONTENT: 0,
        DOCUMENTS: 0,
        ADMIN: 0,
      };
      for (const item of searchFiltered) {
        countsByCategory[item.category] += 1;
      }

      const categoryFiltered =
        categoryParam && categoryParam !== 'ALL'
          ? searchFiltered.filter((item) => item.category === categoryParam)
          : searchFiltered;

      const total = categoryFiltered.length;
      const totalPages = total === 0 ? 1 : Math.ceil(total / pageSize);
      const safePage = Math.min(pageNum, totalPages);
      const start = (safePage - 1) * pageSize;

      await fulfillOk({
        items: categoryFiltered.slice(start, start + pageSize),
        total,
        page: safePage,
        pageSize,
        totalPages,
        countsByCategory,
      });
      return;
    }

    await fulfillError(404, 'NOT_FOUND', `Unhandled mock route: ${method} ${path}`);
  });

  return { apiCalls };
}

test('полный сценарий пульта администратора от входа до выхода без ошибок консоли', async ({
  page,
}) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', (error) => {
    pageErrors.push(error);
  });

  const { apiCalls } = await setupAdminMockApi(page);
  const mainNav = page.getByRole('navigation', { name: 'Основная навигация' });
  const toasts = page.getByRole('list', { name: 'Уведомления' });

  const assertNoForbiddenLegalText = async () => {
    const bodyText = await page.evaluate(() => document.body.textContent ?? '');
    expect(bodyText).not.toMatch(FORBIDDEN_LEGAL_RE);
  };

  await test.step('1. Вход под ролью PLATFORM_ADMIN через /operator/login с 2FA -> пульт оператора /admin/overview', async () => {
    await page.goto('/operator/login');
    await page.getByLabel('Электронная почта').fill(ADMIN_EMAIL);
    await page.getByLabel('Пароль', { exact: true }).fill('DemoPass123!');
    await page.getByLabel('Код 2FA').fill('123456');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();

    await expect(page).toHaveURL(/\/admin\/overview$/);
    await expect(page.getByRole('heading', { name: 'Пульт оператора', exact: true })).toBeVisible();
    await expect(page.getByText('2FA подтверждена')).toBeVisible();
    await expect(page.getByRole('article', { name: 'Пользователи' })).toBeVisible();
    await expect(page.getByRole('article', { name: 'Организации на верификации' })).toBeVisible();
    expect(apiCalls).toContainEqual({ method: 'POST', path: '/auth/operator/login' });
  });

  await test.step('2. Продление операторской сессии сбрасывает таймер и показывает уведомление', async () => {
    const countdown = page.getByTestId('admin-session-countdown');
    await expect(countdown).toHaveText(/^(15:00|14:5\d)$/);

    await page.getByRole('button', { name: 'Продлить на 30 минут' }).click();

    await expect(countdown).toHaveText(/^(30:00|29:5\d)$/);
    await expect(toasts.getByText('Сессия продлена на 30 минут')).toBeVisible();
    await page
      .getByRole('button', { name: 'Закрыть уведомление: Сессия продлена на 30 минут' })
      .click();
    expect(apiCalls).toContainEqual({ method: 'POST', path: '/auth/refresh' });
  });

  await test.step('3. Верификация организации в /admin/organizations переводит статус в «Одобрена»', async () => {
    await mainNav.getByRole('link', { name: /Организации/ }).click();
    await expect(page).toHaveURL(/\/admin\/organizations$/);
    await expect(
      page.getByRole('heading', { name: 'Организации и пользователи', exact: true }),
    ).toBeVisible();

    const statusFilters = page.getByRole('group', { name: 'Фильтр организаций по статусу' });
    await expect(statusFilters.getByRole('button', { name: /На проверке\s*2/ })).toBeVisible();

    const pendingRow = page.getByRole('row').filter({ hasText: 'ИТ-Колледж Невского района' });
    await expect(pendingRow.getByText('На проверке', { exact: true })).toBeVisible();
    await pendingRow.getByRole('button', { name: /Одобрить организацию/ }).click();

    const approveModal = page.getByRole('dialog', {
      name: 'Подтвердить верификацию организации',
    });
    await expect(approveModal).toBeVisible();
    await approveModal.getByRole('button', { name: 'Одобрить организацию', exact: true }).click();

    await expect(approveModal).toBeHidden();
    await expect(toasts.getByText('Организация одобрена')).toBeVisible();
    await page.getByRole('button', { name: 'Закрыть уведомление: Организация одобрена' }).click();
    await expect(pendingRow.getByText('Одобрена', { exact: true })).toBeVisible();
    await expect(statusFilters.getByRole('button', { name: /На проверке\s*1/ })).toBeVisible();
    await expect(statusFilters.getByRole('button', { name: /Одобрены\s*2/ })).toBeVisible();
    expect(apiCalls).toContainEqual({
      method: 'POST',
      path: '/admin/organizations/org-nevsky-it/approve',
    });
  });

  await test.step('4. Фильтрация пользователей и защита от самоблокировки текущего администратора', async () => {
    await page.getByRole('tab', { name: 'Пользователи', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/organizations\?tab=users$/);
    await expect(
      page.getByRole('heading', { name: 'Реестр пользователей', exact: true }),
    ).toBeVisible();

    const roleFilters = page.getByRole('group', { name: 'Фильтр пользователей по роли' });
    await roleFilters.getByRole('button', { name: /Школьники/ }).click();

    const usersTable = page.getByRole('table', { name: 'Список пользователей' });
    await expect(usersTable.getByText('Алина Соколова')).toBeVisible();
    await expect(usersTable.getByText('Максим Орлов')).toBeVisible();
    await expect(usersTable.getByText(ADMIN_NAME)).toHaveCount(0);

    const searchInput = page.getByRole('searchbox', {
      name: 'Поиск пользователей по ФИО или email',
    });
    await searchInput.fill('Алина');
    await expect(usersTable.getByText('Алина Соколова')).toBeVisible();
    await expect(usersTable.getByText('Максим Орлов')).toHaveCount(0);

    await page.getByRole('button', { name: 'Очистить поиск', exact: true }).click();
    await roleFilters.getByRole('button', { name: /Администраторы/ }).click();

    const selfRow = usersTable.getByRole('row').filter({ hasText: ADMIN_EMAIL });
    await expect(selfRow.getByText('Текущий аккаунт', { exact: true })).toBeVisible();
    const selfBlockBtn = selfRow.getByRole('button', {
      name: `Нельзя заблокировать текущий аккаунт ${ADMIN_NAME}`,
    });
    await expect(selfBlockBtn).toBeVisible();
    await expect(selfBlockBtn).toBeDisabled();

    const peerAdminRow = usersTable
      .getByRole('row')
      .filter({ hasText: 'irina.admin@guap-demo.ru' });
    await expect(
      peerAdminRow.getByRole('button', { name: 'Заблокировать пользователя Ирина Морозова' }),
    ).toBeEnabled();
  });

  await test.step('5. Добавление вопроса диагностики и публикация новой редакции документа без запрещённых ссылок', async () => {
    await mainNav.getByRole('link', { name: 'Контент', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/content$/);
    await expect(
      page.getByRole('heading', { name: 'Контент и документы', exact: true }),
    ).toBeVisible();

    const newQuestionPrompt =
      'Какая лабораторная практика ГУАП ближе всего к твоим интересам в инженерии?';

    await page.getByRole('button', { name: 'Добавить вопрос' }).click();
    const questionModal = page.getByRole('dialog', { name: 'Новый вопрос диагностики' });
    await expect(questionModal).toBeVisible();

    await questionModal.getByLabel('Формулировка вопроса').fill(newQuestionPrompt);
    await questionModal.getByLabel('Направление (трек)').fill('Аэрокосмическая инженерия');
    await questionModal
      .getByLabel('Текст варианта 1')
      .fill('Проектирование телеметрии и наземной станции приёма');
    await questionModal
      .getByLabel('Текст варианта 2')
      .fill('Разработка алгоритмов автономной навигации дрона');
    await questionModal.getByRole('button', { name: 'Создать вопрос' }).click();

    await expect(questionModal).toBeHidden();
    await expect(toasts.getByText(/Вопрос Q-\d+ добавлен в банк/)).toBeVisible();
    await page
      .getByRole('button', { name: /Закрыть уведомление: Вопрос Q-\d+ добавлен в банк/ })
      .click();
    await expect(
      page
        .getByRole('table', { name: 'Список вопросов адаптивной диагностики' })
        .getByText(newQuestionPrompt),
    ).toBeVisible();
    expect(apiCalls).toContainEqual({ method: 'POST', path: '/admin/diagnostic-questions' });

    await page.getByRole('tab', { name: 'Документы и согласия', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/content\?tab=documents$/);

    const docsTable = page.getByRole('table', { name: 'Реестр документов и согласий' });
    await expect(docsTable).toBeVisible();

    await page.getByRole('button', { name: 'Опубликовать новую редакцию' }).click();
    const publishModal = page.getByRole('dialog', { name: 'Опубликовать новую редакцию' });
    await expect(publishModal).toBeVisible();

    const newDocTitle = 'Политика обработки данных платформы ГУАП (обновлённая редакция)';
    await publishModal.getByLabel('Версия').fill('2.1');
    await publishModal.getByLabel('Название документа').fill(newDocTitle);
    await publishModal
      .getByLabel('Текст документа')
      .fill(
        'Мы бережно храним сведения школьников и родителей и используем их только для профориентации и участия в программах ГУАП.',
      );
    await publishModal.getByRole('button', { name: 'Опубликовать новую редакцию' }).click();

    await expect(publishModal).toBeHidden();
    await expect(toasts.getByText('Новая редакция документа опубликована')).toBeVisible();
    await page
      .getByRole('button', { name: 'Закрыть уведомление: Новая редакция документа опубликована' })
      .click();

    const firstDocRow = docsTable.locator('tbody tr').first();
    await expect(firstDocRow).toContainText(newDocTitle);
    await expect(firstDocRow).toContainText('v2.1');
    await expect(firstDocRow.getByText('Актуальная', { exact: true })).toBeVisible();
    expect(apiCalls).toContainEqual({ method: 'POST', path: '/admin/legal-versions' });

    await assertNoForbiddenLegalText();
  });

  await test.step('6. AI Монитор: 4 KPI, 4 провайдера, 7-дневный график и отсутствие утечки секретов в деталях', async () => {
    await mainNav.getByRole('link', { name: 'AI Монитор', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/ai$/);
    await expect(page.getByRole('heading', { name: 'AI Монитор', exact: true })).toBeVisible();

    for (const kpiName of [
      'Всего запросов',
      'Средняя задержка (мс)',
      'Доля fallback (%)',
      'Ошибки за период',
    ]) {
      await expect(page.getByRole('article', { name: kpiName })).toBeVisible();
    }

    for (const providerName of ['OpenAI', 'Gemini', 'GigaChat', 'Local/Mock']) {
      await expect(page.getByRole('article', { name: `Провайдер ${providerName}` })).toBeVisible();
    }

    const chart = page.getByRole('list', { name: 'График запросов к ИИ за последние 7 дней' });
    await expect(chart).toBeVisible();
    await expect(chart.getByRole('listitem')).toHaveCount(7);

    await page
      .getByRole('button', { name: 'Детали запроса Проверка практических заданий (Gemini)' })
      .click();

    const aiDrawer = page.getByRole('dialog', { name: 'Детали AI-запроса' });
    await expect(aiDrawer).toBeVisible();
    await expect(aiDrawer.getByText('Сводка сбоя (секреты скрыты)')).toBeVisible();
    await expect(aiDrawer).toContainText('[REDACTED]');

    const domTextWithDrawer = await page.evaluate(() => document.body.textContent ?? '');
    expect(domTextWithDrawer).not.toMatch(SECRET_LEAK_RE);

    await aiDrawer.getByRole('button', { name: 'Закрыть', exact: true }).last().click();
    await expect(aiDrawer).toBeHidden();
  });

  await test.step('7. Журнал аудита: фильтр по категории, поиск, drawer с JSON и русскими метками', async () => {
    await mainNav.getByRole('link', { name: 'Аудит', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/audit$/);
    await expect(page.getByRole('heading', { name: 'Журнал аудита', exact: true })).toBeVisible();

    const categoryGroup = page.getByRole('group', { name: 'Фильтр событий по категории' });
    await categoryGroup.getByRole('button', { name: /Организации/ }).click();

    const auditTable = page.getByRole('table', { name: 'Журнал событий безопасности' });
    await expect(auditTable.getByText('Верификация организации одобрена')).toBeVisible();
    await expect(auditTable.getByText('Успешный вход оператора в панель управления')).toHaveCount(
      0,
    );

    await page
      .getByRole('searchbox', { name: 'Поиск по актору, IP или действию' })
      .fill('ORGANIZATION_APPROVED');

    await expect(auditTable.getByText('Верификация организации одобрена')).toBeVisible();
    await expect(auditTable.getByText('Заявка организации на верификацию отклонена')).toHaveCount(
      0,
    );

    await page
      .getByRole('button', { name: 'Детали события Верификация организации одобрена' })
      .click();

    const auditDrawer = page.getByRole('dialog', { name: 'Детали события аудита' });
    await expect(auditDrawer).toBeVisible();
    await expect(auditDrawer.getByRole('heading', { name: 'Основные сведения' })).toBeVisible();
    await expect(
      auditDrawer.getByRole('heading', { name: 'Метаданные события (JSON)' }),
    ).toBeVisible();

    const jsonCard = auditDrawer.getByLabel('JSON-метаданные события');
    await expect(jsonCard).toBeVisible();
    await expect(jsonCard).toContainText('"shortName": "Колледж ГУАП"');
    await expect(jsonCard).toContainText('"inn": "7812003110"');

    await assertNoForbiddenLegalText();

    await auditDrawer.getByRole('button', { name: 'Закрыть', exact: true }).last().click();
    await expect(auditDrawer).toBeHidden();
  });

  await test.step('8. Настройки аккаунта внутри AdminLayout и выход из пульта оператора', async () => {
    const accountMenuTrigger = page.getByRole('button', {
      name: `Меню аккаунта: ${ADMIN_NAME}`,
      exact: true,
    });
    await accountMenuTrigger.click();
    await page.getByRole('menuitem', { name: 'Настройки', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/settings$/);
    const mainContent = page.getByRole('main');
    await expect(
      mainContent.getByRole('heading', { name: 'Настройки аккаунта', exact: true }),
    ).toBeVisible();
    await expect(mainNav).toBeVisible();
    await expect(mainContent.getByText(ADMIN_NAME, { exact: true })).toBeVisible();
    await expect(mainContent.getByText(ADMIN_EMAIL, { exact: true })).toBeVisible();
    await expect(mainContent.getByText('Оператор платформы', { exact: true })).toBeVisible();
    await expect(mainContent.getByText('Push-уведомления')).toBeVisible();

    await accountMenuTrigger.click();
    await page.getByRole('menuitem', { name: 'Выйти', exact: true }).click();
    const logoutModal = page.getByRole('dialog', { name: 'Выход из пульта оператора' });
    await expect(logoutModal).toBeVisible();
    await logoutModal.getByRole('button', { name: 'Выйти из аккаунта', exact: true }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Вход', exact: true })).toBeVisible();
    expect(apiCalls).toContainEqual({ method: 'POST', path: '/auth/logout' });

    await page.goto('/admin/overview');
    await expect(page).toHaveURL(/\/login$/);
  });

  expect(pageErrors).toEqual([]);
});
