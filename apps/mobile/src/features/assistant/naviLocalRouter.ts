import type { AiStructuredPlanItem } from '@career-nav/shared-types';

export type AiPlanStep = AiStructuredPlanItem;

export interface LocalNavigationReply {
  content: string;
  structuredPlan: AiPlanStep[];
}

interface NavigationRule {
  id: string;
  test: (normalizedQuery: string) => boolean;
  buildReply: () => LocalNavigationReply;
}

const WORD_PREFIX = '(?:^|[^а-яёa-z0-9])';
const WORD_SUFFIX = '(?:$|[^а-яёa-z0-9])';

const RE_CALCULATOR_DIRECT = new RegExp(
  `калькулятор|аттестат|средн(?:ий|его|ему|им)\\s+балл|проходн(?:ой|ого|ые|ых)\\s+балл|${WORD_PREFIX}шанс(?:ы|ов|ам|ах|ами|а|е|ом)?${WORD_SUFFIX}`,
);
const RE_BUDGET_ACTION =
  /(?:посчита|расчит|рассчит|откр|где|посмотр|провер).*бюджет|бюджет.*(?:посчита|расчит|рассчит|откр|где|посмотр|провер)/;

const RE_TRIALS = new RegExp(
  `профпроб|${WORD_PREFIX}курс(?:ы|ов|ам|ах|е|а)?${WORD_SUFFIX}|практик|попробовать\\s+професси`,
);

const RE_DIAGNOSTICS = new RegExp(
  `диагностик|${WORD_PREFIX}тест(?:ы|ов|ирован|а|е)?${WORD_SUFFIX}|профориентац|куда\\s+поступить|подходит\\s+мне`,
);

const RE_SPECIALTIES = /специальност|направлен|колледж|подбор|каталог/;

const RE_ROADMAP = new RegExp(
  `маршрут|${WORD_PREFIX}карт(?:а|у|е|ы|ой)?${WORD_SUFFIX}|роадмап|roadmap|${WORD_PREFIX}этап|${WORD_PREFIX}шаг`,
);

const RE_VACANCIES = new RegExp(
  `ваканс|стажировк|${WORD_PREFIX}работ(?:а|у|е|ы|ой)?${WORD_SUFFIX}|зарплат`,
);

const RE_SKILLS = /навык/;

const RE_SETTINGS = new RegExp(
  `настройк|${WORD_PREFIX}тем(?:а|у|ы|е|ой)${WORD_SUFFIX}|тёмн(?:ая|ую|ой)|темн(?:ая|ую|ой)|светл(?:ая|ую|ой)|выйти|выход|аккаунт`,
);

const RE_PROFILE = new RegExp(`профил|${WORD_PREFIX}код${WORD_SUFFIX}|код\\s+доступ`);

const RE_NOTIFICATIONS = /уведомлен/;

