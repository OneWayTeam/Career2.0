import type { OrgSubRole } from '@career-nav/shared-types';
import {
  organizationRegisterSchema,
  parentRegisterSchema,
  studentRegisterSchema,
} from '@career-nav/shared-validation';
import {
  ArrowLeft,
  Building2,
  GraduationCap,
  type LucideIcon,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { isDemoMode, roleNames, useAuthStore } from '@/store/authStore';
import { BrandLogo, Button, Card, Input, PasswordInput, useToast } from '@/ui';
import { formatAuthError, ORG_SUB_ROLE_DESCRIPTIONS, ORG_SUB_ROLES } from './demoAccounts';
import './auth.css';

type PublicRole = 'STUDENT' | 'PARENT' | 'ORGANIZATION';

interface RoleOption {
  role: PublicRole;
  title: string;
  description: string;
  Icon: LucideIcon;
}

const ROLE_OPTIONS: readonly RoleOption[] = [
  {
    role: 'STUDENT',
    title: 'Ученик или абитуриент',
    description:
      'Проходите диагностику, пробуйте профессии на практике и считайте шансы поступления в ГУАП',
    Icon: GraduationCap,
  },
  {
    role: 'PARENT',
    title: 'Родитель',
    description:
      'Следите за прогрессом ребёнка и подписывайте согласия по коду доступа из его профиля',
    Icon: Users,
  },
  {
    role: 'ORGANIZATION',
    title: 'Организация или партнёр',
    description:
      'Публикуйте профпробы и курсы, проверяйте работы учеников и ведите приёмную кампанию СПО',
    Icon: Building2,
  },
];

const ROLE_TITLES: Record<PublicRole, string> = {
  STUDENT: 'Регистрация ученика',
  PARENT: 'Регистрация родителя',
  ORGANIZATION: 'Регистрация организации',
};

const ROLE_SUBTITLES: Record<PublicRole, string> = {
  STUDENT: 'Данные нужны для персонального маршрута',
  PARENT: 'Свяжите аккаунт с профилем ребёнка по коду доступа',
  ORGANIZATION: 'Заявку проверит оператор платформы',
};

interface RegistrationFields {
  fullName: string;
  contactFullName: string;
  shortName: string;
  inn: string;
  city: string;
  email: string;
  password: string;
  confirmPassword: string;
  childAccessCode: string;
  subRole: OrgSubRole;
  privacyAccepted: boolean;
}

function parseInitialRole(raw: string | null): PublicRole | null {
  if (raw === 'STUDENT' || raw === 'PARENT' || raw === 'ORGANIZATION') return raw;
  return null;
}

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const initialRole = parseInitialRole(searchParams.get('role'));
  const [selectedRole, setSelectedRole] = useState<PublicRole>(initialRole ?? 'STUDENT');
  const [step, setStep] = useState<'role' | 'form'>(initialRole ? 'form' : 'role');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const registerAccount = useAuthStore((state) => state.register);
  const isBusy = useAuthStore((state) => state.isBusy);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<RegistrationFields>({
    shouldUnregister: true,
    defaultValues: {
      city: 'Санкт-Петербург',
      subRole: 'ORG_ADMIN',
      privacyAccepted: false,
    },
  });

  if (step === 'role') {
    return (
      <div className="auth-scaffold">
        <Card>
          <div className="auth-form">
            <div className="auth-scaffold-top">
              <Link to="/login" className="auth-back-link">
                <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
                Ко входу
              </Link>
              <BrandLogo size={34} />
            </div>

            <div className="auth-scaffold-header">
              <h1>Кто вы</h1>
              <p>От роли зависят доступные разделы и поля регистрации</p>
            </div>

            <div className="auth-role-list" role="radiogroup" aria-label="Выбор роли">
              {ROLE_OPTIONS.map((option) => {
                const { Icon } = option;
                const active = selectedRole === option.role;
                return (
                  <button
                    key={option.role}
                    type="button"
                    className="auth-role-card"
                    aria-pressed={active}
                    onClick={() => setSelectedRole(option.role)}
                  >
                    <span className="auth-role-icon" aria-hidden="true">
                      <Icon size={20} strokeWidth={1.75} />
                    </span>
                    <span className="auth-role-copy">
                      <strong>{option.title}</strong>
                      <span>{option.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <Button onClick={() => setStep('form')}>Продолжить</Button>

            <div className="auth-operator-callout">
              <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Администратор платформы ГУАП?</span>
              <Link to="/operator/login">Вход оператора с 2FA</Link>
            </div>

            <div className="auth-links">
              <Link to="/login">Уже есть аккаунт</Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const org = selectedRole === 'ORGANIZATION';
  const currentSubRole = watch('subRole') ?? 'ORG_ADMIN';

  return (
    <div className="auth-scaffold">
      <Card>
        <form
          className="auth-form"
          noValidate
          onSubmit={handleSubmit(async (values) => {
            clearErrors();
            const student =
              selectedRole === 'STUDENT' ? studentRegisterSchema.safeParse(values) : undefined;
            const parent =
              selectedRole === 'PARENT' ? parentRegisterSchema.safeParse(values) : undefined;
            const organization = org ? organizationRegisterSchema.safeParse(values) : undefined;

            if (org && !values.privacyAccepted) {
              setError('privacyAccepted', {
                message: 'Необходимо принять политику конфиденциальности ГУАП',
              });
              return;
            }

            try {
              if (student?.success) {
                await registerAccount({ ...student.data, role: 'STUDENT' });
                showToast({
                  tone: 'success',
                  message: 'Аккаунт создан. Заполните анкету для маршрута ГУАП',
                });
                navigate('/student/onboarding', { replace: true });
              } else if (parent?.success) {
                await registerAccount({ ...parent.data, role: 'PARENT' });
                showToast({ tone: 'success', message: 'Аккаунт родителя создан' });
              } else if (organization?.success) {
                await registerAccount({ ...organization.data, role: 'ORGANIZATION' });
                showToast({
                  tone: 'success',
                  message: 'Заявка организации отправлена на проверку',
                });
              } else {
                const validationError = student?.error ?? parent?.error ?? organization?.error;
                const seen = new Set<string>();
                for (const issue of validationError?.issues ?? []) {
                  const field = issue.path[0];
                  if (typeof field === 'string' && field in values) {
                    if (!seen.has(field)) {
                      setError(
                        field as keyof RegistrationFields,
                        { message: issue.message },
                        { shouldFocus: seen.size === 0 },
                      );
                      seen.add(field);
                    }
                  } else if (!seen.has('root')) {
                    setError('root', { message: issue.message });
                    seen.add('root');
                  }
                }
              }
            } catch (error) {
              const message = formatAuthError(error);
              setError('root', { message });
              showToast({ tone: 'error', message });
            }
          })}
        >
          <div className="auth-scaffold-top">
            <button
              type="button"
              className="auth-back-link"
              onClick={() => {
                clearErrors();
                setStep('role');
              }}
            >
              <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
              Выбор роли
            </button>
            <BrandLogo size={34} />
          </div>

          <div className="auth-scaffold-header">
            <h1>{ROLE_TITLES[selectedRole]}</h1>
            <p>{ROLE_SUBTITLES[selectedRole]}</p>
          </div>

          <div className="auth-select-field">
            <label htmlFor="register-role-select">Роль</label>
            <select
              id="register-role-select"
              value={selectedRole}
              onChange={(event) => {
                const value = parseInitialRole(event.currentTarget.value);
                if (value) {
                  clearErrors();
                  setSelectedRole(value);
                }
              }}
            >
              {(['STUDENT', 'PARENT', 'ORGANIZATION'] as const).map((item) => (
                <option key={item} value={item}>
                  {roleNames[item]}
                </option>
              ))}
            </select>
          </div>

          {org ? (
            <>
              <Input
                label="Имя и фамилия представителя"
                autoComplete="name"
                error={errors.contactFullName?.message}
                {...register('contactFullName')}
              />
              <Input
                key="orgFullName"
                label="Полное название организации"
                error={errors.fullName?.message}
                {...register('fullName')}
              />
              <Input
                label="Краткое название организации"
                placeholder="Колледж СПО ГУАП"
                error={errors.shortName?.message}
                {...register('shortName')}
              />
              <Input
                label="ИНН"
                inputMode="numeric"
                maxLength={12}
                error={errors.inn?.message}
                {...register('inn')}
              />
              <Input label="Город" error={errors.city?.message} {...register('city')} />
              <div className="auth-select-field">
                <label htmlFor="register-subrole">Роль в организации</label>
                <select id="register-subrole" {...register('subRole')}>
                  {ORG_SUB_ROLES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <p>{ORG_SUB_ROLE_DESCRIPTIONS[currentSubRole]}</p>
              </div>
            </>
          ) : (
            <Input
              key="personFullName"
              label="Имя и фамилия"
              autoComplete="name"
              error={errors.fullName?.message}
              {...register('fullName')}
            />
          )}

          <Input
            label="Электронная почта"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />

          <PasswordInput
            label="Пароль"
            autoComplete="new-password"
            hint="Не менее 8 символов, буквы и цифры"
            error={errors.password?.message}
            {...register('password')}
          />

          {!org && (
            <PasswordInput
              label="Подтверждение пароля"
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
          )}

          {selectedRole === 'PARENT' && (
            <Card variant="goal">
              <div className="auth-form">
                <Input
                  label="Код связи с ребёнком"
                  placeholder="GUAP26"
                  maxLength={8}
                  hint="Ребёнок создаёт 6–8-значный код в своём профиле"
                  error={errors.childAccessCode?.message}
                  {...register('childAccessCode')}
                />
              </div>
            </Card>
          )}

          <div>
            <label className="auth-check">
              <input
                type="checkbox"
                aria-describedby={errors.privacyAccepted ? 'register-consent-error' : undefined}
                {...register('privacyAccepted')}
              />
              <span>Принимаю политику конфиденциальности ГУАП</span>
            </label>
            {errors.privacyAccepted?.message && (
              <p id="register-consent-error" className="auth-error" role="alert">
                {errors.privacyAccepted.message}
              </p>
            )}
          </div>

          {errors.root?.message && (
            <p className="auth-error" role="alert">
              {errors.root.message}
            </p>
          )}

          <Button type="submit" disabled={isBusy || isDemoMode}>
            {org ? 'Отправить заявку' : 'Зарегистрироваться'}
          </Button>

          <div className="auth-links">
            <Link to="/login">Вернуться ко входу</Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
