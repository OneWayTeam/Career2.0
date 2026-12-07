import { z } from 'zod';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/store/authStore';

export const adminQueryKeys = {
  dashboard: ['admin-dashboard'] as const,
  organizations: ['admin-organizations'] as const,
  organizationsList: (params: AdminOrganizationsListParams) =>
    ['admin-organizations', params] as const,
  users: ['admin-users'] as const,
  usersList: (params: AdminUsersListParams) => ['admin-users', params] as const,
};

export type AdminOrgVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export interface AdminOrganizationsListParams {
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
  search?: string;
  page?: number;
  pageSize?: number;
}

const adminUserRoleSchema = z.enum(['STUDENT', 'PARENT', 'ORG_MEMBER', 'PLATFORM_ADMIN']);

export type AdminUserRole = z.infer<typeof adminUserRoleSchema>;

export type AdminUserStatusFilter = 'ACTIVE' | 'BLOCKED';

export interface AdminUsersListParams {
  search?: string;
  role?: AdminUserRole;
  status?: AdminUserStatusFilter;
  page?: number;
  pageSize?: number;
}

const adminDashboardSchema = z.object({
  generatedAt: z.string(),
  users: z.object({
    total: z.number().int().nonnegative(),
    active: z.number().int().nonnegative(),
    blocked: z.number().int().nonnegative(),
    byRole: z.object({
      STUDENT: z.number().int().nonnegative(),
      PARENT: z.number().int().nonnegative(),
      ORG_MEMBER: z.number().int().nonnegative(),
      PLATFORM_ADMIN: z.number().int().nonnegative(),
    }),
    activeStudents: z.number().int().nonnegative(),
  }),
  organizations: z.object({
    total: z.number().int().nonnegative(),
    pending: z.number().int().nonnegative(),
    approved: z.number().int().nonnegative(),
    rejected: z.number().int().nonnegative(),
  }),
  ai: z.object({
    totalRequests: z.number().int().nonnegative(),
    requestsLast7Days: z.number().int().nonnegative(),
    avgLatencyMs: z.number().nonnegative(),
    fallbackRatePercent: z.number().nonnegative(),
    errorCount: z.number().int().nonnegative(),
  }),
  content: z.object({
    diagnosticQuestionsCount: z.number().int().nonnegative(),
    activeLegalDocumentsCount: z.number().int().nonnegative(),
  }),
  audit: z.object({
    totalLast24h: z.number().int().nonnegative(),
    criticalLast24h: z.number().int().nonnegative(),
  }),
  sessionTtlMinutes: z.number().int().positive(),
});

export type AdminDashboard = z.infer<typeof adminDashboardSchema>;

const adminOrganizationItemSchema = z.object({
  id: z.string(),
  shortName: z.string(),
  fullName: z.string(),
  inn: z.string(),
  ogrn: z.string().nullable(),
  city: z.string(),
  verificationStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']),
  verifiedAt: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  contactName: z.string().nullable(),
  membersCount: z.number().int().nonnegative(),
  specialtiesCount: z.number().int().nonnegative(),
  coursesCount: z.number().int().nonnegative(),
  programsCount: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});

export type AdminOrganizationItem = z.infer<typeof adminOrganizationItemSchema>;

const adminOrganizationsCountsSchema = z.object({
  all: z.number().int().nonnegative(),
  pending: z.number().int().nonnegative(),
  approved: z.number().int().nonnegative(),
  rejected: z.number().int().nonnegative(),
});

export type AdminOrganizationsCounts = z.infer<typeof adminOrganizationsCountsSchema>;

