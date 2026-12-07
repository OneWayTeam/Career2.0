import { z } from 'zod';
import { apiClient } from './apiClient';

const score = z.object({
  year: z.number().int(),
  baseGrade: z.enum(['GRADE_9', 'GRADE_11']),
  studyForm: z.enum(['FULL_TIME', 'PART_TIME', 'EXTRAMURAL']),
  fundingType: z.enum(['BUDGET', 'PAID']),
  passingScore: z.number(),
  placesCount: z.number().int().nonnegative(),
});
const specialty = z.object({
  id: z.string().uuid(),
  code: z.string(),
  title: z.string(),
  level: z.string(),
  isActive: z.boolean(),
  passingScores: z.array(score),
});

export type AdmissionSpecialty = z.infer<typeof specialty>;
export type AdmissionGrade = z.infer<typeof score>['baseGrade'];
export type AdmissionParameters = {
  cutoffBudgetGpa: number;
  cutoffPaidGpa: number;
  budgetSeats: number;
  paidSeats: number;
};

const path = (orgId: string) => `/org/${encodeURIComponent(orgId)}/specialties`;

export const orgAdmissionsRepository = {
  list: (orgId: string, signal: AbortSignal) =>
    apiClient.request(path(orgId), z.array(specialty), { signal }),
  save: (
    orgId: string,
    specialtyId: string,
    year: number,
    baseGrade: AdmissionGrade,
    values: AdmissionParameters,
  ) =>
    apiClient.request(`${path(orgId)}/${encodeURIComponent(specialtyId)}/admission`, specialty, {
      method: 'PATCH',
      body: { ...values, year, baseGrade, studyForm: 'FULL_TIME' },
    }),
};
