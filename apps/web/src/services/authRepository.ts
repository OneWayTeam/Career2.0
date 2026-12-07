import { ApiError } from '@career-nav/api-contracts';
import type { User } from '@career-nav/shared-types';
import type {
  LoginInput,
  OperatorLoginInput,
  OrganizationRegisterInput,
  ParentRegisterInput,
  StudentRegisterInput,
} from '@career-nav/shared-validation';
import { z } from 'zod';
import { apiClient } from './apiClient';

export type RegisterPayload =
  | ({ role: 'STUDENT' } & StudentRegisterInput)
  | ({ role: 'PARENT' } & ParentRegisterInput)
  | ({ role: 'ORGANIZATION' } & OrganizationRegisterInput);

export const organizationSubRole = z.enum([
  'ORG_ADMIN',
  'METHODIST',
  'TEACHER_REVIEWER',
  'CURATOR',
  'ADMISSIONS_CAREER',
]);

const organizationVerification = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']);
export type OrganizationVerification = z.infer<typeof organizationVerification>;

const backendRole = z.enum(['STUDENT', 'PARENT', 'ORG_MEMBER', 'PLATFORM_ADMIN']);
const tokensSchema = z.object({
  accessToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
  sessionExpiresAt: z.string().optional(),
  idleTimeoutMinutes: z.number().int().positive().optional(),
  mfaVerified: z.boolean().optional(),
  user: z.object({ id: z.string(), role: backendRole }),
});

const profileSchema = z.object({
  id: z.string(),
  email: z.string(),
  fullName: z.string(),
  role: backendRole,
  status: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  phone: z.string().nullish(),
  emailVerifiedAt: z.string().nullish(),
  sessionExpiresAt: z.string().nullish(),
  studentProfile: z
    .object({
      birthDate: z.string().nullable().optional(),
      educationStage: z.string().nullable().optional(),
      gradeOrCourse: z.string().nullable().optional(),
      city: z.string().nullable().optional(),
      region: z.string().nullable().optional(),
      onboardingCompleted: z.boolean().optional(),
      xp: z.number().optional(),
      level: z.number().optional(),
    })
    .nullish(),
  parentProfile: z.object({ activeChildId: z.string().nullable() }).nullish(),
  orgMemberships: z.array(
    z.object({
      organizationId: z.string(),
      subRoles: z.array(organizationSubRole),
      activeSubRole: organizationSubRole.nullable(),
      status: z.string(),
      organization: z.object({ verificationStatus: organizationVerification }),
    }),
  ),
});

function mapProfile(profile: z.infer<typeof profileSchema>) {
  const membership =
    profile.role === 'ORG_MEMBER'
      ? (profile.orgMemberships.find(
          (item) =>
            item.status === 'ACTIVE' &&
            item.subRoles.length > 0 &&
            item.organization.verificationStatus === 'APPROVED',
        ) ??
        profile.orgMemberships.find((item) => item.status === 'ACTIVE' && item.subRoles.length > 0))
      : undefined;
  const approvedSubRole = membership?.activeSubRole;
  const activeOrgSubRole =
    approvedSubRole && membership.subRoles.includes(approvedSubRole)
      ? approvedSubRole
      : membership?.subRoles[0];
  const user: User = {
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    role: profile.role === 'ORG_MEMBER' ? 'ORGANIZATION' : profile.role,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
    phone: profile.phone ?? undefined,
    emailVerified: Boolean(profile.emailVerifiedAt),
    mfaEnabled: profile.role === 'PLATFORM_ADMIN',
    organizationId: membership?.organizationId,
    orgSubRoles: membership?.subRoles ?? [],
    activeOrgSubRole,
  };

  return {
    user,
    organizationVerification: membership?.organization.verificationStatus,
    onboardingCompleted:
      user.role === 'STUDENT' ? (profile.studentProfile?.onboardingCompleted ?? true) : true,
    selectedChildId: user.role === 'PARENT' ? (profile.parentProfile?.activeChildId ?? null) : null,
    sessionExpiresAt: profile.sessionExpiresAt ?? null,
  };
}

async function getProfile(expectedId?: string) {
  const profile = await apiClient.request('/me', profileSchema);
  if (profile.status !== 'ACTIVE' || (expectedId && profile.id !== expectedId)) {
    throw new ApiError({ code: 'SESSION_EXPIRED', statusCode: 401, message: 'Сессия завершена' });
  }
  apiClient.setPrincipal(profile.id);
  if (profile.sessionExpiresAt) {
    apiClient.setSessionExpiresAt(profile.sessionExpiresAt);
  }
  return mapProfile(profile);
}

async function authenticate(path: string, body: object) {
  const tokens = await apiClient.request(path, tokensSchema, {
    method: 'POST',
    public: true,
    body,
  });
  if (tokens.user.role === 'PLATFORM_ADMIN' && tokens.mfaVerified !== true) {
    throw new ApiError({
      code: 'MFA_REQUIRED',
      statusCode: 401,
      message: 'Войдите через форму для оператора',
    });
  }
  apiClient.acceptToken(tokens);
  return getProfile(tokens.user.id);
}

export const authRepository = {
  restore: getProfile,
  login: (input: LoginInput) => authenticate('/auth/login', input),
  operatorLogin: (input: OperatorLoginInput) => authenticate('/auth/operator/login', input),
  register(payload: RegisterPayload) {
    if (payload.role === 'ORGANIZATION') {
      return authenticate('/auth/register', {
        email: payload.email,
        password: payload.password,
        fullName: payload.contactFullName,
        role: 'ORG_MEMBER',
        organization: {
          shortName: payload.shortName,
          fullName: payload.fullName,
          inn: payload.inn,
          city: payload.city,
        },
      });
    }
    return authenticate('/auth/register', {
      email: payload.email,
      password: payload.password,
      fullName: payload.fullName,
      role: payload.role,
      ...(payload.role === 'PARENT' && { childLinkCode: payload.childAccessCode }),
    });
  },
  registerInvitedStaff(input: {
    fullName: string;
    email: string;
    password: string;
    inviteToken: string;
  }) {
    return authenticate('/auth/register', {
      email: input.email,
      password: input.password,
      fullName: input.fullName,
      role: 'ORG_MEMBER',
      inviteToken: input.inviteToken,
    });
  },
  async refreshSession() {
    const refreshed = await apiClient.refreshSession();
    return getProfile(refreshed.user?.id);
  },
  async requestPasswordReset(email: string) {
    await apiClient.request('/auth/forgot-password', z.unknown(), {
      method: 'POST',
      public: true,
      body: { email },
    });
  },
  async resetPassword(input: { token: string; newPassword: string }) {
    await apiClient.request('/auth/reset-password', z.unknown(), {
      method: 'POST',
      public: true,
      body: input,
    });
  },
  async logout() {
    await apiClient.request('/auth/logout', z.unknown(), {
      method: 'POST',
      body: {},
      cookieOnly: true,
    });
  },
};
