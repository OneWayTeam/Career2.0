import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { buildPaginationMeta, parsePagination } from '../../common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { ListSpecialtiesQueryDto, UpdatePassingScoresDto } from './specialties.dto';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function serializeSpecialty(
  specialty: Prisma.SpecialtyGetPayload<{
    include: {
      organization: { select: { id: true; shortName: true; fullName: true; city: true } };
      passingScores: true;
    };
  }>,
) {
  const sortedScores = [...specialty.passingScores]
    .sort((a, b) => b.year - a.year)
    .map((ps) => ({
      id: ps.id,
      year: ps.year,
      baseGrade: ps.baseGrade,
      fundingType: ps.fundingType,
      studyForm: ps.studyForm,
      passingScore: Number(ps.passingScore),
      placesCount: ps.placesCount,
      tuitionPerYearRub: ps.tuitionPerYearRub,
      updatedAt: ps.updatedAt,
    }));

  const latestBudgetScore =
    sortedScores.find((ps) => ps.fundingType === 'BUDGET') ?? sortedScores[0] ?? null;

  return {
    id: specialty.id,
    organizationId: specialty.organizationId,
    organization: specialty.organization,
    code: specialty.code,
    title: specialty.title,
    directionName: specialty.directionName,
    level: specialty.level,
    instituteName: specialty.instituteName,
    durationYears: Number(specialty.durationYears),
    requiredExams: specialty.requiredExams,
    keySkills: specialty.keySkills,
    averageJuniorSalaryRub: specialty.averageJuniorSalaryRub,
    cutoffScoreLastYear: latestBudgetScore?.passingScore ?? 0,
    passingScores: sortedScores,
    isActive: specialty.isActive,
  };
}

@Injectable()
export class SpecialtiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listDirections() {
    const specialties = await this.prisma.specialty.findMany({
      where: { isActive: true, deletedAt: null },
      include: {
        passingScores: {
          orderBy: { year: 'desc' },
        },
      },
    });

    const grouped = new Map<
      string,
      {
        directionName: string;
        specialtiesCount: number;
        levels: Set<string>;
        salarySum: number;
        codes: string[];
        minBudgetGrade9: number | null;
        minBudgetGrade11: number | null;
      }
    >();

    for (const spec of specialties) {
      const name = spec.directionName ?? spec.instituteName;
      const entry = grouped.get(name) ?? {
        directionName: name,
        specialtiesCount: 0,
        levels: new Set<string>(),
        salarySum: 0,
        codes: [],
        minBudgetGrade9: null,
        minBudgetGrade11: null,
      };

      entry.specialtiesCount += 1;
      entry.levels.add(spec.level);
      entry.salarySum += spec.averageJuniorSalaryRub;
      entry.codes.push(spec.code);

      for (const ps of spec.passingScores) {
        if (ps.fundingType !== 'BUDGET') {
          continue;
        }
        const val = Number(ps.passingScore);
        if (ps.baseGrade === 'GRADE_9') {
          entry.minBudgetGrade9 =
            entry.minBudgetGrade9 === null ? val : Math.min(entry.minBudgetGrade9, val);
        } else {
          entry.minBudgetGrade11 =
            entry.minBudgetGrade11 === null ? val : Math.min(entry.minBudgetGrade11, val);
        }
      }

      grouped.set(name, entry);
    }

