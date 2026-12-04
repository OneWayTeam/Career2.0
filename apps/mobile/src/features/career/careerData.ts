import type {
  SkillProfile,
  Specialty,
  Vacancy,
  VacancyEmploymentType,
  VacancyFormat,
} from '@career-nav/shared-types';
import type { BadgeTone } from '@/components/ui';
import { getMockDb } from '@/services/mock/seedData';

export interface CutoffYearPoint {
  year: '2023' | '2024' | '2025' | '2026';
  score: number;
}

export interface CareerProspectItem {
  role: string;
  salaryRangeRub: string;
  employers: string;
}

export interface SpecialtyEnrichment {
  instituteShort: string;
  description: string;
  contractPlaces: number;
  contractCutoffScore: number;
  tuitionPerYearRub: number;
  competitionPerSeat: number;
  cutoffHistory: readonly CutoffYearPoint[];
  careerProspects: readonly CareerProspectItem[];
}

const SPECIALTY_ENRICHMENT_MAP: Record<string, SpecialtyEnrichment> = {
  spec_09_02_07: {
    instituteShort: 'Колледж ГУАП',
    description:
      'Разработка веб- и мобильных приложений, серверных сервисов и баз данных в Колледже ГУАП на базе 9 и 11 классов с проектной практикой у ИТ-партнёров Санкт-Петербурга.',
    contractPlaces: 45,
    contractCutoffScore: 3.85,
    tuitionPerYearRub: 168000,
    competitionPerSeat: 9.8,
    cutoffHistory: [
      { year: '2023', score: 4.52 },
      { year: '2024', score: 4.58 },
      { year: '2025', score: 4.64 },
      { year: '2026', score: 4.68 },
    ],
    careerProspects: [
      {
        role: 'Junior Frontend / Backend разработчик (TypeScript, Python)',
        salaryRangeRub: '85 000 – 135 000 ₽',
        employers: 'АО «Геоскан», Яндекс, VK, Selectel',
      },
      {
        role: 'Инженер по тестированию и сопровождению ИС',
        salaryRangeRub: '75 000 – 115 000 ₽',
        employers: 'Т-Банк, Газпром нефть — Цифровые решения',
      },
    ],
  },
  spec_10_02_05: {
    instituteShort: 'Колледж ГУАП',
    description:
      'Практическая защита автоматизированных систем, настройка средств криптозащиты, межсетевых экранов и мониторинг инцидентов информационной безопасности.',
    contractPlaces: 30,
    contractCutoffScore: 3.8,
    tuitionPerYearRub: 164000,
    competitionPerSeat: 8.6,
    cutoffHistory: [
      { year: '2023', score: 4.46 },
      { year: '2024', score: 4.52 },
      { year: '2025', score: 4.58 },
      { year: '2026', score: 4.62 },
    ],
    careerProspects: [
      {
        role: 'Младший специалист центра мониторинга ИБ (SOC L1)',
        salaryRangeRub: '88 000 – 130 000 ₽',
        employers: 'Positive Technologies, Solar, Газинформсервис',
      },
      {
        role: 'Техник по защите информации и администрированию СЗИ',
        salaryRangeRub: '78 000 – 118 000 ₽',
        employers: 'Группа ЦРТ, Selectel, профильные центры СПб',
      },
    ],
  },
  spec_09_02_06: {
    instituteShort: 'Колледж ГУАП',
    description:
      'Построение корпоративных сетей, администрирование Linux-серверов, облачной инфраструктуры, виртуализации и отказоустойчивых узлов связи.',
    contractPlaces: 40,
    contractCutoffScore: 3.75,
    tuitionPerYearRub: 158000,
    competitionPerSeat: 7.4,
    cutoffHistory: [
      { year: '2023', score: 4.38 },
      { year: '2024', score: 4.44 },
      { year: '2025', score: 4.5 },
      { year: '2026', score: 4.54 },
    ],
    careerProspects: [
      {
        role: 'Системный и сетевой администратор (Linux / Cloud)',
        salaryRangeRub: '80 000 – 125 000 ₽',
        employers: 'Selectel, YADRO, Ростелеком',
      },
      {
        role: 'Младший DevOps / инфраструктурный инженер',
        salaryRangeRub: '90 000 – 140 000 ₽',
        employers: 'АО «Геоскан», ИТ-интеграторы Санкт-Петербурга',
      },
    ],
  },
  spec_11_02_16: {
    instituteShort: 'Колледж ГУАП',
    description:
      'Сборка, диагностика, пайка и стендовая настройка современных электронных модулей, бортовой телеметрии и микропроцессорных устройств.',
    contractPlaces: 0,
    contractCutoffScore: 3.6,
    tuitionPerYearRub: 148000,
    competitionPerSeat: 5.9,
    cutoffHistory: [
      { year: '2023', score: 4.22 },
      { year: '2024', score: 4.28 },
      { year: '2025', score: 4.34 },
      { year: '2026', score: 4.38 },
    ],
    careerProspects: [
      {
        role: 'Радиомонтажник и инженер-испытатель электроники',
        salaryRangeRub: '75 000 – 120 000 ₽',
        employers: 'АО «Геоскан», НПП «Радар ммс», ЦНИИ «Электроприбор»',
      },
    ],
  },
  spec_15_02_10: {
    instituteShort: 'Колледж ГУАП',
    description:
      'Проектирование и программирование мехатронных узлов, промышленных манипуляторов, контроллеров ПЛК и автономных робототехнических платформ.',
    contractPlaces: 0,
    contractCutoffScore: 3.7,
    tuitionPerYearRub: 156000,
    competitionPerSeat: 6.8,
    cutoffHistory: [
      { year: '2023', score: 4.32 },
      { year: '2024', score: 4.38 },
      { year: '2025', score: 4.44 },
      { year: '2026', score: 4.48 },
    ],
    careerProspects: [
      {
        role: 'Техник-робототехник и наладчик мехатронных систем',
        salaryRangeRub: '82 000 – 130 000 ₽',
        employers: 'АО «Геоскан», ЦНИИ РТК, Силовые машины',
      },
    ],
  },
  spec_27_02_07: {
    instituteShort: 'Колледж ГУАП',
    description:
      'Контроль качества наукоёмкой продукции, метрологическая экспертиза, стандартизация процессов и аудит производственных и ИТ-систем.',
    contractPlaces: 35,
    contractCutoffScore: 3.55,
    tuitionPerYearRub: 144000,
    competitionPerSeat: 5.2,
    cutoffHistory: [
      { year: '2023', score: 4.12 },
      { year: '2024', score: 4.17 },
      { year: '2025', score: 4.21 },
      { year: '2026', score: 4.25 },
    ],
    careerProspects: [
      {
        role: 'Специалист по управлению качеством и сертификации',
        salaryRangeRub: '72 000 – 110 000 ₽',
        employers: 'Индустриальные и приборостроительные предприятия СПб',
      },
    ],
  },
  spec_09_03_01: {
    instituteShort: 'Институт № 1',
    description:
      'Фундаментальная подготовка инженеров-программистов и системных архитекторов для высоконагруженных вычислительных комплексов, облачных платформ и бортовых цифровых систем.',
    contractPlaces: 65,
    contractCutoffScore: 178,
    tuitionPerYearRub: 298000,
    competitionPerSeat: 9.4,
    cutoffHistory: [
      { year: '2023', score: 241 },
      { year: '2024', score: 246 },
      { year: '2025', score: 249 },
      { year: '2026', score: 252 },
    ],
    careerProspects: [
      {
        role: 'Backend / Systems разработчик',
        salaryRangeRub: '105 000 – 165 000 ₽',
        employers: 'АО «Геоскан», Яндекс, YADRO',
      },
      {
        role: 'Инженер вычислительных комплексов',
        salaryRangeRub: '95 000 – 145 000 ₽',
        employers: 'НПП «Радар ммс», Концерн ВКО «Алмаз-Антей»',
      },
    ],
  },
  spec_09_03_04: {
    instituteShort: 'Институт № 4',
    description:
      'Проектирование архитектуры коммерческого ПО, мобильных и распределённых сервисов, автоматизация CI/CD и управление полным циклом программного продукта.',
    contractPlaces: 80,
    contractCutoffScore: 188,
    tuitionPerYearRub: 315000,
    competitionPerSeat: 12.6,
    cutoffHistory: [
      { year: '2023', score: 256 },
      { year: '2024', score: 261 },
      { year: '2025', score: 265 },
      { year: '2026', score: 268 },
    ],
    careerProspects: [
      {
        role: 'Fullstack / Mobile разработчик (TypeScript, React Native)',
        salaryRangeRub: '115 000 – 180 000 ₽',
        employers: 'Яндекс, VK, Т-Банк, АО «Геоскан»',
      },
      {
        role: 'Инженер по надёжности и архитектуре сервисов (SRE)',
        salaryRangeRub: '120 000 – 190 000 ₽',
        employers: 'Selectel, Газпром нефть — Цифровые решения',
      },
    ],
  },
  spec_10_03_01: {
    instituteShort: 'Институт № 5',
    description:
      'Защита критической информационной инфраструктуры, анализ уязвимостей приложений (AppSec), криптографические протоколы и расследование киберинцидентов в центрах SOC.',
    contractPlaces: 50,
    contractCutoffScore: 182,
    tuitionPerYearRub: 304000,
    competitionPerSeat: 10.8,
    cutoffHistory: [
      { year: '2023', score: 245 },
      { year: '2024', score: 250 },
      { year: '2025', score: 254 },
      { year: '2026', score: 258 },
    ],
    careerProspects: [
      {
        role: 'Аналитик центра мониторинга ИБ (SOC L1/L2)',
        salaryRangeRub: '110 000 – 170 000 ₽',
        employers: 'Positive Technologies, Solar, Газинформсервис',
      },
      {
        role: 'Специалист по безопасности приложений (AppSec)',
        salaryRangeRub: '125 000 – 195 000 ₽',
        employers: 'Яндекс, Selectel, Группа ЦРТ',
      },
    ],
  },
  spec_24_03_02: {
    instituteShort: 'Институт № 1',
    description:
      'Разработка алгоритмов автономной навигации, комплексирование спутниковых и инерциальных систем, контуры управления беспилотными авиационными и космическими аппаратами.',
    contractPlaces: 45,
    contractCutoffScore: 164,
    tuitionPerYearRub: 276000,
    competitionPerSeat: 6.8,
    cutoffHistory: [
      { year: '2023', score: 214 },
      { year: '2024', score: 219 },
      { year: '2025', score: 223 },
      { year: '2026', score: 226 },
    ],
    careerProspects: [
      {
        role: 'Инженер алгоритмов навигации и автопилота БПЛА',
        salaryRangeRub: '98 000 – 155 000 ₽',
        employers: 'АО «Геоскан», НПП «Радар ммс»',
      },
      {
        role: 'Разработчик бортового программного обеспечения (C/C++)',
        salaryRangeRub: '105 000 – 160 000 ₽',
        employers: 'Концерн «ЦНИИ Электроприбор», КБ «Арсенал»',
      },
    ],
  },
  spec_11_03_02: {
    instituteShort: 'Институт № 2',
    description:
      'Проектирование современных сетей связи 5G/IoT, программно-конфигурируемых радиосистем, защищённых каналов телеметрии и телекоммуникационной инфраструктуры.',
    contractPlaces: 55,
    contractCutoffScore: 160,
    tuitionPerYearRub: 268000,
    competitionPerSeat: 6.1,
    cutoffHistory: [
      { year: '2023', score: 208 },
      { year: '2024', score: 212 },
      { year: '2025', score: 216 },
      { year: '2026', score: 219 },
    ],
    careerProspects: [
      {
        role: 'Инженер сетевой инфраструктуры и протоколов связи',
        salaryRangeRub: '92 000 – 145 000 ₽',
        employers: 'YADRO, Ростелеком, Selectel',
      },
      {
        role: 'Разработчик систем промышленного IoT и телеметрии',
        salaryRangeRub: '95 000 – 150 000 ₽',
        employers: 'Газпром нефть — Цифровые решения, НПП «Радар ммс»',
      },
    ],
  },
  spec_27_03_04: {
    instituteShort: 'Институт № 3',
    description:
      'Киберфизические системы, промышленная робототехника, микроконтроллеры реального времени и интеллектуальные алгоритмы управления сложными техническими объектами.',
    contractPlaces: 45,
    contractCutoffScore: 168,
    tuitionPerYearRub: 282000,
    competitionPerSeat: 7.5,
    cutoffHistory: [
      { year: '2023', score: 222 },
      { year: '2024', score: 227 },
      { year: '2025', score: 231 },
      { year: '2026', score: 234 },
    ],
    careerProspects: [
      {
        role: 'Инженер встраиваемых систем (Embedded / STM32)',
        salaryRangeRub: '102 000 – 160 000 ₽',
        employers: 'АО «Геоскан», Силовые машины, YADRO',
      },
      {
        role: 'Специалист по киберфизическим комплексам и АСУ ТП',
        salaryRangeRub: '98 000 – 152 000 ₽',
        employers: 'Газпром нефть — Цифровые решения, ЦНИИ РТК',
      },
    ],
  },
};

