import { ApiError, type StudentRepository } from '@career-nav/api-contracts';
import {
  calculateRoadmapProgress,
  generateAccessCode,
  isMinorAtDate,
  normalizeAccessCode,
} from '@career-nav/domain';
import type {
  AccessCode,
  Achievement,
  CareerRoadmap,
  ChildVisibilityScope,
  Consent,
  RoadmapStepCategory,
  StudentProfile,
} from '@career-nav/shared-types';
import {
  onboardingSchema,
  profileUpdateSchema,
  type OnboardingInput,
  type ProfileUpdateInput,
} from '@career-nav/shared-validation';
import { getActiveStudentId, getMockDb, nextMockId } from './seedData';

function cloneProfile(profile: StudentProfile): StudentProfile {
  return {
    ...profile,
    interests: [...profile.interests],
  };
}

function cloneRoadmap(roadmap: CareerRoadmap): CareerRoadmap {
  return {
    ...roadmap,
    steps: roadmap.steps.map((s) => ({ ...s })),
  };
}

/**
 * Helper used by stateful repositories to advance the student's roadmap when a milestone happens.
 */
export function advanceRoadmapByCategory(studentId: string, category: RoadmapStepCategory): void {
  const db = getMockDb();
  const roadmap = db.roadmapsByStudentId[studentId];
  if (!roadmap) {
    return;
  }

  const targetStep =
    roadmap.steps.find((s) => s.category === category && s.status === 'ACTIVE') ??
    roadmap.steps.find((s) => s.category === category && s.status !== 'COMPLETED');

  if (!targetStep) {
    return;
  }

  const nowIso = new Date().toISOString();
  targetStep.status = 'COMPLETED';
  targetStep.completedAt = nowIso;

  const profile = db.studentProfiles[studentId];
  if (profile) {
    profile.xp += targetStep.xpReward;
    profile.level = Math.max(1, Math.floor(profile.xp / 120) + 1);
  }

  const hasActive = roadmap.steps.some((s) => s.status === 'ACTIVE');
  if (!hasActive) {
    const nextLocked = [...roadmap.steps]
      .sort((a, b) => a.order - b.order)
      .find((s) => s.status === 'LOCKED');
    if (nextLocked) {
      nextLocked.status = 'ACTIVE';
    }
  }

  roadmap.completionPercent = calculateRoadmapProgress(roadmap.steps);
  roadmap.updatedAt = nowIso;
}

export async function completeStudentRoadmapStep(stepId: string): Promise<CareerRoadmap> {
  const db = getMockDb();
  const studentId = getActiveStudentId();
  const roadmap = db.roadmapsByStudentId[studentId];
  if (!roadmap) {
    throw new ApiError({
      code: 'NOT_FOUND',
      message: 'Маршрут ученика не найден',
      statusCode: 404,
    });
  }

  const step = roadmap.steps.find((s) => s.id === stepId);
  if (!step) {
    throw new ApiError({
      code: 'NOT_FOUND',
      message: 'Этап маршрута не найден',
      statusCode: 404,
    });
  }

  if (step.status !== 'COMPLETED') {
    const nowIso = new Date().toISOString();
    step.status = 'COMPLETED';
    step.completedAt = nowIso;

    const profile = db.studentProfiles[studentId];
    if (profile) {
      profile.xp += step.xpReward;
      profile.level = Math.max(1, Math.floor(profile.xp / 120) + 1);
    }

    const nextLocked = [...roadmap.steps]
      .sort((a, b) => a.order - b.order)
      .find((s) => s.status === 'LOCKED');
    if (nextLocked && !roadmap.steps.some((s) => s.status === 'ACTIVE')) {
      nextLocked.status = 'ACTIVE';
    }

    roadmap.completionPercent = calculateRoadmapProgress(roadmap.steps);
    roadmap.updatedAt = nowIso;
  }

  return cloneRoadmap(roadmap);
}

