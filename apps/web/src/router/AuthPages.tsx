import { ApiError } from '@career-nav/api-contracts';
import type { OrgSubRole } from '@career-nav/shared-types';
import {
  loginSchema,
  operatorLoginSchema,
  organizationRegisterSchema,
  parentRegisterSchema,
  studentRegisterSchema,
} from '@career-nav/shared-validation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { roleNames, useAuthStore } from '@/store/authStore';
import { Button, Card, Input } from '@/ui';
import { subRoleNames } from './roles';

function errorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Не удалось выполнить запрос';
  if (error.code === 'MFA_REQUIRED') return 'Войдите через форму для оператора с кодом 2FA';
  if (error.code === 'CONFLICT') return 'Эта почта или организация уже зарегистрирована';
  if (error.code === 'RATE_LIMITED') return 'Слишком много попыток. Попробуйте позже';
  if ([401, 403].includes(error.statusCode)) return 'Проверьте данные для входа';
  if (error.statusCode === 400) return 'Проверьте данные формы, включая код связи, если он указан';
  if (error.statusCode === 0 || error.statusCode === 408) return error.message;
  return 'Сервис временно недоступен. Попробуйте позже';
}

type DemoRole = Parameters<ReturnType<typeof useAuthStore.getState>['switchDemoRole']>[0];
const demoChoices: { role: DemoRole; subRole?: OrgSubRole; label: string }[] = [
  { role: 'STUDENT', label: roleNames.STUDENT },
  { role: 'PARENT', label: roleNames.PARENT },
  ...Object.entries(subRoleNames).map(([key, label]) => ({
    role: 'ORGANIZATION' as const,
    subRole: key as OrgSubRole,
    label,
  })),
  { role: 'PLATFORM_ADMIN', label: roleNames.PLATFORM_ADMIN },
];

