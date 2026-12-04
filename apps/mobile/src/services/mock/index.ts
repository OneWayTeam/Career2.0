import type { Repositories } from '@career-nav/api-contracts';
import { mockAdminRepository } from './adminRepo';
import { mockAiAssistantRepository } from './aiAssistantRepo';
import { mockAuthRepository } from './authRepo';
import { mockCareerRepository } from './careerRepo';
import {
  getAdaptiveQuestionBank,
  getAdaptiveState,
  mockDiagnosticsRepository,
  submitAdaptiveAnswer,
  type AdaptiveStepPayload,
} from './diagnosticsRepo';
import { enrollStudentInTrial, mockEducationRepository } from './educationRepo';
import { mockNotificationsRepository } from './notificationsRepo';
import { mockOrganizationRepository } from './organizationRepo';
import { mockParentRepository } from './parentRepo';
import {
  createSessionForUser,
  DEMO_ACCESS_CODE,
  DEMO_IDS,
  DEMO_PASSWORD,
  DEMO_TOTP_CODE,
  getDemoUserForRole,
  getMockDb,
  resetMockDatabase,
  setMockCurrentUser,
} from './seedData';
import { completeStudentRoadmapStep, mockStudentRepository } from './studentRepo';

export const mockRepositories: Repositories = {
  auth: mockAuthRepository,
  student: mockStudentRepository,
  diagnostics: mockDiagnosticsRepository,
  education: mockEducationRepository,
  career: mockCareerRepository,
  parent: mockParentRepository,
  organization: mockOrganizationRepository,
  admin: mockAdminRepository,
  notifications: mockNotificationsRepository,
  aiAssistant: mockAiAssistantRepository,
};

export {
  completeStudentRoadmapStep,
  createSessionForUser,
  DEMO_ACCESS_CODE,
  DEMO_IDS,
  DEMO_PASSWORD,
  DEMO_TOTP_CODE,
  enrollStudentInTrial,
  getAdaptiveQuestionBank,
  getAdaptiveState,
  getDemoUserForRole,
  getMockDb,
  mockAdminRepository,
  mockAiAssistantRepository,
  mockAuthRepository,
  mockCareerRepository,
  mockDiagnosticsRepository,
  mockEducationRepository,
  mockNotificationsRepository,
  mockOrganizationRepository,
  mockParentRepository,
  mockStudentRepository,
  resetMockDatabase,
  setMockCurrentUser,
  submitAdaptiveAnswer,
};

export type { AdaptiveStepPayload };
