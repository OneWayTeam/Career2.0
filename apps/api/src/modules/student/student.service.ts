import { randomInt } from 'node:crypto';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { GamificationService } from '../gamification/gamification.service';
import type { CreateParentInviteDto, UpdateStudentProfileDto } from './student.dto';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PARENT_INVITE_TTL_MS = 24 * 60 * 60 * 1000;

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

    return {
      user,
      profile: {
        ...profile,
        gpaOrExamScore: Number(profile.gpaOrExamScore),
      },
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

      if (!existing.onboardingCompleted && dto.onboardingCompleted === true) {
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

    const expiresAt = new Date(Date.now() + PARENT_INVITE_TTL_MS);
    const visibilityScope = {
      canViewDiagnostics: dto.canViewDiagnostics,
      canViewTrials: dto.canViewTrials,
      canViewRoadmap: dto.canViewRoadmap,
    };

    let createdInvite = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidateCode = generateRandomInviteCode(8);
      const existing = await this.prisma.parentAccessCode.findUnique({
        where: { code: candidateCode },
        select: { id: true },
      });
      if (existing) {
        continue;
      }

      createdInvite = await this.prisma.parentAccessCode.create({
        data: {
          code: candidateCode,
          studentId: studentUserId,
          visibilityScope: visibilityScope as Prisma.InputJsonValue,
          expiresAt,
        },
      });
      break;
    }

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
      formattedCode: `NAVI-${createdInvite.code.slice(0, 4)}-${createdInvite.code.slice(4)}`,
      visibilityScope,
      expiresAt: createdInvite.expiresAt,
      createdAt: createdInvite.createdAt,
    };
  }
}
