import { createHash, scryptSync } from 'crypto';

/**
 * Generates a deterministic RFC 4122-compatible UUID from a stable seed key.
 * Enables 100% idempotent upserts across repeated seed runs without deleting user data.
 */
export function deterministicUuid(key: string): string {
  const hash = createHash('sha256').update(`career-nav-seed::${key}`).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `8${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join('-');
}

/**
 * Hashes a password with Node's built-in scrypt (N=16384, r=8, p=1, keylen=64).
 * Never stores plaintext passwords.
 */
export function hashPasswordScrypt(password: string, saltSeed: string): string {
  const salt = createHash('sha256').update(`salt::${saltSeed}`).digest('hex').slice(0, 32);
  const derivedKey = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$${salt}$${derivedKey}`;
}

export interface SeedSkillDefinition {
  code: string;
  name: string;
  kind: 'HARD' | 'SOFT';
  category: string;
  description: string;
}

export const SEED_SKILLS: readonly SeedSkillDefinition[] = [
  {
    code: 'PROG',
    name: 'Программирование и разработка ПО',
    kind: 'HARD',
    category: 'ИТ и разработка',
    description: 'Проектирование, написание и отладка программного кода.',
  },
  {
    code: 'ALGO',
    name: 'Алгоритмы и системная архитектура',
    kind: 'HARD',
    category: 'ИТ и разработка',
    description: 'Алгоритмическое мышление, структуры данных и проектирование систем.',
  },
  {
    code: 'CYBERSEC',
    name: 'Информационная безопасность',
    kind: 'HARD',
    category: 'Кибербезопасность',
    description: 'Защита сетей, аудит уязвимостей, криптография и реагирование на инциденты.',
  },
  {
    code: 'DATA_AI',
    name: 'Анализ данных и искусственный интеллект',
    kind: 'HARD',
    category: 'Данные и ИИ',
    description: 'Статистика, машинное обучение, работа с датасетами и моделями.',
  },
  {
    code: 'EMBEDDED',
    name: 'Встраиваемые системы и робототехника',
    kind: 'HARD',
    category: 'Инженерия и электроника',
    description: 'Микроконтроллеры, схемотехника, датчики и киберфизические устройства.',
  },
  {
    code: 'AERO_NAV',
    name: 'Аэрокосмические системы и навигация',
    kind: 'HARD',
    category: 'Аэрокосмическая инженерия',
    description: 'Системы управления движением, телеметрия и бортовые комплексы.',
  },
  {
    code: 'UX_PRODUCT',
    name: 'Продуктовый дизайн и проектирование интерфейсов',
    kind: 'HARD',
    category: 'Продукт и дизайн',
    description: 'Исследование пользователей, прототипирование и проектирование UX/UI.',
  },
  {
    code: 'MATH_LOGIC',
    name: 'Математическое моделирование и логика',
    kind: 'HARD',
    category: 'Фундаментальная база',
    description: 'Дискретная математика, формальная логика и физико-математические модели.',
  },
  {
    code: 'TEAMWORK',
    name: 'Командное взаимодействие',
    kind: 'SOFT',
    category: 'Гибкие навыки',
    description: 'Эффективная работа в кросс-функциональных командах и распределение задач.',
  },
  {
    code: 'ANALYTICAL',
    name: 'Критическое и аналитическое мышление',
    kind: 'SOFT',
    category: 'Гибкие навыки',
    description: 'Декомпозиция сложных проблем, проверка гипотез и работа с фактами.',
  },
  {
    code: 'COMMUNICATION',
    name: 'Деловая коммуникация и презентация',
    kind: 'SOFT',
    category: 'Гибкие навыки',
    description: 'Аргументация решений, ведение переговоров и защита проектов.',
  },
  {
    code: 'LEADERSHIP',
    name: 'Инициативность и лидерство',
    kind: 'SOFT',
    category: 'Гибкие навыки',
    description: 'Принятие ответственности, организация работы и ведение проекта к цели.',
  },
];

export type SeedQuestionCategory = 'CORE' | 'CROSS' | 'SPECIALTY_DEEP' | 'SOFT_SKILL';
export type SeedQuestionType = 'SINGLE' | 'MULTI' | 'SCALE' | 'CASE' | 'SCENARIO';

