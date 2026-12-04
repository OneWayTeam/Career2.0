import type {
  AdaptiveQuestionStage,
  DiagnosticAnswer,
  DiagnosticQuestion,
} from '@career-nav/shared-types';

export type AdaptivePhase = 'CORE' | 'CLARIFYING' | 'DEEP' | 'SOFT_SKILL' | 'READY';

export interface AdaptiveDirectionDefinition {
  id: string;
  title: string;
  specialtyCode: string;
  skillDomains: readonly string[];
}

export interface AdaptiveLeadingDirection {
  id: string;
  title: string;
  score: number;
  sharePercent: number;
}

export interface AdaptiveDiagnosticState {
  askedQuestionIds: string[];
  answers: DiagnosticAnswer[];
  directionScores: Record<string, number>;
  confidencePercent: number;
  phase: AdaptivePhase;
  leadingDirections: AdaptiveLeadingDirection[];
  nextQuestionId: string | null;
  shouldFinish: boolean;
  estimatedRemaining: number;
  reason: string;
}

export const ADAPTIVE_DIRECTIONS: readonly AdaptiveDirectionDefinition[] = [
  {
    id: 'it_dev',
    title: 'Информационные системы и программирование',
    specialtyCode: '09.02.07',
    skillDomains: [
      'Алгоритмы и программирование',
      'Системное проектирование',
      'Анализ данных и ИИ',
    ],
  },
  {
    id: 'cyber',
    title: 'Обеспечение информационной безопасности АС',
    specialtyCode: '10.02.05',
    skillDomains: ['Информационная безопасность'],
  },
  {
    id: 'networks',
    title: 'Сетевое и системное администрирование',
    specialtyCode: '09.02.06',
    skillDomains: ['Телекоммуникации и сети'],
  },
  {
    id: 'embedded',
    title: 'Монтаж, ТО и ремонт электронных приборов',
    specialtyCode: '11.02.16',
    skillDomains: ['Электроника и навигация'],
  },
  {
    id: 'robotics',
    title: 'Мехатроника и робототехника',
    specialtyCode: '15.02.10',
    skillDomains: ['Мехатроника и робототехника'],
  },
  {
    id: 'quality',
    title: 'Управление качеством продукции и систем',
    specialtyCode: '27.02.07',
    skillDomains: ['Управление качеством'],
  },
] as const;

export const ADAPTIVE_MIN_CORE_QUESTIONS = 5;
export const ADAPTIVE_MIN_TOTAL_QUESTIONS = 6;
export const ADAPTIVE_MAX_QUESTIONS = 16;
export const ADAPTIVE_CLARIFY_CONFIDENCE_THRESHOLD = 82;
export const ADAPTIVE_FINISH_CONFIDENCE_THRESHOLD = 85;

const SKILL_TO_DIRECTION_MAP: ReadonlyMap<string, readonly string[]> = (() => {
  const map = new Map<string, string[]>();
  for (const dir of ADAPTIVE_DIRECTIONS) {
    map.set(dir.id.toLowerCase(), [dir.id]);
    for (const skill of dir.skillDomains) {
      const key = skill.toLowerCase();
      const existing = map.get(key) ?? [];
      if (!existing.includes(dir.id)) {
        existing.push(dir.id);
      }
      map.set(key, existing);
    }
  }
  return map;
})();

const DIRECTION_TITLE_MAP: ReadonlyMap<string, string> = new Map(
  ADAPTIVE_DIRECTIONS.map((d) => [d.id, d.title]),
);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getQuestionStage(question: DiagnosticQuestion): AdaptiveQuestionStage {
  if (question.adaptiveStage) {
    return question.adaptiveStage;
  }
  if (question.order <= 5) {
    return 'CORE';
  }
  if (question.order <= 8) {
    return 'CLARIFYING';
  }
  return 'SOFT_SKILL';
}

function resolveDirectionsForSkill(skillName: string): readonly string[] {
  return SKILL_TO_DIRECTION_MAP.get(skillName.toLowerCase()) ?? [];
}

