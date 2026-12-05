import {
  ApiError,
  type CareerRepository,
  type PaginatedResult,
  type SpecialtiesFilterParams,
  type SubmitEnrollmentRequestInput,
  type VacanciesFilterParams,
} from '@career-nav/api-contracts';
import {
  calculateAdmissionChance,
  calculateSpecialtyMatches,
  canAccessVacancies,
} from '@career-nav/domain';
import type {
  AdmissionCalculation,
  CareerMarketOverview,
  EnrollmentRequest,
  SkillProfile,
  Specialty,
  SpecialtyMatch,
  Vacancy,
} from '@career-nav/shared-types';
import {
  admissionCalculatorSchema,
  type AdmissionCalculatorInput,
} from '@career-nav/shared-validation';
import { getActiveStudentId, getMockDb, nextMockId, paginateItems } from './seedData';
import { advanceRoadmapByCategory } from './studentRepo';

function cloneSpecialty(specialty: Specialty): Specialty {
  return {
    ...specialty,
    requiredExams: [...specialty.requiredExams],
    keySkills: [...specialty.keySkills],
  };
}

function getEffectiveSkillProfile(studentId: string): SkillProfile {
  const db = getMockDb();
  const latest = [...db.diagnosticResults].reverse().find((r) => r.studentId === studentId);
  if (latest) {
    return latest.skillProfile;
  }
  return {
    studentId,
    updatedAt: new Date().toISOString(),
    hardSkills: [],
    softSkills: [],
    dominantTracks: [],
  };
}

