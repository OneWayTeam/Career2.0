import { ApiError, type AuthRepository } from '@career-nav/api-contracts';
import { normalizeAccessCode } from '@career-nav/domain';
import type {
  CareerRoadmap,
  ChildLink,
  Consent,
  Organization,
  OrgMember,
  Session,
  StudentProfile,
  User,
} from '@career-nav/shared-types';
import {
  emailSchema,
  loginSchema,
  operatorLoginSchema,
  organizationRegisterSchema,
  parentRegisterSchema,
  studentRegisterSchema,
  type LoginInput,
  type OperatorLoginInput,
  type OrganizationRegisterInput,
  type ParentRegisterInput,
  type StudentRegisterInput,
} from '@career-nav/shared-validation';
import {
  createSessionForUser,
  DEMO_TOTP_CODE,
  getMockDb,
  nextMockId,
  setMockCurrentUser,
} from './seedData';

function cloneSession(session: Session): Session {
  return {
    ...session,
    user: {
      ...session.user,
      orgSubRoles: [...session.user.orgSubRoles],
    },
  };
}

function findUserByEmail(rawEmail: string): User | undefined {
  const db = getMockDb();
  const normalized = rawEmail.trim().toLowerCase();
  const direct = db.users.find((u) => u.email.toLowerCase() === normalized);
  if (direct) {
    return direct;
  }
  const aliasUserId = db.emailAliases[normalized];
  if (aliasUserId) {
    return db.users.find((u) => u.id === aliasUserId);
  }
  return undefined;
}

function buildInitialStudentRoadmap(studentId: string): CareerRoadmap {
  const roadmapId = nextMockId('roadmap');
  const nowIso = new Date().toISOString();
  return {
    id: roadmapId,
    studentId,
    currentGoalTitle: 'Определить приоритетное направление подготовки ГУАП',
    completionPercent: 0,
    updatedAt: nowIso,
    steps: [
      {
        id: `${roadmapId}_s1`,
        roadmapId,
        order: 1,
        title: 'Профориентационная диагностика ГУАП',
        description: 'Ответьте на 10 вопросов и получите карту сильных компетенций.',
        category: 'DIAGNOSTIC',
        status: 'ACTIVE',
        targetRoute: 'Diagnostics',
        xpReward: 100,
      },
      {
        id: `${roadmapId}_s2`,
        roadmapId,
        order: 2,
        title: 'Выбор направлений подготовки',
        description: 'Сравните специальности Колледжа ГУАП по проходному баллу аттестата.',
        category: 'SPECIALTY',
        status: 'LOCKED',
        targetRoute: 'Specialties',
        xpReward: 80,
      },
      {
        id: `${roadmapId}_s3`,
        roadmapId,
        order: 3,
        title: 'Первая профессиональная проба',
        description: 'Пройдите практический курс от кафедры или индустриального партнёра.',
        category: 'TRIAL',
        status: 'LOCKED',
        targetRoute: 'Trials',
        xpReward: 150,
      },
      {
        id: `${roadmapId}_s4`,
        roadmapId,
        order: 4,
        title: 'Задание с экспертной проверкой',
        description: 'Получите разбор вашего решения от преподавателя ГУАП.',
        category: 'TRIAL',
        status: 'LOCKED',
        targetRoute: 'Trials',
        xpReward: 150,
      },
      {
        id: `${roadmapId}_s5`,
        roadmapId,
        order: 5,
        title: 'Калькулятор поступления и заявка абитуриента',
        description: 'Оцените шансы на бюджет и контракт по среднему баллу аттестата.',
        category: 'ADMISSION',
        status: 'LOCKED',
        targetRoute: 'AdmissionCalculator',
        xpReward: 120,
      },
      {
        id: `${roadmapId}_s6`,
        roadmapId,
        order: 6,
        title: 'Витрина стажировок партнёров ГУАП',
        description: 'Откликнитесь на стажировку после подтверждения статуса поступления.',
        category: 'CAREER',
        status: 'LOCKED',
        targetRoute: 'Vacancies',
        xpReward: 200,
      },
    ],
  };
}

