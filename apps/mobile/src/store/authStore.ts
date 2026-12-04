import { create } from 'zustand';
import type { OrgSubRole, Session, User, UserRole } from '@career-nav/shared-types';
import type {
  LoginInput,
  OnboardingInput,
  OperatorLoginInput,
  OrganizationRegisterInput,
  ParentRegisterInput,
  ProfileUpdateInput,
  StudentRegisterInput,
} from '@career-nav/shared-validation';
import { IS_MOCK_MODE, queryClient, repositories, setForceMockMode } from '@/services/api';
import {
  createSessionForUser,
  getDemoUserForRole,
  getMockDb,
  setMockCurrentUser,
} from '@/services/mock';
import { preferencesStorage } from '@/storage/preferencesStorage';
import { secureStorage } from '@/storage/secureStorage';

export type RegisterPayload =
  | ({ role: 'STUDENT' } & StudentRegisterInput)
  | ({ role: 'PARENT' } & ParentRegisterInput)
  | ({ role: 'ORGANIZATION' } & OrganizationRegisterInput);

export interface AuthState {
  session: Session | null;
  user: User | null;
  isHydrated: boolean;
  hasCompletedOnboarding: boolean;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<Session>;
  operatorLogin: (input: OperatorLoginInput) => Promise<Session>;
  register: (payload: RegisterPayload) => Promise<Session>;
  logout: () => Promise<void>;
  switchDemoRole: (role: UserRole, orgSubRole?: OrgSubRole) => Promise<Session | null>;
  completeOnboarding: (input?: OnboardingInput) => Promise<void>;
  updateUserProfile: (
    patch: ProfileUpdateInput & Partial<Pick<User, 'avatarUrl' | 'activeOrgSubRole'>>,
  ) => Promise<void>;
  hydrateSession: () => Promise<void>;
}

