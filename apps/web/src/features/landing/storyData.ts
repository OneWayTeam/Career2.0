import editorialAerospaceLab from '../../../assets/landing/editorial-aerospace-lab.jpg';
import editorialCampusHall from '../../../assets/landing/editorial-campus-hall.jpg';
import editorialStudents from '../../../assets/landing/editorial-students.jpg';
import storyGuapAdmission from '../../../assets/story/story-guap-admission.jpg';
import storyOpeningCampus from '../../../assets/story/story-opening-campus.jpg';
import storyRoboticsPractice from '../../../assets/story/story-robotics-practice.jpg';
import storyStudentFocus from '../../../assets/story/story-student-focus.jpg';
import heroCampus from '../../../../mobile/assets/images/hero-campus.jpg';
import heroCollege from '../../../../mobile/assets/images/hero-college.jpg';
import heroDiagnostics from '../../../../mobile/assets/images/hero-diagnostics.jpg';
import heroTrials from '../../../../mobile/assets/images/hero-trials.jpg';

export const STORY_ASSETS = {
  openingCampus: storyOpeningCampus,
  studentFocus: storyStudentFocus,
  roboticsPractice: storyRoboticsPractice,
  guapAdmission: storyGuapAdmission,
  aerospaceLab: editorialAerospaceLab,
  campusHall: editorialCampusHall,
  editorialStudents,
  heroCampus,
  heroCollege,
  heroDiagnostics,
  heroTrials,
} as const;

export const PROBLEM_DILEMMAS = [
  {
    title: 'Не знаешь, какую профессию выбрать',
    detail: 'Названий специальностей десятки, а чем на самом деле занимаются специалисты — неясно.',
  },
  {
    title: 'Не понимаешь, какие направления тебе подходят',
    detail: 'Сложно оценить без практики, где больше программирования, инженерии или анализа.',
  },
  {
    title: 'Не ясно, куда поступать после 9 или 11 класса',
    detail: 'Разрозненные списки программ СПО и меняющиеся проходные баллы запутывают ещё до лета.',
  },
  {
    title: 'Нет уверенности в своих шансах на зачисление',
    detail: 'Непонятно, достаточно ли текущего среднего балла аттестата для бюджета и договора.',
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
  'Реалистичный ориентир по среднему баллу аттестата 3.00–5.00 и план подготовки',
] as const;

export interface StoryCheckpoint {
  index: number;
  code: string;
  key: string;
  title: string;
  narrative: string;
  emphasis: string;
  align: 'center' | 'left' | 'right';
  kind:
    | 'origin'
    | 'photo-arch'
    | 'axes'
    | 'photo-diagonal'
    | 'programs'
    | 'statement'
    | 'gpa'
    | 'photo-window'
    | 'readiness'
    | 'culmination';
  image?: string;
  imageAlt?: string;
}

export const STORY_CHECKPOINTS: readonly StoryCheckpoint[] = [
  {
    index: 0,
    code: '01',
    key: 'intro',
    title: 'Знакомство с карьерным навигатором',
    narrative:
      'Школьник 8–11 класса открывает единое пространство без разрозненных таблиц и рекламного шума.',
    emphasis: 'Первый шаг от сомнений к ясному плану',
    align: 'right',
    kind: 'origin',
  },
  {
    index: 1,
    code: '02',
    key: 'diagnostic',
    title: 'Прохождение профориентационной диагностики',
    narrative:
      'Вопросы подстраиваются под ответы в реальном времени — без шаблонных анкет на сотню пунктов.',
    emphasis: 'Живой диалог вместо формального теста',
    align: 'left',
    kind: 'photo-arch',
    image: storyStudentFocus,
    imageAlt: 'Ученик изучает инженерные схемы за столом в современной библиотеке',
  },
  {
    index: 2,
    code: '03',
    key: 'interests',
    title: 'Определение интересов и сильных сторон',
    narrative:
      'Алгоритм выделяет реальные склонности к коду, конструированию, электронике или системной аналитике.',
    emphasis: 'Точный профиль с опорой на сильные стороны',
    align: 'right',
    kind: 'axes',
  },
  {
    index: 3,
    code: '04',
    key: 'trials',
    title: 'Участие в онлайн-профессиональных пробах',
    narrative:
      'Практические задания от методистов Колледжа ГУАП позволяют испытать будущую специальность руками.',
    emphasis: 'Онлайн-модули и оценка преподавателя',
    align: 'left',
    kind: 'photo-diagonal',
    image: heroTrials,
    imageAlt: 'Рабочий стенд лабораторной профпробы по электронике и робототехнике',
  },
  {
    index: 4,
    code: '05',
    key: 'specialties',
    title: 'Знакомство со специальностями колледжа ГУАП',
    narrative:
      'Открываются реальные программы СПО после 9-го и 11-го классов со сроками обучения и проходными баллами.',
    emphasis: 'Актуальные направления Колледжа ГУАП',
    align: 'right',
    kind: 'programs',
    image: heroCollege,
    imageAlt: 'Современный учебный корпус Колледжа СПО ГУАП в вечернем освещении',
  },
  {
    index: 5,
    code: '06',
    key: 'direction',
    title: 'Определение подходящего направления',
    narrative:
      'После практики список сужается до двух-трёх осознанных специальностей, где совпадают интерес и результат.',
    emphasis: 'Уверенный фокус вместо спешки летом',
    align: 'left',
    kind: 'statement',
  },
  {
    index: 6,
    code: '07',
    key: 'chances',
    title: 'Оценка шансов поступления',
    narrative:
      'Расчёт по среднему баллу аттестата (3.00–5.00) показывает реальную картину на бюджет и договорные места.',
    emphasis: 'Честный прогноз на основе вашего аттестата',
    align: 'right',
    kind: 'gpa',
  },
  {
    index: 7,
    code: '08',
    key: 'roadmap',
    title: 'Формирование персонального образовательного маршрута',
    narrative:
      'Учёба в школе, профпробы и целевой средний балл складываются в последовательную дорожную карту.',
    emphasis: 'Единый маршрут до самого зачисления',
    align: 'left',
    kind: 'photo-window',
    image: editorialStudents,
    imageAlt: 'Командная работа студентов над инженерным прототипом дрона в студии',
  },
  {
    index: 8,
    code: '09',
    key: 'preparation',
    title: 'Подготовка к поступлению',
    narrative:
      'Удобный ритм подготовки виден и ученику, и родителю по безопасному коду доступа — без авралов перед приёмной комиссией.',
    emphasis: 'Собранное портфолио и целевой балл аттестата',
    align: 'right',
    kind: 'readiness',
  },
  {
    index: 9,
    code: '10',
    key: 'admission',
    title: 'Поступление в колледж ГУАП',
    narrative:
      'Линия маршрута приводит к заветной цели — уверенному зачислению на выбранную специальность СПО ГУАП.',
    emphasis: 'Кульминация пути: начало инженерной и ИТ-карьеры',
    align: 'center',
    kind: 'culmination',
    image: storyGuapAdmission,
    imageAlt: 'Залитый утренним солнцем атриум университета, куда приходят будущие студенты',
  },
];
