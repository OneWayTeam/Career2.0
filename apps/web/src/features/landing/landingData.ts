import heroCampus from '../../../../mobile/assets/images/hero-campus.jpg';
import heroCollege from '../../../../mobile/assets/images/hero-college.jpg';
import heroDiagnostics from '../../../../mobile/assets/images/hero-diagnostics.jpg';
import heroTrials from '../../../../mobile/assets/images/hero-trials.jpg';
import editorialAerospaceLab from '../../../assets/landing/editorial-aerospace-lab.jpg';
import editorialCampusHall from '../../../assets/landing/editorial-campus-hall.jpg';
import editorialStudents from '../../../assets/landing/editorial-students.jpg';

export const LANDING_ASSETS = {
  campus: heroCampus,
  college: heroCollege,
  diagnostics: heroDiagnostics,
  trials: heroTrials,
  editorialStudents,
  editorialAerospaceLab,
  editorialCampusHall,
} as const;

export interface LandingNavLink {
  href: string;
  id: string;
  label: string;
}

export const LANDING_NAV_LINKS: readonly LandingNavLink[] = [
  { href: '#overview', id: 'overview', label: 'Обзор' },
  { href: '#idea', id: 'idea', label: 'Идея' },
  { href: '#college', id: 'college', label: 'Колледж ГУАП' },
  { href: '#journey', id: 'journey', label: 'Как работает' },
  { href: '#outcome', id: 'outcome', label: 'Результат' },
];

export interface DiagnosticAxis {
  label: string;
  percent: number;
  tag: string;
}

export const DIAGNOSTIC_AXES: readonly DiagnosticAxis[] = [
  { label: 'Программная инженерия и ИИ', percent: 92, tag: 'Высокий фокус' },
  { label: 'Беспилотные и бортовые системы', percent: 86, tag: 'Приоритет' },
  { label: 'Кибербезопасность и сети', percent: 74, tag: 'Потенциал' },
];

export interface CollegeProgramRow {
  code: string;
  title: string;
  duration: string;
  budgetGpa: string;
  seats: string;
}

export const COLLEGE_PROGRAMS: readonly CollegeProgramRow[] = [
  {
    code: '09.02.07',
    title: 'Информационные системы и программирование',
    duration: '3 г. 10 мес.',
    budgetGpa: '4.68',
    seats: '50 бюджет · 25 договор',
  },
  {
    code: '25.02.08',
    title: 'Эксплуатация беспилотных авиационных систем',
    duration: '3 г. 10 мес.',
    budgetGpa: '4.45',
    seats: '25 бюджет · 20 договор',
  },
  {
    code: '10.02.05',
    title: 'Обеспечение информационной безопасности',
    duration: '3 г. 10 мес.',
    budgetGpa: '4.52',
    seats: '25 бюджет · 15 договор',
  },
  {
    code: '15.02.16',
    title: 'Технология машиностроения и робототехники',
    duration: '3 г. 10 мес.',
    budgetGpa: '4.18',
    seats: '30 бюджет · 15 договор',
  },
];

export interface JourneyStage {
  step: string;
  key: string;
  title: string;
  summary: string;
  metricLabel: string;
  metricValue: string;
  outcome: string;
  tags: readonly string[];
}

export const JOURNEY_STAGES: readonly JourneyStage[] = [
  {
    step: '01',
    key: 'diagnostics',
    title: 'Диагностика',
    summary:
      'Адаптивный профиль определяет склонности к инженерии, программированию, аналитике и работе с оборудованием без сухих шаблонов.',
    metricLabel: 'Продолжительность',
    metricValue: '8–12 мин',
    outcome: 'Карта интересов и 3 приоритетных кластера ГУАП',
    tags: ['Адаптивные вопросы', 'Интересы и сильные стороны'],
  },
  {
    step: '02',
    key: 'trials',
    title: 'Профессиональные пробы',
    summary:
      'Практические кейсы от методистов Колледжа ГУАП: разбор реальных задач в онлайн-формате и на очных площадках университета.',
    metricLabel: 'Формат практики',
    metricValue: 'Онлайн + Лаборатории',
    outcome: 'Обратная связь преподавателя и цифровой сертификат',
    tags: ['Критерии оценки', 'Оценка эксперта'],
  },
  {
    step: '03',
    key: 'specialties',
    title: 'Выбор направления',
    summary:
      'Сопоставление результатов проб с программами СПО ГУАП: учебные планы, сроки обучения после 9-го и 11-го классов, карьера выпускников.',
    metricLabel: 'Справочник СПО',
    metricValue: 'Коды ФГОС и профили',
    outcome: 'Короткий список из 2–3 осознанных специальностей',
    tags: ['После 9 класса', 'После 11 класса'],
  },
  {
    step: '04',
    key: 'chances',
    title: 'Оценка шансов',
    summary:
      'Калькулятор среднего балла аттестата (3.00–5.00) сопоставляет ваш текущий балл с динамикой бюджетных и договорных мест.',
    metricLabel: 'Основа конкурса',
    metricValue: 'Аттестат 3.00–5.00',
    outcome: 'Прозрачный ориентир проходного балла без догадок',
    tags: ['Бюджетные места', 'Договорная форма'],
  },
  {
    step: '05',
    key: 'roadmap',
    title: 'Образовательный маршрут',
    summary:
      'Единая дорожная карта до зачисления: контрольные шаги по аттестату, профпробам, документам и взаимодействию с родителями.',
    metricLabel: 'Персональный план',
    metricValue: 'От 8 класса до СПО',
    outcome: 'Управляемый график подготовки и уверенное поступление',
    tags: ['Единый маршрут', 'Синхронизация с родителем'],
  },
];

