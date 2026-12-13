import { ApiError } from '@career-nav/api-contracts';
import type { OrgSubRole, User, UserRole } from '@career-nav/shared-types';
import type { LoginInput, OperatorLoginInput } from '@career-nav/shared-validation';
import { create } from 'zustand';
import { env } from '@/config/env';
import { clearOperatorSessionDeadline } from '@/features/admin/operatorSessionTimer';
import { apiClient } from '@/services/apiClient';
import {
  authRepository,
  type OrganizationVerification,
  type RegisterPayload,
} from '@/services/authRepository';
import { orgStaffRepository } from '@/services/orgStaffRepository';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from './appStore';

export const isDemoMode = env.dataSource === 'mock';
type SignedInRole = Exclude<UserRole, 'GUEST'>;
type Profile = Awaited<ReturnType<typeof authRepository.restore>>;

interface WebSession {
  user: User;
  source: 'api' | 'mock';
  organizationVerification?: OrganizationVerification;
  onboardingCompleted?: boolean;
  expiresAt?: string | null;
}

interface AuthState {
  session: WebSession | null;
  user: User | null;
  activeOrgSubRole: OrgSubRole | undefined;
  sessionExpiresAt: string | null;
  status: 'idle' | 'loading' | 'guest' | 'authenticated' | 'unavailable';
  isBusy: boolean;
  restore: () => Promise<void>;
  login: (input: LoginInput) => Promise<void>;
  operatorLogin: (input: OperatorLoginInput) => Promise<void>;
  register: (input: RegisterPayload) => Promise<void>;
  registerInvitedStaff: (input: {
    fullName: string;
    email: string;
    password: string;
    inviteToken: string;
  }) => Promise<void>;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  selectOrgSubRole: (subRole: OrgSubRole) => void;
  syncOwnOrgRoles: (subRoles: OrgSubRole[]) => void;
  clearLocalSession: () => void;
  switchDemoRole: (role: SignedInRole, subRole?: OrgSubRole) => void;
  markOnboardingCompleted: () => void;
  syncUserProfile: (patch: { fullName?: string; phone?: string }) => void;
}

function resetSessionData() {
  queryClient.clear();
  useAppStore.getState().resetSessionState();
}

function resetAuthState() {
  clearOperatorSessionDeadline();
  resetSessionData();
  useAuthStore.setState({
    session: null,
    user: null,
    activeOrgSubRole: undefined,
    sessionExpiresAt: null,
    status: 'guest',
  });
}

function clearSession() {
  apiClient.clearSession();
  resetAuthState();
}

function setSession(profile: Profile, source: WebSession['source']) {
  resetSessionData();
  const { user, selectedChildId, organizationVerification, onboardingCompleted } = profile;
  const resolvedExpiresAt =
    profile.sessionExpiresAt ?? apiClient.getSessionTiming().expiresAt ?? null;
  useAppStore.getState().setSelectedChild(selectedChildId);
  useAuthStore.setState({
    session: {
      user,
      source,
      organizationVerification,
      onboardingCompleted: onboardingCompleted ?? true,
      expiresAt: resolvedExpiresAt,
    },
    user,
    activeOrgSubRole: user.activeOrgSubRole,
    sessionExpiresAt: resolvedExpiresAt,
    status: 'authenticated',
  });
}

function unavailableAction() {
  return new ApiError({
    code: 'FORBIDDEN',
    statusCode: 403,
    message: 'Действие недоступно в текущем режиме',
  });
}

async function startSession(action: () => Promise<Profile>) {
  const state = useAuthStore.getState();
  if (isDemoMode || state.isBusy || state.status === 'loading' || state.user)
    throw unavailableAction();
  useAuthStore.setState({ isBusy: true });
  try {
    await apiClient.waitForRefresh();
    apiClient.clearSession();
    clearOperatorSessionDeadline();
    setSession(await action(), 'api');
  } catch (error) {
    clearSession();
    throw error;
  } finally {
    useAuthStore.setState({ isBusy: false });
  }
}

