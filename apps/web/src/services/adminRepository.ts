import { z } from 'zod';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/store/authStore';

export const adminQueryKeys = {
  dashboard: ['admin-dashboard'] as const,
  organizations: ['admin-organizations'] as const,
  users: ['admin-users'] as const,
};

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

const refreshTokensSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1).optional(),
  expiresIn: z.number().int().positive(),
  user: z.object({
    id: z.string().min(1),
    email: z.string().optional(),
    fullName: z.string().optional(),
    role: z.enum(['STUDENT', 'PARENT', 'ORG_MEMBER', 'PLATFORM_ADMIN']).optional(),
  }),
});

export interface AdminSessionExtension {
  extended: true;
  sessionTtlMinutes: number;
  expiresAt: string;
}

const DEFAULT_OPERATOR_TTL_MINUTES = 30;

export const adminDemoData = {
  getDashboard(): AdminDashboard {
    return {
      generatedAt: new Date().toISOString(),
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
        total: 19,
        pending: 3,
        approved: 14,
        rejected: 2,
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
};

export const adminRepository = {
  async getDashboard(signal?: AbortSignal): Promise<AdminDashboard> {
    return apiClient.request('/admin/dashboard', adminDashboardSchema, { signal });
  },

  async extendOperatorSession(): Promise<AdminSessionExtension> {
    const authState = useAuthStore.getState();
    const expiresAt = new Date(Date.now() + DEFAULT_OPERATOR_TTL_MINUTES * 60_000).toISOString();

    if (authState.session?.source === 'mock') {
      return {
        extended: true,
        sessionTtlMinutes: DEFAULT_OPERATOR_TTL_MINUTES,
        expiresAt,
      };
    }

    // Web sessions rotate the HttpOnly refresh cookie via POST /auth/refresh and refresh the in-memory access token.
    const tokens = await apiClient.request('/auth/refresh', refreshTokensSchema, {
      method: 'POST',
      body: {},
      cookieOnly: true,
    });
    apiClient.acceptToken(tokens);

    if (authState.user && authState.session && tokens.user.id === authState.user.id) {
      const updatedUser = {
        ...authState.user,
        ...(tokens.user.fullName ? { fullName: tokens.user.fullName } : {}),
        ...(tokens.user.email ? { email: tokens.user.email } : {}),
      };
      useAuthStore.setState({
        user: updatedUser,
        session: {
          ...authState.session,
          user: updatedUser,
        },
      });
    }

    return {
      extended: true,
      sessionTtlMinutes: DEFAULT_OPERATOR_TTL_MINUTES,
      expiresAt,
    };
  },
};