export interface SeedQuestionOption {
  orderIndex: number;
  label: string;
  description?: string;
  weights: Array<{ skillCode: string; weight: number }>;
}

export interface SeedQuestionDefinition {
  orderIndex: number;
  category: SeedQuestionCategory;
  type: SeedQuestionType;
  prompt: string;
  caseContext?: string;
  scaleMin?: number;
  scaleMax?: number;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
  primarySkillCode: string;
  options: SeedQuestionOption[];
}

interface QuestionBlueprint {
  category: SeedQuestionCategory;
  count: number;
  topics: ReadonlyArray<{
    theme: string;
    primarySkill: string;
    secondarySkill: string;
    altSkill: string;
    type: SeedQuestionType;
    caseContext?: string;
  }>;
}

const QUESTION_BLUEPRINTS: readonly QuestionBlueprint[] = [
  {
    category: 'CORE',
    count: 32,
    topics: [
      {
        theme: 'создание цифрового сервиса с нуля',
        primarySkill: 'PROG',
        secondarySkill: 'UX_PRODUCT',
        altSkill: 'ALGO',
        type: 'SINGLE',
      },
      {
        theme: 'поиск закономерностей в больших таблицах и графиках',
        primarySkill: 'DATA_AI',
        secondarySkill: 'MATH_LOGIC',
        altSkill: 'ANALYTICAL',
        type: 'SINGLE',
      },
      {
        theme: 'настройка защиты школьной или домашней сети от угроз',
        primarySkill: 'CYBERSEC',
        secondarySkill: 'ALGO',
        altSkill: 'ANALYTICAL',
        type: 'SINGLE',
      },
      {
        theme: 'сборка и программирование умного датчика или дрона',
        primarySkill: 'EMBEDDED',
        secondarySkill: 'AERO_NAV',
        altSkill: 'PROG',
        type: 'SINGLE',
      },
      {
        theme: 'расчёт траектории полёта и систем управления аппаратом',
        primarySkill: 'AERO_NAV',
        secondarySkill: 'MATH_LOGIC',
        altSkill: 'EMBEDDED',
        type: 'SINGLE',
      },
      {
        theme: 'проектирование удобного мобильного интерфейса для школьников',
        primarySkill: 'UX_PRODUCT',
        secondarySkill: 'COMMUNICATION',
        altSkill: 'PROG',
        type: 'SINGLE',
      },
      {
        theme: 'решение олимпиадных задач на алгоритмы и дискретную математику',
        primarySkill: 'ALGO',
        secondarySkill: 'MATH_LOGIC',
        altSkill: 'PROG',
        type: 'SINGLE',
      },
      {
        theme: 'построение математической модели физического эксперимента',
        primarySkill: 'MATH_LOGIC',
        secondarySkill: 'DATA_AI',
        altSkill: 'AERO_NAV',
        type: 'SINGLE',
      },
    ],
  },
  {
    category: 'CROSS',
    count: 24,
    topics: [
      {
        theme: 'выбор роли на 48-часовом инженерном хакатоне ГУАП',
        primarySkill: 'PROG',
        secondarySkill: 'TEAMWORK',
        altSkill: 'UX_PRODUCT',
        type: 'SCENARIO',
        caseContext:
          'Команде из 4 человек нужно за выходные собрать прототип навигационного сервиса для кампуса.',
      },
      {
        theme: 'инцидент с утечкой тестовых данных в учебном проекте',
        primarySkill: 'CYBERSEC',
        secondarySkill: 'ANALYTICAL',
        altSkill: 'COMMUNICATION',
        type: 'CASE',
        caseContext:
          'За день до защиты проекта обнаружилось, что API возвращает лишние поля пользователей.',
      },
      {
        theme: 'оптимизация телеметрии беспилотного аппарата при слабой связи',
        primarySkill: 'AERO_NAV',
        secondarySkill: 'EMBEDDED',
        altSkill: 'ALGO',
        type: 'CASE',
        caseContext:
          'Бортовой контроллер теряет 15% пакетов при передаче данных на наземную станцию.',
      },
      {
        theme: 'запуск рекомендательной модели для подбора курсов',
        primarySkill: 'DATA_AI',
        secondarySkill: 'UX_PRODUCT',
        altSkill: 'PROG',
        type: 'SCENARIO',
        caseContext:
          'Модель показывает высокую точность на тестах, но студенты жалуются на непонятные советы.',
      },
      {
        theme: 'выбор между быстрым прототипом и надёжной архитектурой',
        primarySkill: 'ALGO',
        secondarySkill: 'LEADERSHIP',
        altSkill: 'PROG',
        type: 'SCENARIO',
        caseContext: 'До демонстрации заказчику осталась неделя, а требования изменились на 30%.',
      },
      {
        theme: 'интеграция датчиков интернета вещей с облачным дашбордом',
        primarySkill: 'EMBEDDED',
        secondarySkill: 'DATA_AI',
        altSkill: 'CYBERSEC',
        type: 'CASE',
        caseContext:
          'Учебная лаборатория подключает 20 микроконтроллеров к единому серверу мониторинга.',
      },
    ],
  },
  {
    category: 'SPECIALTY_DEEP',
    count: 28,
    topics: [
      {
        theme: 'архитектура клиент-серверного приложения и баз данных (09.02.07 / 09.03.04)',
        primarySkill: 'PROG',
        secondarySkill: 'ALGO',
        altSkill: 'DATA_AI',
        type: 'CASE',
        caseContext: 'Приложение испытывает всплеск нагрузки в 10 раз во время приёмной кампании.',
      },
      {
        theme: 'модель угроз и аудит защищённости автоматизированной системы (10.02.05 / 10.05.03)',
        primarySkill: 'CYBERSEC',
        secondarySkill: 'MATH_LOGIC',
        altSkill: 'ANALYTICAL',
        type: 'CASE',
        caseContext:
          'Необходимо оценить риски несанкционированного доступа к корпоративному порталу.',
      },
      {
        theme: 'проектирование вычислительных узлов и оптимизация кода (09.03.01)',
        primarySkill: 'ALGO',
        secondarySkill: 'PROG',
        altSkill: 'EMBEDDED',
        type: 'SINGLE',
      },
      {
        theme: 'обработка сигналов, фильтрация шумов и инерциальная навигация (24.03.02)',
        primarySkill: 'AERO_NAV',
        secondarySkill: 'MATH_LOGIC',
        altSkill: 'EMBEDDED',
        type: 'CASE',
        caseContext: 'Датчик гироскопа накапливает дрейф на длительном участке маршрута.',
      },
      {
        theme: 'обучение нейросетей, валидация метрик и интерпретация прогнозов',
        primarySkill: 'DATA_AI',
        secondarySkill: 'MATH_LOGIC',
        altSkill: 'PROG',
        type: 'SINGLE',
      },
      {
        theme: 'отладка прошивки микроконтроллера и интерфейсов UART/SPI/CAN',
        primarySkill: 'EMBEDDED',
        secondarySkill: 'AERO_NAV',
        altSkill: 'ALGO',
        type: 'SINGLE',
      },
      {
        theme: 'проведение юзабилити-тестирования и формирование бэклога продукта',
        primarySkill: 'UX_PRODUCT',
        secondarySkill: 'ANALYTICAL',
        altSkill: 'COMMUNICATION',
        type: 'MULTI',
      },
    ],
  },
  {
    category: 'SOFT_SKILL',
    count: 20,
    topics: [
      {
        theme: 'распределение ролей в учебной проектной команде при конфликте мнений',
        primarySkill: 'TEAMWORK',
        secondarySkill: 'COMMUNICATION',
        altSkill: 'LEADERSHIP',
        type: 'SCENARIO',
      },
      {
        theme: 'проверка противоречивых фактов перед принятием важного решения',
        primarySkill: 'ANALYTICAL',
        secondarySkill: 'MATH_LOGIC',
        altSkill: 'COMMUNICATION',
        type: 'SINGLE',
      },
      {
        theme: 'публичная защита технического проекта перед жюри и преподавателями',
        primarySkill: 'COMMUNICATION',
        secondarySkill: 'LEADERSHIP',
        altSkill: 'UX_PRODUCT',
        type: 'SINGLE',
      },
      {
        theme: 'координация сроков и поддержка мотивации участников команды',
        primarySkill: 'LEADERSHIP',
        secondarySkill: 'TEAMWORK',
        altSkill: 'COMMUNICATION',
        type: 'SCENARIO',
      },
      {
        theme: 'самоорганизация и регулярность подготовки к экзаменам и профпробам',
        primarySkill: 'ANALYTICAL',
        secondarySkill: 'LEADERSHIP',
        altSkill: 'TEAMWORK',
        type: 'SCALE',
      },
    ],
  },
];