export const mockCareerRepository: CareerRepository = {
  async listSpecialties(params: SpecialtiesFilterParams): Promise<PaginatedResult<SpecialtyMatch>> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const skillProfile = getEffectiveSkillProfile(studentId);

    const filteredSpecialties = db.specialties
      .filter((s) => (params.level ? s.level === params.level : true))
      .filter((s) => (params.organizationId ? s.organizationId === params.organizationId : true))
      .filter((s) =>
        params.maxCutoffScore !== undefined ? s.cutoffScoreLastYear <= params.maxCutoffScore : true,
      );

    const matches = calculateSpecialtyMatches(skillProfile, filteredSpecialties).map((match) => ({
      specialty: cloneSpecialty(match.specialty),
      matchPercent: match.matchPercent,
      matchingSkills: [...match.matchingSkills],
      gapSkills: [...match.gapSkills],
    }));

    return paginateItems(
      matches,
      params,
      (item, q) =>
        item.specialty.code.toLowerCase().includes(q) ||
        item.specialty.title.toLowerCase().includes(q) ||
        item.specialty.instituteName.toLowerCase().includes(q),
    );
  },

  async getSpecialtyDetail(specialtyId: string): Promise<Specialty> {
    const db = getMockDb();
    const specialty = db.specialties.find((s) => s.id === specialtyId);
    if (!specialty) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Специальность не найдена',
        statusCode: 404,
      });
    }
    return cloneSpecialty(specialty);
  },

  async calculateAdmission(input: AdmissionCalculatorInput): Promise<AdmissionCalculation> {
    const parsed = admissionCalculatorSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Проверьте средний балл аттестата (3.00–5.00)',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const specialty = db.specialties.find((s) => s.id === parsed.data.specialtyId);
    if (!specialty) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Специальность для расчёта не найдена',
        statusCode: 404,
      });
    }

    const studentId = getActiveStudentId();
    const result = calculateAdmissionChance(
      {
        certificateGpa: parsed.data.certificateGpa,
        baseGrade: parsed.data.baseGrade,
        honorsCertificate: parsed.data.honorsCertificate,
      },
      specialty,
    );

    advanceRoadmapByCategory(studentId, 'ADMISSION');
    return result;
  },

  async submitEnrollmentRequest(input: SubmitEnrollmentRequestInput): Promise<EnrollmentRequest> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const studentUser = db.users.find((u) => u.id === studentId);
    const profile = db.studentProfiles[studentId];
    const specialty = db.specialties.find((s) => s.id === input.specialtyId);

    if (!specialty) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Выбранное направление подготовки не найдено',
        statusCode: 404,
      });
    }

    const effectiveGpa = input.certificateGpa ?? input.examScore;
    if (!Number.isFinite(effectiveGpa) || effectiveGpa < 3 || effectiveGpa > 5) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Средний балл аттестата должен быть в диапазоне от 3.00 до 5.00',
        statusCode: 400,
      });
    }

    const roundedGpa = Math.round(effectiveGpa * 100) / 100;
    const nowIso = new Date().toISOString();
    const req: EnrollmentRequest = {
      id: nextMockId('enr'),
      studentId,
      studentName: studentUser?.fullName ?? 'Абитуриент ГУАП',
      organizationId: input.organizationId,
      specialtyId: specialty.id,
      specialtyCode: specialty.code,
      specialtyTitle: specialty.title,
      examScore: roundedGpa,
      status: 'PENDING',
      documentUrl: input.documentUrl,
      submittedAt: nowIso,
    };

    db.enrollmentRequests.unshift(req);
    if (profile) {
      profile.enrollmentStatus = 'PENDING';
      profile.enrolledOrganizationId = input.organizationId;
      profile.enrolledSpecialtyId = specialty.id;
    }

    return { ...req };
  },

  async getEnrollmentStatus(): Promise<EnrollmentRequest | null> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const found = db.enrollmentRequests.find((r) => r.studentId === studentId);
    return found ? { ...found } : null;
  },

  async getCareerMarketOverview(): Promise<CareerMarketOverview> {
    const db = getMockDb();
    return {
      updatedAt: db.careerMarketOverview.updatedAt,
      topDemandTracks: db.careerMarketOverview.topDemandTracks.map((t) => ({ ...t })),
    };
  },

  async listVacancies(params: VacanciesFilterParams): Promise<PaginatedResult<Vacancy>> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const profile = db.studentProfiles[studentId];

    if (!profile || !canAccessVacancies(profile.enrollmentStatus)) {
      throw new ApiError({
        code: 'FORBIDDEN',
        message:
          'Каталог вакансий и стажировок доступен после подтверждения статуса поступления в вуз или колледж',
        statusCode: 403,
      });
    }

    const savedSet = new Set(db.savedVacancyIdsByStudent[studentId] ?? []);

    const vacancies = db.vacancies
      .map((vac) => ({
        ...vac,
        specialtyCodes: [...vac.specialtyCodes],
        requiredSkills: [...vac.requiredSkills],
        isSaved: savedSet.has(vac.id),
      }))
      .filter((vac) => (params.city ? vac.city.toLowerCase() === params.city.toLowerCase() : true))
      .filter((vac) => (params.format ? vac.format === params.format : true))
      .filter((vac) =>
        params.employmentType ? vac.employmentType === params.employmentType : true,
      )
      .filter((vac) => (params.onlySaved ? vac.isSaved : true));

    return paginateItems(
      vacancies,
      params,
      (item, q) =>
        item.title.toLowerCase().includes(q) ||
        item.employerName.toLowerCase().includes(q) ||
        item.requiredSkills.some((s) => s.toLowerCase().includes(q)),
    );
  },

  async toggleSaveVacancy(vacancyId: string): Promise<Vacancy> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const vacancy = db.vacancies.find((v) => v.id === vacancyId);

    if (!vacancy) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Вакансия не найдена',
        statusCode: 404,
      });
    }

    const currentSaved = db.savedVacancyIdsByStudent[studentId] ?? [];
    const exists = currentSaved.includes(vacancyId);
    const nextSaved = exists
      ? currentSaved.filter((id) => id !== vacancyId)
      : [...currentSaved, vacancyId];

    db.savedVacancyIdsByStudent[studentId] = nextSaved;

    return {
      ...vacancy,
      specialtyCodes: [...vacancy.specialtyCodes],
      requiredSkills: [...vacancy.requiredSkills],
      isSaved: !exists,
    };
  },
};