const adminOrganizationsListSchema = z.object({
  items: z.array(adminOrganizationItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalPages: z.number().int().positive().optional(),
  counts: adminOrganizationsCountsSchema,
});

export type AdminOrganizationsList = z.infer<typeof adminOrganizationsListSchema>;

const adminOrganizationMutationResponseSchema = z.union([
  adminOrganizationItemSchema.extend({
    counts: adminOrganizationsCountsSchema.optional(),
  }),
  z.object({
    organization: adminOrganizationItemSchema,
    counts: adminOrganizationsCountsSchema.optional(),
  }),
]);

export type AdminOrganizationMutationResult = AdminOrganizationItem & {
  counts?: AdminOrganizationsCounts;
};

function normalizeOrganizationMutationResponse(
  payload: z.infer<typeof adminOrganizationMutationResponseSchema>,
): AdminOrganizationMutationResult {
  if ('organization' in payload) {
    return {
      ...payload.organization,
      ...(payload.counts ? { counts: payload.counts } : {}),
    };
  }
  return payload;
}

const adminUserItemSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  role: adminUserRoleSchema,
  status: z.string(),
  isBlocked: z.boolean(),
  organizationName: z.string().nullable(),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
});

export type AdminUserItem = z.infer<typeof adminUserItemSchema>;

const adminUsersCountsByRoleSchema = z.object({
  ALL: z.number().int().nonnegative(),
  STUDENT: z.number().int().nonnegative(),
  PARENT: z.number().int().nonnegative(),
  ORG_MEMBER: z.number().int().nonnegative(),
  PLATFORM_ADMIN: z.number().int().nonnegative(),
});

export type AdminUsersCountsByRole = z.infer<typeof adminUsersCountsByRoleSchema>;

const adminUsersCountsByStatusSchema = z.object({
  ALL: z.number().int().nonnegative(),
  ACTIVE: z.number().int().nonnegative(),
  BLOCKED: z.number().int().nonnegative(),
});

export type AdminUsersCountsByStatus = z.infer<typeof adminUsersCountsByStatusSchema>;

