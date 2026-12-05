import { loginSchema, operatorLoginSchema } from '@career-nav/shared-validation';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router-dom';
import { DemoRolePicker } from '@/router/AuthPages';
import { isDemoMode, useAuthStore } from '@/store/authStore';
import { BrandLogo, Button, Card, FilterChips, Input, PasswordInput, useToast } from '@/ui';
import { DEMO_PASSWORD, DEMO_ROLE_CARDS, DEMO_TOTP_CODE, formatAuthError } from './demoAccounts';
import { ApiError } from '@career-nav/api-contracts';
import './auth.css';

interface LoginFields {
  email: string;
  password: string;
  totpCode?: string;
}

const DEMO_OPTIONS = DEMO_ROLE_CARDS.map((item) => ({
  value: item.key,
  label: item.label,
}));

export function LoginPage({ operator = false }: { operator?: boolean }) {
  const { login, operatorLogin, isBusy } = useAuthStore();
  const { showToast } = useToast();
  const location = useLocation();
  const prefillEmail =
    typeof location.state?.prefillEmail === 'string' ? location.state.prefillEmail : '';
  const [requiresTotp, setRequiresTotp] = useState(operator);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<LoginFields>({
    defaultValues: {
      email: prefillEmail,
      password: '',
      totpCode: '',
    },
  });

  const schema = requiresTotp ? operatorLoginSchema : loginSchema;

  function applyDemoAccount(key: string) {
    const card = DEMO_ROLE_CARDS.find((item) => item.key === key);
    if (!card) return;
    clearErrors();
    setValue('email', card.email, { shouldValidate: true });
    setValue('password', DEMO_PASSWORD, { shouldValidate: true });
    if (card.role === 'PLATFORM_ADMIN') {
      setRequiresTotp(true);
      setValue('totpCode', DEMO_TOTP_CODE, { shouldValidate: true });
    } else if (!operator) {
      setRequiresTotp(false);
      setValue('totpCode', '');
    }
  }

  return (
    <div className="auth-scaffold">
      {isDemoMode && (
        <Card variant="goal">
          <div className="auth-form">
            <div className="auth-scaffold-top">
              <strong>Демо-вход</strong>
              <BrandLogo size={32} />
            </div>
            <DemoRolePicker />
          </div>
        </Card>
      )}

      <Card>
        <form
          className="auth-form"
          noValidate
          onSubmit={handleSubmit(async (values) => {
            clearErrors();
            const parsed = schema.safeParse(values);
            if (!parsed.success) {
              const seen = new Set<string>();
              for (const issue of parsed.error.issues) {
                const field = issue.path[0];
                if (
                  (field === 'email' || field === 'password' || field === 'totpCode') &&
                  !seen.has(field)
                ) {
                  setError(field, { message: issue.message }, { shouldFocus: seen.size === 0 });
                  seen.add(field);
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
              if (error instanceof ApiError && error.code === 'MFA_REQUIRED') {
                setRequiresTotp(true);
              }
              const message = formatAuthError(error);
              setError('root', { message });
              showToast({ tone: 'error', message });
            }
          })}
        >
          <div className="auth-scaffold-top">
            <Link to="/" className="auth-back-link">
              <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
              На главную
            </Link>
            <BrandLogo size={34} />
          </div>

          <div className="auth-scaffold-header">
            <h1>{operator ? 'Вход для оператора' : 'Вход'}</h1>
            <p>Используйте почту, указанную при регистрации в навигаторе ГУАП</p>
          </div>

          <Input
            label="Электронная почта"
            type="email"
            placeholder="Email"
            autoComplete="username"
            error={errors.email?.message}
            {...register('email')}
          />

          <PasswordInput
            label="Пароль"
            placeholder="Пароль"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />

          {requiresTotp && (
            <Input
              label="Код 2FA"
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              hint="Для операторского входа введите 6-значный код"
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

          <div className="auth-links">
            <Link to="/forgot-password">Забыли пароль</Link>
            <Link to="/register">Зарегистрироваться</Link>
            {operator ? (
              <Link to="/login">Вход для остальных ролей</Link>
            ) : (
              <Link to="/operator/login">Вход для оператора</Link>
            )}
          </div>

          {!isDemoMode && (
            <div className="auth-helper-block">
              <h2>Тестовые аккаунты</h2>
              <p>Быстрая подстановка данных выбранной роли</p>
              <FilterChips
                label="Тестовые аккаунты"
                options={DEMO_OPTIONS}
                value={[]}
                onChange={(next) => {
                  const chosen = next.at(-1);
                  if (chosen) applyDemoAccount(chosen);
                }}
              />
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}
