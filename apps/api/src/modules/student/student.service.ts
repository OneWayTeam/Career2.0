import { randomInt } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { sha256Hash } from '../../common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { GamificationService } from '../gamification/gamification.service';
import type {
  CreateParentInviteDto,
  JoinStudentGroupDto,
  SignStudentConsentDto,
  UpdateStudentProfileDto,
} from './student.dto';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PARENT_INVITE_TTL_MS = 24 * 60 * 60 * 1000;

function formatInviteCode(code: string): string {
  return code.length === 8 ? `NAVI-${code.slice(0, 4)}-${code.slice(4)}` : code;
}

function generateRandomInviteCode(length = 8): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)] ?? 'A';
  }
  return code;
}

export function calculateIsMinor(birthDate: Date, referenceDate: Date = new Date()): boolean {
  let age = referenceDate.getUTCFullYear() - birthDate.getUTCFullYear();
  const monthDiff = referenceDate.getUTCMonth() - birthDate.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < birthDate.getUTCDate())) {
    age -= 1;
  }
  return age < 18;
}

@Injectable()
export class StudentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly gamificationService: GamificationService,
  ) {}

  async getOwnProfile(studentUserId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: studentUserId, deletedAt: null },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        avatarFileId: true,
        role: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Student user not found');
    }

    const profile = await this.prisma.studentProfile.upsert({
      where: { userId: studentUserId },
      update: {},
      create: {
        userId: studentUserId,
      },
      include: {
        enrolledOrganization: {
          select: { id: true, shortName: true, fullName: true, city: true },
        },
        enrolledSpecialty: {
          select: { id: true, code: true, title: true, level: true },
        },
        streak: true,
        parentChildLinks: {
          where: { status: 'ACTIVE' },
          include: {
            parent: {
              include: {
                user: {
                  select: { id: true, fullName: true, email: true },
                },
              },
            },
          },
        },
      },
    });

    const activeInvite = await this.prisma.parentAccessCode.findFirst({
      where: {
        studentId: studentUserId,
        usedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      user,
      profile: {
        ...profile,
        gpaOrExamScore: Number(profile.gpaOrExamScore),
      },
      activeAccessCode: activeInvite
        ? {
            id: activeInvite.id,
            code: activeInvite.code,
            formattedCode: formatInviteCode(activeInvite.code),
            expiresAt: activeInvite.expiresAt,
            createdAt: activeInvite.createdAt,
          }
        : null,
    };
  }

  async updateOwnProfile(
    studentUserId: string,
    dto: UpdateStudentProfileDto,
    ipAddress?: string | null,
    correlationId?: string | null,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.studentProfile.upsert({
        where: { userId: studentUserId },
        update: {},
        create: { userId: studentUserId },
      });

      let birthDateUpdate: Date | null | undefined;
      let isMinorUpdate: boolean | undefined;

      if (dto.birthDate !== undefined) {
        if (dto.birthDate === null) {
          birthDateUpdate = null;
          isMinorUpdate = false;
        } else {
          const parsedDate = new Date(`${dto.birthDate}T00:00:00.000Z`);
          birthDateUpdate = parsedDate;
          isMinorUpdate = calculateIsMinor(parsedDate);
        }
      }

      const data: Prisma.StudentProfileUpdateInput = {
        ...(birthDateUpdate !== undefined ? { birthDate: birthDateUpdate } : {}),
        ...(isMinorUpdate !== undefined ? { isMinor: isMinorUpdate } : {}),
        ...(dto.educationStage !== undefined ? { educationStage: dto.educationStage } : {}),
        ...(dto.gradeOrCourse !== undefined ? { gradeOrCourse: dto.gradeOrCourse } : {}),
        ...(dto.city !== undefined ? { city: dto.city } : {}),
        ...(dto.region !== undefined ? { region: dto.region } : {}),
        ...(dto.gpaOrExamScore !== undefined
          ? { gpaOrExamScore: new Prisma.Decimal(dto.gpaOrExamScore.toFixed(2)) }
          : {}),
        ...(dto.interests !== undefined
          ? { interests: dto.interests as Prisma.InputJsonValue }
          : {}),
        ...(dto.onboardingCompleted !== undefined
          ? { onboardingCompleted: dto.onboardingCompleted }
          : {}),
      };

      await tx.studentProfile.update({
        where: { userId: studentUserId },
        data,
      });

      const nextBirthDate = birthDateUpdate !== undefined ? birthDateUpdate : existing.birthDate;
      const nextGradeOrCourse =
        dto.gradeOrCourse !== undefined ? dto.gradeOrCourse : existing.gradeOrCourse;
      const nextCity = dto.city !== undefined ? dto.city : existing.city;
      const nextGpa =
        dto.gpaOrExamScore !== undefined ? dto.gpaOrExamScore : Number(existing.gpaOrExamScore);
      const nextInterests =
        dto.interests !== undefined
          ? dto.interests
          : Array.isArray(existing.interests)
            ? existing.interests
            : [];
      const hasCompletedProfileData = Boolean(
        nextBirthDate && nextGradeOrCourse && nextCity && nextGpa >= 3 && nextInterests.length > 0,
      );

      if (dto.onboardingCompleted === true && hasCompletedProfileData) {
        await this.gamificationService.awardXpInTransaction(tx, {
          studentId: studentUserId,
          amount: 100,
          sourceType: 'ONBOARDING',
          sourceId: 'onboarding-complete',
          description: 'Бонус за завершение онбординга профиля',
          triggerEvents: ['onboarding_completed'],
        });
      }

      const finalProfile = await tx.studentProfile.findUniqueOrThrow({
        where: { userId: studentUserId },
      });

      return finalProfile;
    });

    await this.auditService.log({
      actorUserId: studentUserId,
      actorRole: 'STUDENT',
      action: 'STUDENT_PROFILE_UPDATED',
      entityType: 'StudentProfile',
      entityId: studentUserId,
      ipAddress,
      correlationId,
      metadata: {
        onboardingCompleted: updated.onboardingCompleted,
        educationStage: updated.educationStage,
        isMinor: updated.isMinor,
      },
    });

    return {
      ...updated,
      gpaOrExamScore: Number(updated.gpaOrExamScore),
    };
  }

  async createParentInvite(
    studentUserId: string,
    dto: CreateParentInviteDto,
    ipAddress?: string | null,
    correlationId?: string | null,
  ) {
    await this.prisma.studentProfile.upsert({
      where: { userId: studentUserId },
      update: {},
      create: { userId: studentUserId },
    });

    const now = new Date();
    const expiresAt = new Date(now.getTime() + PARENT_INVITE_TTL_MS);
    const visibilityScope = {
      canViewDiagnostics: dto.canViewDiagnostics,
      canViewTrials: dto.canViewTrials,
      canViewRoadmap: dto.canViewRoadmap,
    };

    const createdInvite = await this.prisma.$transaction(async (tx) => {
      await tx.parentAccessCode.updateMany({
        where: {
          studentId: studentUserId,
          usedAt: null,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidateCode = generateRandomInviteCode(8);
        const existing = await tx.parentAccessCode.findUnique({
          where: { code: candidateCode },
          select: { id: true },
        });
        if (existing) {
          continue;
        }

        return tx.parentAccessCode.create({
          data: {
            code: candidateCode,
            studentId: studentUserId,
            visibilityScope: visibilityScope as Prisma.InputJsonValue,
            expiresAt,
          },
        });
      }

      return null;
    });

    if (!createdInvite) {
      throw new ConflictException('Failed to generate unique parent invite code');
    }

    await this.auditService.log({
      actorUserId: studentUserId,
      actorRole: 'STUDENT',
      action: 'PARENT_INVITE_CREATED',
      entityType: 'ParentAccessCode',
      entityId: createdInvite.id,
      ipAddress,
      correlationId,
      metadata: {
        expiresAt: createdInvite.expiresAt.toISOString(),
        visibilityScope,
      },
    });

    return {
      id: createdInvite.id,
      code: createdInvite.code,
      formattedCode: formatInviteCode(createdInvite.code),
      visibilityScope,
      expiresAt: createdInvite.expiresAt,
      createdAt: createdInvite.createdAt,
    };
  }

  async joinGroupByInviteCode(
    studentUserId: string,
    dto: JoinStudentGroupDto,
    ipAddress?: string | null,
    correlationId?: string | null,
  ) {
    const normalizedCode = dto.inviteCode.trim().toUpperCase();
    const group = await this.prisma.studentGroup.findFirst({
      where: {
        inviteCode: normalizedCode,
        deletedAt: null,
      },
      include: {
        organization: {
          select: {
            id: true,
            shortName: true,
            fullName: true,
            verificationStatus: true,
            deletedAt: true,
          },
        },
      },
    });

    if (
      !group ||
      !group.organization ||
      group.organization.deletedAt !== null ||
      group.organization.verificationStatus !== 'APPROVED'
    ) {
      throw new NotFoundException('Student group with this invite code was not found');
    }

    await this.prisma.studentProfile.upsert({
      where: { userId: studentUserId },
      update: {},
      create: { userId: studentUserId },
    });

    const membership = await this.prisma.groupMembership.upsert({
      where: {
        groupId_studentId: {
          groupId: group.id,
          studentId: studentUserId,
        },
      },
      update: {},
      create: {
        groupId: group.id,
        studentId: studentUserId,
      },
    });

    await this.auditService.log({
      actorUserId: studentUserId,
      actorRole: 'STUDENT',
      organizationId: group.organizationId,
      action: 'STUDENT_GROUP_JOINED',
      entityType: 'StudentGroup',
      entityId: group.id,
      ipAddress,
      correlationId,
      metadata: {
        membershipId: membership.id,
        inviteCode: normalizedCode,
      },
    });

    return {
      joined: true,
      membershipId: membership.id,
      group: {
        id: group.id,
        name: group.name,
        organizationId: group.organizationId,
        organizationShortName: group.organization.shortName,
      },
    };
  }

  async listConsents(studentUserId: string) {
    const [documents, consents] = await Promise.all([
      this.prisma.legalDocument.findMany({
        where: { isCurrent: true },
        orderBy: [{ type: 'asc' }, { effectiveFrom: 'desc' }],
      }),
      this.prisma.consent.findMany({
        where: { subjectUserId: studentUserId },
        orderBy: { createdAt: 'desc' },
        include: {
          document: {
            select: { id: true, type: true, version: true, title: true },
          },
        },
      }),
    ]);

    const consentByDocId = new Map(consents.map((c) => [c.documentId, c]));

    return {
      documents: documents.map((doc) => {
        const consent = consentByDocId.get(doc.id) ?? null;
        return {
          document: doc,
          consent,
          status: consent?.status ?? 'PENDING',
        };
      }),
      consents,
    };
  }

  async signConsent(
    studentUserId: string,
    dto: SignStudentConsentDto,
    ctx: {
      ipAddress?: string | null;
      userAgent?: string | null;
      correlationId?: string | null;
    } = {},
  ) {
    const [doc, profile] = await Promise.all([
      this.prisma.legalDocument.findUnique({ where: { id: dto.documentId } }),
      this.prisma.studentProfile.findUnique({
        where: { userId: studentUserId },
        select: { isMinor: true },
      }),
    ]);

    if (!doc) {
      throw new NotFoundException('Legal document not found');
    }

    if (doc.type === 'MINOR_DATA_CONSENT' && profile?.isMinor) {
      throw new ForbiddenException(
        'Согласие на обработку данных несовершеннолетнего подписывает законный представитель (родитель)',
      );
    }

    const now = new Date();
    const consent = await this.prisma.consent.upsert({
      where: {
        documentId_subjectUserId_signerUserId: {
          documentId: doc.id,
          subjectUserId: studentUserId,
          signerUserId: studentUserId,
        },
      },
      update: {
        status: 'SIGNED',
        signedAt: now,
        withdrawnAt: null,
        withdrawalReason: null,
        ipHash: ctx.ipAddress ? sha256Hash(ctx.ipAddress) : null,
        userAgent: ctx.userAgent?.slice(0, 512) ?? null,
      },
      create: {
        documentId: doc.id,
        documentType: doc.type,
        documentVersion: doc.version,
        subjectUserId: studentUserId,
        signerUserId: studentUserId,
        status: 'SIGNED',
        signedAt: now,
        ipHash: ctx.ipAddress ? sha256Hash(ctx.ipAddress) : null,
        userAgent: ctx.userAgent?.slice(0, 512) ?? null,
      },
    });

    await this.auditService.log({
      actorUserId: studentUserId,
      actorRole: 'STUDENT',
      action: 'STUDENT_CONSENT_SIGNED',
      entityType: 'Consent',
      entityId: consent.id,
      ipAddress: ctx.ipAddress,
      correlationId: ctx.correlationId,
      metadata: {
        documentId: doc.id,
        documentType: doc.type,
        documentVersion: doc.version,
      },
    });

    return consent;
  }
}
