import type {
  DiagnosticAnswer,
  DiagnosticQuestion,
  DiagnosticResult,
  HardSkill,
  SkillProfile,
  SoftSkill,
  SoftSkillLevelLabel,
  Specialty,
  SpecialtyMatch,
} from '@career-nav/shared-types';

export function getSoftSkillLevelLabel(score: number): SoftSkillLevelLabel {
  if (score >= 75) {
    return 'Высокий';
  }
  if (score >= 45) {
    return 'Уверенный';
  }
  return 'Базовый';
}

function clampScore(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function calculateSpecialtyMatches(
  skillProfile: SkillProfile,
  specialties: readonly Specialty[],
): SpecialtyMatch[] {
  const skillScoreByName = new Map<string, number>();

  for (const skill of skillProfile.hardSkills) {
    skillScoreByName.set(skill.name.toLowerCase(), skill.score);
  }
  for (const skill of skillProfile.softSkills) {
    skillScoreByName.set(skill.name.toLowerCase(), skill.score);
  }

  const matches: SpecialtyMatch[] = specialties.map((specialty) => {
    const matchingSkills: string[] = [];
    const gapSkills: string[] = [];
    let scoreSum = 0;

    for (const requiredSkill of specialty.keySkills) {
      const score = skillScoreByName.get(requiredSkill.toLowerCase()) ?? 0;
      if (score >= 55) {
        matchingSkills.push(requiredSkill);
      } else {
        gapSkills.push(requiredSkill);
      }
      scoreSum += score;
    }

    const rawPercent = specialty.keySkills.length > 0 ? scoreSum / specialty.keySkills.length : 0;

    return {
      specialty,
      matchPercent: clampScore(rawPercent),
      matchingSkills,
      gapSkills,
    };
  });

  return matches.sort((a, b) => b.matchPercent - a.matchPercent);
}

export interface ScoreDiagnosticAttemptParams {
  attemptId: string;
  studentId: string;
  questions: readonly DiagnosticQuestion[];
  answers: readonly DiagnosticAnswer[];
  specialties: readonly Specialty[];
  recommendedTrialIds?: readonly string[];
  nowIso?: string;
}

export function scoreDiagnosticAttempt(params: ScoreDiagnosticAttemptParams): DiagnosticResult {
  const {
    attemptId,
    studentId,
    questions,
    answers,
    specialties,
    recommendedTrialIds = [],
    nowIso = new Date().toISOString(),
  } = params;

  const questionMap = new Map<string, DiagnosticQuestion>(questions.map((q) => [q.id, q]));

  const skillTotals = new Map<string, { earned: number; max: number }>();

  const addSkillContribution = (skillName: string, earned: number, max: number) => {
    const current = skillTotals.get(skillName) ?? { earned: 0, max: 0 };
    skillTotals.set(skillName, {
      earned: current.earned + earned,
      max: current.max + max,
    });
  };

  for (const answer of answers) {
    const question = questionMap.get(answer.questionId);
    if (!question) {
      continue;
    }

    if (question.type === 'SCALE') {
      const min = question.scaleMin ?? 1;
      const max = question.scaleMax ?? 5;
      const val = answer.scaleValue ?? min;
      const normalized = max > min ? ((val - min) / (max - min)) * 100 : 100;
      addSkillContribution(question.skillDomain, normalized, 100);
      continue;
    }

    if (question.options && question.options.length > 0) {
      const selectedIds = new Set(answer.selectedOptionIds ?? []);
      const maxWeightPerSkill = new Map<string, number>();

      for (const option of question.options) {
        for (const [skillName, weight] of Object.entries(option.weightMap)) {
          const prevMax = maxWeightPerSkill.get(skillName) ?? 0;
          if (question.type === 'MULTI') {
            maxWeightPerSkill.set(skillName, prevMax + Math.max(0, weight));
          } else if (weight > prevMax) {
            maxWeightPerSkill.set(skillName, weight);
          }
        }
      }

      const earnedPerSkill = new Map<string, number>();
      for (const option of question.options) {
        if (!selectedIds.has(option.id)) {
          continue;
        }
        for (const [skillName, weight] of Object.entries(option.weightMap)) {
          earnedPerSkill.set(skillName, (earnedPerSkill.get(skillName) ?? 0) + weight);
        }
      }

      for (const [skillName, maxWeight] of maxWeightPerSkill.entries()) {
        if (maxWeight > 0) {
          addSkillContribution(skillName, earnedPerSkill.get(skillName) ?? 0, maxWeight);
        }
      }
    }
  }

  const hardSkills: HardSkill[] = [];
  const softSkills: SoftSkill[] = [];
  let index = 0;

  for (const [skillName, stats] of skillTotals.entries()) {
    index += 1;
    const score = stats.max > 0 ? clampScore((stats.earned / stats.max) * 100) : 0;

    hardSkills.push({
      id: `skill_${index}`,
      name: skillName,
      score,
      category: 'Профильная компетенция',
    });

    softSkills.push({
      id: `soft_${index}`,
      name: skillName,
      score,
      levelLabel: getSoftSkillLevelLabel(score),
      description: `Уровень проявленности компетенции «${skillName}» по результатам диагностики.`,
    });
  }

  hardSkills.sort((a, b) => b.score - a.score);
  softSkills.sort((a, b) => b.score - a.score);

  const dominantTracks = hardSkills.slice(0, 3).map((s) => s.name);

  const skillProfile: SkillProfile = {
    studentId,
    updatedAt: nowIso,
    hardSkills,
    softSkills,
    dominantTracks,
  };

  const matches = calculateSpecialtyMatches(skillProfile, specialties);
  const recommendedSpecialtyIds = matches.slice(0, 3).map((m) => m.specialty.id);

  const summary =
    dominantTracks.length > 0
      ? `Ведущие направления вашего профиля: ${dominantTracks.join(', ')}.`
      : 'Профиль навыков сформирован. Пройдите дополнительные профпробы для уточнения рекомендаций.';

  return {
    id: `res_${attemptId}`,
    attemptId,
    studentId,
    summary,
    skillProfile,
    recommendedSpecialtyIds,
    recommendedTrialIds: [...recommendedTrialIds],
    calculatedAt: nowIso,
  };
}
