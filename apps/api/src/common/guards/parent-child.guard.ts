import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { RequestWithUser } from '../types/authenticated-user.interface';

@Injectable()
export class ParentChildGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    if (user.role === 'PLATFORM_ADMIN') {
      return true;
    }

    if (user.role !== 'PARENT') {
      throw new ForbiddenException('Parent role is required');
    }

    const studentId = request.params?.studentId ?? request.params?.childId;
    if (!studentId) {
      throw new ForbiddenException('Student identifier is required');
    }

    const link = await this.prisma.parentChildLink.findUnique({
      where: {
        parentId_studentId: {
          parentId: user.id,
          studentId,
        },
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!link || link.status !== 'ACTIVE') {
      throw new ForbiddenException('No active parent-child link found');
    }

    return true;
  }
}