function computeDirectionScores(
  questions: readonly DiagnosticQuestion[],
  answers: readonly DiagnosticAnswer[],
): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const dir of ADAPTIVE_DIRECTIONS) {
    scores[dir.id] = 0;
  }

  const questionMap = new Map<string, DiagnosticQuestion>(questions.map((q) => [q.id, q]));

  for (const answer of answers) {
    const question = questionMap.get(answer.questionId);
    if (!question) {
      continue;
    }

    if (question.type === 'SCALE') {
      const min = question.scaleMin ?? 1;
      const max = question.scaleMax ?? 5;
      const value = clamp(answer.scaleValue ?? min, min, max);
      const normalized = max > min ? (value - min) / (max - min) : 1;
      const weight = Math.round(normalized * 30);

      const targets =
        question.targetDirections && question.targetDirections.length > 0
          ? question.targetDirections
          : resolveDirectionsForSkill(question.skillDomain);

      for (const dirId of targets) {
        if (scores[dirId] !== undefined) {
          scores[dirId] += weight;
        }
      }
      continue;
    }

    if (question.options && question.options.length > 0) {
      const selectedIds = new Set(answer.selectedOptionIds ?? []);
      for (const option of question.options) {
        if (!selectedIds.has(option.id)) {
          continue;
        }
        for (const [skillName, weight] of Object.entries(option.weightMap)) {
          const matchedDirs = resolveDirectionsForSkill(skillName);
          for (const dirId of matchedDirs) {
            if (scores[dirId] !== undefined) {
              scores[dirId] += Math.max(0, weight);
            }
          }
        }
      }
    }
  }

  return scores;
}

function buildLeadingDirections(
  directionScores: Record<string, number>,
): AdaptiveLeadingDirection[] {
  const entries = ADAPTIVE_DIRECTIONS.map((dir) => ({
    id: dir.id,
    title: dir.title,
    score: directionScores[dir.id] ?? 0,
  })).sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.id.localeCompare(b.id);
  });

  const total = entries.reduce((sum, item) => sum + item.score, 0);

  return entries.map((item) => ({
    id: item.id,
    title: item.title,
    score: item.score,
    sharePercent: total > 0 ? Math.round((item.score / total) * 100) : 0,
  }));
}

function computeConfidencePercent(
  leadingDirections: readonly AdaptiveLeadingDirection[],
  answeredCount: number,
  coreAnsweredCount: number,
  requiredCoreCount: number,
): number {
  if (answeredCount === 0) {
    return 0;
  }

  const top1 = leadingDirections[0]?.score ?? 0;
  const top2 = leadingDirections[1]?.score ?? 0;
  const total = leadingDirections.reduce((sum, item) => sum + item.score, 0);

  if (top1 <= 0 || total <= 0) {
    return Math.min(25, answeredCount * 4);
  }

  const gapRatio = (top1 - top2) / top1;
  const dominanceShare = top1 / total;
  const evidenceFactor = Math.min(1, answeredCount / ADAPTIVE_MIN_TOTAL_QUESTIONS);

  const separationPoints =
    gapRatio * 56 + Math.min(1, dominanceShare * 1.55) * 24 + Math.min(20, answeredCount * 2.4);

  const rawConfidence = Math.round(clamp(separationPoints * (0.45 + 0.55 * evidenceFactor), 0, 99));

  if (coreAnsweredCount < requiredCoreCount) {
    return Math.min(72, rawConfidence);
  }

  return rawConfidence;
}

function pickTargetedQuestion(
  candidates: readonly DiagnosticQuestion[],
  top1Id: string | undefined,
  top2Id: string | undefined,
): DiagnosticQuestion | undefined {
  if (candidates.length === 0) {
    return undefined;
  }

  const scored = candidates.map((q) => {
    const targets = new Set(
      q.targetDirections && q.targetDirections.length > 0
        ? q.targetDirections
        : resolveDirectionsForSkill(q.skillDomain),
    );
    const hitsTop1 = top1Id ? targets.has(top1Id) : false;
    const hitsTop2 = top2Id ? targets.has(top2Id) : false;

    let priority = 0;
    if (hitsTop1 && hitsTop2) {
      priority = 3;
    } else if (hitsTop1) {
      priority = 2;
    } else if (hitsTop2) {
      priority = 1;
    }
    return { question: q, priority };
  });

  scored.sort((a, b) => {
    if (b.priority !== a.priority) {
      return b.priority - a.priority;
    }
    return a.question.order - b.question.order;
  });

  return scored[0]?.priority && scored[0].priority > 0 ? scored[0].question : undefined;
}

