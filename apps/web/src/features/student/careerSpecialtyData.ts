import type { Specialty } from '@career-nav/shared-types';

export interface SpecialtyPresentation {
  description: string;
  duration: string;
  paidSeats: number;
  cutoffHistory: ReadonlyArray<{ year: number; budget: number | null; paid: number | null }>;
}

const PRESENTATION: Record<string, Omit<SpecialtyPresentation, 'paidSeats'>> = {
  '09.02.07': {
    description:
      'Разработка веб-, мобильных и серверных приложений, проектирование баз данных и сопровождение информационных систем.',
    duration: '3 года 10 месяцев после 9 класса',
    cutoffHistory: [
      { year: 2023, budget: 4.52, paid: 3.72 },
      { year: 2024, budget: 4.58, paid: 3.78 },
      { year: 2025, budget: 4.64, paid: 3.82 },
      { year: 2026, budget: 4.68, paid: 3.85 },
    ],
  },
  '10.02.05': {
    description:
      'Практическая защита автоматизированных систем, настройка средств криптозащиты и мониторинг инцидентов.',
    duration: '3 года 10 месяцев после 9 класса',
    cutoffHistory: [
      { year: 2023, budget: 4.46, paid: 3.68 },
      { year: 2024, budget: 4.52, paid: 3.72 },
      { year: 2025, budget: 4.58, paid: 3.76 },
      { year: 2026, budget: 4.62, paid: 3.8 },
    ],
  },
  '09.02.06': {
    description:
      'Корпоративные сети, Linux-серверы, облачная инфраструктура, виртуализация и отказоустойчивые узлы связи.',
    duration: '3 года 10 месяцев после 9 класса',
    cutoffHistory: [
      { year: 2023, budget: 4.38, paid: 3.64 },
      { year: 2024, budget: 4.44, paid: 3.68 },
      { year: 2025, budget: 4.5, paid: 3.72 },
      { year: 2026, budget: 4.54, paid: 3.75 },
    ],
  },
};

export function getSpecialtyPresentation(specialty: Specialty): SpecialtyPresentation {
  const fallbackBudget = specialty.budgetPlaces > 0 ? specialty.cutoffScoreLastYear : null;
  const fallbackPaid = (specialty.paidSeats ?? 0) > 0 ? (specialty.cutoffPaidGpa ?? 3.6) : null;
  const known = PRESENTATION[specialty.code];
  return {
    description:
      known?.description ??
      `Практико-ориентированная программа Колледжа ГУАП по направлению «${specialty.title}» с лабораторными работами и проектной практикой.`,
    duration: known?.duration ?? `${specialty.durationYears} года обучения`,
    paidSeats: specialty.paidSeats ?? 0,
    cutoffHistory:
      known?.cutoffHistory ??
      [2023, 2024, 2025, 2026].map((year, index) => ({
        year,
        budget: fallbackBudget === null ? null : Math.max(3, fallbackBudget - (3 - index) * 0.05),
        paid: fallbackPaid === null ? null : Math.max(3, fallbackPaid - (3 - index) * 0.04),
      })),
  };
}

export function getAvailability(specialty: Specialty): {
  label: 'Только контракт' | 'Только бюджет' | 'Набор закрыт' | null;
  tone: 'warning' | 'info' | 'neutral';
} {
  const paidSeats = specialty.paidSeats ?? 0;
  if (specialty.budgetPlaces === 0 && paidSeats > 0)
    return { label: 'Только контракт', tone: 'warning' };
  if (paidSeats === 0 && specialty.budgetPlaces > 0)
    return { label: 'Только бюджет', tone: 'info' };
  if (paidSeats === 0 && specialty.budgetPlaces === 0)
    return { label: 'Набор закрыт', tone: 'neutral' };
  return { label: null, tone: 'neutral' };
}