const adminUsersListSchema = z.object({
  items: z.array(adminUserItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  countsByRole: adminUsersCountsByRoleSchema,
  countsByStatus: adminUsersCountsByStatusSchema,
});

export type AdminUsersList = z.infer<typeof adminUsersListSchema>;

const adminUserStatusMutationResponseSchema = z.union([
  adminUserItemSchema.extend({
    countsByStatus: adminUsersCountsByStatusSchema.optional(),
  }),
  z.object({
    user: adminUserItemSchema,
    countsByStatus: adminUsersCountsByStatusSchema.optional(),
  }),
]);

export type AdminUserStatusMutationResult = AdminUserItem & {
  countsByStatus?: AdminUsersCountsByStatus;
};

function normalizeUserStatusMutationResponse(
  payload: z.infer<typeof adminUserStatusMutationResponseSchema>,
): AdminUserStatusMutationResult {
  if ('user' in payload) {
    return {
      ...payload.user,
      ...(payload.countsByStatus ? { countsByStatus: payload.countsByStatus } : {}),
    };
  }
  return payload;
}

export interface AdminSessionExtension {
  extended: true;
  sessionTtlMinutes: number;
  expiresAt: string;
}

const DEFAULT_OPERATOR_TTL_MINUTES = 30;

const INITIAL_DEMO_ORGANIZATIONS: readonly AdminOrganizationItem[] = [
  {
    id: 'demo-org-guap-college',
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
    id: 'demo-org-nevsky-it',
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
    id: 'demo-org-pribor',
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
    id: 'demo-org-adt',
    shortName: 'Академия цифровых технологий',
    fullName: 'ГБНОУ «Академия цифровых технологий» Санкт-Петербурга',
    inn: '7813264891',
    ogrn: '1177847199201',
    city: 'Санкт-Петербург',
    verificationStatus: 'APPROVED',
    verifiedAt: '2026-10-08T08:40:00.000Z',
    rejectionReason: null,
    contactName: 'Дмитрий Ковалёв',
    contactEmail: 'partners@adtspb.ru',
    contactPhone: '+7 (812) 679-24-30',
    membersCount: 8,
    specialtiesCount: 4,
    coursesCount: 5,
    programsCount: 9,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-11-18T16:30:00.000Z',
  },
  {
    id: 'demo-org-orbita',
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

const INITIAL_DEMO_USERS: readonly AdminUserItem[] = [
  {
    id: 'demo-PLATFORM_ADMIN',
    fullName: 'Оператор платформы',
    email: 'demo@guap.example',
    phone: '+7 (812) 494-70-01',
    role: 'PLATFORM_ADMIN',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-07T08:40:00.000Z',
    createdAt: '2026-08-15T09:00:00.000Z',
  },
  {
    id: 'admin-user-1',
    fullName: 'Сергей Волков',
    email: 'admin@guap-demo.ru',
    phone: '+7 (812) 494-70-02',
    role: 'PLATFORM_ADMIN',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-07T07:55:00.000Z',
    createdAt: '2026-08-20T10:15:00.000Z',
  },
  {
    id: 'demo-student-1',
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
    id: 'demo-student-2',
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
    id: 'demo-student-3',
    fullName: 'Дарья Смирнова',
    email: 'daria.smirnova@spb-edu.ru',
    phone: null,
    role: 'STUDENT',
    status: 'SUSPENDED',
    isBlocked: true,
    organizationName: null,
    lastLoginAt: '2026-11-28T13:20:00.000Z',
    createdAt: '2026-09-24T09:45:00.000Z',
  },
  {
    id: 'demo-student-4',
    fullName: 'Никита Лебедев',
    email: 'n.lebedev@school-spb.ru',
    phone: '+7 (952) 201-77-11',
    role: 'STUDENT',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-06T12:15:00.000Z',
    createdAt: '2026-10-03T15:10:00.000Z',
  },
  {
    id: 'demo-parent-1',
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
    id: 'demo-parent-2',
    fullName: 'Андрей Орлов',
    email: 'andrey.orlov@mail-demo.ru',
    phone: '+7 (911) 834-55-01',
    role: 'PARENT',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: null,
    lastLoginAt: '2026-12-04T20:10:00.000Z',
    createdAt: '2026-09-19T08:30:00.000Z',
  },
  {
    id: 'demo-parent-3',
    fullName: 'Ольга Павлова',
    email: 'olga.pavlova@mail-demo.ru',
    phone: '+7 (905) 740-19-82',
    role: 'PARENT',
    status: 'LOCKED',
    isBlocked: true,
    organizationName: null,
    lastLoginAt: '2026-11-19T10:00:00.000Z',
    createdAt: '2026-10-12T12:00:00.000Z',
  },
  {
    id: 'demo-org-member-1',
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
  {
    id: 'demo-org-member-2',
    fullName: 'Алексей Морозов',
    email: 'admissions@nevsky-it.edu.ru',
    phone: '+7 (812) 560-44-12',
    role: 'ORG_MEMBER',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: 'ИТ-Колледж Невского района',
    lastLoginAt: '2026-12-05T15:30:00.000Z',
    createdAt: '2026-12-02T14:25:00.000Z',
  },
  {
    id: 'demo-org-member-3',
    fullName: 'Дмитрий Ковалёв',
    email: 'partners@adtspb.ru',
    phone: '+7 (812) 679-24-30',
    role: 'ORG_MEMBER',
    status: 'ACTIVE',
    isBlocked: false,
    organizationName: 'Академия цифровых технологий',
    lastLoginAt: null,
    createdAt: '2026-10-01T10:15:00.000Z',
  },
];

function cloneDemoOrganizations(): AdminOrganizationItem[] {
  return INITIAL_DEMO_ORGANIZATIONS.map((org) => ({ ...org }));
}

function cloneDemoUsers(): AdminUserItem[] {
  return INITIAL_DEMO_USERS.map((user) => ({ ...user }));
}

let demoOrganizations: AdminOrganizationItem[] = cloneDemoOrganizations();
let demoUsers: AdminUserItem[] = cloneDemoUsers();

const INITIAL_DEMO_BLOCKED_USERS_COUNT = INITIAL_DEMO_USERS.filter((u) => u.isBlocked).length;

function computeDemoOrganizationCounts(): AdminOrganizationsCounts {
  return {
    all: demoOrganizations.length,
    pending: demoOrganizations.filter((item) => item.verificationStatus === 'PENDING').length,
    approved: demoOrganizations.filter((item) => item.verificationStatus === 'APPROVED').length,
    rejected: demoOrganizations.filter((item) => item.verificationStatus === 'REJECTED').length,
  };
}

function computeDemoUserCountsByRole(): AdminUsersCountsByRole {
  return {
    ALL: demoUsers.length,
    STUDENT: demoUsers.filter((item) => item.role === 'STUDENT').length,
    PARENT: demoUsers.filter((item) => item.role === 'PARENT').length,
    ORG_MEMBER: demoUsers.filter((item) => item.role === 'ORG_MEMBER').length,
    PLATFORM_ADMIN: demoUsers.filter((item) => item.role === 'PLATFORM_ADMIN').length,
  };
}

function computeDemoUserCountsByStatus(): AdminUsersCountsByStatus {
  const blocked = demoUsers.filter((item) => item.isBlocked).length;
  return {
    ALL: demoUsers.length,
    ACTIVE: demoUsers.length - blocked,
    BLOCKED: blocked,
  };
}

export function resetDemoAdminState(): void {
  demoOrganizations = cloneDemoOrganizations();
  demoUsers = cloneDemoUsers();
}

export const adminDemoData = {
  getDashboard(): AdminDashboard {
    const counts = computeDemoOrganizationCounts();
    const blockedDelta =
      demoUsers.filter((item) => item.isBlocked).length - INITIAL_DEMO_BLOCKED_USERS_COUNT;
    return {
      generatedAt: new Date().toISOString(),
      users: {
        total: 1248,
        active: Math.max(0, 1236 - blockedDelta),
        blocked: Math.max(0, 12 + blockedDelta),
        byRole: {
          STUDENT: 842,
          PARENT: 318,
          ORG_MEMBER: 81,
          PLATFORM_ADMIN: 7,
        },
        activeStudents: 794,
      },
      organizations: {
        total: counts.all,
        pending: counts.pending,
        approved: counts.approved,
        rejected: counts.rejected,
      },
      ai: {
        totalRequests: 4820,
        requestsLast7Days: 612,
        avgLatencyMs: 640,
        fallbackRatePercent: 2.4,
        errorCount: 5,
      },
      content: {
        diagnosticQuestionsCount: 48,
        activeLegalDocumentsCount: 4,
      },
      audit: {
        totalLast24h: 184,
        criticalLast24h: 1,
      },
      sessionTtlMinutes: DEFAULT_OPERATOR_TTL_MINUTES,
    };
  },

  listOrganizations(params: AdminOrganizationsListParams = {}): AdminOrganizationsList {
    const query = params.search?.trim().toLowerCase() ?? '';
    const page = params.page && params.page > 0 ? params.page : 1;
    const pageSize = params.pageSize && params.pageSize > 0 ? params.pageSize : 20;

    const counts = computeDemoOrganizationCounts();

    const filtered = demoOrganizations.filter((org) => {
      if (params.status && org.verificationStatus !== params.status) return false;
      if (!query) return true;
      return (
        org.shortName.toLowerCase().includes(query) ||
        org.fullName.toLowerCase().includes(query) ||
        org.inn.toLowerCase().includes(query) ||
        org.city.toLowerCase().includes(query)
      );
    });

    const start = (page - 1) * pageSize;
    return {
      items: filtered.slice(start, start + pageSize).map((item) => ({ ...item })),
      total: filtered.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
      counts,
    };
  },

  approveOrganization(id: string): AdminOrganizationMutationResult {
    const index = demoOrganizations.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error('Организация не найдена');
    }
    const existing = demoOrganizations[index];
    if (!existing) {
      throw new Error('Организация не найдена');
    }
    const now = new Date().toISOString();
    const updated: AdminOrganizationItem = {
      ...existing,
      verificationStatus: 'APPROVED',
      verifiedAt: now,
      rejectionReason: null,
      updatedAt: now,
    };
    demoOrganizations[index] = updated;
    return {
      ...updated,
      counts: computeDemoOrganizationCounts(),
    };
  },

  rejectOrganization(id: string, reason: string): AdminOrganizationMutationResult {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      throw new Error('Укажите причину отклонения (не менее 3 символов)');
    }
    const index = demoOrganizations.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error('Организация не найдена');
    }
    const existing = demoOrganizations[index];
    if (!existing) {
      throw new Error('Организация не найдена');
    }
    const now = new Date().toISOString();
    const updated: AdminOrganizationItem = {
      ...existing,
      verificationStatus: 'REJECTED',
      verifiedAt: null,
      rejectionReason: trimmedReason,
      updatedAt: now,
    };
    demoOrganizations[index] = updated;
    return {
      ...updated,
      counts: computeDemoOrganizationCounts(),
    };
  },

  listUsers(params: AdminUsersListParams = {}): AdminUsersList {
    const query = params.search?.trim().toLowerCase() ?? '';
    const page = params.page && params.page > 0 ? params.page : 1;
    const pageSize = params.pageSize && params.pageSize > 0 ? params.pageSize : 20;

    const countsByRole = computeDemoUserCountsByRole();
    const countsByStatus = computeDemoUserCountsByStatus();

    const filtered = demoUsers.filter((user) => {
      if (params.role && user.role !== params.role) return false;
      if (params.status === 'ACTIVE' && user.isBlocked) return false;
      if (params.status === 'BLOCKED' && !user.isBlocked) return false;
      if (!query) return true;
      return (
        user.fullName.toLowerCase().includes(query) || user.email.toLowerCase().includes(query)
      );
    });

    const total = filtered.length;
    const totalPages = total === 0 ? 1 : Math.ceil(total / pageSize);
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;

    return {
      items: filtered.slice(start, start + pageSize).map((item) => ({ ...item })),
      total,
      page: safePage,
      pageSize,
      totalPages,
      countsByRole,
      countsByStatus,
    };
  },

  updateUserStatus(
    id: string,
    status: 'ACTIVE' | 'SUSPENDED',
    _reason?: string,
  ): AdminUserStatusMutationResult {
    const index = demoUsers.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error('Пользователь не найден');
    }
    const existing = demoUsers[index];
    if (!existing) {
      throw new Error('Пользователь не найден');
    }

    const currentUser = useAuthStore.getState().user;
    if (
      currentUser &&
      (currentUser.id === existing.id ||
        currentUser.email.trim().toLowerCase() === existing.email.trim().toLowerCase())
    ) {
      throw new Error('Нельзя изменить статус собственной учётной записи администратора');
    }

    const updated: AdminUserItem = {
      ...existing,
      status,
      isBlocked: status !== 'ACTIVE',
    };
    demoUsers[index] = updated;

    return {
      ...updated,
      countsByStatus: computeDemoUserCountsByStatus(),
    };
  },
};