const CORE_STEMS: readonly string[] = [
  'Насколько вам интересно заниматься направлением: «%THEME%»?',
  'Если бы в школе или колледже открыли практикум по теме «%THEME%», какой формат вы бы выбрали?',
  'Как вы оцениваете свой интерес к регулярным задачам в области «%THEME%»?',
  'Какой результат в теме «%THEME%» принесёт вам наибольшее удовлетворение?',
];

const CROSS_STEMS: readonly string[] = [
  'Междисциплинарная ситуация (%THEME%): какой первый шаг вы предпримете?',
  'Практический выбор (%THEME%): какую роль вы возьмёте на себя в первую очередь?',
  'Инженерный компромисс (%THEME%): на что вы сделаете главный упор?',
  'Проектный кейс (%THEME%): какой подход вы считаете наиболее эффективным?',
];

const DEEP_STEMS: readonly string[] = [
  'Профильная задача (%THEME%): какой метод решения вам ближе?',
  'Углублённый практикум (%THEME%): с чего вы начнёте разбор задачи?',
  'Инженерная экспертиза (%THEME%): какой критерий качества для вас приоритетен?',
  'Специализация (%THEME%): какую часть работы вы выполнили бы самостоятельно?',
];

const SOFT_STEMS: readonly string[] = [
  'Командная и личная эффективность (%THEME%): как вы обычно действуете?',
  'Рабочая ситуация (%THEME%): какая стратегия поведения вам наиболее близка?',
  'Развитие гибких навыков (%THEME%): что лучше всего описывает ваш стиль работы?',
  'Самооценка подхода (%THEME%): выберите наиболее точный для вас вариант.',
];

