import { ApiError } from '@career-nav/api-contracts';
import type { OrgSubRole, UserRole } from '@career-nav/shared-types';
import { Building2, GraduationCap, type LucideIcon, ShieldCheck, Users } from 'lucide-react';
import { subRoleNames } from '@/router/roles';

export type SignInRole = Exclude<UserRole, 'GUEST'>;

export interface DemoRoleCard {
  key: 'student' | 'parent' | 'organization' | 'admin';
  role: SignInRole;
  defaultSubRole?: OrgSubRole;
  label: string;
  subtitle: string;
  email: string;
  tone: 'cobalt' | 'emerald' | 'indigo' | 'raspberry';
  Icon: LucideIcon;
}

export const DEMO_PASSWORD = 'DemoPass123!';
export const DEMO_TOTP_CODE = '123456';

export const DEMO_ROLE_CARDS: readonly DemoRoleCard[] = [
  {
    key: 'student',
    role: 'STUDENT',
    label: 'Ученик',
    subtitle: 'Колледж СПО, профпробы и аттестат',
    email: 'student@guap-demo.ru',
    tone: 'cobalt',
    Icon: GraduationCap,
  },
  {
    key: 'parent',
    role: 'PARENT',
    label: 'Родитель',
    subtitle: 'Прогресс, шансы и согласия ребёнка',
    email: 'parent@guap-demo.ru',
    tone: 'emerald',
    Icon: Users,
  },
  {
    key: 'organization',
    role: 'ORGANIZATION',
    defaultSubRole: 'ORG_ADMIN',
    label: 'Организация',
    subtitle: '5 подролей, курсы и приём СПО',
    email: 'org.admin@guap-demo.ru',
    tone: 'indigo',
    Icon: Building2,
  },
  {
    key: 'admin',
    role: 'PLATFORM_ADMIN',
    label: 'Администратор',
    subtitle: '2FA, верификация, реестры и аудит',
    email: 'admin@guap-demo.ru',
    tone: 'raspberry',
    Icon: ShieldCheck,
  },
];

export const ORG_SUB_ROLES = (Object.keys(subRoleNames) as OrgSubRole[]).map((value) => ({
  value,
  label: subRoleNames[value],
}));

export const ORG_SUB_ROLE_DESCRIPTIONS: Record<OrgSubRole, string> = {
  ORG_ADMIN: 'Управление профилем колледжа, сотрудниками и приглашениями',
  METHODIST: 'Проектирование профпроб, уроков, заданий и рубрик оценивания',
  TEACHER_REVIEWER: 'Экспертная проверка работ учеников и обратная связь',
  CURATOR: 'Сопровождение профильных классов, учебных групп и прогресса',
  ADMISSIONS_CAREER: 'Приёмная кампания СПО, проходные баллы и статистика',
};

export function formatAuthError(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Не удалось выполнить запрос';
  if (error.code === 'MFA_REQUIRED') return 'Введите 6-значный код 2FA для входа оператора';
  if (error.code === 'CONFLICT') return 'Эта почта или организация уже зарегистрирована';
  if (error.code === 'RATE_LIMITED') return 'Слишком много попыток. Попробуйте позже';
  if (error.statusCode === 401 || error.statusCode === 403) return 'Проверьте данные для входа';
  if (error.statusCode === 400 && /reset token/i.test(error.message)) {
    return 'Ссылка для сброса пароля недействительна или устарела';
  }
  if (error.statusCode === 400) {
    return 'Проверьте данные формы, включая код связи, если он указан';
  }
  if (error.statusCode === 0 || error.statusCode === 408) return error.message;
  return 'Сервис временно недоступен. Попробуйте позже';
}