const NAVIGATION_RULES: readonly NavigationRule[] = [
  {
    id: 'admission_calculator',
    test: (q) => RE_CALCULATOR_DIRECT.test(q) || RE_BUDGET_ACTION.test(q),
    buildReply: () => ({
      content:
        'Оценить шансы на бюджет и контракт в Колледже ГУАП по среднему баллу аттестата (от 3.00 до 5.00) можно в калькуляторе поступления. Введите оценки из аттестата или точный средний балл — расчёт покажет запас или дефицит по каждой специальности СПО.',
      structuredPlan: [
        {
          order: 1,
          title: 'Открыть калькулятор аттестата Колледжа ГУАП',
          timeframe: 'Сейчас',
          actionRoute: 'AdmissionCalculator',
        },
        {
          order: 2,
          title: 'Подобрать специальности СПО под ваш балл',
          timeframe: '2 минуты',
          actionRoute: 'SpecialtyMatching',
        },
      ],
    }),
  },
  {
    id: 'trials',
    test: (q) => RE_TRIALS.test(q),
    buildReply: () => ({
      content:
        'В разделе профпроб доступны онлайн- и очные практические задания Колледжа ГУАП: программирование, защита информации, сети, электроника и БПЛА. За прохождение профпроб начисляется XP и открываются рекомендации по направлениям.',
      structuredPlan: [
        {
          order: 1,
          title: 'Перейти в раздел профпроб и курсов',
          timeframe: 'Сейчас',
          actionRoute: 'Trials',
        },
      ],
    }),
  },
  {
    id: 'diagnostics',
    test: (q) => RE_DIAGNOSTICS.test(q),
    buildReply: () => ({
      content:
        'Адаптивная профориентационная диагностика помогает определить сильные стороны и подобрать подходящие специальности Колледжа ГУАП. После прохождения результата автоматически обновится рейтинг направлений.',
      structuredPlan: [
        {
          order: 1,
          title: 'Открыть профориентационную диагностику',
          timeframe: '5-7 минут',
          actionRoute: 'Diagnostics',
        },
      ],
    }),
  },
  {
    id: 'specialties',
    test: (q) => RE_SPECIALTIES.test(q),
    buildReply: () => ({
      content:
        'Все программы СПО Колледжа ГУАП собраны в каталоге специальностей: можно сравнить проходные баллы аттестата, бюджетные места и сроки обучения, а также запустить персональный подбор по вашим интересам.',
      structuredPlan: [
        {
          order: 1,
          title: 'Открыть каталог специальностей Колледжа ГУАП',
          timeframe: 'Сейчас',
          actionRoute: 'Specialties',
        },
        {
          order: 2,
          title: 'Запустить персональный подбор СПО',
          timeframe: '2 минуты',
          actionRoute: 'SpecialtyMatching',
        },
      ],
    }),
  },
  {
    id: 'roadmap',
    test: (q) => RE_ROADMAP.test(q),
    buildReply: () => ({
      content:
        'Ваш карьерный маршрут отображается на интерактивной карте поступления в Колледж ГУАП: там показаны пройденные и активные этапы, награды XP и быстрые переходы к нужным разделам.',
      structuredPlan: [
        {
          order: 1,
          title: 'Открыть карту карьерного маршрута',
          timeframe: 'Сейчас',
          actionRoute: 'Roadmap',
        },
      ],
    }),
  },
  {
    id: 'vacancies',
    test: (q) => RE_VACANCIES.test(q),
    buildReply: () => ({
      content:
        'Стажировки для школьников и студентов, а также стартовые вакансии от партнёров ГУАП доступны в разделе «Вакансии». Можно посмотреть требования по навыкам, формат занятости и вилки зарплат.',
      structuredPlan: [
        {
          order: 1,
          title: 'Открыть вакансии и стажировки партнёров ГУАП',
          timeframe: 'Сейчас',
          actionRoute: 'Vacancies',
        },
      ],
    }),
  },
  {
    id: 'skills',
    test: (q) => RE_SKILLS.test(q),
    buildReply: () => ({
      content:
        'Отслеживать уровень технических и гибких навыков, а также смотреть, какие компетенции усиливают шансы на выбранной специальности, можно в разделе «Навыки».',
      structuredPlan: [
        {
          order: 1,
          title: 'Открыть профиль навыков',
          timeframe: 'Сейчас',
          actionRoute: 'Skills',
        },
      ],
    }),
  },
  {
    id: 'settings',
    test: (q) => RE_SETTINGS.test(q),
    buildReply: () => ({
      content:
        'Переключить светлую или тёмную тему оформления, управлять параметрами аккаунта и выйти из профиля можно на экране настроек приложения.',
      structuredPlan: [
        {
          order: 1,
          title: 'Открыть настройки приложения',
          timeframe: 'Сейчас',
          actionRoute: 'Settings',
        },
      ],
    }),
  },
  {
    id: 'profile',
    test: (q) => RE_PROFILE.test(q),
    buildReply: () => ({
      content:
        'Личные данные ученика, выбранный класс и код доступа для подключения родителя находятся в разделе «Профиль».',
      structuredPlan: [
        {
          order: 1,
          title: 'Перейти в профиль и код доступа',
          timeframe: 'Сейчас',
          actionRoute: 'Profile',
        },
      ],
    }),
  },
  {
    id: 'notifications',
    test: (q) => RE_NOTIFICATIONS.test(q),
    buildReply: () => ({
      content:
        'Напоминания о дедлайнах приёмной комиссии, открытых профпробах и обновлениях маршрута собраны в центре уведомлений.',
      structuredPlan: [
        {
          order: 1,
          title: 'Открыть уведомления',
          timeframe: 'Сейчас',
          actionRoute: 'Notifications',
        },
      ],
    }),
  },
];

export function normalizeNaviQuery(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[?!.,;:…]+$/g, '')
    .trim();
}

export function matchLocalNavigationScript(
  prompt: string,
  repeatCount: number,
): LocalNavigationReply | null {
  if (repeatCount >= 3) {
    return null;
  }

  const normalized = normalizeNaviQuery(prompt);
  if (normalized.length < 2) {
    return null;
  }

  for (const rule of NAVIGATION_RULES) {
    if (rule.test(normalized)) {
      return rule.buildReply();
    }
  }

  return null;
}
