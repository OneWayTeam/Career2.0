import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuthenticatedUser, buildPaginationMeta, parsePagination } from '../../common';
import { PrismaService } from '../../database/prisma.service';
import { ListVacanciesQueryDto } from './career.dto';

@Injectable()
export class CareerService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Defense-in-depth server-side ENROLLED verification.
   * Even if invoked outside HTTP guard pipeline, strictly enforces ENROLLED status.
   */
  async assertEnrolledAccess(user: AuthenticatedUser | undefined): Promise<void> {
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    if (user.role === 'PLATFORM_ADMIN') {
      return;
    }

    if (user.role !== 'STUDENT') {
      throw new ForbiddenException('Student role is required to access career vacancies');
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
  }

  async listVacancies(user: AuthenticatedUser, query: ListVacanciesQueryDto) {
    await this.assertEnrolledAccess(user);

    const pagination = parsePagination({ page: query.page, limit: query.limit });

    const where: Prisma.VacancyCacheWhereInput = {
      isActive: true,
      ...(query.city ? { city: query.city } : {}),
      ...(query.format ? { format: query.format } : {}),
      ...(query.employmentType ? { employmentType: query.employmentType } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { employerName: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total, savedRows] = await Promise.all([
      this.prisma.vacancyCache.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.vacancyCache.count({ where }),
      user.role === 'STUDENT'
        ? this.prisma.savedVacancy.findMany({
            where: { studentId: user.id },
            select: { vacancyId: true },
          })
        : Promise.resolve([]),
    ]);

    const savedSet = new Set(savedRows.map((r) => r.vacancyId));

    const specialtyCode = query.specialtyCode;
    const filtered = specialtyCode
      ? rows.filter((v) => {
          const codes = Array.isArray(v.specialtyCodes) ? v.specialtyCodes : [];
          return codes.includes(specialtyCode);
        })
      : rows;

    const items = filtered.map((v) => ({
      id: v.id,
      source: v.source,
      externalId: v.externalId,
      title: v.title,
      employerName: v.employerName,
      city: v.city,
      format: v.format,
      employmentType: v.employmentType,
      salaryFromRub: v.salaryFromRub,
      salaryToRub: v.salaryToRub,
      specialtyCodes: v.specialtyCodes,
      requiredSkills: v.requiredSkills,
      externalUrl: v.externalUrl,
      publishedAt: v.publishedAt,
      isSaved: savedSet.has(v.id),
    }));

    return {
      items,
      pagination: buildPaginationMeta(
        query.specialtyCode ? items.length : total,
        pagination.page,
        pagination.limit,
      ),
    };
  }

  async getVacancyById(user: AuthenticatedUser, vacancyId: string) {
    await this.assertEnrolledAccess(user);

    const vacancy = await this.prisma.vacancyCache.findFirst({
      where: { id: vacancyId, isActive: true },
    });

    if (!vacancy) {
      throw new NotFoundException('Vacancy not found');
    }

    let isSaved = false;
    if (user.role === 'STUDENT') {
      const saved = await this.prisma.savedVacancy.findUnique({
        where: {
          studentId_vacancyId: {
            studentId: user.id,
            vacancyId: vacancy.id,
          },
        },
      });
      isSaved = Boolean(saved);
    }

    return {
      id: vacancy.id,
      source: vacancy.source,
      externalId: vacancy.externalId,
      title: vacancy.title,
      employerName: vacancy.employerName,
      city: vacancy.city,
      format: vacancy.format,
      employmentType: vacancy.employmentType,
      salaryFromRub: vacancy.salaryFromRub,
      salaryToRub: vacancy.salaryToRub,
      specialtyCodes: vacancy.specialtyCodes,
      requiredSkills: vacancy.requiredSkills,
      externalUrl: vacancy.externalUrl,
      publishedAt: vacancy.publishedAt,
      syncedAt: vacancy.syncedAt,
      isSaved,
    };
  }

  async toggleSavedVacancy(user: AuthenticatedUser, vacancyId: string, save: boolean) {
    await this.assertEnrolledAccess(user);

    if (user.role !== 'STUDENT') {
      throw new ForbiddenException('Only enrolled students can save vacancies');
    }

    const vacancy = await this.prisma.vacancyCache.findFirst({
      where: { id: vacancyId, isActive: true },
      select: { id: true },
    });

    if (!vacancy) {
      throw new NotFoundException('Vacancy not found');
    }

    if (save) {
      await this.prisma.savedVacancy.upsert({
        where: {
          studentId_vacancyId: {
            studentId: user.id,
            vacancyId: vacancy.id,
          },
        },
        update: {},
        create: {
          studentId: user.id,
          vacancyId: vacancy.id,
        },
      });
    } else {
      await this.prisma.savedVacancy.deleteMany({
        where: {
          studentId: user.id,
          vacancyId: vacancy.id,
        },
      });
    }

    return { vacancyId: vacancy.id, isSaved: save };
  }
}
