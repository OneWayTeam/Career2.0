import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { UpdateMeDto } from './users.dto';

const SAFE_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  avatarFileId: true,
  role: true,
  status: true,
  emailVerifiedAt: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  studentProfile: {
    select: {
      birthDate: true,
      isMinor: true,
      educationStage: true,
      gradeOrCourse: true,
      city: true,
      region: true,
      onboardingCompleted: true,
      enrollmentStatus: true,
      xp: true,
      level: true,
    },
  },
  parentProfile: {
    select: {
      activeChildId: true,
    },
  },
  orgMemberships: {
    where: { status: 'ACTIVE' as const },
    select: {
      id: true,
      organizationId: true,
      subRoles: true,
      activeSubRole: true,
      status: true,
      organization: {
        select: {
          id: true,
          shortName: true,
          fullName: true,
          verificationStatus: true,
        },
      },
    },
  },
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string, sessionId?: string) {
    const [user, session] = await Promise.all([
      this.prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: SAFE_USER_SELECT,
      }),
      sessionId
        ? this.prisma.session.findUnique({
            where: { id: sessionId },
            select: { expiresAt: true },
          })
        : Promise.resolve(null),
    ]);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      ...user,
      sessionExpiresAt: session?.expiresAt ? session.expiresAt.toISOString() : null,
    };
  }

  async updateMe(userId: string, dto: UpdateMeDto) {
    const existing = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    // Explicit allowlist update — never passes arbitrary fields to Prisma
    const updateData: {
      fullName?: string;
      phone?: string | null;
      avatarFileId?: string | null;
    } = {};

    if (dto.fullName !== undefined) {
      updateData.fullName = dto.fullName;
    }
    if (dto.phone !== undefined) {
      updateData.phone = dto.phone;
    }
    if (dto.avatarFileId !== undefined) {
      updateData.avatarFileId = dto.avatarFileId;
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: SAFE_USER_SELECT,
    });
  }
}
