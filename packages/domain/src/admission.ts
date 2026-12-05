import type {
  AdmissionCalculation,
  AdmissionChanceBand,
  Specialty,
} from '@career-nav/shared-types';

export type CollegeAdmissionLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface CollegeAdmissionInput {
  certificateGpa: number;
  baseGrade: 9 | 11;
  cutoffBudgetGpa: number;
  cutoffPaidGpa: number;
  hasHonorsCertificate?: boolean;
}

export interface CollegeAdmissionResult {
  certificateGpa: number;
  effectiveGpa: number;
  baseGrade: 9 | 11;
  cutoffBudgetGpa: number;
  cutoffPaidGpa: number;
  budgetGap: number;
  paidGap: number;
  budgetChance: CollegeAdmissionLevel;
  paidChance: CollegeAdmissionLevel;
  budgetProbabilityPercent: number;
  paidProbabilityPercent: number;
  band: AdmissionChanceBand;
  explanation: string;
  recommendations: string[];
}

export interface AdmissionChanceInput {
  certificateGpa: number;
  baseGrade?: 9 | 11;
  honorsCertificate?: boolean;
}

const MIN_COLLEGE_GPA = 3.0;
const MAX_COLLEGE_GPA = 5.0;
const HONORS_TIEBREAK_BONUS = 0.05;
const GPA_HIGH_THRESHOLD = 0.05;
const GPA_MEDIUM_THRESHOLD = -0.15;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatGpaSigned(gap: number): string {
  const fixed = Math.abs(gap).toFixed(2);
  return gap >= 0 ? `+${fixed}` : `-${fixed}`;
}

function resolveCollegeLevelAndProbability(effectiveGap: number): {
  level: CollegeAdmissionLevel;
  probability: number;
} {
  if (effectiveGap >= GPA_HIGH_THRESHOLD) {
    const prob = Math.round(clamp(82 + effectiveGap * 35, 80, 98));
    return { level: 'HIGH', probability: prob };
  }
  if (effectiveGap >= GPA_MEDIUM_THRESHOLD) {
    const normalized =
      (effectiveGap - GPA_MEDIUM_THRESHOLD) / (GPA_HIGH_THRESHOLD - GPA_MEDIUM_THRESHOLD);
    const prob = Math.round(clamp(46 + normalized * 30, 45, 76));
    return { level: 'MEDIUM', probability: prob };
  }
  const prob = Math.round(clamp(38 + (effectiveGap - GPA_MEDIUM_THRESHOLD) * 45, 8, 38));
  return { level: 'LOW', probability: prob };
}

/**
 * Calculates Russian school certificate GPA (средний балл аттестата, 3.00..5.00)
 * from counts of 5s, 4s, and 3s, rounded to 2 decimal places.
 */
export function calculateCollegeGpa(fives: number, fours: number, threes: number): number {
  const safeFives = Math.max(0, Math.floor(Number.isFinite(fives) ? fives : 0));
  const safeFours = Math.max(0, Math.floor(Number.isFinite(fours) ? fours : 0));
  const safeThrees = Math.max(0, Math.floor(Number.isFinite(threes) ? threes : 0));

  const totalSubjects = safeFives + safeFours + safeThrees;
  if (totalSubjects === 0) {
    return MIN_COLLEGE_GPA;
  }

  const raw = (safeFives * 5 + safeFours * 4 + safeThrees * 3) / totalSubjects;
  return round2(clamp(raw, MIN_COLLEGE_GPA, MAX_COLLEGE_GPA));
}

/**
 * Calculates Russian college (СПО / Колледж ГУАП) admission chances by certificate GPA (3.00..5.00).
 */