export function getSpecialtyEnrichment(specialty: Specialty): SpecialtyEnrichment {
  const found = SPECIALTY_ENRICHMENT_MAP[specialty.id];
  if (found) {
    return found;
  }

  const instMatch = specialty.instituteName.match(/Институт №\s*\d+/);
  const instituteShort =
    specialty.level === 'SPO' ? 'Колледж ГУАП' : instMatch ? instMatch[0] : 'Колледж ГУАП';
  const base = specialty.cutoffScoreLastYear;
  const isGpa = base <= 5;

  return {
    instituteShort,
    description:
      'Профильная образовательная программа ГУАП с проектной практикой в инженерных лабораториях и компаниях-партнёрах Санкт-Петербурга.',
    contractPlaces: 50,
    contractCutoffScore: isGpa
      ? (specialty.cutoffPaidGpa ?? Math.max(3.5, Math.round((base - 0.8) * 100) / 100))
      : Math.max(150, base - 72),
    tuitionPerYearRub: isGpa ? 156000 : 285000,
    competitionPerSeat: 7.8,
    cutoffHistory: isGpa
      ? [
          { year: '2023', score: Math.max(3.5, Math.round((base - 0.16) * 100) / 100) },
          { year: '2024', score: Math.max(3.5, Math.round((base - 0.1) * 100) / 100) },
          { year: '2025', score: Math.max(3.5, Math.round((base - 0.05) * 100) / 100) },
          { year: '2026', score: base },
        ]
      : [
          { year: '2023', score: Math.max(180, base - 11) },
          { year: '2024', score: Math.max(180, base - 7) },
          { year: '2025', score: Math.max(180, base - 3) },
          { year: '2026', score: base },
        ],
    careerProspects: [
      {
        role: 'Младший инженер по профилю направления',
        salaryRangeRub: `${Math.round(specialty.averageJuniorSalaryRub / 1000)} 000 – ${Math.round(
          (specialty.averageJuniorSalaryRub * 1.45) / 1000,
        )} 000 ₽`,
        employers: 'Индустриальные партнёры ГУАП',
      },
    ],
  };
}

