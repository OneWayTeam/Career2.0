import {
  ApiError,
  type PaginatedResult,
  type PaginationParams,
  type ParentRepository,
} from '@career-nav/api-contracts';
import { calculateRoadmapProgress, normalizeAccessCode } from '@career-nav/domain';
import type {
  CareerRoadmap,
  ChildLink,
  Consent,
  ProfessionalTrial,
  SkillProfile,
  StudentProfile,
} from '@career-nav/shared-types';
import { linkChildByCodeSchema } from '@career-nav/shared-validation';
import { hydrateTrialForStudent } from './educationRepo';
import { getActiveParentId, getMockDb, nextMockId, paginateItems } from './seedData';

export const mockParentRepository: ParentRepository = {
  async listChildren(): Promise<ChildLink[]> {
    const db = getMockDb();
    const parentId = getActiveParentId();
    return db.childLinks
      .filter((link) => link.parentId === parentId && link.status === 'ACTIVE')
      .map((link) => ({
        ...link,
        visibilityScope: { ...link.visibilityScope },
      }));
  },

  async linkChildByCode(childAccessCode: string): Promise<ChildLink> {
    const parsed = linkChildByCodeSchema.safeParse({ childAccessCode });
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Некорректный формат кода доступа',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const parentId = getActiveParentId();
    const normalized = normalizeAccessCode(parsed.data.childAccessCode);

    const accessCode = db.accessCodes.find(
      (item) =>
        item.code === normalized && !item.revokedAt && Date.parse(item.expiresAt) > Date.now(),
    );

    if (!accessCode) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Код доступа ребёнка не найден, отозван или истёк',
        statusCode: 404,
      });
    }

    const studentUser = db.users.find((u) => u.id === accessCode.studentId);
    const studentProfile = db.studentProfiles[accessCode.studentId];

    if (!studentUser || !studentProfile) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Профиль ученика не найден',
        statusCode: 404,
      });
    }

    const nowIso = new Date().toISOString();
    accessCode.usedAt = nowIso;

    let parentProfile = db.parentProfiles[parentId];
    if (!parentProfile) {
      parentProfile = {
        userId: parentId,
        linkedChildIds: [],
      };
      db.parentProfiles[parentId] = parentProfile;
    }

    if (!parentProfile.linkedChildIds.includes(studentUser.id)) {
      parentProfile.linkedChildIds.push(studentUser.id);
    }
    parentProfile.activeChildId = studentUser.id;

    const existingLink = db.childLinks.find(
      (link) => link.parentId === parentId && link.studentId === studentUser.id,
    );

    if (existingLink) {
      existingLink.status = 'ACTIVE';
      existingLink.linkedAt = nowIso;
      return {
        ...existingLink,
        visibilityScope: { ...existingLink.visibilityScope },
      };
    }

    const newLink: ChildLink = {
      id: nextMockId('clink'),
      parentId,
      studentId: studentUser.id,
      studentName: studentUser.fullName,
      studentStage: studentProfile.educationStage,
      visibilityScope: {
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      },
      status: 'ACTIVE',
      linkedAt: nowIso,
    };

    db.childLinks.push(newLink);

    const hasMinorConsent = db.consents.some(
      (c) =>
        c.signerUserId === parentId &&
        c.subjectUserId === studentUser.id &&
        c.documentType === 'MINOR_DATA_CONSENT',
    );
    const minorDoc = db.legalDocuments.find((d) => d.type === 'MINOR_DATA_CONSENT' && d.isCurrent);
    if (!hasMinorConsent && minorDoc) {
      db.consents.push({
        id: nextMockId('cons'),
        documentId: minorDoc.id,
        documentType: minorDoc.type,
        documentVersion: minorDoc.version,
        subjectUserId: studentUser.id,
        signerUserId: parentId,
        status: 'PENDING',
      });
    }

    return {
      ...newLink,
      visibilityScope: { ...newLink.visibilityScope },
    };
  },

  async getChildReport(childId: string): Promise<{
    profile: StudentProfile;
    skillProfile: SkillProfile | null;
    roadmap: CareerRoadmap;
  }> {
    const db = getMockDb();
    const parentId = getActiveParentId();
    const link = db.childLinks.find(
      (l) => l.parentId === parentId && l.studentId === childId && l.status === 'ACTIVE',
    );

    if (!link) {
      throw new ApiError({
        code: 'FORBIDDEN',
        message: 'Нет активной привязки к выбранному профилю ученика',
        statusCode: 403,
      });
    }

    const profile = db.studentProfiles[childId];
    const roadmap = db.roadmapsByStudentId[childId];
    if (!profile || !roadmap) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Данные отчёта ребёнка не найдены',
        statusCode: 404,
      });
    }

    const latestResult = [...db.diagnosticResults]
      .reverse()
      .find((res) => res.studentId === childId);

    const skillProfile: SkillProfile | null =
      link.visibilityScope.canViewDiagnostics && latestResult
        ? {
            ...latestResult.skillProfile,
            hardSkills: latestResult.skillProfile.hardSkills.map((h) => ({ ...h })),
            softSkills: latestResult.skillProfile.softSkills.map((s) => ({ ...s })),
            dominantTracks: [...latestResult.skillProfile.dominantTracks],
          }
        : null;

    const visibleSteps = link.visibilityScope.canViewRoadmap
      ? roadmap.steps.map((s) => ({ ...s }))
      : [];

    return {
      profile: {
        ...profile,
        interests: [...profile.interests],
      },
      skillProfile,
      roadmap: {
        ...roadmap,
        completionPercent: calculateRoadmapProgress(roadmap.steps),
        steps: visibleSteps,
      },
    };
  },

  async listChildTrials(
    childId: string,
    params: PaginationParams,
  ): Promise<PaginatedResult<ProfessionalTrial>> {
    const db = getMockDb();
    const parentId = getActiveParentId();
    const link = db.childLinks.find(
      (l) => l.parentId === parentId && l.studentId === childId && l.status === 'ACTIVE',
    );

    if (!link) {
      throw new ApiError({
        code: 'FORBIDDEN',
        message: 'Нет доступа к профпробам данного ученика',
        statusCode: 403,
      });
    }

    if (!link.visibilityScope.canViewTrials) {
      return paginateItems([], params);
    }

    const trials = db.courses
      .filter((c) => c.status === 'PUBLISHED')
      .map((course) => hydrateTrialForStudent(course, childId));

    return paginateItems(trials, params, (item, q) => item.title.toLowerCase().includes(q));
  },

  async listConsents(): Promise<Consent[]> {
    const db = getMockDb();
    const parentId = getActiveParentId();
    const linkedStudentIds = new Set(
      db.childLinks
        .filter((l) => l.parentId === parentId && l.status === 'ACTIVE')
        .map((l) => l.studentId),
    );

    return db.consents
      .filter((c) => c.signerUserId === parentId || linkedStudentIds.has(c.subjectUserId))
      .map((c) => ({ ...c }));
  },

  async signConsent(consentId: string): Promise<Consent> {
    const db = getMockDb();
    const parentId = getActiveParentId();
    const consent = db.consents.find((c) => c.id === consentId);

    if (!consent) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Согласие не найдено',
        statusCode: 404,
      });
    }

    const nowIso = new Date().toISOString();
    consent.signerUserId = parentId;
    consent.status = 'SIGNED';
    consent.signedAt = nowIso;
    consent.withdrawnAt = undefined;
    consent.withdrawalReason = undefined;

    db.auditLogs.unshift({
      id: nextMockId('aud'),
      actorUserId: parentId,
      actorRole: 'PARENT',
      action: 'CONSENT_SIGNED',
      targetType: 'CONSENT',
      targetId: consent.id,
      severity: 'INFO',
      metadata: { documentType: consent.documentType },
      createdAt: nowIso,
    });

    return { ...consent };
  },

  async withdrawConsent(consentId: string, reason: string): Promise<Consent> {
    const db = getMockDb();
    const parentId = getActiveParentId();
    const consent = db.consents.find((c) => c.id === consentId);

    if (!consent) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Согласие не найдено',
        statusCode: 404,
      });
    }

    const nowIso = new Date().toISOString();
    consent.status = 'WITHDRAWN';
    consent.withdrawnAt = nowIso;
    consent.withdrawalReason = reason.trim() || 'Отозвано законным представителем';

    db.auditLogs.unshift({
      id: nextMockId('aud'),
      actorUserId: parentId,
      actorRole: 'PARENT',
      action: 'CONSENT_WITHDRAWN',
      targetType: 'CONSENT',
      targetId: consent.id,
      severity: 'WARNING',
      metadata: { documentType: consent.documentType },
      createdAt: nowIso,
    });

    return { ...consent };
  },
};