export function DemoRolePicker() {
  const switchRole = useAuthStore((state) => state.switchDemoRole);
  const [selected, setSelected] = useState(0);

  return (
    <form
      className="auth-form"
      onSubmit={(event) => {
        event.preventDefault();
        const choice = demoChoices[selected];
        if (choice) switchRole(choice.role, choice.subRole);
      }}
    >
      <label className="auth-select">
        Демо-роль
        <select
          className="ui-theme-select"
          value={selected}
          onChange={(event) => setSelected(Number(event.currentTarget.value))}
        >
          {demoChoices.map(({ label }, index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit">Открыть демо</Button>
    </form>
  );
}

interface LoginFields {
  email: string;
  password: string;
  totpCode?: string;
}

export function LoginForm({ operator }: { operator: boolean }) {
  const { login, operatorLogin, isBusy } = useAuthStore();
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<LoginFields>();
  const schema = operator ? operatorLoginSchema : loginSchema;

  return (
    <Card>
      <form
        className="auth-form"
        noValidate
        onSubmit={handleSubmit(async (values) => {
          clearErrors();
          const parsed = schema.safeParse(values);
          if (!parsed.success) {
            for (const [index, issue] of parsed.error.issues.entries()) {
              const field = issue.path[0];
              if (field === 'email' || field === 'password' || field === 'totpCode') {
                setError(field, { message: issue.message }, { shouldFocus: index === 0 });
              }
            }
            return;
          }

          try {
            if ('totpCode' in parsed.data && typeof parsed.data.totpCode === 'string') {
              await operatorLogin({ ...parsed.data, totpCode: parsed.data.totpCode });
            } else {
              await login(parsed.data);
            }
          } catch (error) {
            setError('root', { message: errorMessage(error) });
          }
        })}
      >
        <h1>{operator ? 'Вход для оператора' : 'Вход'}</h1>
        <Input
          label="Электронная почта"
          type="email"
          autoComplete="username"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Пароль"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {operator && (
          <Input
            label="Код 2FA"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            error={errors.totpCode?.message}
            {...register('totpCode')}
          />
        )}
        {errors.root?.message && (
          <p className="auth-error" role="alert">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" disabled={isBusy}>
          Войти
        </Button>
        {operator ? (
          <Link to="/login">Вход для остальных ролей</Link>
        ) : (
          <div className="auth-links">
            <Link to="/register">Зарегистрироваться</Link>
            <Link to="/operator/login">Вход для оператора</Link>
          </div>
        )}
      </form>
    </Card>
  );
}

type PublicRole = 'STUDENT' | 'PARENT' | 'ORGANIZATION';
const publicRoles: readonly PublicRole[] = ['STUDENT', 'PARENT', 'ORGANIZATION'];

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
  privacyAccepted: boolean;
}

export function RegistrationForm() {
  const registerAccount = useAuthStore((state) => state.register);
  const isBusy = useAuthStore((state) => state.isBusy);
  const [role, setRole] = useState<PublicRole>('STUDENT');
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<RegistrationFields>({ shouldUnregister: true });
  const org = role === 'ORGANIZATION';

  return (
    <Card>
      <form
        className="auth-form"
        noValidate
        onSubmit={handleSubmit(async (values) => {
          clearErrors();
          const student = role === 'STUDENT' ? studentRegisterSchema.safeParse(values) : undefined;
          const parent = role === 'PARENT' ? parentRegisterSchema.safeParse(values) : undefined;
          const organization = org ? organizationRegisterSchema.safeParse(values) : undefined;
          try {
            if (student?.success) await registerAccount({ ...student.data, role: 'STUDENT' });
            else if (parent?.success) await registerAccount({ ...parent.data, role: 'PARENT' });
            else if (organization?.success)
              await registerAccount({ ...organization.data, role: 'ORGANIZATION' });
            else {
              const error = student?.error ?? parent?.error ?? organization?.error;
              for (const issue of error?.issues ?? []) {
                const field = issue.path[0];
                if (typeof field === 'string' && field in values) {
                  setError(field as keyof RegistrationFields, { message: issue.message });
                } else {
                  setError('root', { message: issue.message });
                }
              }
            }
          } catch (error) {
            setError('root', { message: errorMessage(error) });
          }
        })}
      >
        <h1>Регистрация</h1>
        <label className="auth-select">
          Роль
          <select
            className="ui-theme-select"
            value={role}
            onChange={(event) => {
              const selected = publicRoles.find((item) => item === event.currentTarget.value);
              if (selected) {
                clearErrors();
                setRole(selected);
              }
            }}
          >
            {publicRoles.map((item) => (
              <option key={item} value={item}>
                {roleNames[item]}
              </option>
            ))}
          </select>
        </label>
        {org ? (
          <>
            <Input
              label="Имя и фамилия представителя"
              autoComplete="name"
              error={errors.contactFullName?.message}
              {...register('contactFullName')}
            />
            <Input
              key="orgName"
              label="Полное название организации"
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <Input
              label="Краткое название организации"
              error={errors.shortName?.message}
              {...register('shortName')}
            />
            <Input
              label="ИНН"
              inputMode="numeric"
              error={errors.inn?.message}
              {...register('inn')}
            />
            <Input label="Город" error={errors.city?.message} {...register('city')} />
          </>
        ) : (
          <Input
            key="personName"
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
        <Input
          label="Пароль"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {!org && (
          <Input
            label="Подтверждение пароля"
            type="password"
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
        )}
        {role === 'PARENT' && (
          <Input
            label="Код связи с ребёнком"
            error={errors.childAccessCode?.message}
            {...register('childAccessCode')}
          />
        )}
        {!org && (
          <div>
            <label className="auth-check">
              <input
                type="checkbox"
                aria-describedby={errors.privacyAccepted ? 'auth-consent-error' : undefined}
                {...register('privacyAccepted')}
              />
              Согласен на обработку персональных данных
            </label>
            {errors.privacyAccepted?.message && (
              <p id="auth-consent-error" className="auth-error" role="alert">
                {errors.privacyAccepted.message}
              </p>
            )}
          </div>
        )}
        {errors.root?.message && (
          <p className="auth-error" role="alert">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" disabled={isBusy}>
          Зарегистрироваться
        </Button>
        <Link to="/login">Вернуться ко входу</Link>
      </form>
    </Card>
  );
}