export function normalizeScoreToGpa(score: number): number {
  if (score <= 5) {
    return Math.round(Math.min(5, Math.max(3, score)) * 100) / 100;
  }
  const mapped = 3.4 + ((score - 170) / 110) * 1.4;
  return Math.round(Math.min(5, Math.max(3.4, mapped)) * 100) / 100;
}

export function resolveCollegeBudgetGpa(specialty: Specialty): number {
  return normalizeScoreToGpa(specialty.cutoffScoreLastYear);
}

export function resolveCollegePaidGpa(specialty: Specialty): number {
  if (specialty.cutoffPaidGpa !== undefined && specialty.cutoffPaidGpa <= 5) {
    return Math.round(specialty.cutoffPaidGpa * 100) / 100;
  }
  const enrichment = getSpecialtyEnrichment(specialty);
  if (enrichment.contractCutoffScore <= 5) {
    return Math.round(enrichment.contractCutoffScore * 100) / 100;
  }
  return Math.round(Math.max(3.5, resolveCollegeBudgetGpa(specialty) - 0.82) * 100) / 100;
}

export function resolveSpecialtyPaidSeats(specialty: Specialty): number {
  const db = getMockDb();
  const livePaid = db.paidSeatsBySpecialtyId[specialty.id];
  if (livePaid !== undefined) {
    return livePaid;
  }
  return getSpecialtyEnrichment(specialty).contractPlaces;
}