export const mockStudentRepository: StudentRepository = {
  async getProfile(): Promise<StudentProfile> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const profile = db.studentProfiles[studentId];
    if (!profile) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Профиль ученика не найден',
        statusCode: 404,
      });
    }
    return cloneProfile(profile);
  },

  async completeOnboarding(input: OnboardingInput): Promise<StudentProfile> {
    const parsed = onboardingSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Проверьте данные анкеты онбординга',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const studentId = getActiveStudentId();
    const profile = db.studentProfiles[studentId];
    if (!profile) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Профиль ученика не найден',
        statusCode: 404,
      });
    }

    profile.birthDate = parsed.data.birthDate;
    profile.isMinor = isMinorAtDate(parsed.data.birthDate);
    profile.educationStage = parsed.data.educationStage;
    profile.gradeOrCourse = parsed.data.gradeOrCourse;
    profile.city = parsed.data.city;
    profile.region = parsed.data.region;
    profile.gpaOrExamScore = parsed.data.gpaOrExamScore;
    profile.interests = [...parsed.data.interests];
    if (!profile.onboardingCompleted) {
      profile.onboardingCompleted = true;
      profile.xp += 50;
      profile.level = Math.max(1, Math.floor(profile.xp / 120) + 1);
    }

    return cloneProfile(profile);
  },

  async updateProfile(input: ProfileUpdateInput): Promise<StudentProfile> {
    const parsed = profileUpdateSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Некорректные данные профиля',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const studentId = getActiveStudentId();
    const profile = db.studentProfiles[studentId];
    const user = db.users.find((u) => u.id === studentId);

    if (!profile || !user) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Профиль ученика не найден',
        statusCode: 404,
      });
    }

    if (parsed.data.fullName !== undefined) {
      user.fullName = parsed.data.fullName;
      for (const link of db.childLinks) {
        if (link.studentId === studentId) {
          link.studentName = parsed.data.fullName;
        }
      }
    }
    if (parsed.data.phone !== undefined) {
      user.phone = parsed.data.phone;
    }
    user.updatedAt = new Date().toISOString();

    if (parsed.data.city !== undefined) {
      profile.city = parsed.data.city;
    }
    if (parsed.data.region !== undefined) {
      profile.region = parsed.data.region;
    }
    if (parsed.data.gradeOrCourse !== undefined) {
      profile.gradeOrCourse = parsed.data.gradeOrCourse;
    }
    if (parsed.data.gpaOrExamScore !== undefined) {
      profile.gpaOrExamScore = parsed.data.gpaOrExamScore;
    }
    if (parsed.data.interests !== undefined) {
      profile.interests = [...parsed.data.interests];
    }

    return cloneProfile(profile);
  },

  async getRoadmap(): Promise<CareerRoadmap> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const roadmap = db.roadmapsByStudentId[studentId];
    if (!roadmap) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Личная траектория не найдена',
        statusCode: 404,
      });
    }
    roadmap.completionPercent = calculateRoadmapProgress(roadmap.steps);
    return cloneRoadmap(roadmap);
  },

  async getAchievements(): Promise<Achievement[]> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    return db.achievements.filter((a) => a.studentId === studentId).map((a) => ({ ...a }));
  },

  async generateParentAccessCode(scope: ChildVisibilityScope): Promise<AccessCode> {
    const db = getMockDb();
    const studentId = getActiveStudentId();

    for (const link of db.childLinks) {
      if (link.studentId === studentId && link.status === 'ACTIVE') {
        link.visibilityScope = { ...scope };
      }
    }

    let code = generateAccessCode(6);
    while (db.accessCodes.some((existing) => existing.code === code)) {
      code = generateAccessCode(6);
    }

    const newAccessCode: AccessCode = {
      code,
      studentId,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };

    db.accessCodes.push(newAccessCode);
    return { ...newAccessCode };
  },

  async revokeParentAccessCode(code: string): Promise<void> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const normalized = normalizeAccessCode(code);
    const found = db.accessCodes.find(
      (item) => item.code === normalized && item.studentId === studentId,
    );
    if (!found) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Код доступа не найден',
        statusCode: 404,
      });
    }
    found.revokedAt = new Date().toISOString();
  },

  async listConsents(): Promise<Consent[]> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    return db.consents
      .filter((c) => c.subjectUserId === studentId || c.signerUserId === studentId)
      .map((c) => ({ ...c }));
  },

  async signConsent(consentId: string): Promise<Consent> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const consent = db.consents.find(
      (c) => c.id === consentId && (c.signerUserId === studentId || c.subjectUserId === studentId),
    );
    if (!consent) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Документ согласия не найден',
        statusCode: 404,
      });
    }
    consent.status = 'SIGNED';
    consent.signedAt = new Date().toISOString();
    consent.withdrawnAt = undefined;
    consent.withdrawalReason = undefined;
    return { ...consent };
  },
};

export { nextMockId };
