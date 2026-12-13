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
      'Оценить шансы на бюджет и контракт можно в калькуляторе аттестата. Введите средний балл от 3.00 до 5.00 или количество оценок.',
    steps: [{ title: 'Открыть калькулятор аттестата', route: 'AdmissionCalculator' }],
  },
  {
    pattern:
      /профпроб|практик|попробовать\s+професси|(?<![а-яёa-z0-9])курс(?:ы|ов|ам)?(?![а-яёa-z0-9])/,
    content:
      'В каталоге профпроб можно попробовать задачи по программированию, информационной безопасности, электронике и другим направлениям Колледжа ГУАП.',
    steps: [{ title: 'Перейти к профпробам', route: 'Trials' }],
  },
  {
    pattern:
      /диагностик|профориентац|(?<![а-яёa-z0-9])тест(?:ы|ирование)?(?![а-яёa-z0-9])|куда\s+поступать|что\s+мне\s+подходит/,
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
    pattern: /маршрут|дорожн.*карт|roadmap|(?<![а-яёa-z0-9])(?:этап|шаг)(?![а-яёa-z0-9])/,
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
    pattern:
      /(подключ|привяз|добав|связ).*родител|родител.*(подключ|привяз|доступ|код|аккаунт)|код\s+доступ.*родител|как\s+.*(маму|папу|родител)/,
    content:
      'Чтобы подключить родителя:\n\n1. Открой **Сервисы → Профиль и код** (или нажми на своё имя справа вверху → **Профиль**).\n2. В блоке **«Код доступа для родителя»** нажми **«Выпустить код»** (если кода ещё нет) и **«Скопировать»**.\n3. Передай этот код из 6–8 символов родителю.\n4. Родитель входит в свой кабинет родителя, нажимает **«Привязать ребёнка»** и вводит код.\n\nВводить email или телефон родителя в настройках не нужно.',
    steps: [{ title: 'Открыть профиль и код доступа', route: 'Profile' }],
  },
  {
    pattern: /профил|личн.*данн|код\s+доступ/,
    content:
      'Личные данные, класс, средний балл аттестата и **код доступа для родителя** находятся в профиле школьника (**Сервисы → Профиль и код**).',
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

const ANALYTICAL_LLM_INTENT =
  /график|диаграмм|визуализ|сравни|посоветуй|под\s+мой\s+профил|объясни|разбери|пошагов/;

export function matchLocalNavigationScript(
  prompt: string,
  repeatCount: number,
): LocalNavigationReply | null {
  if (repeatCount >= 3) return null;
  const normalized = normalizeNaviQuery(prompt);
  if (normalized.length < 2) return null;
  if (ANALYTICAL_LLM_INTENT.test(normalized)) return null;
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
