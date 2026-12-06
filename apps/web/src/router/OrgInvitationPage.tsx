import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { orgStaffRepository } from '@/services/orgStaffRepository';
import { useAuthStore } from '@/store/authStore';
import { Button, Card } from '@/ui';

export const invitationPath = /^\/org-invitation#[A-Za-z0-9_-]{16,256}$/;

export function OrgInvitationPage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { user, status, logout } = useAuthStore();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const returnTo = '/org-invitation' + hash;
  const valid = invitationPath.test(returnTo);

  async function accept() {
    setBusy(true);
    setError('');
    try {
      await orgStaffRepository.accept(hash.slice(1));
      setAccepted(true);
    } catch {
      setError('Не удалось принять приглашение. Проверьте адрес аккаунта и срок действия ссылки.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="session-panel">
      <Card>
        <h1>Приглашение в организацию</h1>
        {!valid ? (
          <p>Проверьте ссылку из письма</p>
        ) : accepted ? (
          <>
            <p>Приглашение принято. Войдите заново, чтобы открыть кабинет организации.</p>
            <Button
              onClick={() => {
                void logout()
                  .then(() => navigate('/login', { replace: true }))
                  .catch(() => setError('Не удалось выйти. Попробуйте ещё раз'));
              }}
            >
              Выйти для повторного входа
            </Button>
          </>
        ) : user ? (
          <>
            <p>Вы вошли как {user.email}</p>
            <Button disabled={busy} onClick={() => void accept()}>
              Принять приглашение
            </Button>
          </>
        ) : status === 'loading' || status === 'idle' ? (
          <p role="status">Проверяем сессию</p>
        ) : (
          <div className="auth-form">
            <p>Войдите или зарегистрируйтесь, используя адрес, на который пришло приглашение.</p>
            <Link to="/login" state={{ returnTo }}>
              Войти
            </Link>
            <Link to="/register" state={{ returnTo }}>
              Зарегистрироваться
            </Link>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </Card>
    </main>
  );
}
