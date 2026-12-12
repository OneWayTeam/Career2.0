import { ApiError } from '@career-nav/api-contracts';
import { invitedStaffRegisterSchema } from '@career-nav/shared-validation';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { env } from '@/config/env';
import { orgStaffRepository, type OrgInvitePreview } from '@/services/orgStaffRepository';
import { isDemoMode, useAuthStore } from '@/store/authStore';
import { Badge, BrandLogo, Button, Card, Input, PasswordInput } from '@/ui';
import '@/ui/aerospace-shell.css';
import { subRoleNames } from './roles';
import { ThemeSelect } from './ThemeSelect';

export const invitationPath = /^\/org-invitation#[A-Za-z0-9_-]{16,256}$/;

export function OrgInvitationPage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { user, status, logout, refreshSession, registerInvitedStaff } = useAuthStore();
  const [preview, setPreview] = useState<OrgInvitePreview | null>(null);
  const [previewInvalid, setPreviewInvalid] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const returnTo = '/org-invitation' + hash;
  const valid = invitationPath.test(returnTo);
  const token = valid ? decodeURIComponent(hash.slice(1)) : '';

  useEffect(() => {
    if (!valid || isDemoMode || !token) return;
    let active = true;
    void orgStaffRepository
      .preview(token)
      .then((info) => {
        if (!active) return;
        setPreview(info);
        setPreviewInvalid(false);
        if (info.recipientName) setFullName((current) => current || info.recipientName || '');
        if (info.recipientEmail) setEmail((current) => current || info.recipientEmail || '');
      })
      .catch((cause) => {
        if (!active) return;
        if (cause instanceof ApiError && [400, 403, 404, 410].includes(cause.statusCode)) {
          setPreviewInvalid(true);
        }
      });
    return () => {
      active = false;
    };
  }, [valid, token]);

  const emailMismatch = Boolean(
    user &&
    preview?.recipientEmail &&
    user.email.trim().toLowerCase() !== preview.recipientEmail.trim().toLowerCase(),
  );

  async function accept() {
    setBusy(true);
    setError('');
    try {
      await orgStaffRepository.accept(token);
      try {
        await refreshSession();
        if (useAuthStore.getState().user?.role === 'ORGANIZATION') {
          navigate('/org', { replace: true });
          return;
        }
      } catch {
        // Fallback to manual re-login prompt when refresh cookie is unavailable
      }
      setAccepted(true);
    } catch {
      setError('Не удалось принять приглашение. Проверьте адрес аккаунта и срок действия ссылки.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRegisterAndAccept(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const parsed = invitedStaffRegisterSchema.safeParse({
      fullName,
      email: preview?.recipientEmail ?? email,
      password,
      confirmPassword,
      privacyAccepted,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Проверьте данные формы');
      return;
    }
    setBusy(true);
    try {
      await registerInvitedStaff({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        password: parsed.data.password,
        inviteToken: token,
      });
      navigate('/org', { replace: true });
    } catch (cause) {
      if (cause instanceof ApiError && cause.statusCode === 409) {
        setError('Аккаунт с этой почтой уже существует. Войдите, чтобы принять приглашение.');
      } else if (cause instanceof ApiError && cause.statusCode === 403) {
        setError('Приглашение оформлено на другой адрес электронной почты.');
      } else {
        setError('Не удалось завершить регистрацию по приглашению. Попробуйте ещё раз.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSwitchAccount() {
    setBusy(true);
    setError('');
    try {
      await logout();
    } catch {
      setError('Не удалось выйти из аккаунта. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="org-invitation-page org-shell aero-shell">
      <header className="org-invitation-header">
        <Link to="/" className="ui-app-brand ui-brand" aria-label={env.appName}>
          <BrandLogo size={36} alt="" />
          <span className="ui-brand-wordmark" aria-hidden="true">
            <span>КАРЬЕРНЫЙ</span>
            <span>НАВИГАТОР ГУАП</span>
          </span>
        </Link>
        <ThemeSelect />
      </header>
      <main className="org-invitation-main">
        <Card>
          <div className="auth-form">
            <div>
              <h1>Приглашение в организацию</h1>
              {preview && (
                <p className="org-section-muted">
                  Организация: <strong>{preview.organizationName}</strong>
                </p>
              )}
            </div>
            {preview && preview.subRoles.length > 0 && (
              <div className="org-staff-roles" aria-label="Назначенные подроли">
                {preview.subRoles.map((role) => (
                  <Badge key={role}>{subRoleNames[role]}</Badge>
                ))}
              </div>
            )}
            {!valid || previewInvalid ? (
              <div className="auth-form">
                <p>
                  Проверьте ссылку из письма: приглашение недействительно или срок его действия
                  истёк.
                </p>
                <Link className="org-invite-secondary-link" to="/">
                  На главную
                </Link>
              </div>
            ) : accepted ? (
              <div className="auth-form">
                <p>Приглашение принято. Войдите заново, чтобы открыть кабинет организации.</p>
                <Button
                  disabled={busy}
                  onClick={() => {
                    void logout()
                      .then(() => navigate('/login', { replace: true }))
                      .catch(() => setError('Не удалось выйти. Попробуйте ещё раз'));
                  }}
                >
                  Выйти для повторного входа
                </Button>
              </div>
            ) : user ? (
              <div className="auth-form">
                <p>
                  Вы вошли как <strong>{user.email}</strong>
                </p>
                {emailMismatch && preview?.recipientEmail && (
                  <p className="auth-error" role="alert">
                    Приглашение адресовано на {preview.recipientEmail}. Выйдите из текущего аккаунта
                    и войдите с нужной почтой.
                  </p>
                )}
                <div className="org-invite-actions">
                  <Button disabled={busy || emailMismatch} onClick={() => void accept()}>
                    Принять приглашение
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void handleSwitchAccount()}
                  >
                    Выйти и сменить аккаунт
                  </Button>
                </div>
              </div>
            ) : status === 'loading' || status === 'idle' ? (
              <p role="status">Проверяем сессию</p>
            ) : (
              <form
                className="auth-form"
                onSubmit={(event) => void handleRegisterAndAccept(event)}
                noValidate
              >
                <p className="org-section-muted">
                  Создайте аккаунт сотрудника или войдите, если у вас уже есть учётная запись с
                  адресом приглашения.
                </p>
                <Input
                  label="Имя и фамилия"
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.currentTarget.value)}
                />
                <Input
                  label="Электронная почта"
                  type="email"
                  autoComplete="email"
                  value={preview?.recipientEmail ?? email}
                  readOnly={Boolean(preview?.recipientEmail)}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                />
                <PasswordInput
                  label="Пароль"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.currentTarget.value)}
                />
                <PasswordInput
                  label="Подтверждение пароля"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.currentTarget.value)}
                />
                <label className="auth-check">
                  <input
                    type="checkbox"
                    checked={privacyAccepted}
                    onChange={(event) => setPrivacyAccepted(event.currentTarget.checked)}
                  />
                  <span>Принимаю политику конфиденциальности ГУАП</span>
                </label>
                <Button type="submit" disabled={busy || isDemoMode}>
                  Создать аккаунт и принять приглашение
                </Button>
                <div className="org-invite-footer">
                  <span>Уже есть аккаунт?</span>
                  <Link
                    to="/login"
                    state={{
                      returnTo,
                      ...(preview?.recipientEmail ? { prefillEmail: preview.recipientEmail } : {}),
                    }}
                  >
                    Войти
                  </Link>
                </div>
              </form>
            )}
            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </Card>
      </main>
    </div>
  );
}