export function calculateCollegeAdmissionChance(
  input: CollegeAdmissionInput,
): CollegeAdmissionResult {
  const certificateGpa = round2(clamp(input.certificateGpa, MIN_COLLEGE_GPA, MAX_COLLEGE_GPA));
  const cutoffBudgetGpa = round2(clamp(input.cutoffBudgetGpa, MIN_COLLEGE_GPA, MAX_COLLEGE_GPA));
  const cutoffPaidGpa = round2(clamp(input.cutoffPaidGpa, MIN_COLLEGE_GPA, MAX_COLLEGE_GPA));
  const hasHonors = Boolean(input.hasHonorsCertificate);
  const honorsBonus = hasHonors ? HONORS_TIEBREAK_BONUS : 0;

  const effectiveGpa = round2(
    clamp(certificateGpa + honorsBonus, MIN_COLLEGE_GPA, MAX_COLLEGE_GPA),
  );
  const budgetGap = round2(certificateGpa - cutoffBudgetGpa);
  const paidGap = round2(certificateGpa - cutoffPaidGpa);

  const budgetEval = resolveCollegeLevelAndProbability(round2(budgetGap + honorsBonus));
  const paidEval = resolveCollegeLevelAndProbability(round2(paidGap + honorsBonus));

  const band: AdmissionChanceBand =
    budgetEval.level === 'HIGH' ? 'HIGH' : budgetEval.level === 'MEDIUM' ? 'BORDERLINE' : 'BELOW';

  const gradeText = input.baseGrade === 9 ? 'после 9 класса' : 'после 11 класса';
  const honorsText = hasHonors
    ? ' Аттестат с отличием даёт преимущество при равенстве среднего балла.'
    : '';

  let explanation: string;
  let recommendations: string[];

  if (budgetEval.level === 'HIGH') {
    explanation = `Высокие шансы на бюджет (${gradeText}): средний балл аттестата ${certificateGpa.toFixed(2)} превышает проходной ориентир ${cutoffBudgetGpa.toFixed(2)} (${formatGpaSigned(budgetGap)}).${honorsText}`;
    recommendations = [
      `Запас к бюджетному конкурсу Колледжа ГУАП составляет ${formatGpaSigned(budgetGap)} балла аттестата.`,
      'Подайте оригинал аттестата в первую волну приёма, чтобы закрепить место на выбранной специальности.',
      'Пройдите профильную профпробу Колледжа ГУАП — сертификат укрепит портфолио при спорном конкурсе.',
    ];
  } else if (budgetEval.level === 'MEDIUM') {
    const gapDirection =
      budgetGap >= 0
        ? `небольшой запас ${formatGpaSigned(budgetGap)} относительно ориентира ${cutoffBudgetGpa.toFixed(2)}`
        : `отставание ${formatGpaSigned(budgetGap)} до проходного балла ${cutoffBudgetGpa.toFixed(2)}`;
    explanation = `Пограничная зона на бюджет (${gradeText}): балл аттестата ${certificateGpa.toFixed(2)}, ${gapDirection}. По контракту (от ${cutoffPaidGpa.toFixed(2)}) шансы ${paidEval.level === 'HIGH' ? 'высокие' : 'средние'}.${honorsText}`;
    recommendations = [
      'Улучшение 2–3 итоговых оценок с «4» на «5» повысит средний балл аттестата на +0.10..+0.15.',
      'Укажите в заявлении 2–3 смежные специальности Колледжа ГУАП с более мягким проходным баллом.',
      `Договорное обучение (ориентир ${cutoffPaidGpa.toFixed(2)}) доступно как надёжный запасной вариант с последующим переводом на бюджет.`,
    ];
  } else {
    explanation = `На бюджет (${gradeText}) сейчас высокий риск: балл аттестата ${certificateGpa.toFixed(2)} ниже прошлогоднего ориентира ${cutoffBudgetGpa.toFixed(2)} (${formatGpaSigned(budgetGap)}). Для платного обучения (от ${cutoffPaidGpa.toFixed(2)}) разница составляет ${formatGpaSigned(paidGap)}.${honorsText}`;
    recommendations = [
      `Для бюджетного конкурса не хватает ${Math.abs(budgetGap).toFixed(2)} балла — сфокусируйтесь на повышении итоговых оценок в аттестате.`,
      'Рассмотрите смежные специальности СПО с проходным баллом 4.25–4.48 (например, 11.02.16 или 27.02.07).',
      paidEval.level !== 'LOW'
        ? `На контрактной основе (от ${cutoffPaidGpa.toFixed(2)}) поступление реально уже с текущим средним баллом.`
        : 'Обсудите с ИИ-навигатором «Нави» план подтягивания предметов аттестата до приёмной кампании.',
    ];
  }

  return {
    certificateGpa,
    effectiveGpa,
    baseGrade: input.baseGrade,
    cutoffBudgetGpa,
    cutoffPaidGpa,
    budgetGap,
    paidGap,
    budgetChance: budgetEval.level,
    paidChance: paidEval.level,
    budgetProbabilityPercent: budgetEval.probability,
    paidProbabilityPercent: paidEval.probability,
    band,
    explanation,
    recommendations,
  };
}

/**
 * Evaluates admission chance for a College СПО specialty using certificate GPA (3.00..5.00).
 */
export function calculateAdmissionChance(
  input: AdmissionChanceInput,
  specialty: Specialty,
  nowIso: string = new Date().toISOString(),
): AdmissionCalculation {
  const cutoffBudgetGpa = round2(
    clamp(specialty.cutoffScoreLastYear, MIN_COLLEGE_GPA, MAX_COLLEGE_GPA),
  );
  const cutoffPaidGpa = round2(
    clamp(
      specialty.cutoffPaidGpa ?? Math.max(MIN_COLLEGE_GPA, cutoffBudgetGpa - 0.8),
      MIN_COLLEGE_GPA,
      MAX_COLLEGE_GPA,
    ),
  );

  const collegeResult = calculateCollegeAdmissionChance({
    certificateGpa: input.certificateGpa,
    baseGrade: input.baseGrade ?? 9,
    cutoffBudgetGpa,
    cutoffPaidGpa,
    hasHonorsCertificate: input.honorsCertificate,
  });

  return {
    specialtyId: specialty.id,
    studentScore: collegeResult.certificateGpa,
    cutoffScore: collegeResult.cutoffBudgetGpa,
    delta: collegeResult.budgetGap,
    band: collegeResult.band,
    recommendations: collegeResult.recommendations,
    calculatedAt: nowIso,
  };
}