    return Array.from(grouped.values())
      .map((item) => ({
        directionName: item.directionName,
        specialtiesCount: item.specialtiesCount,
        levels: Array.from(item.levels),
        specialtyCodes: item.codes,
        averageJuniorSalaryRub:
          item.specialtiesCount > 0 ? Math.round(item.salarySum / item.specialtiesCount) : 0,
        minBudgetPassingScoreGrade9: item.minBudgetGrade9,
        minBudgetPassingScoreGrade11: item.minBudgetGrade11,
      }))
      .sort((a, b) => a.directionName.localeCompare(b.directionName));
  }

  async listSpecialties(query: ListSpecialtiesQueryDto) {
    const pagination = parsePagination(query, 20, 100);

    const where: Prisma.SpecialtyWhereInput = {
      isActive: true,
      deletedAt: null,
      ...(query.level ? { level: query.level } : {}),
      ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      ...(query.direction
        ? { directionName: { contains: query.direction, mode: 'insensitive' } }
        : {}),
      ...(query.search
        ? {
            OR: [
              { code: { contains: query.search, mode: 'insensitive' } },
              { title: { contains: query.search, mode: 'insensitive' } },
              { directionName: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.baseGrade || query.fundingType
        ? {
            passingScores: {
              some: {
                ...(query.baseGrade ? { baseGrade: query.baseGrade } : {}),
                ...(query.fundingType ? { fundingType: query.fundingType } : {}),
              },
            },
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.specialty.count({ where }),
      this.prisma.specialty.findMany({
        where,
        orderBy: [{ code: 'asc' }, { title: 'asc' }],
        skip: pagination.skip,
        take: pagination.take,
        include: {
          organization: {
            select: { id: true, shortName: true, fullName: true, city: true },
          },
          passingScores: {
            orderBy: { year: 'desc' },
          },
        },
      }),
    ]);

    return {
      data: items.map(serializeSpecialty),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit) as unknown as Record<
        string,
        unknown
      >,
    };
  }

  async getSpecialtyByCode(codeOrId: string) {
    const trimmed = codeOrId.trim();
    const isUuid = UUID_REGEX.test(trimmed);

    const specialty = await this.prisma.specialty.findFirst({
      where: {
        deletedAt: null,
        isActive: true,
        ...(isUuid ? { OR: [{ id: trimmed }, { code: trimmed }] } : { code: trimmed }),
      },
      include: {
        organization: {
          select: { id: true, shortName: true, fullName: true, city: true },
        },
        passingScores: {
          orderBy: { year: 'desc' },
        },
      },
    });

    if (!specialty) {
      throw new NotFoundException(`Specialty '${trimmed}' not found`);
    }

    return serializeSpecialty(specialty);
  }

  async listOrgSpecialties(orgId: string) {
    const items = await this.prisma.specialty.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
      },
      orderBy: [{ code: 'asc' }, { title: 'asc' }],
      include: {
        organization: {
          select: { id: true, shortName: true, fullName: true, city: true },
        },
        passingScores: {
          orderBy: { year: 'desc' },
        },
      },
    });

    return items.map(serializeSpecialty);
  }

  async updateOrgSpecialtyPassingScores(
    orgId: string,
    specialtyId: string,
    actorUserId: string,
    actorRole: 'ORG_MEMBER' | 'PLATFORM_ADMIN',
    dto: UpdatePassingScoresDto,
    meta?: { ipAddress?: string | null; correlationId?: string | null },
  ) {
    const specialty = await this.prisma.specialty.findFirst({
      where: {
        id: specialtyId,
        organizationId: orgId,
        deletedAt: null,
      },
    });

    if (!specialty) {
      throw new NotFoundException('Specialty not found in this organization');
    }

    for (const item of dto.passingScores) {
      if (item.baseGrade === 'GRADE_9' && item.passingScore > 5) {
        throw new BadRequestException(
          `GRADE_9 GPA passing score cannot exceed 5.00 (got ${item.passingScore})`,
        );
      }
      if (item.baseGrade === 'GRADE_11' && item.passingScore > 310) {
        throw new BadRequestException(
          `GRADE_11 EGE passing score cannot exceed 310 (got ${item.passingScore})`,
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.passingScores) {
        await tx.specialtyPassingScore.upsert({
          where: {
            specialtyId_year_baseGrade_fundingType_studyForm: {
              specialtyId: specialty.id,
              year: item.year,
              baseGrade: item.baseGrade,
              fundingType: item.fundingType,
              studyForm: item.studyForm,
            },
          },
          update: {
            passingScore: new Prisma.Decimal(item.passingScore.toFixed(2)),
            placesCount: item.placesCount,
            tuitionPerYearRub: item.tuitionPerYearRub ?? null,
            updatedByUserId: actorUserId,
          },
          create: {
            specialtyId: specialty.id,
            year: item.year,
            baseGrade: item.baseGrade,
            fundingType: item.fundingType,
            studyForm: item.studyForm,
            passingScore: new Prisma.Decimal(item.passingScore.toFixed(2)),
            placesCount: item.placesCount,
            tuitionPerYearRub: item.tuitionPerYearRub ?? null,
            updatedByUserId: actorUserId,
          },
        });
      }
    });

    await this.auditService.log({
      actorUserId,
      actorRole,
      organizationId: orgId,
      action: 'SPECIALTY_PASSING_SCORES_UPDATED',
      entityType: 'Specialty',
      entityId: specialty.id,
      ipAddress: meta?.ipAddress ?? null,
      correlationId: meta?.correlationId ?? null,
      metadata: {
        code: specialty.code,
        updatedRecordsCount: dto.passingScores.length,
      },
    });

    const refreshed = await this.prisma.specialty.findUniqueOrThrow({
      where: { id: specialty.id },
      include: {
        organization: {
          select: { id: true, shortName: true, fullName: true, city: true },
        },
        passingScores: {
          orderBy: { year: 'desc' },
        },
      },
    });

    return serializeSpecialty(refreshed);
  }
}
