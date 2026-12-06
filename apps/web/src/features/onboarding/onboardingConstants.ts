import { onboardingSchema } from '@career-nav/shared-validation';
import { Calculator, type LucideIcon, Route, Target } from 'lucide-react';
import {
  mapBackendStageToShared,
  mapGradeToBackendStage,
  parseCertificateGpa,
} from '@/services/studentRepository';

export const ONBOARDING_GRADE_OPTIONS = [
  { value: '8 класс', label: '8 класс' },
  { value: '9 класс', label: '9 класс' },
  { value: '10 класс', label: '10 класс' },
  { value: '11 класс', label: '11 класс' },
] as const;

export const PROFILE_SETUP_GRADE_OPTIONS = [
  { value: '8 класс', label: '8 класс (подготовка к поступлению)' },
  { value: '9 класс', label: '9 класс (поступление в Колледж ГУАП)' },
  { value: '10 класс', label: '10 класс' },
  { value: '11 класс', label: '11 класс (поступление в Колледж ГУАП)' },
  { value: '1 курс СПО', label: '1 курс Колледжа ГУАП (СПО)' },
  { value: '2 курс СПО', label: '2 курс Колледжа ГУАП (СПО)' },
] as const;

export const INTEREST_OPTIONS = [
  {
    value: 'Программная инженерия',
    label: 'Программная инженерия',
    meta: 'Алгоритмы, веб и прикладная разработка',
  },
  {
    value: 'Искусственный интеллект',
    label: 'Искусственный интеллект',
    meta: 'Анализ данных и интеллектуальные сервисы',
  },
  {
    value: 'Кибербезопасность',
    label: 'Кибербезопасность',
    meta: 'Защита сетей и информационных систем',
  },
  {
    value: 'Беспилотные авиационные системы',
    label: 'Беспилотные системы',
    meta: 'Дроны, навигация и автономные аппараты',
  },
  {
    value: 'Аэрокосмическое приборостроение',
    label: 'Приборостроение',
    meta: 'Датчики, авионика и встроенная электроника',
  },
  {
    value: 'Сетевые технологии',
    label: 'Сетевые технологии',
    meta: 'Инфраструктура, серверы и администрирование',
  },
  {
    value: 'Робототехника и мехатроника',
    label: 'Робототехника',
    meta: 'Приводы, контроллеры и автоматизация',
  },
  {
    value: 'Интернет вещей и телеметрия',
    label: 'Интернет вещей',
    meta: 'Телеметрия и подключённые устройства',
  },
] as const;

export interface OnboardingStepMeta {
  title: string;
  subtitle: string;
  badge: string;
  Icon: LucideIcon;
}

export const ONBOARDING_STEPS: readonly OnboardingStepMeta[] = [
  {
    title: 'Карьерный маршрут',
    subtitle: 'Укажите дату рождения, город и регион для персонального маршрута в Колледж СПО ГУАП',
    badge: 'Шаг 1 · Базовые данные',
    Icon: Route,
  },
  {
    title: 'Класс и аттестат',
    subtitle: 'Поступление в колледж СПО проходит по конкурсу среднего балла аттестата',
    badge: 'Шаг 2 · Аттестат',
    Icon: Calculator,
  },
  {
    title: 'Направления интересов',
    subtitle:
      'Выберите области, которые вам ближе — от них зависит подборка специальностей и профпроб',
    badge: 'Шаг 3 · Направления',
    Icon: Target,
  },
];

export interface OnboardingFormFields {
  birthDate: string;
  city: string;
  region: string;
  gradeOrCourse: string;
  gpaText: string;
  interests: string[];
}

export function validateCertificateGpaField(gpaText: string): string | null {
  const parsed = parseCertificateGpa(gpaText);
  if (parsed === null) {
    return 'Введите число от 3.00 до 5.00 (допускаются точка и запятая)';
  }
  if (parsed < 3.0) {
    return 'Минимальный средний балл аттестата — 3.00';
  }
  if (parsed > 5.0) {
    return 'Максимальный средний балл аттестата — 5.00';
  }
  return null;
}

export function validateFullOnboarding(values: OnboardingFormFields) {
  const gpaError = validateCertificateGpaField(values.gpaText);
  const gpa = parseCertificateGpa(values.gpaText);
  const stage = mapGradeToBackendStage(values.gradeOrCourse);
  const result = onboardingSchema.safeParse({
    birthDate: values.birthDate,
    educationStage: mapBackendStageToShared(stage),
    gradeOrCourse: values.gradeOrCourse,
    city: values.city,
    region: values.region,
    gpaOrExamScore: gpa ?? 0,
    interests: values.interests,
  });

  const fieldErrors: Partial<Record<keyof OnboardingFormFields, string>> = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (key === 'gpaOrExamScore') {
        fieldErrors.gpaText ??= gpaError ?? issue.message;
      } else if (
        key === 'birthDate' ||
        key === 'city' ||
        key === 'region' ||
        key === 'gradeOrCourse' ||
        key === 'interests'
      ) {
        fieldErrors[key] ??= issue.message;
      }
    }
  }
  if (gpaError) {
    fieldErrors.gpaText = gpaError;
  }

  const valid = Object.keys(fieldErrors).length === 0 && gpa !== null;
  return {
    valid,
    fieldErrors,
    payload: valid
      ? {
          birthDate: values.birthDate,
          educationStage: stage,
          gradeOrCourse: values.gradeOrCourse.trim(),
          city: values.city.trim(),
          region: values.region.trim(),
          gpaOrExamScore: gpa,
          interests: values.interests,
        }
      : null,
  };
}
