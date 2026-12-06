import { z } from 'zod';
import { apiClient } from './apiClient';
import { useAuthStore } from '@/store/authStore';

export type BackendEducationStage =
  'SCHOOL_9' | 'SCHOOL_10_11' | 'COLLEGE' | 'UNIVERSITY' | 'GRADUATE';

export interface StudentOnboardingPayload {
  birthDate?: string | null;
  educationStage: BackendEducationStage;
  gradeOrCourse: string;
  city: string;
  region: string;
  gpaOrExamScore: number;
  interests: string[];
  onboardingCompleted?: boolean;
}

const studentProfileDataSchema = z.object({
  birthDate: z.string().nullable().optional(),
  educationStage: z
    .enum(['SCHOOL_9', 'SCHOOL_10_11', 'COLLEGE', 'UNIVERSITY', 'GRADUATE'])
    .nullable()
    .optional(),
  gradeOrCourse: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  region: z.string().nullable().optional(),
  gpaOrExamScore: z.number(),
  interests: z.array(z.string()),
  onboardingCompleted: z.boolean(),
  xp: z.number(),
  level: z.number(),
});

const getProfileResponseSchema = z.object({
  profile: studentProfileDataSchema,
});

export type StudentProfileData = z.infer<typeof studentProfileDataSchema>;

let mockStudentProfile: StudentProfileData = {
  birthDate: '2009-05-14',
  educationStage: 'SCHOOL_9',
  gradeOrCourse: '9 класс',
  city: 'Санкт-Петербург',
  region: 'Санкт-Петербург',
  gpaOrExamScore: 4.65,
  interests: ['Программная инженерия', 'Беспилотные авиационные системы'],
  onboardingCompleted: true,
  xp: 120,
  level: 2,
};

export function resetMockStudentProfile() {
  mockStudentProfile = {
    birthDate: '2009-05-14',
    educationStage: 'SCHOOL_9',
    gradeOrCourse: '9 класс',
    city: 'Санкт-Петербург',
    region: 'Санкт-Петербург',
    gpaOrExamScore: 4.65,
    interests: ['Программная инженерия', 'Беспилотные авиационные системы'],
    onboardingCompleted: true,
    xp: 120,
    level: 2,
  };
}

export function mapGradeToBackendStage(gradeOrCourse: string): BackendEducationStage {
  if (gradeOrCourse.includes('8') || gradeOrCourse.includes('9')) return 'SCHOOL_9';
  if (gradeOrCourse.includes('10') || gradeOrCourse.includes('11')) return 'SCHOOL_10_11';
  if (gradeOrCourse.includes('СПО')) return 'COLLEGE';
  return 'SCHOOL_9';
}

export function mapBackendStageToShared(stage: BackendEducationStage): 'SCHOOL' | 'SPO' {
  return stage === 'COLLEGE' ? 'SPO' : 'SCHOOL';
}

export function parseCertificateGpa(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return Math.round(parsed * 100) / 100;
}

export const studentRepository = {
  async getProfile(): Promise<StudentProfileData> {
    if (useAuthStore.getState().session?.source === 'mock') {
      return { ...mockStudentProfile, interests: [...mockStudentProfile.interests] };
    }
    const { profile } = await apiClient.request('/student/profile', getProfileResponseSchema);
    return profile;
  },

  async completeOnboarding(payload: StudentOnboardingPayload): Promise<StudentProfileData> {
    const body = {
      ...payload,
      gpaOrExamScore: Number(payload.gpaOrExamScore.toFixed(2)),
      onboardingCompleted: true,
    };

    if (useAuthStore.getState().session?.source === 'mock') {
      const bonus = mockStudentProfile.onboardingCompleted ? 0 : 100;
      mockStudentProfile = {
        ...mockStudentProfile,
        ...body,
        xp: mockStudentProfile.xp + bonus,
      };
      return { ...mockStudentProfile, interests: [...mockStudentProfile.interests] };
    }

    return apiClient.request('/student/profile', studentProfileDataSchema, {
      method: 'PATCH',
      body,
    });
  },

  async skipOnboarding(): Promise<StudentProfileData> {
    if (useAuthStore.getState().session?.source === 'mock') {
      mockStudentProfile = {
        ...mockStudentProfile,
        onboardingCompleted: true,
      };
      return { ...mockStudentProfile, interests: [...mockStudentProfile.interests] };
    }

    return apiClient.request('/student/profile', studentProfileDataSchema, {
      method: 'PATCH',
      body: { onboardingCompleted: true },
    });
  },
};
