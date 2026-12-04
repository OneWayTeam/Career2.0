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
export class EnrolledStudentGuard implements CanActivate {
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

    if (user.role !== 'STUDENT') {
      throw new ForbiddenException('Student role is required');
    }

    const profile = await this.prisma.studentProfile.findUnique({
      where: { userId: user.id },
      select: { enrollmentStatus: true },
    });

    if (!profile || profile.enrollmentStatus !== 'ENROLLED') {
      throw new ForbiddenException(
        'Каталог вакансий и стажировок доступен после подтверждения статуса зачисления в вуз или колледж',
      );
    }

    return true;
  }
}