export function getSpecialtyAvailabilityBadge(
  budgetPlaces: number,
  paidSeats: number,
): { label: string; tone: BadgeTone } | null {
  if (budgetPlaces <= 0 && paidSeats > 0) {
    return { label: 'Только контракт', tone: 'warning' };
  }
  if (paidSeats <= 0 && budgetPlaces > 0) {
    return { label: 'Только бюджет', tone: 'info' };
  }
  if (budgetPlaces <= 0 && paidSeats <= 0) {
    return { label: 'Набор закрыт', tone: 'neutral' };
  }
  return null;
}

export function resolveGpaCutoffHistory(specialty: Specialty): readonly CutoffYearPoint[] {
  const enrichment = getSpecialtyEnrichment(specialty);
  return enrichment.cutoffHistory.map((pt) => ({
    year: pt.year,
    score: normalizeScoreToGpa(pt.score),
  }));
}

export function formatSignedGpaDelta(delta: number): string {
  const abs = Math.abs(delta).toFixed(2);
  return delta >= 0 ? `+${abs}` : `-${abs}`;
}

export interface VacancyEnrichment {
  accessRuleLabel: string;
  accessRuleTone: BadgeTone;
  scheduleLabel: string;
  mentorSupport: string;
  description: string;
  responsibilities: readonly string[];
  conditions: readonly string[];
}

