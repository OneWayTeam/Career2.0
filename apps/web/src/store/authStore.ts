import { ApiError } from '@career-nav/api-contracts';
import type { OrgSubRole, User, UserRole } from '@career-nav/shared-types';
import type { LoginInput, OperatorLoginInput } from '@career-nav/shared-validation';
import { create } from 'zustand';
import { env } from '@/config/env';
import { apiClient } from '@/services/apiClient';
import {
  authRepository,
  type OrganizationVerification,
  type RegisterPayload,
} from '@/services/authRepository';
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
}

interface AuthState {
  session: WebSession | null;
  user: User | null;
  activeOrgSubRole: OrgSubRole | undefined;
  status: 'idle' | 'loading' | 'guest' | 'authenticated' | 'unavailable';
  isBusy: boolean;
  restore: () => Promise<void>;
  login: (input: LoginInput) => Promise<void>;
  operatorLogin: (input: OperatorLoginInput) => Promise<void>;
  register: (input: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  selectOrgSubRole: (subRole: OrgSubRole) => void;
  clearLocalSession: () => void;
  switchDemoRole: (role: SignedInRole, subRole?: OrgSubRole) => void;
  markOnboardingCompleted: () => void;
}

function resetSessionData() {
  queryClient.clear();
  useAppStore.getState().resetSessionState();
}

function resetAuthState() {
  resetSessionData();
  useAuthStore.setState({
    session: null,
    user: null,
    activeOrgSubRole: undefined,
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
  useAppStore.getState().setSelectedChild(selectedChildId);
  useAuthStore.setState({
    session: {
      user,
      source,
      organizationVerification,
      onboardingCompleted: onboardingCompleted ?? true,
    },
    user,
    activeOrgSubRole: user.activeOrgSubRole,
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
    resetSessionData();
    const updatedUser = { ...user, activeOrgSubRole: subRole };
    set({
      user: updatedUser,
      activeOrgSubRole: subRole,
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
    setSession(
      {
        selectedChildId: null,
        organizationVerification: activeOrgSubRole ? 'APPROVED' : undefined,
        onboardingCompleted: true,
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
}));

apiClient.setSessionExpiredHandler(resetAuthState);