function estimateRemainingQuestions(
  answeredCount: number,
  confidencePercent: number,
  remainingCore: number,
  softSkillAnswered: number,
  hasSoftSkills: boolean,
  maxRemainingAllowed: number,
): number {
  if (maxRemainingAllowed <= 0) {
    return 0;
  }

  const neededSoft = hasSoftSkills && softSkillAnswered === 0 ? 1 : 0;

  if (remainingCore > 0) {
    const baseAfterCore = confidencePercent >= ADAPTIVE_CLARIFY_CONFIDENCE_THRESHOLD ? 2 : 4;
    return Math.min(maxRemainingAllowed, remainingCore + Math.max(neededSoft, baseAfterCore));
  }

  if (confidencePercent >= ADAPTIVE_FINISH_CONFIDENCE_THRESHOLD) {
    const minLeft = Math.max(0, ADAPTIVE_MIN_TOTAL_QUESTIONS - answeredCount, neededSoft);
    return Math.min(maxRemainingAllowed, minLeft);
  }

  if (confidencePercent >= ADAPTIVE_CLARIFY_CONFIDENCE_THRESHOLD) {
    return Math.min(maxRemainingAllowed, Math.max(1, neededSoft + 1));
  }

  const gapToFinish = ADAPTIVE_FINISH_CONFIDENCE_THRESHOLD - confidencePercent;
  const adaptiveEstimate = Math.max(2, Math.ceil(gapToFinish / 12) + neededSoft);
  return Math.min(maxRemainingAllowed, adaptiveEstimate);
}

/**
 * Evaluates the current adaptive diagnostic state and dynamically selects the next question.
 *
 * - Starts with 4-5 CORE questions to measure initial interest distribution.
 * - Computes live confidence (0-100%) from answer count + Top-1 vs Top-2 separation.
 * - When confidence < 82%, dynamically injects CLARIFYING and SPECIALTY_DEEP questions
 *   targeting the top 2 competing college directions.
 * - Finishes early (~7-8 questions) when answers are decisive (confidence >= 85% and >= 6 answers
 *   including soft-skill calibration), or extends up to 16 questions for mixed interests.
 */
