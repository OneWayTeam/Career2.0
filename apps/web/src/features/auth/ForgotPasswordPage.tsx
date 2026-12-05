import { passwordRecoverySchema } from '@career-nav/shared-validation';
import { ArrowLeft, MailCheck, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { authRepository } from '@/services/authRepository';
import { isDemoMode } from '@/store/authStore';
import { BrandLogo, Button, Card, Input, useToast } from '@/ui';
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
      showToast({ tone: 'success', message: 'Письмо с инструкцией отправлено' });
    } catch (error) {
      const message = formatAuthError(error);
      setError('root', { message });
      showToast({ tone: 'error', message });
    } finally {
      setIsSubmitting(false);
    }
  }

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
            <h1>Восстановление доступа</h1>
            <p>Отправим ссылку для сброса пароля на вашу электронную почту</p>
          </div>

          {sentToEmail ? (
            <div className="auth-form">
              <Card variant="goal">
                <div className="auth-success-header">
                  <MailCheck
                    size={20}
                    strokeWidth={1.75}
                    className="auth-success-icon"
                    aria-hidden="true"
                  />
                  <h2>Письмо отправлено</h2>
                </div>
                <p>
                  Инструкция по смене пароля направлена на адрес {sentToEmail}. Проверьте папку
                  «Входящие» и «Спам».
                </p>
                {resendCount > 0 && (
                  <p className="auth-success-resend">Повторно отправлено: {resendCount}</p>
                )}
              </Card>

              {errors.root?.message && (
                <p className="auth-error" role="alert">
                  {errors.root.message}
                </p>
              )}

              <Button
                variant="secondary"
                disabled={isSubmitting}
                onClick={() => void sendRecovery(sentToEmail, true)}
              >
                <RefreshCw size={18} strokeWidth={1.75} aria-hidden="true" />
                Отправить письмо повторно
              </Button>

              <Button
                onClick={() => navigate('/login', { state: { prefillEmail: sentToEmail } })}
              >
                Вернуться ко входу
              </Button>
            </div>
          ) : (
            <form
              className="auth-form"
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
                placeholder="Email"
                autoComplete="email"
                error={errors.email?.message}
                {...register('email')}
              />

              {errors.root?.message && (
                <p className="auth-error" role="alert">
                  {errors.root.message}
                </p>
              )}

              <Button type="submit" disabled={isSubmitting}>
                Отправить ссылку
              </Button>

              <div className="auth-links">
                <Link to="/login">Вернуться ко входу</Link>
              </div>
            </form>
          )}
        </div>
      </Card>
    </div>
  );
}