/**
 * Generates the deterministic bank of 104 diagnostic questions across
 * CORE (32), CROSS (24), SPECIALTY_DEEP (28), and SOFT_SKILL (20),
 * complete with options and skill weight matrix mappings.
 */
export function buildDiagnosticQuestionBank(): SeedQuestionDefinition[] {
  const questions: SeedQuestionDefinition[] = [];
  let orderIndex = 1;

  for (const blueprint of QUESTION_BLUEPRINTS) {
    const stems =
      blueprint.category === 'CORE'
        ? CORE_STEMS
        : blueprint.category === 'CROSS'
          ? CROSS_STEMS
          : blueprint.category === 'SPECIALTY_DEEP'
            ? DEEP_STEMS
            : SOFT_STEMS;

    for (let i = 0; i < blueprint.count; i += 1) {
      const topic = blueprint.topics[i % blueprint.topics.length]!;
      const stem = stems[Math.floor(i / blueprint.topics.length) % stems.length]!;
      const variantNum = Math.floor(i / blueprint.topics.length) + 1;
      const prompt = `${stem.replace('%THEME%', topic.theme)} [Блок ${blueprint.category} #${i + 1}]`;

      const isScale = topic.type === 'SCALE';
      const options: SeedQuestionOption[] = isScale
        ? [
            {
              orderIndex: 1,
              label: '1 — Совсем не про меня',
              weights: [{ skillCode: topic.primarySkill, weight: 0.5 }],
            },
            {
              orderIndex: 2,
              label: '2 — Скорее редко',
              weights: [{ skillCode: topic.primarySkill, weight: 1.0 }],
            },
            {
              orderIndex: 3,
              label: '3 — Зависит от задачи',
              weights: [
                { skillCode: topic.primarySkill, weight: 2.0 },
                { skillCode: topic.secondarySkill, weight: 1.0 },
              ],
            },
            {
              orderIndex: 4,
              label: '4 — Часто применяю на практике',
              weights: [
                { skillCode: topic.primarySkill, weight: 3.0 },
                { skillCode: topic.secondarySkill, weight: 1.5 },
              ],
            },
            {
              orderIndex: 5,
              label: '5 — Моя сильная сторона',
              weights: [
                { skillCode: topic.primarySkill, weight: 4.0 },
                { skillCode: topic.secondarySkill, weight: 2.0 },
              ],
            },
          ]
        : [
            {
              orderIndex: 1,
              label: `Глубоко погрузиться в техническую реализацию (вариант ${variantNum}.1)`,
              description: 'Фокус на профильном инженерном результате и точности.',
              weights: [
                { skillCode: topic.primarySkill, weight: 3.5 },
                { skillCode: topic.secondarySkill, weight: 1.5 },
              ],
            },
            {
              orderIndex: 2,
              label: `Проанализировать структуру задачи и системные связи (вариант ${variantNum}.2)`,
              description: 'Фокус на моделировании, расчётах и архитектуре решения.',
              weights: [
                { skillCode: topic.secondarySkill, weight: 3.0 },
                { skillCode: topic.primarySkill, weight: 1.5 },
              ],
            },
            {
              orderIndex: 3,
              label: `Организовать взаимодействие и проверить сценарии использования (вариант ${variantNum}.3)`,
              description: 'Фокус на пользователях, команде и презентации результата.',
              weights: [
                { skillCode: topic.altSkill, weight: 3.0 },
                { skillCode: 'COMMUNICATION', weight: 1.5 },
              ],
            },
            {
              orderIndex: 4,
              label: `Изучить альтернативные подходы и выбрать гибридное решение (вариант ${variantNum}.4)`,
              description: 'Сбалансированный междисциплинарный подход.',
              weights: [
                { skillCode: topic.primarySkill, weight: 2.0 },
                { skillCode: topic.altSkill, weight: 2.0 },
                { skillCode: 'ANALYTICAL', weight: 1.0 },
              ],
            },
          ];

      questions.push({
        orderIndex,
        category: blueprint.category,
        type: topic.type,
        prompt,
        caseContext: topic.caseContext,
        scaleMin: isScale ? 1 : undefined,
        scaleMax: isScale ? 5 : undefined,
        scaleMinLabel: isScale ? 'Совсем не близко' : undefined,
        scaleMaxLabel: isScale ? 'Полностью про меня' : undefined,
        primarySkillCode: topic.primarySkill,
        options,
      });

      orderIndex += 1;
    }
  }

  return questions;
}