export const adminRepository = {
  async getDashboard(signal?: AbortSignal): Promise<AdminDashboard> {
    return apiClient.request('/admin/dashboard', adminDashboardSchema, { signal });
  },

  async listOrganizations(
    params: AdminOrganizationsListParams = {},
    signal?: AbortSignal,
  ): Promise<AdminOrganizationsList> {
    const trimmedSearch = params.search?.trim();
    return apiClient.request('/admin/organizations', adminOrganizationsListSchema, {
      query: {
        status: params.status,
        search: trimmedSearch ? trimmedSearch : undefined,
        page: params.page,
        pageSize: params.pageSize,
      },
      signal,
    });
  },

  async approveOrganization(
    id: string,
    comment?: string,
    demo?: boolean,
  ): Promise<AdminOrganizationMutationResult> {
    if (demo) {
      return adminDemoData.approveOrganization(id);
    }
    const trimmedComment = comment?.trim();
    const payload = await apiClient.request(
      `/admin/organizations/${id}/approve`,
      adminOrganizationMutationResponseSchema,
      {
        method: 'POST',
        body: trimmedComment ? { comment: trimmedComment } : {},
      },
    );
    return normalizeOrganizationMutationResponse(payload);
  },

  async rejectOrganization(
    id: string,
    reason: string,
    demo?: boolean,
  ): Promise<AdminOrganizationMutationResult> {
    const trimmedReason = reason.trim();
    if (demo) {
      return adminDemoData.rejectOrganization(id, trimmedReason);
    }
    const payload = await apiClient.request(
      `/admin/organizations/${id}/reject`,
      adminOrganizationMutationResponseSchema,
      {
        method: 'POST',
        body: { reason: trimmedReason },
      },
    );
    return normalizeOrganizationMutationResponse(payload);
  },

  async listUsers(
    params: AdminUsersListParams = {},
    signal?: AbortSignal,
  ): Promise<AdminUsersList> {
    const trimmedSearch = params.search?.trim();
    return apiClient.request('/admin/users', adminUsersListSchema, {
      query: {
        search: trimmedSearch ? trimmedSearch : undefined,
        role: params.role,
        status: params.status,
        page: params.page,
        pageSize: params.pageSize,
      },
      signal,
    });
  },

  async updateUserStatus(
    id: string,
    status: 'ACTIVE' | 'SUSPENDED',
    reason?: string,
    demo?: boolean,
  ): Promise<AdminUserStatusMutationResult> {
    const trimmedReason = reason?.trim();
    if (demo) {
      return adminDemoData.updateUserStatus(id, status, trimmedReason || undefined);
    }
    const payload = await apiClient.request(
      `/admin/users/${id}/status`,
      adminUserStatusMutationResponseSchema,
      {
        method: 'PATCH',
        body: {
          status,
          ...(trimmedReason ? { reason: trimmedReason } : {}),
        },
      },
    );
    return normalizeUserStatusMutationResponse(payload);
  },

  async extendOperatorSession(): Promise<AdminSessionExtension> {
    const authState = useAuthStore.getState();
    const fallbackExpiresAt = new Date(
      Date.now() + DEFAULT_OPERATOR_TTL_MINUTES * 60_000,
    ).toISOString();

    if (authState.session?.source === 'mock') {
      return {
        extended: true,
        sessionTtlMinutes: DEFAULT_OPERATOR_TTL_MINUTES,
        expiresAt: fallbackExpiresAt,
      };
    }

    // Route manual extension through apiClient's single-flight refresh lock so it never races background 401 rotation.
    const refreshed = await apiClient.refreshSession();
    const sessionTtlMinutes = refreshed.idleTimeoutMinutes ?? DEFAULT_OPERATOR_TTL_MINUTES;
    const expiresAt =
      refreshed.sessionExpiresAt ?? new Date(Date.now() + sessionTtlMinutes * 60_000).toISOString();

    const latestAuthState = useAuthStore.getState();
    if (
      latestAuthState.user &&
      latestAuthState.session &&
      refreshed.user &&
      refreshed.user.id === latestAuthState.user.id
    ) {
      const updatedUser = {
        ...latestAuthState.user,
        ...(refreshed.user.fullName ? { fullName: refreshed.user.fullName } : {}),
        ...(refreshed.user.email ? { email: refreshed.user.email } : {}),
      };
      useAuthStore.setState({
        user: updatedUser,
        sessionExpiresAt: expiresAt,
        session: {
          ...latestAuthState.session,
          user: updatedUser,
          expiresAt,
        },
      });
    }

    return {
      extended: true,
      sessionTtlMinutes,
      expiresAt,
    };
  },
};