export function evaluateAdaptiveStep(
  questions: readonly DiagnosticQuestion[],
  answers: readonly DiagnosticAnswer[],
): AdaptiveDiagnosticState {
  const published = [...questions].filter((q) => q.isPublished).sort((a, b) => a.order - b.order);

  const askedQuestionIds = answers.map((a) => a.questionId);
  const askedSet = new Set(askedQuestionIds);
  const unasked = published.filter((q) => !askedSet.has(q.id));

  const corePool = published.filter((q) => getQuestionStage(q) === 'CORE');
  const softSkillPool = published.filter((q) => getQuestionStage(q) === 'SOFT_SKILL');

  const requiredCoreCount = Math.min(ADAPTIVE_MIN_CORE_QUESTIONS, corePool.length);
  const coreAnsweredCount = corePool.filter((q) => askedSet.has(q.id)).length;
  const softSkillAnsweredCount = softSkillPool.filter((q) => askedSet.has(q.id)).length;
  const deepAnsweredCount = published.filter(
    (q) => getQuestionStage(q) === 'SPECIALTY_DEEP' && askedSet.has(q.id),
  ).length;

  const directionScores = computeDirectionScores(published, answers);
  const leadingDirections = buildLeadingDirections(directionScores);
  const confidencePercent = computeConfidencePercent(
    leadingDirections,
    answers.length,
    coreAnsweredCount,
    requiredCoreCount,
  );

  const top1 = leadingDirections[0];
  const top2 = leadingDirections[1];
  const top1Title = top1
    ? (DIRECTION_TITLE_MAP.get(top1.id) ?? top1.title)
    : 'ведущему направлению';
  const top2Title = top2
    ? (DIRECTION_TITLE_MAP.get(top2.id) ?? top2.title)
    : 'смежному направлению';

  const maxAllowedTotal = Math.min(ADAPTIVE_MAX_QUESTIONS, published.length);
  const maxRemainingAllowed = Math.max(0, maxAllowedTotal - answers.length);

  // 1. Hard stop: reached max adaptive question cap or no unasked questions left
  if (answers.length >= maxAllowedTotal || unasked.length === 0) {
    return {
      askedQuestionIds,
      answers: [...answers],
      directionScores,
      confidencePercent: Math.max(confidencePercent, answers.length > 0 ? 75 : 0),
      phase: 'READY',
      leadingDirections,
      nextQuestionId: null,
      shouldFinish: true,
      estimatedRemaining: 0,
      reason:
        'Собран полный объём адаптивных ответов — профиль компетенций готов к формированию рекомендаций.',
    };
  }

  // 2. CORE stage: always ask initial 4-5 broad orientation questions
  const unaskedCore = unasked.filter((q) => getQuestionStage(q) === 'CORE');
  if (coreAnsweredCount < requiredCoreCount && unaskedCore.length > 0) {
    const nextCore = unaskedCore[0]!;
    const remainingCore = requiredCoreCount - coreAnsweredCount;
    return {
      askedQuestionIds,
      answers: [...answers],
      directionScores,
      confidencePercent,
      phase: 'CORE',
      leadingDirections,
      nextQuestionId: nextCore.id,
      shouldFinish: false,
      estimatedRemaining: estimateRemainingQuestions(
        answers.length,
        confidencePercent,
        remainingCore,
        softSkillAnsweredCount,
        softSkillPool.length > 0,
        maxRemainingAllowed,
      ),
      reason: `Базовая ориентация (${coreAnsweredCount + 1} из ${requiredCoreCount}): оцениваем распределение интересов по направлениям колледжа.`,
    };
  }

  const hasEnoughForEarlyFinish =
    answers.length >= ADAPTIVE_MIN_TOTAL_QUESTIONS &&
    (softSkillPool.length === 0 || softSkillAnsweredCount >= 1);

  // 3. Early finish when decisive
  if (hasEnoughForEarlyFinish && confidencePercent >= ADAPTIVE_FINISH_CONFIDENCE_THRESHOLD) {
    return {
      askedQuestionIds,
      answers: [...answers],
      directionScores,
      confidencePercent,
      phase: 'READY',
      leadingDirections,
      nextQuestionId: null,
      shouldFinish: true,
      estimatedRemaining: 0,
      reason: `Высокая уверенность профиля (${confidencePercent}%): направление «${top1Title}» уверенно лидирует.`,
    };
  }

  const unaskedClarifying = unasked.filter((q) => getQuestionStage(q) === 'CLARIFYING');
  const unaskedDeep = unasked.filter((q) => getQuestionStage(q) === 'SPECIALTY_DEEP');
  const unaskedSoft = unasked.filter((q) => getQuestionStage(q) === 'SOFT_SKILL');

  // 4. Low confidence (< 82%): dynamically inject CLARIFYING & SPECIALTY_DEEP for top-2 directions
  if (confidencePercent < ADAPTIVE_CLARIFY_CONFIDENCE_THRESHOLD) {
    const targetedClarifying = pickTargetedQuestion(unaskedClarifying, top1?.id, top2?.id);
    if (targetedClarifying) {
      return {
        askedQuestionIds,
        answers: [...answers],
        directionScores,
        confidencePercent,
        phase: 'CLARIFYING',
        leadingDirections,
        nextQuestionId: targetedClarifying.id,
        shouldFinish: false,
        estimatedRemaining: estimateRemainingQuestions(
          answers.length,
          confidencePercent,
          0,
          softSkillAnsweredCount,
          softSkillPool.length > 0,
          maxRemainingAllowed,
        ),
        reason: `Уточняем выбор между двумя близкими направлениями: «${top1Title}» и «${top2Title}».`,
      };
    }

    const targetedDeep = pickTargetedQuestion(unaskedDeep, top1?.id, top2?.id);
    if (targetedDeep) {
      return {
        askedQuestionIds,
        answers: [...answers],
        directionScores,
        confidencePercent,
        phase: 'DEEP',
        leadingDirections,
        nextQuestionId: targetedDeep.id,
        shouldFinish: false,
        estimatedRemaining: estimateRemainingQuestions(
          answers.length,
          confidencePercent,
          0,
          softSkillAnsweredCount,
          softSkillPool.length > 0,
          maxRemainingAllowed,
        ),
        reason: `Углублённая проверка практического интереса к конкурирующим направлениям «${top1Title}» и «${top2Title}».`,
      };
    }
  }

  // 5. Confident branch: confirm leading specialty with 1 SPECIALTY_DEEP question if not done yet
  if (deepAnsweredCount === 0) {
    const leadDeep = pickTargetedQuestion(unaskedDeep, top1?.id, undefined);
    if (leadDeep) {
      return {
        askedQuestionIds,
        answers: [...answers],
        directionScores,
        confidencePercent,
        phase: 'DEEP',
        leadingDirections,
        nextQuestionId: leadDeep.id,
        shouldFinish: false,
        estimatedRemaining: estimateRemainingQuestions(
          answers.length,
          confidencePercent,
          0,
          softSkillAnsweredCount,
          softSkillPool.length > 0,
          maxRemainingAllowed,
        ),
        reason: `Подтверждаем склонность к лидирующему направлению «${top1Title}».`,
      };
    }
  }

  // 6. Soft-skill calibration (at least 1 before finishing, or more if still calibrating)
  if (softSkillAnsweredCount === 0 && unaskedSoft.length > 0) {
    const nextSoft = unaskedSoft[0]!;
    return {
      askedQuestionIds,
      answers: [...answers],
      directionScores,
      confidencePercent,
      phase: 'SOFT_SKILL',
      leadingDirections,
      nextQuestionId: nextSoft.id,
      shouldFinish: false,
      estimatedRemaining: estimateRemainingQuestions(
        answers.length,
        confidencePercent,
        0,
        softSkillAnsweredCount,
        softSkillPool.length > 0,
        maxRemainingAllowed,
      ),
      reason: 'Калибровка гибких навыков: командная работа, аналитика и стиль решения задач.',
    };
  }

  // 7. Still below finish threshold (82..84%) or below min 6 answers: pull next best question
  const fallbackTargeted =
    pickTargetedQuestion(unaskedClarifying, top1?.id, top2?.id) ??
    pickTargetedQuestion(unaskedDeep, top1?.id, top2?.id) ??
    unaskedSoft[0] ??
    unaskedClarifying[0] ??
    unaskedDeep[0] ??
    unasked[0];

  if (fallbackTargeted) {
    const stage = getQuestionStage(fallbackTargeted);
    const phase: AdaptivePhase =
      stage === 'SPECIALTY_DEEP'
        ? 'DEEP'
        : stage === 'SOFT_SKILL'
          ? 'SOFT_SKILL'
          : stage === 'CLARIFYING'
            ? 'CLARIFYING'
            : 'CORE';

    return {
      askedQuestionIds,
      answers: [...answers],
      directionScores,
      confidencePercent,
      phase,
      leadingDirections,
      nextQuestionId: fallbackTargeted.id,
      shouldFinish: false,
      estimatedRemaining: estimateRemainingQuestions(
        answers.length,
        confidencePercent,
        0,
        softSkillAnsweredCount,
        softSkillPool.length > 0,
        maxRemainingAllowed,
      ),
      reason:
        phase === 'SOFT_SKILL'
          ? 'Дополнительная калибровка гибких компетенций для итогового профиля.'
          : `Дополнительный вопрос для повышения точности профиля (${confidencePercent}%).`,
    };
  }

  return {
    askedQuestionIds,
    answers: [...answers],
    directionScores,
    confidencePercent,
    phase: 'READY',
    leadingDirections,
    nextQuestionId: null,
    shouldFinish: true,
    estimatedRemaining: 0,
    reason: 'Адаптивная диагностика завершена — профиль компетенций сформирован.',
  };
}
