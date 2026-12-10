import type { ObstacleKind } from './illustrations/ObstacleArt';
import type { StageArtKind } from './illustrations/StageArt';

export interface ProblemObstacle {
  key: ObstacleKind;
  title: string;
  detail: string;
  side: 'left' | 'right';
}

export const PROBLEM_DILEMMAS: readonly ProblemObstacle[] = [
  {
    key: 'destination',
    title: 'Не знаешь, куда поступать',
    detail:
      'Десятки кодов СПО, корпусов и условий приёма после 9 и 11 класса сливаются в один непонятный список.',
    side: 'left',
  },
  {
    key: 'profession',
    title: 'Не можешь выбрать профессию',
    detail:
      'Громкие названия специальностей мало говорят о том, чем специалисты действительно занимаются каждый день.',
    side: 'right',
  },
  {
    key: 'preparation',
    title: 'Не понимаешь, как подготовиться',
    detail:
      'Без понятного плана и практики сложно решить, какие предметы и навыки усиливать в первую очередь.',
    side: 'left',
  },
  {
    key: 'mistake',
    title: 'Боишься ошибиться',
    detail:
      'Тревожно потратить годы на направление, которое разочарует уже на первом семестре или окажется вне конкурса.',
    side: 'right',
  },
  {
    key: 'start',
    title: 'Не знаешь, с чего начать',
    detail:
      'Советы противоречат друг другу, поэтому решение постоянно откладывается до последнего месяца лета.',
    side: 'left',
  },
] as const;

export const INTEREST_WEIGHTS = [
  { label: 'Программная инженерия и ИИ', value: 92 },
  { label: 'Беспилотные авиационные системы', value: 86 },
  { label: 'Информационная безопасность', value: 78 },
] as const;

export const SPO_PROGRAMS = [
  { code: '09.02.07', title: 'Информационные системы и программирование', gpa: '4.68' },
  { code: '25.02.08', title: 'Эксплуатация беспилотных авиационных систем', gpa: '4.45' },
  { code: '10.02.05', title: 'Обеспечение информационной безопасности', gpa: '4.52' },
  { code: '15.02.16', title: 'Технология машиностроения', gpa: '4.18' },
] as const;

export const OUTCOME_HIGHLIGHTS = [
  'Осознанные интересы, проверенные не теорией, а живой задачей',
  'Короткий список из 2–3 подходящих специальностей Колледжа ГУАП',
  'Реалистичный ориентир по среднему баллу аттестата и план подготовки',
] as const;

export interface StoryCheckpoint {
  index: number;
  stepNumber: string;
  key: string;
  title: string;
  narrative: string;
  emphasis: string;
  /** Subtle, flowing horizontal lane near the center axis (46–54%) to avoid harsh jumps. */
  trackX: number;
  side: 'left' | 'right' | 'center';
  panelStyle: 'minimal' | 'framed' | 'wide' | 'quote';
  kind: 'origin' | 'art' | 'axes' | 'statement' | 'gpa' | 'readiness' | 'culmination';
  art?: StageArtKind;
}