async function resolveStudentOnboardingFlag(user: User): Promise<boolean> {
  if (user.role !== 'STUDENT') {
    return true;
  }
  const db = getMockDb();
  const profile = db.studentProfiles[user.id];
  if (profile) {
    return profile.onboardingCompleted;
  }
  return preferencesStorage.getHasCompletedOnboarding();
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  isHydrated: false,
  hasCompletedOnboarding: false,
  isLoading: false,

  async login(input: LoginInput): Promise<Session> {
    set({ isLoading: true });
    if (!IS_MOCK_MODE) {
      setForceMockMode(false);
    }
    try {
      const session = await repositories.auth.login(input);
      const onboardingDone = await resolveStudentOnboardingFlag(session.user);
      await Promise.all([
        secureStorage.saveSession(session),
        preferencesStorage.setHasCompletedOnboarding(onboardingDone),
      ]);
      queryClient.clear();
      set({
        session,
        user: session.user,
        hasCompletedOnboarding: onboardingDone,
        isLoading: false,
      });
      return session;
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  async operatorLogin(input: OperatorLoginInput): Promise<Session> {
    set({ isLoading: true });
    if (!IS_MOCK_MODE) {
      setForceMockMode(false);
    }
    try {
      const session = await repositories.auth.operatorLogin(input);
      await Promise.all([
        secureStorage.saveSession(session),
        preferencesStorage.setHasCompletedOnboarding(true),
      ]);
      queryClient.clear();
      set({
        session,
        user: session.user,
        hasCompletedOnboarding: true,
        isLoading: false,
      });
      return session;
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  async register(payload: RegisterPayload): Promise<Session> {
    set({ isLoading: true });
    if (!IS_MOCK_MODE) {
      setForceMockMode(false);
    }
    try {
      let session: Session;
      if (payload.role === 'STUDENT') {
        const { role: _role, ...studentInput } = payload;
        session = await repositories.auth.registerStudent(studentInput);
      } else if (payload.role === 'PARENT') {
        const { role: _role, ...parentInput } = payload;
        session = await repositories.auth.registerParent(parentInput);
      } else {
        const { role: _role, ...orgInput } = payload;
        session = await repositories.auth.registerOrganization(orgInput);
      }

      const onboardingDone = payload.role !== 'STUDENT';
      await Promise.all([
        secureStorage.saveSession(session),
        preferencesStorage.setHasCompletedOnboarding(onboardingDone),
      ]);
      queryClient.clear();
      set({
        session,
        user: session.user,
        hasCompletedOnboarding: onboardingDone,
        isLoading: false,
      });
      return session;
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  async logout(): Promise<void> {
    set({ isLoading: true });
    try {
      await repositories.auth.logout();
    } finally {
      setForceMockMode(false);
      await Promise.all([secureStorage.clearSession(), preferencesStorage.clearNavigationState()]);
      queryClient.clear();
      set({
        session: null,
        user: null,
        isLoading: false,
      });
    }
  },

  async switchDemoRole(role: UserRole, orgSubRole?: OrgSubRole): Promise<Session | null> {
    if (role === 'GUEST') {
      await get().logout();
      return null;
    }

    const demoUser = getDemoUserForRole(role, orgSubRole);
    if (!demoUser) {
      return null;
    }

    setForceMockMode(true);
    setMockCurrentUser(demoUser.id);
    const session = createSessionForUser(demoUser, demoUser.role === 'PLATFORM_ADMIN');
    const onboardingDone = await resolveStudentOnboardingFlag(demoUser);

    await Promise.all([
      secureStorage.saveSession(session),
      preferencesStorage.setHasCompletedOnboarding(onboardingDone),
      preferencesStorage.clearNavigationState(),
    ]);
    queryClient.clear();

    set({
      session,
      user: session.user,
      hasCompletedOnboarding: onboardingDone,
      isHydrated: true,
    });
    return session;
  },

  async completeOnboarding(input?: OnboardingInput): Promise<void> {
    if (input) {
      await repositories.student.completeOnboarding(input);
    }
    await preferencesStorage.setHasCompletedOnboarding(true);
    set({ hasCompletedOnboarding: true });
  },

  async updateUserProfile(
    patch: ProfileUpdateInput & Partial<Pick<User, 'avatarUrl' | 'activeOrgSubRole'>>,
  ): Promise<void> {
    const current = get().user;
    if (!current) {
      return;
    }

    if (current.role === 'STUDENT') {
      const { avatarUrl: _avatar, activeOrgSubRole: _subRole, ...studentPatch } = patch;
      if (Object.keys(studentPatch).length > 0) {
        await repositories.student.updateProfile(studentPatch);
      }
    }

    const nowIso = new Date().toISOString();
    const updatedUser: User = {
      ...current,
      fullName: patch.fullName ?? current.fullName,
      phone: patch.phone ?? current.phone,
      avatarUrl: patch.avatarUrl ?? current.avatarUrl,
      activeOrgSubRole: patch.activeOrgSubRole ?? current.activeOrgSubRole,
      updatedAt: nowIso,
    };

    const db = getMockDb();
    const dbUser = db.users.find((u) => u.id === updatedUser.id);
    if (dbUser) {
      dbUser.fullName = updatedUser.fullName;
      dbUser.phone = updatedUser.phone;
      dbUser.avatarUrl = updatedUser.avatarUrl;
      dbUser.activeOrgSubRole = updatedUser.activeOrgSubRole;
      dbUser.updatedAt = nowIso;
    }

    const currentSession = get().session;
    const nextSession: Session | null = currentSession
      ? {
          ...currentSession,
          user: updatedUser,
        }
      : null;

    if (nextSession) {
      await secureStorage.saveSession(nextSession);
    }

    set({
      user: updatedUser,
      session: nextSession,
    });
  },

  async hydrateSession(): Promise<void> {
    try {
      const [savedSession, savedOnboarding] = await Promise.all([
        secureStorage.loadSession(),
        preferencesStorage.getHasCompletedOnboarding(),
      ]);

      if (!savedSession) {
        setForceMockMode(false);
        setMockCurrentUser(null);
        set({
          session: null,
          user: null,
          hasCompletedOnboarding: savedOnboarding,
          isHydrated: true,
        });
        return;
      }

      const isExpired = Date.parse(savedSession.expiresAt) <= Date.now();
      if (isExpired) {
        await secureStorage.clearSession();
        setForceMockMode(false);
        setMockCurrentUser(null);
        set({
          session: null,
          user: null,
          hasCompletedOnboarding: savedOnboarding,
          isHydrated: true,
        });
        return;
      }

      if (savedSession.accessToken.startsWith('mock_access_')) {
        setForceMockMode(true);
      } else if (!IS_MOCK_MODE) {
        setForceMockMode(false);
      }

      setMockCurrentUser(savedSession.user.id);
      const onboardingDone =
        savedSession.user.role === 'STUDENT'
          ? savedOnboarding || (await resolveStudentOnboardingFlag(savedSession.user))
          : true;

      set({
        session: savedSession,
        user: savedSession.user,
        hasCompletedOnboarding: onboardingDone,
        isHydrated: true,
      });
    } catch {
      set({
        session: null,
        user: null,
        isHydrated: true,
      });
    }
  },
}));