export type OutcomePerspective = 'STUDENT' | 'PARENT' | 'ORGANIZATION';

export interface OutcomePerspectiveData {
  id: OutcomePerspective;
  label: string;
  headerTitle: string;
  headerMeta: string;
  kpiLabel: string;
  kpiValue: string;
  pillars: ReadonlyArray<{
    title: string;
    detail: string;
    status: string;
  }>;
  highlights: readonly { label: string; value: string }[];
}

export const OUTCOME_PERSPECTIVES: readonly OutcomePerspectiveData[] = [
  {
    id: 'STUDENT',
    label: 'Ученик',
    headerTitle: 'Личная траектория абитуриента',
    headerMeta: '9 класс · Санкт-Петербург · аттестат 4.65',
    kpiLabel: 'Готовность к поступлению',
    kpiValue: '94%',
    pillars: [
      {
        title: 'Понимание своих интересов',
        detail: 'Адаптивная диагностика выделила разработку ПО и беспилотные системы',
        status: 'Профиль сформирован',
      },
      {
        title: 'Подходящие направления ГУАП',
        detail: '09.02.07 Программирование · 25.02.08 Эксплуатация БАС',
        status: '2 точных совпадения',
      },
      {
        title: 'Результаты профессиональных проб',
        detail: 'Выполнен модуль «Телеметрия и полётный контроллер»',
        status: '94 / 100 баллов',
      },
      {
        title: 'Ориентир по аттестату и маршрут',
        detail: 'Средний балл 4.65 покрывает ориентир по приоритетным программам СПО',
        status: 'План активен',
      },
    ],
    highlights: [
      { label: 'Средний балл аттестата', value: '4.65 / 5.00' },
      { label: 'Завершено профпроб', value: '3 модуля' },
      { label: 'Открытый код для родителя', value: 'GUAP26' },
    ],
  },
  {
    id: 'PARENT',
    label: 'Родитель',
    headerTitle: 'Спокойный контроль прогресса ребёнка',
    headerMeta: 'Связь по коду доступа · прозрачные отчёты',
    kpiLabel: 'Вовлечённость в план',
    kpiValue: '100%',
    pillars: [
      {
        title: 'Динамика диагностики и интересов',
        detail: 'Понятные выводы без сложных терминов и закрытых таблиц',
        status: 'Обновляется сразу',
      },
      {
        title: 'Посещение и итоги профпроб',
        detail: 'Оценки преподавателей и комментарии по практическим работам',
        status: 'Проверено экспертом',
      },
      {
        title: 'Реалистичные шансы на СПО ГУАП',
        detail: 'Прогноз по среднему баллу аттестата на бюджет и платное обучение',
        status: 'Аттестат 3.00–5.00',
      },
      {
        title: 'Уведомления и согласия',
        detail: 'Подписание и отзыв согласий на участие в мероприятиях в один клик',
        status: 'Цифровой реестр',
      },
    ],
    highlights: [
      { label: 'Привязанных профилей', value: '1 ученик' },
      { label: 'Активных согласий', value: '2 документа' },
      { label: 'Сводный отчёт СПО', value: 'Готов к печати' },
    ],
  },
  {
    id: 'ORGANIZATION',
    label: 'Организация',
    headerTitle: 'Единое пространство Колледжа ГУАП',
    headerMeta: '5 ролей RBAC · профпробы и приёмная кампания',
    kpiLabel: 'Конверсия в абитуриенты',
    kpiValue: '+38%',
    pillars: [
      {
        title: 'Конструктор профпроб и уроков',
        detail: 'Методисты собирают онлайн и очные модули с медиа и рубриками',
        status: 'Методический блок',
      },
      {
        title: 'Проверка работ преподавателями',
        detail: 'Прозрачная очередь решений и комментарии по критериям',
        status: 'Рецензирование',
      },
      {
        title: 'Кураторство школьных классов',
        detail: 'Отслеживание прогресса профильных групп и партнёрских школ',
        status: 'Классы-партнёры',
      },
      {
        title: 'Приёмная комиссия СПО',
        detail: 'Управление проходными баллами аттестата и контрольными цифрами',
        status: 'Аналитика приёма',
      },
    ],
    highlights: [
      { label: 'Ролевая матрица', value: '5 подролей' },
      { label: 'Программ СПО в витрине', value: '12 профилей' },
      { label: 'Обработка заявок', value: 'В реальном времени' },
    ],
  },
];
