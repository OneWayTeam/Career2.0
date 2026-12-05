import type { OrgSubRole } from '@career-nav/shared-types';
import {
  childAccessCodeSchema,
  emailSchema,
  INN_REGEX,
  organizationRegisterSchema,
  parentRegisterSchema,
  studentRegisterSchema,
} from '@career-nav/shared-validation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  GraduationCap,
  Hash,
  KeyRound,
  Loader2,
  Lock,
  type LucideIcon,
  Mail,
  MapPin,
  ShieldCheck,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { isDemoMode, roleNames, useAuthStore } from '@/store/authStore';
import { Button, Input, PasswordInput, useToast } from '@/ui';
import { formatAuthError, ORG_SUB_ROLE_DESCRIPTIONS, ORG_SUB_ROLES } from './demoAccounts';
import './auth.css';

type PublicRole = 'STUDENT' | 'PARENT' | 'ORGANIZATION';
type RegisterStep = 'role' | 'details' | 'security';

interface RoleOption {
  role: PublicRole;
  tone: 'cobalt' | 'emerald' | 'indigo';
  title: string;
  description: string;
  outcome: string;
  Icon: LucideIcon;
}

const ROLE_OPTIONS: readonly RoleOption[] = [
  {
    role: 'STUDENT',
    tone: 'cobalt',
    title: 'Ученик или абитуриент',
    description:
      'Проходите диагностику, пробуйте профессии на практике и оценивайте шансы поступления в ГУАП',
    outcome:
      'Сразу после регистрации откроется настройка маршрута по среднему баллу аттестата (3.00–5.00).',
    Icon: GraduationCap,
  },
  {
    role: 'PARENT',
    tone: 'emerald',
    title: 'Родитель',
    description:
      'Наблюдайте за прогрессом ребёнка и подтверждайте участие в профпробах по коду доступа',
    outcome: 'Свяжите аккаунт с профилем ребёнка по 6–8-значному коду доступа из его кабинета.',
    Icon: Users,
  },
  {
    role: 'ORGANIZATION',
    tone: 'indigo',
    title: 'Организация или партнёр',
    description:
      'Публикуйте профпробы и курсы, проверяйте работы школьников и ведите приёмную кампанию СПО',
    outcome: 'Заявка поступит оператору ГУАП — после одобрения откроются разделы вашей роли.',
    Icon: Building2,
  },
];

const ROLE_TITLES: Record<PublicRole, string> = {
  STUDENT: 'Регистрация ученика',
  PARENT: 'Регистрация родителя',
  ORGANIZATION: 'Регистрация организации',
};

const ROLE_SUBTITLES: Record<PublicRole, string> = {
  STUDENT: 'Укажите имя и почту — дальше настроим защиту аккаунта и персональный маршрут.',
  PARENT: 'Заполните контактные данные и привяжите профиль ребёнка по коду доступа.',
  ORGANIZATION: 'Укажите реквизиты организации и представителя для проверки заявки оператором.',
};

const STEP_META: readonly { key: RegisterStep; title: string; subtitle: string }[] = [
  { key: 'role', title: 'Выбор роли', subtitle: 'Сценарий и возможности' },
  { key: 'details', title: 'Профиль', subtitle: 'Личные или рабочие данные' },
  { key: 'security', title: 'Защита', subtitle: 'Пароль и согласие' },
];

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

