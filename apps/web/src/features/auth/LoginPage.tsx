import { ApiError } from '@career-nav/api-contracts';
import { loginSchema, operatorLoginSchema } from '@career-nav/shared-validation';
import { AlertCircle, ArrowRight, Loader2, Lock, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { DemoRolePicker } from '@/router/AuthPages';
import { isDemoMode, useAuthStore } from '@/store/authStore';
import { BrandLogo, Button, FilterChips, Input, PasswordInput, useToast } from '@/ui';
import { DEMO_PASSWORD, DEMO_ROLE_CARDS, DEMO_TOTP_CODE, formatAuthError } from './demoAccounts';
import './auth.css';

const REMEMBERED_EMAIL_KEY = 'career-nav:remembered-email';

function readRememberedEmail(): string {
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeRememberedEmail(email: string | null) {
  try {
    if (email) {
      window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
    } else {
      window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }
  } catch {
    // Ignore storage unavailability (private browsing or sandboxed contexts)
  }
}

interface LoginFields {
  email: string;
  password: string;
  totpCode?: string;
}

const DEV_QUICK_FILL_OPTIONS = DEMO_ROLE_CARDS.map((item) => ({
  value: item.key,
  label: item.label,
}));

export function LoginPage({ operator = false }: { operator?: boolean }) {
  const { login, operatorLogin, isBusy } = useAuthStore();
  const { showToast } = useToast();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const prefillEmail =
    typeof location.state?.prefillEmail === 'string' ? location.state.prefillEmail : '';
  const rememberedEmail = operator ? '' : readRememberedEmail();
  const initialEmail = prefillEmail || rememberedEmail;

  const [requiresTotp, setRequiresTotp] = useState(operator);
  const [rememberEmail, setRememberEmail] = useState(!operator && Boolean(rememberedEmail));

  // Dev quick-fill tool is strictly hidden from regular visitors (available only in local DEV via ?dev=1)
  const showDevQuickFill = import.meta.env.DEV && !isDemoMode && searchParams.get('dev') === '1';

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<LoginFields>({
    defaultValues: {
      email: initialEmail,
      password: '',
      totpCode: '',
    },
  });

  const schema = requiresTotp ? operatorLoginSchema : loginSchema;

  function applyDevAccount(key: string) {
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
    <div className="auth-panel-stack">
      {isDemoMode && (
        <section className="auth-panel auth-panel-subtle" aria-label="Демо-вход">
          <div className="auth-panel-top">
            <strong className="auth-subpanel-title">Демо-режим</strong>
            <BrandLogo alt="" size={28} />
          </div>
          <DemoRolePicker />
        </section>
      )}

      <section className="auth-panel" data-panel-tone={operator ? 'operator' : 'default'}>
        <form
          className="auth-form-body"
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
                writeRememberedEmail(rememberEmail ? parsed.data.email.trim().toLowerCase() : null);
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
          <header className="auth-panel-header">
            {operator ? (
              <div className="auth-vault-emblem" aria-hidden="true">
                <ShieldCheck size={24} strokeWidth={1.85} />
              </div>
            ) : (
              <div className="auth-mobile-brand">
                <BrandLogo alt="" size={30} />
                <span>Личный кабинет ГУАП</span>
              </div>
            )}
            <h1>{operator ? 'Вход для оператора' : 'Вход'}</h1>
            <p>
              {operator
                ? 'Защищённый контур управления платформой с подтверждением по 6-значному коду.'
                : 'Введите электронную почту и пароль, чтобы вернуться к своей траектории.'}
            </p>
          </header>

          <div className="auth-fields-group">
            <Input
              label="Электронная почта"
              type="email"
              placeholder="name@example.ru"
              autoComplete="username"
              leadingIcon={<Mail size={18} strokeWidth={1.75} />}
              error={errors.email?.message}
              {...register('email')}
            />

            <PasswordInput
              label="Пароль"
              placeholder="Введите пароль"
              autoComplete="current-password"
              leadingIcon={<Lock size={18} strokeWidth={1.75} />}
              labelAction={
                !operator ? (
                  <Link to="/forgot-password" className="auth-inline-action">
                    Забыли пароль?
                  </Link>
                ) : undefined
              }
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
                className="auth-totp-input"
                leadingIcon={<ShieldCheck size={18} strokeWidth={1.75} />}
                hint="Введите 6-значный одноразовый код из приложения-аутентификатора"
                error={errors.totpCode?.message}
                {...register('totpCode')}
              />
            )}

            {!operator && (
              <label className="auth-remember-row">
                <input
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(event) => {
                    const next = event.currentTarget.checked;
                    setRememberEmail(next);
                    if (!next) writeRememberedEmail(null);
                  }}
                />
                <span>Запомнить почту на этом устройстве</span>
              </label>
            )}
          </div>

          {errors.root?.message && (
            <div className="auth-alert" role="alert">
              <AlertCircle size={18} strokeWidth={1.85} aria-hidden="true" />
              <span>{errors.root.message}</span>
            </div>
          )}

          <Button type="submit" className="auth-submit-btn" disabled={isBusy}>
            {isBusy ? (
              <Loader2 size={18} strokeWidth={2} className="auth-spinner" aria-hidden="true" />
            ) : null}
            <span>Войти</span>
            {!isBusy ? <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" /> : null}
          </Button>

          <div className="auth-divider" aria-hidden="true">
            <span>или</span>
          </div>

          {operator ? (
            <Link to="/login" className="auth-secondary-action">
              <span>Вход для остальных ролей</span>
            </Link>
          ) : (
            <div className="auth-footer-stack">
              <Link to="/register" className="auth-secondary-action">
                <UserPlus size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>Создать аккаунт</span>
              </Link>

              <Link to="/operator/login" className="auth-subtle-pill">
                <ShieldCheck size={15} strokeWidth={1.85} aria-hidden="true" />
                <span>Вход для оператора ГУАП</span>
              </Link>
            </div>
          )}

          {showDevQuickFill && (
            <div className="auth-dev-drawer">
              <p className="auth-dev-title">Dev-инструмент быстрого заполнения</p>
              <FilterChips
                label="Быстрая подстановка для разработки"
                options={DEV_QUICK_FILL_OPTIONS}
                value={[]}
                onChange={(next) => {
                  const chosen = next.at(-1);
                  if (chosen) applyDevAccount(chosen);
                }}
              />
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
