import type { OrgSubRole } from '@career-nav/shared-types';
import { staffInvitationSchema, staffSubRolesSchema } from '@career-nav/shared-validation';
import { Copy, Mail } from 'lucide-react';
import type { FormEvent } from 'react';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { orgStaffRepository, type OrgStaffMember } from '@/services/orgStaffRepository';
import { useAuthStore } from '@/store/authStore';
import { Button, Input, Modal, useToast } from '@/ui';
import { subRoleNames } from './roles';

export type StaffAction =
  { kind: 'invite' } | { kind: 'edit' | 'deactivate'; member: OrgStaffMember };

const details: Record<OrgSubRole, string> = {
  ORG_ADMIN: 'Сотрудники, приглашения и настройки организации',
  METHODIST: 'Подготовка и публикация профпроб',
  TEACHER_REVIEWER: 'Проверка работ и обратная связь',
  CURATOR: 'Школьные группы и прогресс участников',
  ADMISSIONS_CAREER: 'Заявки и проходные баллы',
};

export function OrgStaffDialog({
  action,
  orgId,
  demo,
  isSelf,
  onlyAdmin,
  onClose,
  onSaved,
}: {
  action: StaffAction;
  orgId: string;
  demo: boolean;
  isSelf: boolean;
  onlyAdmin: boolean;
  onClose: () => void;
  onSaved: (member?: OrgStaffMember, removedId?: string) => void;
}) {
  const invite = action.kind === 'invite';
  const deactivate = action.kind === 'deactivate';
  const isRevokeInvite = deactivate && action.member.status === 'INVITED';
  const navigate = useNavigate();
  const { showToast } = useToast();
  const logout = useAuthStore((state) => state.logout);
  const syncOwnOrgRoles = useAuthStore((state) => state.syncOwnOrgRoles);
  const fieldPrefix = useId();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [roles, setRoles] = useState<OrgSubRole[]>(invite ? [] : action.member.subRoles);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      showToast({ tone: 'success', message: 'Ссылка на приглашение скопирована' });
    } catch {
      showToast({ tone: 'error', message: 'Не удалось скопировать ссылку' });
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (onlyAdmin && (deactivate || !roles.includes('ORG_ADMIN'))) {
      setError('Последнего активного администратора нельзя отключить или лишить подроли');
      return;
    }
    const selected = staffSubRolesSchema.safeParse(roles);
    if (!deactivate && !selected.success) {
      setError(selected.error.issues[0]?.message ?? 'Проверьте подроли');
      return;
    }
    setBusy(true);
    try {
      if (invite) {
        const payload = staffInvitationSchema.safeParse({ fullName: name, email, subRoles: roles });
        if (!payload.success) {
          setError(payload.error.issues[0]?.message ?? 'Проверьте данные');
          return;
        }
        const created = demo
          ? {
              id: `demo-invite-${Date.now()}`,
              inviteToken: 'demo-invitation',
              createdAt: new Date().toISOString(),
            }
          : await orgStaffRepository.invite(orgId, payload.data);
        setLink(
          `${window.location.origin}/org-invitation#${encodeURIComponent(created.inviteToken)}`,
        );
        onSaved({
          id: created.id ?? `invite-${Date.now()}`,
          status: 'INVITED',
          invitedAt: created.createdAt ?? new Date().toISOString(),
          subRoles: payload.data.subRoles,
          user: {
            fullName: payload.data.fullName,
            email: payload.data.email,
          },
        });
      } else if (deactivate) {
        if (!demo) await orgStaffRepository.deactivate(orgId, action.member.id);
        if (isSelf && !demo) {
          onClose();
          await logout().catch(() => undefined);
          navigate('/login', { replace: true });
          return;
        }
        if (isRevokeInvite) {
          onSaved(undefined, action.member.id);
        } else {
          onSaved({ ...action.member, status: 'DEACTIVATED' });
        }
        onClose();
      } else {
        const member = demo
          ? { ...action.member, subRoles: roles }
          : await orgStaffRepository.changeRoles(orgId, action.member.id, roles);
        if (isSelf && !demo) {
          syncOwnOrgRoles(member.subRoles);
          if (!member.subRoles.includes('ORG_ADMIN')) {
            onClose();
            navigate('/org', { replace: true });
            return;
          }
        }
        onSaved(member);
        onClose();
      }
    } catch (cause) {
      const message =
        cause instanceof Error && cause.message.includes('last active')
          ? 'Последнего активного администратора нельзя отключить или лишить подроли'
          : cause instanceof Error && cause.message.includes('already exists')
            ? 'Сотрудник с этой почтой уже состоит в организации'
            : 'Не удалось сохранить изменения. Проверьте права доступа и попробуйте ещё раз';
      setError(message);
      showToast({ tone: 'error', message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={
        invite
          ? 'Пригласить сотрудника'
          : isRevokeInvite
            ? 'Отозвать приглашение'
            : deactivate
              ? 'Отключить доступ'
              : 'Изменить подроли'
      }
    >
      {link ? (
        <div className="auth-form">
          <Input label="Ссылка на приглашение" value={link} readOnly />
          {demo ? (
            <p className="org-section-muted">Демо-ссылка. Письмо не отправляется.</p>
          ) : (
            <div className="org-invite-link-actions">
              <Button variant="secondary" onClick={() => void copyLink()}>
                <Copy size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>Скопировать ссылку</span>
              </Button>
              <a
                className="org-invite-mailto"
                href={`mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent('Приглашение в Карьерный навигатор ГУАП')}&body=${encodeURIComponent(`Здравствуйте, ${name.trim()}. Примите приглашение по ссылке: ${link}`)}`}
              >
                <Mail size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>Открыть готовое письмо</span>
              </a>
            </div>
          )}
          <Button onClick={onClose}>Готово</Button>
        </div>
      ) : (
        <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate>
          {invite && (
            <>
              <Input
                label="Имя и фамилия"
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
              />
              <Input
                label="Электронная почта"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.currentTarget.value)}
              />
            </>
          )}
          {deactivate ? (
            <p className="org-dialog-copy">
              {isRevokeInvite
                ? `Отозвать приглашение для «${action.member.user.fullName}»? Ссылка перестанет действовать.`
                : `Отключить доступ сотруднику «${action.member.user.fullName}»?`}
            </p>
          ) : (
            <fieldset className="org-role-fieldset">
              <legend className="org-role-legend">Подроли</legend>
              <div className="org-role-list">
                {Object.entries(subRoleNames).map(([key, label]) => {
                  const role = key as OrgSubRole;
                  const checked = roles.includes(role);
                  const disabled = busy || (onlyAdmin && role === 'ORG_ADMIN');
                  const inputId = `${fieldPrefix}-${role}`;
                  const detailId = `${fieldPrefix}-${role}-detail`;
                  return (
                    <div
                      key={role}
                      className="org-role-option"
                      data-checked={checked ? 'true' : undefined}
                      data-disabled={disabled ? 'true' : undefined}
                    >
                      <label className="org-role-label" htmlFor={inputId}>
                        <input
                          id={inputId}
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          aria-describedby={detailId}
                          onChange={(event) =>
                            setRoles(
                              event.currentTarget.checked
                                ? [...roles, role]
                                : roles.filter((value) => value !== role),
                            )
                          }
                        />
                        <span>{label}</span>
                      </label>
                      <p id={detailId} className="org-role-detail">
                        {details[role]}
                      </p>
                    </div>
                  );
                })}
              </div>
            </fieldset>
          )}
          {onlyAdmin && (
            <p className="org-dialog-note">
              В организации должен остаться хотя бы один активный администратор
            </p>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy || (deactivate && onlyAdmin)}>
            {invite
              ? 'Создать приглашение'
              : isRevokeInvite
                ? 'Подтвердить отзыв'
                : deactivate
                  ? 'Подтвердить отключение'
                  : 'Сохранить'}
          </Button>
        </form>
      )}
    </Modal>
  );
}