function evaluatePassword(password: string) {
  const hasLength = password.length >= 8;
  const hasLetter = /[A-Za-zА-Яа-я]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasExtra =
    password.length >= 12 || (/[A-ZА-Я]/.test(password) && /[^A-Za-zА-Яа-я0-9]/.test(password));
  const metCount = Number(hasLength) + Number(hasLetter) + Number(hasDigit);

  let level: 'empty' | 'weak' | 'medium' | 'strong' = 'empty';
  let label = 'Введите пароль';
  let bars = 0;

  if (password.length > 0) {
    if (metCount <= 1) {
      level = 'weak';
      label = 'Слабый';
      bars = 1;
    } else if (metCount === 2 || (metCount === 3 && !hasExtra)) {
      level = metCount === 3 ? 'strong' : 'medium';
      label = metCount === 3 ? 'Надёжный' : 'Средний';
      bars = metCount === 3 ? 3 : 2;
    } else {
      level = 'strong';
      label = 'Отличный';
      bars = 3;
    }
  }

  return { hasLength, hasLetter, hasDigit, level, label, bars };
}

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const initialRole = parseInitialRole(searchParams.get('role'));
  const [selectedRole, setSelectedRole] = useState<PublicRole>(initialRole ?? 'STUDENT');
  const [step, setStep] = useState<RegisterStep>(initialRole ? 'details' : 'role');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const registerAccount = useAuthStore((state) => state.register);
  const isBusy = useAuthStore((state) => state.isBusy);

  const {
    register,
    handleSubmit,
    watch,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<RegistrationFields>({
    shouldUnregister: false,
    defaultValues: {
      fullName: '',
      contactFullName: '',
      shortName: '',
      inn: '',
      city: 'Санкт-Петербург',
      email: '',
      password: '',
      confirmPassword: '',
      childAccessCode: '',
      subRole: 'ORG_ADMIN',
      privacyAccepted: false,
    },
  });

  const org = selectedRole === 'ORGANIZATION';
  const currentSubRole = watch('subRole') ?? 'ORG_ADMIN';
  const currentPassword = watch('password') ?? '';
  const currentEmail = watch('email') ?? '';
  const currentFullName = watch('fullName') ?? '';
  const currentContactName = watch('contactFullName') ?? '';
  const currentShortName = watch('shortName') ?? '';
  const pwStrength = evaluatePassword(currentPassword);

  const currentRoleOption =
    ROLE_OPTIONS.find((item) => item.role === selectedRole) ?? ROLE_OPTIONS[0];
  const stepIndex = STEP_META.findIndex((item) => item.key === step);

  function validateDetailsStep(): boolean {
    clearErrors();
    const values = getValues();
    let firstInvalid: keyof RegistrationFields | null = null;

    function flag(field: keyof RegistrationFields, message: string) {
      if (!firstInvalid) firstInvalid = field;
      setError(field, { message }, { shouldFocus: firstInvalid === field });
    }

    if (org) {
      if (values.shortName.trim().length < 2) {
        flag('shortName', 'Введите краткое название организации');
      }
      if (values.fullName.trim().length < 5) {
        flag('fullName', 'Введите полное наименование организации');
      }
      if (!INN_REGEX.test(values.inn.trim())) {
        flag('inn', 'ИНН должен содержать 10 или 12 цифр');
      }
      if (values.city.trim().length < 2) {
        flag('city', 'Укажите город');
      }
      if (values.contactFullName.trim().length < 2) {
        flag('contactFullName', 'Введите ФИО представителя');
      }
    } else if (values.fullName.trim().length < 2) {
      flag('fullName', 'Введите имя и фамилию');
    }

    const emailCheck = emailSchema.safeParse(values.email);
    if (!emailCheck.success) {
      flag('email', emailCheck.error.issues[0]?.message ?? 'Некорректный формат электронной почты');
    }

    if (selectedRole === 'PARENT') {
      const codeCheck = childAccessCodeSchema.safeParse(values.childAccessCode);
      if (!codeCheck.success) {
        flag(
          'childAccessCode',
          codeCheck.error.issues[0]?.message ?? 'Проверьте код связи с ребёнком',
        );
      }
    }

    return firstInvalid === null;
  }

  function handleDetailsNext() {
    if (!validateDetailsStep()) return;
    setStep('security');
  }

  const onSubmit = handleSubmit(async (values) => {
    clearErrors();

    const passwordMismatch =
      values.confirmPassword.length > 0 && values.password !== values.confirmPassword;
    const missingConsent = !values.privacyAccepted;

    const student =
      selectedRole === 'STUDENT' ? studentRegisterSchema.safeParse(values) : undefined;
    const parent = selectedRole === 'PARENT' ? parentRegisterSchema.safeParse(values) : undefined;
    const organization = org ? organizationRegisterSchema.safeParse(values) : undefined;

    const hasSchemaError =
      (selectedRole === 'STUDENT' && !student?.success) ||
      (selectedRole === 'PARENT' && !parent?.success) ||
      (org && !organization?.success);

    if (hasSchemaError || passwordMismatch || missingConsent) {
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
      if (passwordMismatch && !seen.has('confirmPassword')) {
        setError(
          'confirmPassword',
          { message: 'Пароли не совпадают' },
          { shouldFocus: seen.size === 0 },
        );
        seen.add('confirmPassword');
      }
      if (missingConsent && !seen.has('privacyAccepted')) {
        setError('privacyAccepted', {
          message: 'Необходимо согласие на обработку персональных данных',
        });
      }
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
      }
    } catch (error) {
      const message = formatAuthError(error);
      setError('root', { message });
      showToast({ tone: 'error', message });
    }
  });

  return (
    <div className="reg-studio">
      <aside className="reg-rail" aria-label="Этапы регистрации">
        <div className="reg-rail-header">
          <p className="auth-editorial-kicker">Создание аккаунта</p>
          <h2>Три коротких шага до личного маршрута</h2>
          <p>
            Без длинных анкет: сначала выберите роль, затем укажите контакты и задайте надёжный
            пароль.
          </p>
        </div>

        <ol className="reg-stepper">
          {STEP_META.map((item, idx) => {
            const state = idx < stepIndex ? 'done' : idx === stepIndex ? 'active' : 'upcoming';
            return (
              <li key={item.key} className="reg-step-item" data-step-state={state}>
                <span className="reg-step-badge" aria-hidden="true">
                  {state === 'done' ? <Check size={14} strokeWidth={2.4} /> : idx + 1}
                </span>
                <span className="reg-step-copy">
                  <strong>{item.title}</strong>
                  <span>{item.subtitle}</span>
                </span>
              </li>
            );
          })}
        </ol>

        {currentRoleOption && (
          <div className="reg-role-summary">
            <strong>{currentRoleOption.title}</strong>
            <p>{currentRoleOption.outcome}</p>
          </div>
        )}
      </aside>

      <section className="auth-panel">
        {step === 'role' && (
          <div className="auth-stage-enter auth-form-body" key="step-role">
            <header className="auth-panel-header">
              <h1>Кто вы</h1>
              <p>От выбранной роли зависят доступные разделы и шаги регистрации.</p>
            </header>

            <div className="auth-role-list" role="radiogroup" aria-label="Выбор роли">
              {ROLE_OPTIONS.map((option) => {
                const { Icon } = option;
                const active = selectedRole === option.role;
                return (
                  <button
                    key={option.role}
                    type="button"
                    className="auth-role-card"
                    data-role-tone={option.tone}
                    aria-pressed={active}
                    onClick={() => setSelectedRole(option.role)}
                  >
                    <span className="auth-role-icon" aria-hidden="true">
                      <Icon size={21} strokeWidth={1.85} />
                    </span>
                    <span className="auth-role-copy">
                      <strong>{option.title}</strong>
                      <span>{option.description}</span>
                    </span>
                    <span className="auth-role-radio" aria-hidden="true">
                      <Check size={13} strokeWidth={2.6} />
                    </span>
                  </button>
                );
              })}
            </div>

            <Button className="auth-submit-btn" onClick={() => setStep('details')}>
              <span>Продолжить</span>
              <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
            </Button>

            <div className="auth-operator-callout">
              <ShieldCheck size={16} strokeWidth={1.85} aria-hidden="true" />
              <span>Администратор платформы ГУАП?</span>
              <Link to="/operator/login">Вход оператора с 2FA</Link>
            </div>

            <Link to="/login" className="auth-secondary-action">
              <span>Уже есть аккаунт — войти</span>
            </Link>
          </div>
        )}

        {step === 'details' && (
          <form
            className="auth-stage-enter auth-form-body"
            key="step-details"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              handleDetailsNext();
            }}
          >
            <header className="auth-panel-header">
              <h1>{ROLE_TITLES[selectedRole]}</h1>
              <p>{ROLE_SUBTITLES[selectedRole]}</p>
            </header>

            <div className="auth-select-field">
              <label htmlFor="register-role-select">Роль</label>
              <select
                id="register-role-select"
                className="auth-select-control"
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

            <div className="auth-fields-group">
              {org ? (
                <>
                  <div className="reg-grid-two">
                    <Input
                      label="Краткое название организации"
                      placeholder="Колледж СПО ГУАП"
                      leadingIcon={<Building2 size={18} strokeWidth={1.75} />}
                      error={errors.shortName?.message}
                      {...register('shortName')}
                    />
                    <Input
                      label="Город"
                      leadingIcon={<MapPin size={18} strokeWidth={1.75} />}
                      error={errors.city?.message}
                      {...register('city')}
                    />
                  </div>

                  <Input
                    key="orgFullName"
                    label="Полное название организации"
                    placeholder="ФГАОУ ВО «ГУАП»"
                    leadingIcon={<Building2 size={18} strokeWidth={1.75} />}
                    error={errors.fullName?.message}
                    {...register('fullName')}
                  />

                  <div className="reg-grid-two">
                    <Input
                      label="ИНН"
                      inputMode="numeric"
                      maxLength={12}
                      placeholder="7812003110"
                      leadingIcon={<Hash size={18} strokeWidth={1.75} />}
                      error={errors.inn?.message}
                      {...register('inn')}
                    />
                    <Input
                      label="Имя и фамилия представителя"
                      autoComplete="name"
                      placeholder="Марина Волкова"
                      leadingIcon={<UserIcon size={18} strokeWidth={1.75} />}
                      error={errors.contactFullName?.message}
                      {...register('contactFullName')}
                    />
                  </div>

                  <Input
                    label="Электронная почта"
                    type="email"
                    autoComplete="email"
                    placeholder="contact@organization.ru"
                    leadingIcon={<Mail size={18} strokeWidth={1.75} />}
                    error={errors.email?.message}
                    {...register('email')}
                  />

                  <div className="auth-select-field">
                    <label htmlFor="register-subrole">Роль в организации</label>
                    <select
                      id="register-subrole"
                      className="auth-select-control"
                      {...register('subRole')}
                    >
                      {ORG_SUB_ROLES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                    <p className="auth-select-hint">{ORG_SUB_ROLE_DESCRIPTIONS[currentSubRole]}</p>
                  </div>
                </>
              ) : (
                <>
                  <Input
                    key="personFullName"
                    label="Имя и фамилия"
                    autoComplete="name"
                    placeholder="Алексей Соколов"
                    leadingIcon={<UserIcon size={18} strokeWidth={1.75} />}
                    error={errors.fullName?.message}
                    {...register('fullName')}
                  />

                  <Input
                    label="Электронная почта"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.ru"
                    leadingIcon={<Mail size={18} strokeWidth={1.75} />}
                    error={errors.email?.message}
                    {...register('email')}
                  />
                </>
              )}

              {selectedRole === 'PARENT' && (
                <div className="reg-parent-box">
                  <Input
                    label="Код связи с ребёнком"
                    placeholder="GUAP26"
                    maxLength={8}
                    leadingIcon={<KeyRound size={18} strokeWidth={1.75} />}
                    hint="Ребёнок создаёт 6–8-значный код в своём профиле"
                    error={errors.childAccessCode?.message}
                    {...register('childAccessCode', {
                      onChange: (event) => {
                        const upper = String(event.target.value).toUpperCase();
                        setValue('childAccessCode', upper);
                      },
                    })}
                  />
                </div>
              )}
            </div>

            <div className="reg-actions-row">
              <Button
                variant="secondary"
                className="auth-action-full"
                onClick={() => {
                  clearErrors();
                  setStep('role');
                }}
              >
                <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" />
                <span>Выбор роли</span>
              </Button>
              <Button type="submit" className="auth-submit-btn">
                <span>Продолжить</span>
                <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
              </Button>
            </div>
          </form>
        )}

        {step === 'security' && (
          <form
            className="auth-stage-enter auth-form-body"
            key="step-security"
            noValidate
            onSubmit={onSubmit}
          >
            <header className="auth-panel-header">
              <h1>Защита аккаунта</h1>
              <p>Придумайте надёжный пароль и подтвердите согласие для завершения регистрации.</p>
            </header>

            <div className="reg-identity-summary">
              <div>
                <strong>{org ? currentShortName || currentContactName : currentFullName}</strong>
                <span>
                  {roleNames[selectedRole]} · {currentEmail.trim().toLowerCase()}
                </span>
              </div>
              <button
                type="button"
                className="auth-inline-action"
                onClick={() => {
                  clearErrors();
                  setStep('details');
                }}
              >
                Изменить
              </button>
            </div>

            <div className="auth-fields-group">
              <PasswordInput
                label="Пароль"
                placeholder="Минимум 8 символов"
                autoComplete="new-password"
                leadingIcon={<Lock size={18} strokeWidth={1.75} />}
                error={errors.password?.message}
                {...register('password')}
              />

              <div className="pw-meter" aria-live="polite">
                <div className="pw-meter-head">
                  <span>Сложность пароля</span>
                  <strong data-strength={pwStrength.level}>{pwStrength.label}</strong>
                </div>
                <div className="pw-meter-bars" aria-hidden="true">
                  {[1, 2, 3].map((barIdx) => (
                    <span
                      key={barIdx}
                      className="pw-meter-bar"
                      data-filled={barIdx <= pwStrength.bars ? pwStrength.level : undefined}
                    />
                  ))}
                </div>
                <ul className="pw-rules">
                  <li data-met={pwStrength.hasLength ? 'true' : undefined}>
                    <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                    <span>От 8 символов</span>
                  </li>
                  <li data-met={pwStrength.hasLetter ? 'true' : undefined}>
                    <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                    <span>Буквы</span>
                  </li>
                  <li data-met={pwStrength.hasDigit ? 'true' : undefined}>
                    <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                    <span>Цифры</span>
                  </li>
                </ul>
              </div>

              <PasswordInput
                label="Подтверждение пароля"
                placeholder="Повторите пароль"
                autoComplete="new-password"
                leadingIcon={<Lock size={18} strokeWidth={1.75} />}
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />

              <div
                className="auth-consent-card"
                data-invalid={errors.privacyAccepted ? 'true' : undefined}
              >
                <label className="auth-check">
                  <input
                    type="checkbox"
                    aria-describedby={errors.privacyAccepted ? 'register-consent-error' : undefined}
                    {...register('privacyAccepted')}
                  />
                  <span>Принимаю политику конфиденциальности ГУАП</span>
                </label>
                {errors.privacyAccepted?.message && (
                  <p id="register-consent-error" className="ui-field-error">
                    {errors.privacyAccepted.message}
                  </p>
                )}
              </div>
            </div>

            {errors.root?.message && (
              <div className="auth-alert" role="alert">
                <AlertCircle size={18} strokeWidth={1.85} aria-hidden="true" />
                <span>{errors.root.message}</span>
              </div>
            )}

            <div className="reg-actions-row">
              <Button
                variant="secondary"
                className="auth-action-full"
                disabled={isBusy}
                onClick={() => {
                  clearErrors();
                  setStep('details');
                }}
              >
                <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" />
                <span>Назад</span>
              </Button>
              <Button type="submit" className="auth-submit-btn" disabled={isBusy || isDemoMode}>
                {isBusy ? (
                  <Loader2 size={18} strokeWidth={2} className="auth-spinner" aria-hidden="true" />
                ) : null}
                <span>{org ? 'Отправить заявку' : 'Зарегистрироваться'}</span>
                {!isBusy ? <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" /> : null}
              </Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