const VACANCY_ENRICHMENT_MAP: Record<string, VacancyEnrichment> = {
  vac_1: {
    accessRuleLabel: 'Стажировка ГУАП',
    accessRuleTone: 'brand',
    scheduleLabel: 'Гибкий график от 20 ч/нед',
    mentorSupport: 'Наставник из инженерного центра АО «Геоскан»',
    description:
      'Команда наземных цифровых сервисов АО «Геоскан» приглашает стажёров для разработки веб-модулей планирования полётных заданий и телеметрии.',
    responsibilities: [
      'Разработка сервисов обработки полётных маршрутов на TypeScript и Node.js',
      'Проектирование типизированных REST API и покрытие модульными тестами',
      'Участие в код-ревью совместно с ведущими инженерами команды',
    ],
    conditions: [
      'Официальное оформление с первого дня и совмещение с расписанием ГУАП',
      'Зачёт стажировки в качестве производственной практики кафедры',
      'Офис у ст. м. Политехническая / гибридный режим работы',
    ],
  },
  vac_2: {
    accessRuleLabel: 'Партнёрский трек ГУАП',
    accessRuleTone: 'raspberry',
    scheduleLabel: 'Сменный / гибрид 24 ч/нед',
    mentorSupport: 'Куратор Института № 5 ГУАП и аналитик SOC L3',
    description:
      'Совместная программа стажировки для будущих специалистов по информационной безопасности: разбор реальных алертов SIEM и расследование сетевых инцидентов.',
    responsibilities: [
      'Первичный триаж событий информационной безопасности в SIEM-системе',
      'Анализ сетевого трафика и проверка индикаторов компрометации',
      'Подготовка отчётов по результатам учебных и боевых расследований',
    ],
    conditions: [
      'Доступ к учебному киберполигону и базе знаний Positive Technologies',
      'Гибкое расписание с учётом экзаменационных сессий',
      'Перспектива перехода в штат на позицию Junior SOC Analyst',
    ],
  },
  vac_3: {
    accessRuleLabel: 'Доступно с 10 класса',
    accessRuleTone: 'success',
    scheduleLabel: 'Проектная смена 16–20 ч/нед',
    mentorSupport: 'Инженер-испытатель лаборатории навигационных систем',
    description:
      'Юниорский проектный трек при поддержке инженерных классов ГУАП и НПП «Радар ммс»: моделирование траекторий и тестирование алгоритмов фильтрации датчиков.',
    responsibilities: [
      'Сборка тестовых сценариев движения БПЛА в среде симуляции',
      'Обработка логов акселерометра, гироскопа и спутникового приёмника',
      'Оформление протоколов стендовых испытаний в проектной группе',
    ],
    conditions: [
      'Открыто для старшеклассников инженерных классов (с 10 класса) и студентов 1–2 курса',
      'Сертификат индустриального партнёра в портфолио абитуриента ГУАП',
      'Очные практикумы в инженерной лаборатории Санкт-Петербурга',
    ],
  },
  vac_4: {
    accessRuleLabel: 'Стажировка ГУАП',
    accessRuleTone: 'brand',
    scheduleLabel: 'Гибрид 25 ч/нед',
    mentorSupport: 'Руководитель R&D-группы речевой аналитики',
    description:
      'Участие в подготовке датасетов, оценке метрик качества и оптимизации инференса моделей распознавания речи и биометрии.',
    responsibilities: [
      'Автоматизация пайплайнов валидации аудио- и текстовых выборок на Python',
      'Замер точности и латентности моделей на контрольных стендах',
      'Визуализация метрик экспериментов для исследовательской команды',
    ],
    conditions: [
      'Доступ к вычислительному GPU-кластеру Группы ЦРТ',
      'Публикация результатов в рамках научной работы или ВКР ГУАП',
      'ДМС после прохождения испытательного срока',
    ],
  },
  vac_5: {
    accessRuleLabel: 'Доступно с 10 класса',
    accessRuleTone: 'success',
    scheduleLabel: 'Удалённо 15–20 ч/нед',
    mentorSupport: 'Ведущий инженер промышленного IoT',
    description:
      'Дистанционная стажировка по разработке эмуляторов датчиков, проверке MQTT-протоколов и визуализации промышленной телеметрии.',
    responsibilities: [
      'Написание тестовых клиентов телеметрии по протоколам MQTT и Modbus',
      'Проверка корректности пакетов данных и пороговых уведомлений',
      'Документирование схем подключения периферийных модулей',
    ],
    conditions: [
      'Доступно старшеклассникам с 10 класса при наличии базовой профпробы ГУАП',
      'Полностью дистанционный формат с еженедельными код-ревью',
      'Оплачиваемая стипендия стажёра и рекомендательное письмо',
    ],
  },
  vac_6: {
    accessRuleLabel: 'Стажировка ГУАП',
    accessRuleTone: 'info',
    scheduleLabel: 'Полная или гибкая занятость',
    mentorSupport: 'Старший фронтенд-разработчик образовательных сервисов',
    description:
      'Разработка кроссплатформенных интерфейсов на React и React Native с соблюдением дизайн-системы, высокой доступности (WCAG AA) и строгой типизации.',
    responsibilities: [
      'Реализация экранных модулей и переиспользуемых компонентов на TypeScript',
      'Написание компонентных тестов (Jest + Testing Library)',
      'Оптимизация рендеринга списков и сетевого кэширования',
    ],
    conditions: [
      'Современный стек без легаси и прозрачный грейд роста до Middle',
      'Комфортный офис в Санкт-Петербурге с гибридным посещением',
      'Компенсация питания и профильных конференций',
    ],
  },
};

