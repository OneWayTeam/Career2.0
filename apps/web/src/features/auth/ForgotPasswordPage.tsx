import { passwordRecoverySchema } from '@career-nav/shared-validation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Mail,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { authRepository } from '@/services/authRepository';
import { isDemoMode } from '@/store/authStore';
import { Button, Input, useToast } from '@/ui';
import { formatAuthError } from './demoAccounts';
import './auth.css';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [sentToEmail, setSentToEmail] = useState<string | null>(null);
  const [resendCount, setResendCount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<{ email: string }>({
    defaultValues: { email: '' },
  });

  async function sendRecovery(email: string, isResend: boolean) {
    setIsSubmitting(true);
    clearErrors('root');
    try {
      if (!isDemoMode) {
        await authRepository.requestPasswordReset(email);
      }
      const normalized = email.trim().toLowerCase();
      setSentToEmail(normalized);
      if (isResend) {
        setResendCount((prev) => prev + 1);
      }
      showToast({ tone: 'success', message: 'Запрос отправлен. Проверьте электронную почту' });
    } catch (error) {
      const message = formatAuthError(error);
      setError('root', { message });
      showToast({ tone: 'error', message });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="auth-panel">
      <div className="auth-form-body">
        <header className="auth-panel-header">
          <h1>Восстановление доступа</h1>
          <p>
            {sentToEmail
              ? 'Проверьте электронную почту — мы направили ссылку для обновления пароля.'
              : 'Укажите адрес электронной почты, привязанный к вашему профилю ГУАП.'}
          </p>
        </header>

        {sentToEmail ? (
          <div className="auth-stage-enter auth-recovery-sent" key="sent">
            <div className="auth-sent-card">
              <div className="auth-sent-head">
                <span className="auth-sent-emblem" aria-hidden="true">
                  <MailCheck size={22} strokeWidth={1.9} />
                </span>
                <div>
                  <h2>Проверьте почту</h2>
                  <p className="auth-sent-address">{sentToEmail}</p>
                </div>
              </div>

              <p className="auth-sent-note">
                Если аккаунт с этим адресом зарегистрирован, мы направили ссылку для сброса пароля.
                Если письмо не появилось в течение пары минут, проверьте папку «Спам».
              </p>

              {isDemoMode && (
                <Link
                  to="/reset-password?token=demo-reset-token-guap-2026"
                  className="auth-inline-action"
                >
                  Открыть страницу смены пароля (демо)
                </Link>
              )}

              <div className="auth-sent-meta">
                {resendCount > 0 && (
                  <span className="auth-sent-resend-badge">Повторно отправлено: {resendCount}</span>
                )}
                <button
                  type="button"
                  className="auth-inline-action"
                  onClick={() => {
                    clearErrors();
                    setSentToEmail(null);
                  }}
                >
                  Указать другую почту
                </button>
              </div>
            </div>

            {errors.root?.message && (
              <div className="auth-alert" role="alert">
                <AlertCircle size={18} strokeWidth={1.85} aria-hidden="true" />
                <span>{errors.root.message}</span>
              </div>
            )}

            <div className="auth-footer-stack">
              <Button
                className="auth-submit-btn"
                onClick={() => navigate('/login', { state: { prefillEmail: sentToEmail } })}
              >
                <span>Вернуться ко входу</span>
                <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
              </Button>

              <Button
                variant="secondary"
                className="auth-action-full"
                disabled={isSubmitting}
                onClick={() => void sendRecovery(sentToEmail, true)}
              >
                {isSubmitting ? (
                  <Loader2 size={18} strokeWidth={2} className="auth-spinner" aria-hidden="true" />
                ) : (
                  <RefreshCw size={17} strokeWidth={1.8} aria-hidden="true" />
                )}
                <span>Отправить письмо повторно</span>
              </Button>
            </div>
          </div>
        ) : (
          <form
            className="auth-stage-enter auth-form-body"
            key="request"
            noValidate
            onSubmit={handleSubmit(async (values) => {
              clearErrors();
              const parsed = passwordRecoverySchema.safeParse(values);
              if (!parsed.success) {
                const message = parsed.error.issues[0]?.message ?? 'Проверьте электронную почту';
                setError('email', { message }, { shouldFocus: true });
                return;
              }
              await sendRecovery(parsed.data.email, false);
            })}
          >
            <Input
              label="Электронная почта"
              type="email"
              placeholder="name@example.ru"
              autoComplete="email"
              leadingIcon={<Mail size={18} strokeWidth={1.75} />}
              error={errors.email?.message}
              {...register('email')}
            />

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
              <span>Отправить ссылку</span>
              {!isSubmitting ? (
                <ArrowRight size={18} strokeWidth={1.85} aria-hidden="true" />
              ) : null}
            </Button>

            <Link to="/login" className="auth-secondary-action">
              <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>Вернуться ко входу</span>
            </Link>
          </form>
        )}
      </div>
    </section>
  );
}
