import { passwordResetConfirmSchema } from '@career-nav/shared-validation';
import { AlertCircle, ArrowLeft, ArrowRight, Check, KeyRound, Loader2, Lock } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authRepository } from '@/services/authRepository';
import { isDemoMode, useAuthStore } from '@/store/authStore';
import { Button, PasswordInput, useToast } from '@/ui';
import { formatAuthError } from './demoAccounts';
import { evaluatePassword } from './passwordStrength';
import './auth.css';

interface ResetPasswordFields {
  newPassword: string;
  confirmPassword: string;
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const clearLocalSession = useAuthStore((state) => state.clearLocalSession);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const token = (searchParams.get('token') ?? '').trim();
  const hasValidToken = Boolean(token) && (isDemoMode || token.length >= 16);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<ResetPasswordFields>({
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const currentPassword = watch('newPassword') ?? '';
  const pwStrength = evaluatePassword(currentPassword);

  const onSubmit = handleSubmit(async (values) => {
    clearErrors();
    const passwordMismatch =
      values.confirmPassword.length > 0 && values.newPassword !== values.confirmPassword;
    const parsed = passwordResetConfirmSchema.safeParse({
      token,
      newPassword: values.newPassword,
      confirmPassword: values.confirmPassword,
    });

    if (!parsed.success || passwordMismatch) {
      const seen = new Set<string>();
      for (const issue of parsed.error?.issues ?? []) {
        const field = issue.path[0];
        if ((field === 'newPassword' || field === 'confirmPassword') && !seen.has(field)) {
          setError(field, { message: issue.message }, { shouldFocus: seen.size === 0 });
          seen.add(field);
        } else if (field === 'token' && !seen.has('root')) {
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
      }
      return;
    }

    setIsSubmitting(true);
    try {
      if (!isDemoMode) {
        await authRepository.resetPassword({
          token: parsed.data.token,
          newPassword: parsed.data.newPassword,
        });
      }
      clearLocalSession();
      showToast({ tone: 'success', message: 'Пароль обновлён. Войдите с новым паролем' });
      navigate('/login', { replace: true });
    } catch (error) {
      const message = formatAuthError(error);
      setError('root', { message });
      showToast({ tone: 'error', message });
    } finally {
      setIsSubmitting(false);
    }
  });

  if (!hasValidToken) {
    return (
      <section className="auth-panel">
        <div className="auth-form-body">
          <header className="auth-panel-header">
            <div className="auth-vault-emblem" aria-hidden="true">
              <KeyRound size={22} strokeWidth={1.85} />
            </div>
            <h1>Ссылка недействительна</h1>
            <p>
              В адресе отсутствует или повреждён код восстановления пароля. Запросите новую ссылку
              на электронную почту.
            </p>
          </header>

          <div className="auth-footer-stack">
            <Link to="/forgot-password" className="auth-secondary-action">
              <span>Запросить новую ссылку</span>
              <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
            </Link>
            <Link to="/login" className="auth-secondary-action">
              <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>Вернуться ко входу</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="auth-panel">
      <form className="auth-form-body" noValidate onSubmit={onSubmit}>
        <header className="auth-panel-header">
          <h1>Новый пароль</h1>
          <p>Задайте надёжный пароль для возврата в личный кабинет ГУАП.</p>
        </header>

        <div className="auth-fields-group">
          <PasswordInput
            label="Новый пароль"
            placeholder="Минимум 8 символов"
            autoComplete="new-password"
            leadingIcon={<Lock size={18} strokeWidth={1.75} />}
            error={errors.newPassword?.message}
            {...register('newPassword')}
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
            placeholder="Повторите новый пароль"
            autoComplete="new-password"
            leadingIcon={<Lock size={18} strokeWidth={1.75} />}
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
        </div>

        {errors.root?.message && (
          <div className="auth-alert" role="alert">
            <AlertCircle size={18} strokeWidth={1.85} aria-hidden="true" />
            <span>{errors.root.message}</span>
          </div>
        )}

        <Button type="submit" className="auth-submit-btn" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 size={18} strokeWidth={2} className="auth-spinner" aria-hidden="true" />
          ) : null}
          <span>Сохранить новый пароль</span>
          {!isSubmitting ? <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" /> : null}
        </Button>

        <div className="auth-footer-stack">
          <Link to="/forgot-password" className="auth-secondary-action">
            <span>Запросить новую ссылку</span>
          </Link>
          <Link to="/login" className="auth-secondary-action">
            <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>Вернуться ко входу</span>
          </Link>
        </div>
      </form>
    </section>
  );
}