export function getVacancyEnrichment(vacancy: Vacancy): VacancyEnrichment {
  const found = VACANCY_ENRICHMENT_MAP[vacancy.id];
  if (found) {
    return found;
  }

  return {
    accessRuleLabel:
      vacancy.employmentType === 'INTERNSHIP' ? 'Стажировка ГУАП' : 'Партнёрский трек ГУАП',
    accessRuleTone: 'brand',
    scheduleLabel: 'Гибкий график от 20 ч/нед',
    mentorSupport: 'Инженер-наставник компании-партнёра',
    description:
      'Практическая позиция у индустриального партнёра ГУАП с возможностью совмещения с учёбой и решением прикладных инженерных задач.',
    responsibilities: [
      'Участие в разработке и тестировании профильных модулей продукта',
      'Работа с технической документацией и командным трекером задач',
    ],
    conditions: [
      'Совмещение с учебным расписанием в Санкт-Петербурге',
      'Наставничество профильного специалиста',
    ],
  };
}

export function formatSalaryRange(fromRub?: number, toRub?: number): string {
  const fmt = (val: number) => val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (fromRub && toRub) {
    return `${fmt(fromRub)} – ${fmt(toRub)} ₽`;
  }
  if (fromRub) {
    return `от ${fmt(fromRub)} ₽`;
  }
  if (toRub) {
    return `до ${fmt(toRub)} ₽`;
  }
  return 'По итогам собеседования';
}