export interface SeedSpecialtyDefinition {
  code: string;
  title: string;
  directionName: string;
  level: 'SPO' | 'VO_BACHELOR' | 'VO_SPECIALIST';
  instituteName: string;
  durationYears: number;
  requiredExams: string[];
  keySkills: string[];
  averageJuniorSalaryRub: number;
  passingScores: Array<{
    year: number;
    baseGrade: 'GRADE_9' | 'GRADE_11';
    fundingType: 'BUDGET' | 'PAID';
    studyForm: 'FULL_TIME' | 'PART_TIME' | 'EXTRAMURAL';
    passingScore: number;
    placesCount: number;
    tuitionPerYearRub?: number;
  }>;
}

function buildCollegePassingScores(
  budget9Start: number,
  paid9Start: number,
  budget11Start: number,
  paid11Start: number,
  placesBudget: number,
  placesPaid: number,
  tuitionBase: number,
): SeedSpecialtyDefinition['passingScores'] {
  const years = [2023, 2024, 2025, 2026] as const;
  const result: SeedSpecialtyDefinition['passingScores'] = [];
  for (let i = 0; i < years.length; i += 1) {
    const year = years[i]!;
    const step = Number((i * 0.05).toFixed(2));
    const tuition = tuitionBase + i * 12000;
    result.push(
      {
        year,
        baseGrade: 'GRADE_9',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        passingScore: Number(Math.min(4.95, budget9Start + step).toFixed(2)),
        placesCount: placesBudget + i * 5,
      },
      {
        year,
        baseGrade: 'GRADE_9',
        fundingType: 'PAID',
        studyForm: 'FULL_TIME',
        passingScore: Number(Math.min(4.5, paid9Start + step).toFixed(2)),
        placesCount: placesPaid + i * 5,
        tuitionPerYearRub: tuition,
      },
      {
        year,
        baseGrade: 'GRADE_11',
        fundingType: 'BUDGET',
        studyForm: 'FULL_TIME',
        passingScore: Number(Math.min(4.95, budget11Start + step).toFixed(2)),
        placesCount: Math.max(15, Math.round(placesBudget * 0.45)),
      },
      {
        year,
        baseGrade: 'GRADE_11',
        fundingType: 'PAID',
        studyForm: 'FULL_TIME',
        passingScore: Number(Math.min(4.5, paid11Start + step).toFixed(2)),
        placesCount: Math.max(20, Math.round(placesPaid * 0.45)),
        tuitionPerYearRub: tuition,
      },
    );
  }
  return result;
}

