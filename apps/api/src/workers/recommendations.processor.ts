import { Injectable } from '@nestjs/common';
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../database/prisma.service';
import { RecommendationsJobPayload } from '../queue/queue.constants';

export interface StudentRecommendationSummary {
  studentId: string;
  recommendedSpecialtyIds: string[];
  recommendedTrialIds: string[];
  generatedAt: string;
}

@Injectable()
export class RecommendationsProcessor {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async process(payload: RecommendationsJobPayload): Promise<StudentRecommendationSummary> {
    const [skillProfile, specialties, proTrials] = await Promise.all([
      this.prisma.studentSkillProfile.findUnique({
        where: { studentId: payload.studentId },
      }),
      this.prisma.specialty.findMany({
        where: { isActive: true, deletedAt: null },
        select: { id: true, keySkills: true },
      }),
      this.prisma.course.findMany({
        where: { isProTrial: true, status: 'PUBLISHED', deletedAt: null },
        select: { id: true, skillTags: true },
      }),
    ]);

    const hardSkillsObj =
      skillProfile && skillProfile.hardSkills && typeof skillProfile.hardSkills === 'object'
        ? (skillProfile.hardSkills as Record<string, unknown>)
        : {};

    const scoreSkillSet = (skillsJson: unknown): number => {
      if (!Array.isArray(skillsJson)) return 0;
      let score = 0;
      for (const code of skillsJson) {
        if (typeof code === 'string' && typeof hardSkillsObj[code] === 'number') {
          score += hardSkillsObj[code] as number;
        } else {
          score += 1;
        }
      }
      return score;
    };

    const recommendedSpecialtyIds = [...specialties]
      .sort((a, b) => scoreSkillSet(b.keySkills) - scoreSkillSet(a.keySkills))
      .slice(0, 4)
      .map((s) => s.id);

    const recommendedTrialIds = [...proTrials]
      .sort((a, b) => scoreSkillSet(b.skillTags) - scoreSkillSet(a.skillTags))
      .slice(0, 4)
      .map((t) => t.id);

    const summary: StudentRecommendationSummary = {
      studentId: payload.studentId,
      recommendedSpecialtyIds,
      recommendedTrialIds,
      generatedAt: new Date().toISOString(),
    };

    await this.cache.set(`student:recommendations:${payload.studentId}`, summary, 1800);
    return summary;
  }
}
