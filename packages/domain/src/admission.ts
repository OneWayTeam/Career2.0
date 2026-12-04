import type {
  AdmissionCalculation,
  AdmissionChanceBand,
  Specialty,
} from '@career-nav/shared-types';

export interface EgeScoreInput {
  subject: string;
  score: number;
}

const MAX_EXTRA_POINTS = 10;
const HIGH_CHANCE_DELTA = 10;
const BORDERLINE_DELTA = -10;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function calculateAdmissionChance(
  egeScores: readonly EgeScoreInput[],
  extraPoints: number,
  specialty: Specialty,
  nowIso: string = new Date().toISOString(),
): AdmissionCalculation {
  const sanitizedExamsTotal = egeScores.reduce(
    (sum, item) => sum + clamp(Math.round(item.score), 0, 100),
    0,
  );
  const sanitizedExtra = clamp(Math.round(extraPoints), 0, MAX_EXTRA_POINTS);
  const studentScore = sanitizedExamsTotal + sanitizedExtra;
  const cutoffScore = specialty.cutoffScoreLastYear;
  const delta = studentScore - cutoffScore;

  let band: AdmissionChanceBand;
  let recommendations: string[];

  if (delta >= HIGH_CHANCE_DELTA) {
    band = 'HIGH';
    recommendations = [
      `Ваш суммарный балл (${studentScore}) выше ориентира прошлого года на ${delta} б.`,
      `Вы можете рассматривать направление «${specialty.title}» (${specialty.code}) как приоритетное при подаче документов.`,
      'Пройдите профильную профпробу ГУАП, чтобы укрепить портфолио и подтвердить интерес к направлению.',
    ];
  } else if (delta >= BORDERLINE_DELTA) {
    band = 'BORDERLINE';
    const gapText =
      delta >= 0
        ? `запас всего ${delta} б. относительно проходного ориентира (${cutoffScore}).`
        : `не хватает ${Math.abs(delta)} б. до проходного ориентира (${cutoffScore}).`;
    recommendations = [
      `Пограничная зона: ${gapText}`,
      'Проверьте возможность получить до 10 дополнительных баллов за индивидуальные достижения (аттестат с отличием, олимпиады, ГТО, волонтёрство).',
      'Добавьте в список сравнения 2–3 смежных направления с более низким проходным баллом в качестве запасного варианта.',
    ];
  } else {
    band = 'BELOW';
    const deficit = Math.abs(delta);
    recommendations = [
      `Текущий балл ниже прошлогоднего ориентира на ${deficit} б.`,
      'Сфокусируйтесь на подготовке по профильным экзаменам и рассмотрите смежные программы СПО или бакалавриата.',
      'Обсудите с ИИ-навигатором «Нави» пошаговый план повышения баллов и альтернативные траектории поступления.',
    ];
  }

  return {
    specialtyId: specialty.id,
    studentScore,
    cutoffScore,
    delta,
    band,
    recommendations,
    calculatedAt: nowIso,
  };
}