export const mockAuthRepository: AuthRepository = {
  async login(input: LoginInput): Promise<Session> {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Проверьте введённые данные для входа',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const user = findUserByEmail(parsed.data.email);
    if (!user) {
      throw new ApiError({
        code: 'UNAUTHORIZED',
        message: 'Неверный адрес электронной почты или пароль',
        statusCode: 401,
      });
    }

    const expectedPassword = db.passwordsByUserId[user.id];
    if (expectedPassword && expectedPassword !== parsed.data.password) {
      throw new ApiError({
        code: 'UNAUTHORIZED',
        message: 'Неверный адрес электронной почты или пароль',
        statusCode: 401,
      });
    }

    if (user.role === 'PLATFORM_ADMIN') {
      throw new ApiError({
        code: 'MFA_REQUIRED',
        message: 'Для входа оператора платформы используйте экран входа с кодом 2FA',
        statusCode: 403,
      });
    }

    setMockCurrentUser(user.id);
    return cloneSession(createSessionForUser(user, false));
  },

  async operatorLogin(input: OperatorLoginInput): Promise<Session> {
    const parsed = operatorLoginSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Проверьте данные операторского входа',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const user = findUserByEmail(parsed.data.email);
    const expectedPassword = user ? db.passwordsByUserId[user.id] : undefined;

    if (!user || user.role !== 'PLATFORM_ADMIN' || expectedPassword !== parsed.data.password) {
      throw new ApiError({
        code: 'UNAUTHORIZED',
        message: 'Неверные учётные данные оператора платформы',
        statusCode: 401,
      });
    }

    if (parsed.data.totpCode !== DEMO_TOTP_CODE) {
      throw new ApiError({
        code: 'UNAUTHORIZED',
        message: 'Неверный одноразовый код 2FA',
        statusCode: 401,
      });
    }

    setMockCurrentUser(user.id);
    db.auditLogs.unshift({
      id: nextMockId('aud'),
      actorUserId: user.id,
      actorRole: 'PLATFORM_ADMIN',
      action: 'OPERATOR_LOGIN_MFA',
      targetType: 'USER',
      targetId: user.id,
      severity: 'INFO',
      metadata: { mfaVerified: true },
      createdAt: new Date().toISOString(),
    });

    return cloneSession(createSessionForUser(user, true));
  },

  async registerStudent(input: StudentRegisterInput): Promise<Session> {
    const parsed = studentRegisterSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Проверьте поля регистрации ученика',
        statusCode: 400,
      });
    }

    if (findUserByEmail(parsed.data.email)) {
      throw new ApiError({
        code: 'CONFLICT',
        message: 'Пользователь с такой электронной почтой уже зарегистрирован',
        statusCode: 409,
      });
    }

    const db = getMockDb();
    const nowIso = new Date().toISOString();
    const userId = nextMockId('user_student');

    const newUser: User = {
      id: userId,
      email: parsed.data.email.trim().toLowerCase(),
      fullName: parsed.data.fullName.trim(),
      role: 'STUDENT',
      orgSubRoles: [],
      emailVerified: false,
      mfaEnabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const newProfile: StudentProfile = {
      userId,
      birthDate: '2009-01-01',
      isMinor: true,
      educationStage: 'SCHOOL',
      gradeOrCourse: '10 класс',
      city: 'Санкт-Петербург',
      region: 'Санкт-Петербург',
      gpaOrExamScore: 0,
      interests: [],
      onboardingCompleted: false,
      enrollmentStatus: 'NOT_APPLIED',
      xp: 0,
      level: 1,
    };

    db.users.push(newUser);
    db.passwordsByUserId[userId] = parsed.data.password;
    db.studentProfiles[userId] = newProfile;
    db.roadmapsByStudentId[userId] = buildInitialStudentRoadmap(userId);
    db.trialProgressByStudent[userId] = {};
    db.savedVacancyIdsByStudent[userId] = [];
    db.notificationPrefsByUserId[userId] = {
      learning: true,
      admission: true,
      parentConsent: true,
      system: true,
      pushEnabled: true,
      emailEnabled: true,
    };

    const privacyDoc = db.legalDocuments.find((d) => d.type === 'PRIVACY_POLICY' && d.isCurrent);
    if (privacyDoc) {
      const signedConsent: Consent = {
        id: nextMockId('cons'),
        documentId: privacyDoc.id,
        documentType: privacyDoc.type,
        documentVersion: privacyDoc.version,
        subjectUserId: userId,
        signerUserId: userId,
        status: 'SIGNED',
        signedAt: nowIso,
      };
      db.consents.push(signedConsent);
    }

    setMockCurrentUser(userId);
    return cloneSession(createSessionForUser(newUser, false));
  },

  async registerParent(input: ParentRegisterInput): Promise<Session> {
    const parsed = parentRegisterSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Проверьте поля регистрации родителя',
        statusCode: 400,
      });
    }

    if (findUserByEmail(parsed.data.email)) {
      throw new ApiError({
        code: 'CONFLICT',
        message: 'Пользователь с такой электронной почтой уже зарегистрирован',
        statusCode: 409,
      });
    }

    const db = getMockDb();
    const normalizedCode = normalizeAccessCode(parsed.data.childAccessCode);
    const accessCode = db.accessCodes.find(
      (item) =>
        item.code === normalizedCode && !item.revokedAt && Date.parse(item.expiresAt) > Date.now(),
    );

    if (!accessCode) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Код доступа ребёнка не найден, отозван или истёк',
        statusCode: 404,
      });
    }

    const studentUser = db.users.find((u) => u.id === accessCode.studentId);
    const studentProfile = db.studentProfiles[accessCode.studentId];
    if (!studentUser || !studentProfile) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Профиль ученика для данного кода доступа не найден',
        statusCode: 404,
      });
    }

    const nowIso = new Date().toISOString();
    const parentId = nextMockId('user_parent');

    const parentUser: User = {
      id: parentId,
      email: parsed.data.email.trim().toLowerCase(),
      fullName: parsed.data.fullName.trim(),
      role: 'PARENT',
      orgSubRoles: [],
      emailVerified: false,
      mfaEnabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const link: ChildLink = {
      id: nextMockId('clink'),
      parentId,
      studentId: studentUser.id,
      studentName: studentUser.fullName,
      studentStage: studentProfile.educationStage,
      visibilityScope: {
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      },
      status: 'ACTIVE',
      linkedAt: nowIso,
    };

    accessCode.usedAt = nowIso;
    db.users.push(parentUser);
    db.passwordsByUserId[parentId] = parsed.data.password;
    db.parentProfiles[parentId] = {
      userId: parentId,
      linkedChildIds: [studentUser.id],
      activeChildId: studentUser.id,
    };
    db.childLinks.push(link);

    const minorDoc = db.legalDocuments.find((d) => d.type === 'MINOR_DATA_CONSENT' && d.isCurrent);
    if (minorDoc) {
      db.consents.push({
        id: nextMockId('cons'),
        documentId: minorDoc.id,
        documentType: minorDoc.type,
        documentVersion: minorDoc.version,
        subjectUserId: studentUser.id,
        signerUserId: parentId,
        status: 'PENDING',
      });
    }

    db.notifications.unshift({
      id: nextMockId('notif'),
      userId: studentUser.id,
      category: 'PARENT_CONSENT',
      title: 'Подключён аккаунт родителя',
      body: `${parentUser.fullName} привязал(а) профиль по коду доступа ${normalizedCode}.`,
      status: 'UNREAD',
      createdAt: nowIso,
    });

    setMockCurrentUser(parentId);
    return cloneSession(createSessionForUser(parentUser, false));
  },

  async registerOrganization(input: OrganizationRegisterInput): Promise<Session> {
    const parsed = organizationRegisterSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Проверьте реквизиты организации',
        statusCode: 400,
      });
    }

    if (findUserByEmail(parsed.data.email)) {
      throw new ApiError({
        code: 'CONFLICT',
        message: 'Пользователь с такой электронной почтой уже зарегистрирован',
        statusCode: 409,
      });
    }

    const db = getMockDb();
    if (db.organizations.some((org) => org.inn === parsed.data.inn.trim())) {
      throw new ApiError({
        code: 'CONFLICT',
        message: 'Организация с указанным ИНН уже зарегистрирована на платформе',
        statusCode: 409,
      });
    }

    const nowIso = new Date().toISOString();
    const orgId = nextMockId('org');
    const userId = nextMockId('user_org');

    const newOrg: Organization = {
      id: orgId,
      shortName: parsed.data.shortName.trim(),
      fullName: parsed.data.fullName.trim(),
      inn: parsed.data.inn.trim(),
      city: parsed.data.city.trim(),
      authorityDocumentUrl: parsed.data.authorityDocumentUrl,
      verificationStatus: 'PENDING',
    };

    const newUser: User = {
      id: userId,
      email: parsed.data.email.trim().toLowerCase(),
      fullName: parsed.data.contactFullName.trim(),
      role: 'ORGANIZATION',
      orgSubRoles: ['ORG_ADMIN'],
      activeOrgSubRole: 'ORG_ADMIN',
      organizationId: orgId,
      emailVerified: false,
      mfaEnabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const newMember: OrgMember = {
      id: nextMockId('mem'),
      userId,
      organizationId: orgId,
      fullName: newUser.fullName,
      email: newUser.email,
      subRoles: ['ORG_ADMIN'],
      status: 'ACTIVE',
      invitedAt: nowIso,
    };

    db.organizations.push(newOrg);
    db.users.push(newUser);
    db.passwordsByUserId[userId] = parsed.data.password;
    db.orgMembers.push(newMember);

    db.auditLogs.unshift({
      id: nextMockId('aud'),
      actorUserId: userId,
      actorRole: 'ORGANIZATION',
      action: 'ORGANIZATION_APPLICATION_SUBMITTED',
      targetType: 'ORGANIZATION',
      targetId: orgId,
      severity: 'INFO',
      metadata: { inn: newOrg.inn, shortName: newOrg.shortName },
      createdAt: nowIso,
    });

    setMockCurrentUser(userId);
    return cloneSession(createSessionForUser(newUser, false));
  },

  async refreshSession(refreshToken: string): Promise<Session> {
    const db = getMockDb();
    const existing = db.sessionsByRefreshToken[refreshToken];
    if (!existing) {
      throw new ApiError({
        code: 'SESSION_EXPIRED',
        message: 'Сессия истекла, войдите повторно',
        statusCode: 401,
      });
    }
    delete db.sessionsByRefreshToken[refreshToken];
    const freshUser = db.users.find((u) => u.id === existing.user.id) ?? existing.user;
    setMockCurrentUser(freshUser.id);
    return cloneSession(createSessionForUser(freshUser, existing.mfaVerified));
  },

  async requestPasswordReset(email: string): Promise<{ sent: boolean }> {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Укажите корректную почту',
        statusCode: 400,
      });
    }
    return { sent: true };
  },

  async verifyEmail(token: string): Promise<{ verified: boolean }> {
    if (!token || token.trim().length < 3) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Недействительная ссылка подтверждения электронной почты',
        statusCode: 400,
      });
    }
    const db = getMockDb();
    const currentUser = db.users.find((u) => u.id === db.currentUserId);
    if (currentUser) {
      currentUser.emailVerified = true;
      currentUser.updatedAt = new Date().toISOString();
    }
    return { verified: true };
  },

  async logout(): Promise<void> {
    setMockCurrentUser(null);
  },
};