export const SEED_GUAP_SPECIALTIES: readonly SeedSpecialtyDefinition[] = [
  {
    code: '09.02.07',
    title: 'Информационные системы и программирование',
    directionName: 'Информатика и вычислительная техника (СПО)',
    level: 'SPO',
    instituteName: 'Факультет среднего профессионального образования ГУАП',
    durationYears: 3.8,
    requiredExams: ['Средний балл аттестата (9 кл. / 11 кл.)'],
    keySkills: ['PROG', 'ALGO', 'UX_PRODUCT', 'TEAMWORK'],
    averageJuniorSalaryRub: 95000,
    passingScores: buildCollegePassingScores(4.55, 3.85, 4.42, 3.75, 75, 110, 145000),
  },
  {
    code: '10.02.05',
    title: 'Обеспечение информационной безопасности автоматизированных систем',
    directionName: 'Информационная безопасность (СПО)',
    level: 'SPO',
    instituteName: 'Факультет среднего профессионального образования ГУАП',
    durationYears: 3.8,
    requiredExams: ['Средний балл аттестата (9 кл. / 11 кл.)'],
    keySkills: ['CYBERSEC', 'ALGO', 'ANALYTICAL'],
    averageJuniorSalaryRub: 105000,
    passingScores: buildCollegePassingScores(4.48, 3.75, 4.38, 3.7, 50, 60, 145000),
  },
  {
    code: '09.02.06',
    title: 'Сетевое и системное администрирование',
    directionName: 'Информатика и вычислительная техника (СПО)',
    level: 'SPO',
    instituteName: 'Факультет среднего профессионального образования ГУАП',
    durationYears: 3.8,
    requiredExams: ['Средний балл аттестата (9 кл. / 11 кл.)'],
    keySkills: ['ALGO', 'PROG', 'EMBEDDED', 'MATH_LOGIC'],
    averageJuniorSalaryRub: 98000,
    passingScores: buildCollegePassingScores(4.4, 3.7, 4.3, 3.65, 60, 75, 140000),
  },
  {
    code: '09.02.01',
    title: 'Компьютерные системы и комплексы',
    directionName: 'Информатика и вычислительная техника (СПО)',
    level: 'SPO',
    instituteName: 'Факультет среднего профессионального образования ГУАП',
    durationYears: 3.8,
    requiredExams: ['Средний балл аттестата (9 кл. / 11 кл.)'],
    keySkills: ['PROG', 'EMBEDDED', 'ALGO', 'TEAMWORK'],
    averageJuniorSalaryRub: 92000,
    passingScores: buildCollegePassingScores(4.35, 3.68, 4.25, 3.6, 55, 70, 138000),
  },
  {
    code: '11.02.16',
    title: 'Монтаж, техническое обслуживание и ремонт электронных приборов и устройств',
    directionName: 'Электроника и приборостроение (СПО)',
    level: 'SPO',
    instituteName: 'Факультет среднего профессионального образования ГУАП',
    durationYears: 3.8,
    requiredExams: ['Средний балл аттестата (9 кл. / 11 кл.)'],
    keySkills: ['EMBEDDED', 'MATH_LOGIC', 'ANALYTICAL', 'PROG'],
    averageJuniorSalaryRub: 90000,
    passingScores: buildCollegePassingScores(4.2, 3.55, 4.15, 3.5, 50, 65, 134000),
  },
  {
    code: '24.02.01',
    title: 'Производство летательных аппаратов и аэрокосмических систем',
    directionName: 'Авиационная и ракетно-космическая техника (СПО)',
    level: 'SPO',
    instituteName: 'Факультет среднего профессионального образования ГУАП',
    durationYears: 3.8,
    requiredExams: ['Средний балл аттестата (9 кл. / 11 кл.)'],
    keySkills: ['AERO_NAV', 'EMBEDDED', 'MATH_LOGIC', 'ANALYTICAL'],
    averageJuniorSalaryRub: 96000,
    passingScores: buildCollegePassingScores(4.28, 3.62, 4.2, 3.55, 45, 50, 142000),
  },
];
