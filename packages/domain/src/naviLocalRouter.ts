import type { AiStructuredPlanItem } from '@career-nav/shared-types';

export interface LocalNavigationReply {
  content: string;
  structuredPlan: AiStructuredPlanItem[];
}

interface NavigationRule {
  pattern: RegExp;
  content: string;
  steps: Array<{ title: string; route: string; timeframe?: string }>;
}

const RULES: readonly NavigationRule[] = [
  {
    pattern: /калькулятор|аттестат|средн(?:ий|его|ему)\s+балл|шанс(?:ы|ов)?.*(?:бюджет|поступ)/,
    content:
      'Оценить шансы на бюджет и контракт можно в калькуляторе аттестата. Введите средний балл от 3.00 до 5.00 или оценки по предметам.',
    steps: [{ title: 'Открыть калькулятор аттестата', route: 'AdmissionCalculator' }],
  },
  {
    pattern: /профпроб|практик|попробовать\s+професси|\bкурс(?:ы|ов|ам)?\b/,
    content:
      'В каталоге профпроб можно попробовать задачи по программированию, информационной безопасности, электронике и другим направлениям Колледжа ГУАП.',
    steps: [{ title: 'Перейти к профпробам', route: 'Trials' }],
  },
  {
    pattern:
      /диагностик|профориентац|\bтест(?:ы|ирование)?\b|куда\s+поступать|что\s+мне\s+подходит/,
    content:
      'Адаптивная диагностика определит сильные стороны и предложит подходящие специальности Колледжа ГУАП.',
    steps: [{ title: 'Начать диагностику', route: 'Diagnostics', timeframe: '5–7 минут' }],
  },
  {
    pattern: /подбор|симулятор\s+интерес|подобрать.*специальност/,
    content:
      'В симуляторе интересов расставьте приоритеты, и рейтинг специальностей пересчитается сразу.',
    steps: [{ title: 'Открыть подбор СПО', route: 'SpecialtyMatching' }],
  },
  {
    pattern: /специальност|направлен|колледж|каталог\s+спо/,
    content:
      'Каталог показывает программы СПО ГУАП, сроки обучения и раздельные квоты бюджета и контракта.',
    steps: [
      { title: 'Открыть каталог специальностей', route: 'Specialties' },
      {
        title: 'Подобрать программу по интересам',
        route: 'SpecialtyMatching',
        timeframe: 'Следующий шаг',
      },
    ],
  },
  {
    pattern: /маршрут|дорожн.*карт|roadmap|\bэтап\b|\bшаг\b/,
    content: 'На карте маршрута видны пройденные и активные этапы подготовки к поступлению.',
    steps: [{ title: 'Открыть карту маршрута', route: 'Roadmap' }],
  },
  {
    pattern: /навык|компетенц/,
    content:
      'Профиль навыков показывает технические и гибкие компетенции и связанные с ними профпробы.',
    steps: [{ title: 'Открыть профиль навыков', route: 'Skills' }],
  },
  {
    pattern: /настройк|т[её]мн.*тем|светл.*тем|выйти|выход|аккаунт/,
    content: 'Тема оформления и параметры аккаунта доступны в настройках приложения.',
    steps: [{ title: 'Открыть настройки', route: 'Settings' }],
  },
  {
    pattern: /профил|личн.*данн|код\s+доступ/,
    content: 'Личные данные, класс и код подключения родителя находятся в профиле школьника.',
    steps: [{ title: 'Открыть профиль', route: 'Profile' }],
  },
  {
    pattern: /уведомлен|напоминан/,
    content: 'Напоминания о сроках приёма, профпробах и маршруте собраны в центре уведомлений.',
    steps: [{ title: 'Открыть уведомления', route: 'Notifications' }],
  },
];

export function normalizeNaviQuery(text: string): string {
  return text
    .toLocaleLowerCase('ru')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[?!.,;:…]+$/g, '')
    .trim();
}

export function matchLocalNavigationScript(
  prompt: string,
  repeatCount: number,
): LocalNavigationReply | null {
  if (repeatCount >= 3) return null;
  const normalized = normalizeNaviQuery(prompt);
  if (normalized.length < 2) return null;
  const rule = RULES.find((candidate) => candidate.pattern.test(normalized));
  if (!rule) return null;
  return {
    content: rule.content,
    structuredPlan: rule.steps.map((step, index) => ({
      order: index + 1,
      title: step.title,
      timeframe: step.timeframe ?? (index === 0 ? 'Сейчас' : 'Затем'),
      actionRoute: step.route,
    })),
  };
}