export const STORY_CHECKPOINTS: readonly StoryCheckpoint[] = [
  {
    index: 0,
    stepNumber: '01',
    key: 'intro',
    title: 'Знакомство с карьерным навигатором',
    narrative:
      'Школьник 8–11 класса открывает единое пространство без разрозненных таблиц и рекламного шума.',
    emphasis: 'Первый шаг от сомнений к ясному плану',
    trackX: 47,
    side: 'right',
    panelStyle: 'minimal',
    kind: 'origin',
  },
  {
    index: 1,
    stepNumber: '02',
    key: 'diagnostic',
    title: 'Прохождение профориентационной диагностики',
    narrative:
      'Вопросы подстраиваются под ответы в реальном времени — без шаблонных анкет на сотню пунктов.',
    emphasis: 'Живой диалог вместо формального теста',
    trackX: 53,
    side: 'left',
    panelStyle: 'wide',
    kind: 'art',
    art: 'diagnostic',
  },
  {
    index: 2,
    stepNumber: '03',
    key: 'interests',
    title: 'Определение интересов и сильных сторон',
    narrative:
      'Алгоритм выделяет реальные склонности к коду, конструированию, электронике или системной аналитике.',
    emphasis: 'Точный профиль с опорой на сильные стороны',
    trackX: 46,
    side: 'right',
    panelStyle: 'framed',
    kind: 'axes',
  },
  {
    index: 3,
    stepNumber: '04',
    key: 'trials',
    title: 'Участие в онлайн-профессиональных пробах',
    narrative:
      'Практические задания от методистов Колледжа ГУАП позволяют испытать будущую специальность руками.',
    emphasis: 'Онлайн-модули и оценка преподавателя',
    trackX: 54,
    side: 'left',
    panelStyle: 'wide',
    kind: 'art',
    art: 'trials',
  },
  {
    index: 4,
    stepNumber: '05',
    key: 'specialties',
    title: 'Знакомство со специальностями колледжа ГУАП',
    narrative:
      'Открываются реальные программы СПО после 9-го и 11-го классов со сроками обучения и проходными баллами.',
    emphasis: 'Актуальные направления Колледжа ГУАП',
    trackX: 46,
    side: 'right',
    panelStyle: 'wide',
    kind: 'art',
    art: 'specialties',
  },
  {
    index: 5,
    stepNumber: '06',
    key: 'direction',
    title: 'Определение подходящего направления',
    narrative:
      'После практики список сужается до двух-трёх осознанных специальностей, где совпадают интерес и результат.',
    emphasis: 'Уверенный фокус вместо спешки летом',
    trackX: 54,
    side: 'left',
    panelStyle: 'quote',
    kind: 'statement',
  },
  {
    index: 6,
    stepNumber: '07',
    key: 'chances',
    title: 'Оценка шансов поступления',
    narrative:
      'Расчёт по среднему баллу аттестата показывает реальную картину на бюджет и договорные места.',
    emphasis: 'Честный прогноз на основе вашего аттестата',
    trackX: 47,
    side: 'right',
    panelStyle: 'framed',
    kind: 'gpa',
  },
  {
    index: 7,
    stepNumber: '08',
    key: 'roadmap',
    title: 'Формирование персонального образовательного маршрута',
    narrative:
      'Учёба в школе, профпробы и целевой средний балл складываются в последовательную дорожную карту.',
    emphasis: 'Единый маршрут до самого зачисления',
    trackX: 53,
    side: 'left',
    panelStyle: 'wide',
    kind: 'art',
    art: 'roadmap',
  },
  {
    index: 8,
    stepNumber: '09',
    key: 'preparation',
    title: 'Подготовка к поступлению',
    narrative:
      'Удобный ритм подготовки виден и ученику, и родителю по безопасному коду доступа — без авралов перед приёмной комиссией.',
    emphasis: 'Собранное портфолио и целевой балл аттестата',
    trackX: 48,
    side: 'right',
    panelStyle: 'minimal',
    kind: 'readiness',
  },
  {
    index: 9,
    stepNumber: '10',
    key: 'admission',
    title: 'Поступление в колледж ГУАП',
    narrative:
      'Линия маршрута приводит к заветной цели — уверенному зачислению на выбранную специальность СПО ГУАП.',
    emphasis: 'Кульминация пути: начало инженерной и ИТ-карьеры',
    trackX: 50,
    side: 'center',
    panelStyle: 'framed',
    kind: 'culmination',
  },
] as const;

export const ALTITUDE_WAYPOINTS = [
  { id: 'opening', label: 'Старт', km: 0 },
  { id: 'problem', label: 'Барьеры', km: 45 },
  { id: 'route-story', label: 'Маршрут', km: 140 },
  { id: 'product-cta', label: 'Станция', km: 400 },
] as const;
