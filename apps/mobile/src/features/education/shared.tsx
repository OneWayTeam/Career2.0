import React from 'react';
import type {
  AssignmentCheckMode,
  EducationStage,
  LessonType,
  SubmissionStatus,
  TrialEnrollmentStatus,
} from '@career-nav/shared-types';
import type { BadgeTone } from '@/components/ui';

export {
  AsyncBoundary,
  ScreenSkeleton,
  SectionHeading,
  formatDateRu,
  useAsyncResource,
  useErrorToast,
  useSafeToast,
  type AsyncResource,
  type AsyncState,
} from '@/features/diagnostics/shared';

export interface MentorInfo {
  name: string;
  role: string;
  department: string;
  format: string;
}

const MENTORS_BY_COURSE: Record<string, MentorInfo> = {
  course_trial_1: {
    name: 'Дмитрий Игоревич Громов',
    role: 'Старший преподаватель, архитектор распределённых систем',
    department: 'Институт № 4 ГУАП',
    format: 'Практикум с код-ревью',
  },
  course_trial_2: {
    name: 'Алексей Викторович Нестеров',
    role: 'Ведущий инженер бортовых систем навигации',
    department: 'АО «Геоскан» × Инженерная школа ГУАП',
    format: 'Симулятор телеметрии',
  },
  course_trial_3: {
    name: 'Екатерина Сергеевна Власова',
    role: 'Аналитик центра мониторинга ИБ (SOC)',
    department: 'Институт № 5 ГУАП',
    format: 'Киберполигон ГУАП',
  },
  course_trial_4: {
    name: 'Павел Андреевич Самойлов',
    role: 'Научный сотрудник лаборатории анализа данных',
    department: 'Лаборатория ИИ ГУАП',
    format: 'Лабораторный практикум',
  },
};

const ENROLLED_COUNTS_BY_COURSE: Record<string, number> = {
  course_trial_1: 184,
  course_trial_2: 142,
  course_trial_3: 118,
  course_trial_4: 96,
  course_5_iot: 64,
};

export function getMentorForCourse(courseId: string, organizationName: string): MentorInfo {
  return (
    MENTORS_BY_COURSE[courseId] ?? {
      name: 'Ольга Андреевна Ветрова',
      role: 'Методист образовательных программ',
      department: organizationName,
      format: 'Дистанционный модуль ГУАП',
    }
  );
}

export function getEnrollmentCount(courseId: string): number {
  return ENROLLED_COUNTS_BY_COURSE[courseId] ?? 85;
}

export function getTrialStatusMeta(status: TrialEnrollmentStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'COMPLETED':
      return { label: 'Завершена', tone: 'success' };
    case 'IN_PROGRESS':
      return { label: 'В процессе', tone: 'brand' };
    case 'LOCKED':
      return { label: 'Недоступна', tone: 'neutral' };
    case 'NOT_STARTED':
    default:
      return { label: 'Доступна', tone: 'info' };
  }
}

export function getEducationStageLabel(stage: EducationStage): string {
  switch (stage) {
    case 'SCHOOL':
      return '8–11 класс';
    case 'SPO':
      return 'Колледж СПО';
    case 'VO':
      return 'Программа ГУАП';
    default:
      return '8–11 класс';
  }
}

export function getLessonTypeLabel(type: LessonType): string {
  switch (type) {
    case 'THEORY':
      return 'Теория';
    case 'VIDEO':
      return 'Видеоразбор';
    case 'CHECKLIST':
      return 'Чек-лист';
    case 'ASSIGNMENT':
      return 'Практика';
    default:
      return 'Материал';
  }
}

export function getCheckModeLabel(mode: AssignmentCheckMode): string {
  switch (mode) {
    case 'MANUAL_REVIEW':
      return 'Проверка преподавателем';
    case 'AI_RUBRIC':
      return 'Проверка по рубрике';
    case 'AUTO_TEST':
      return 'Автотест';
    default:
      return 'Проверка';
  }
}

export function getSubmissionStatusMeta(status: SubmissionStatus): {
  label: string;
  tone: BadgeTone;
  isReviewed: boolean;
} {
  switch (status) {
    case 'ACCEPTED':
      return { label: 'Принято', tone: 'success', isReviewed: true };
    case 'AI_SCORED':
      return { label: 'Проверено по рубрике', tone: 'brand', isReviewed: true };
    case 'REVISION_REQUIRED':
      return { label: 'На доработке', tone: 'revision', isReviewed: true };
    case 'APPEALED':
      return { label: 'На апелляции', tone: 'warning', isReviewed: false };
    case 'SUBMITTED':
    case 'MANUAL_PENDING':
    case 'AI_PENDING':
      return { label: 'Отправлено на проверку', tone: 'info', isReviewed: false };
    case 'DRAFT':
    default:
      return { label: 'Черновик', tone: 'neutral', isReviewed: false };
  }
}

export function stripMarkdownHeading(markdown: string): {
  heading: string | null;
  paragraphs: string[];
} {
  const lines = markdown
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  let heading: string | null = null;
  const paragraphs: string[] = [];

  for (const line of lines) {
    if (line.startsWith('#') && heading === null) {
      heading = line.replace(/^#+\s*/, '');
    } else {
      paragraphs.push(line.replace(/^#+\s*/, ''));
    }
  }

  return { heading, paragraphs };
}

export function KeyTakeawaysList({
  items,
}: {
  items: readonly string[];
}): React.ReactElement | null {
  if (items.length === 0) {
    return null;
  }
  return <>{items}</>;
}