export function formatRubles(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
}

export function getFormatLabel(format: VacancyFormat): string {
  switch (format) {
    case 'OFFICE':
      return 'В офисе';
    case 'HYBRID':
      return 'Гибрид';
    case 'REMOTE':
      return 'Удалённо';
  }
}

export function getEmploymentTypeLabel(type: VacancyEmploymentType): string {
  switch (type) {
    case 'INTERNSHIP':
      return 'Стажировка';
    case 'PART_TIME':
      return 'Частичная занятость';
    case 'FULL_TIME':
      return 'Полная занятость';
  }
}

export interface InterestDomainOption {
  id: string;
  skillName: string;
  shortLabel: string;
  category: string;
}

export const INTEREST_DOMAINS: readonly InterestDomainOption[] = [
  {
    id: 'alg',
    skillName: 'Алгоритмы и программирование',
    shortLabel: 'Программирование',
    category: 'Инженерия ПО',
  },
  {
    id: 'sys',
    skillName: 'Системное проектирование',
    shortLabel: 'Архитектура систем',
    category: 'Системный инжиниринг',
  },
  {
    id: 'ai',
    skillName: 'Анализ данных и ИИ',
    shortLabel: 'Данные и ИИ',
    category: 'Интеллектуальные системы',
  },
  {
    id: 'sec',
    skillName: 'Информационная безопасность',
    shortLabel: 'Кибербезопасность',
    category: 'Защита информации',
  },
  {
    id: 'nav',
    skillName: 'Электроника и навигация',
    shortLabel: 'Навигация и БПЛА',
    category: 'Аэрокосмические системы',
  },
  {
    id: 'net',
    skillName: 'Телекоммуникации и сети',
    shortLabel: 'Сети и связь',
    category: 'Инфокоммуникации',
  },
  {
    id: 'ana',
    skillName: 'Аналитическое мышление',
    shortLabel: 'Аналитика',
    category: 'Гибкие навыки',
  },
  {
    id: 'team',
    skillName: 'Командная работа',
    shortLabel: 'Командные проекты',
    category: 'Гибкие навыки',
  },
];

export type InterestWeightLevel = 'low' | 'medium' | 'high';

export const WEIGHT_LEVEL_SCORE: Record<InterestWeightLevel, number> = {
  low: 35,
  medium: 68,
  high: 94,
};

export function buildSkillProfileFromWeights(
  weights: Record<string, InterestWeightLevel>,
  studentId: string = 'student_interactive',
): SkillProfile {
  const entries = INTEREST_DOMAINS.map((domain, idx) => {
    const level = weights[domain.skillName] ?? 'medium';
    const score = WEIGHT_LEVEL_SCORE[level];
    return {
      domain,
      score,
      idx,
    };
  });

  const sorted = [...entries].sort((a, b) => b.score - a.score);

  return {
    studentId,
    updatedAt: new Date().toISOString(),
    hardSkills: entries.slice(0, 6).map(({ domain, score, idx }) => ({
      id: `match_hs_${idx + 1}`,
      name: domain.skillName,
      score,
      category: domain.category,
    })),
    softSkills: entries.slice(6).map(({ domain, score, idx }) => ({
      id: `match_ss_${idx + 1}`,
      name: domain.skillName,
      score,
      levelLabel: score >= 75 ? 'Высокий' : score >= 45 ? 'Уверенный' : 'Базовый',
      description: domain.category,
    })),
    dominantTracks: sorted.slice(0, 3).map((item) => item.domain.skillName),
  };
}