export const roleNames: Record<SignedInRole, string> = {
  STUDENT: 'Обучающийся',
  PARENT: 'Родитель',
  ORGANIZATION: 'Сотрудник организации',
  PLATFORM_ADMIN: 'Оператор платформы',
};

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  activeOrgSubRole: undefined,
  sessionExpiresAt: null,
  status: 'idle',
  isBusy: false,
  async restore() {
    if (!['idle', 'unavailable'].includes(get().status) || get().isBusy) return;
    if (isDemoMode) {
      set({ status: 'guest' });
      return;
    }
    set({ status: 'loading' });
    try {
      setSession(await authRepository.restore(), 'api');
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 401) {
        clearSession();
      } else {
        set({ status: 'unavailable' });
      }
    }
  },
  login: (input) => startSession(() => authRepository.login(input)),
  operatorLogin: (input) => startSession(() => authRepository.operatorLogin(input)),
  register: (input) => startSession(() => authRepository.register(input)),
  registerInvitedStaff: (input) => startSession(() => authRepository.registerInvitedStaff(input)),
  async refreshSession() {
    const state = get();
    if (isDemoMode || !state.session || state.session.source !== 'api') return;
    const profile = await authRepository.refreshSession();
    setSession(profile, 'api');
  },
  async logout() {
    const { isBusy, session } = get();
    if (isBusy || !session) return;
    set({ isBusy: true });
    try {
      if (session.source === 'api') await authRepository.logout();
      clearSession();
    } catch (error) {
      if (!(error instanceof ApiError && error.statusCode === 401)) throw error;
      if (get().session === session) clearSession();
    } finally {
      set({ isBusy: false });
    }
  },
  selectOrgSubRole(subRole) {
    const { user, session, isBusy, activeOrgSubRole } = get();
    if (
      !user ||
      user.role !== 'ORGANIZATION' ||
      !session ||
      isBusy ||
      session.organizationVerification !== 'APPROVED' ||
      subRole === activeOrgSubRole
    )
      return;
    if (session.source === 'mock') {
      get().switchDemoRole('ORGANIZATION', subRole);
      return;
    }
    if (!user.orgSubRoles.includes(subRole)) return;
    queryClient.removeQueries({
      predicate: (query) => String(query.queryKey[0] ?? '').startsWith('org-'),
    });
    const updatedUser = { ...user, activeOrgSubRole: subRole };
    set({
      user: updatedUser,
      activeOrgSubRole: subRole,
      session: { ...session, user: updatedUser },
    });
    if (user.organizationId) {
      void orgStaffRepository.setActiveSubRole(user.organizationId, subRole).catch(() => undefined);
    }
  },
  syncOwnOrgRoles(subRoles) {
    const { user, session, activeOrgSubRole } = get();
    if (!user || !session || user.role !== 'ORGANIZATION') return;
    const nextActive =
      activeOrgSubRole && subRoles.includes(activeOrgSubRole) ? activeOrgSubRole : subRoles[0];
    const updatedUser = {
      ...user,
      orgSubRoles: subRoles,
      activeOrgSubRole: nextActive,
    };
    set({
      user: updatedUser,
      activeOrgSubRole: nextActive,
      session: { ...session, user: updatedUser },
    });
  },
  clearLocalSession() {
    clearSession();
  },
  switchDemoRole(role, subRole) {
    if (!isDemoMode || get().isBusy) throw unavailableAction();
    const activeOrgSubRole = role === 'ORGANIZATION' ? (subRole ?? 'ORG_ADMIN') : undefined;
    const timestamp = new Date().toISOString();
    apiClient.clearSession();
    clearOperatorSessionDeadline();
    setSession(
      {
        selectedChildId: null,
        organizationVerification: activeOrgSubRole ? 'APPROVED' : undefined,
        onboardingCompleted: true,
        sessionExpiresAt: null,
        user: {
          id: `demo-${activeOrgSubRole ?? role}`,
          email: 'demo@guap.example',
          fullName: roleNames[role],
          role,
          orgSubRoles: activeOrgSubRole ? [activeOrgSubRole] : [],
          activeOrgSubRole,
          organizationId: activeOrgSubRole ? 'demo-guap' : undefined,
          emailVerified: true,
          mfaEnabled: false,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      },
      'mock',
    );
  },
  markOnboardingCompleted() {
    const current = get().session;
    if (!current) return;
    set({ session: { ...current, onboardingCompleted: true } });
  },
  syncUserProfile(patch) {
    const { user, session } = get();
    if (!user || !session) return;
    const nextUser: User = {
      ...user,
      ...(patch.fullName !== undefined ? { fullName: patch.fullName } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone || undefined } : {}),
      updatedAt: new Date().toISOString(),
    };
    set({
      user: nextUser,
      session: { ...session, user: nextUser },
    });
  },
}));

apiClient.setSessionExpiredHandler(resetAuthState);
apiClient.subscribeSessionTiming(({ expiresAt }) => {
  useAuthStore.setState((state) => ({
    sessionExpiresAt: expiresAt,
    session: state.session ? { ...state.session, expiresAt } : state.session,
  }));
});
