import type { FormEvent } from 'react';
import { useState } from 'react';
import type { OrgSubRole } from '@career-nav/shared-types';
import { staffInvitationSchema, staffSubRolesSchema } from '@career-nav/shared-validation';
import { orgStaffRepository, type OrgStaffMember } from '@/services/orgStaffRepository';
import { Button, Input, Modal } from '@/ui';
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
  onlyAdmin,
  onClose,
  onSaved,
}: {
  action: StaffAction;
  orgId: string;
  demo: boolean;
  onlyAdmin: boolean;
  onClose: () => void;
  onSaved: (member?: OrgStaffMember) => void;
}) {
  const invite = action.kind === 'invite';
  const deactivate = action.kind === 'deactivate';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [roles, setRoles] = useState<OrgSubRole[]>(invite ? [] : action.member.subRoles);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');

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
        const token = demo
          ? 'demo-invitation'
          : (await orgStaffRepository.invite(orgId, payload.data)).inviteToken;
        setLink(`${window.location.origin}/org-invitation#${encodeURIComponent(token)}`);
      } else if (deactivate) {
        if (!demo) await orgStaffRepository.deactivate(orgId, action.member.id);
        onSaved({ ...action.member, status: 'DEACTIVATED' });
        onClose();
      } else {
        const member = demo
          ? { ...action.member, subRoles: roles }
          : await orgStaffRepository.changeRoles(orgId, action.member.id, roles);
        onSaved(member);
        onClose();
      }
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message.includes('last active')
          ? 'Последнего активного администратора нельзя отключить или лишить подроли'
          : 'Не удалось сохранить изменения. Проверьте права доступа и попробуйте ещё раз',
      );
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
        invite ? 'Пригласить сотрудника' : deactivate ? 'Отключить доступ' : 'Изменить подроли'
      }
    >
      {link ? (
        <div className="auth-form">
          <Input label="Ссылка на приглашение" value={link} readOnly />
          {demo ? (
            <p>Демо-ссылка. Письмо не отправляется.</p>
          ) : (
            <a
              href={`mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent('Приглашение в Карьерный навигатор ГУАП')}&body=${encodeURIComponent(`Здравствуйте, ${name.trim()}. Примите приглашение по ссылке: ${link}`)}`}
            >
              Открыть готовое письмо
            </a>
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
            <p>Отключить доступ сотруднику «{action.member.user.fullName}»?</p>
          ) : (
            <fieldset>
              <legend>Подроли</legend>
              {Object.entries(subRoleNames).map(([key, label]) => {
                const role = key as OrgSubRole;
                return (
                  <div key={role}>
                    <label>
                      <input
                        type="checkbox"
                        checked={roles.includes(role)}
                        disabled={busy || (onlyAdmin && role === 'ORG_ADMIN')}
                        onChange={(event) =>
                          setRoles(
                            event.currentTarget.checked
                              ? [...roles, role]
                              : roles.filter((value) => value !== role),
                          )
                        }
                      />
                      {label}
                    </label>
                    <p>{details[role]}</p>
                  </div>
                );
              })}
            </fieldset>
          )}
          {onlyAdmin && <p>В организации должен остаться хотя бы один активный администратор</p>}
          {error && <p role="alert">{error}</p>}
          <Button type="submit" disabled={busy || (deactivate && onlyAdmin)}>
            {invite ? 'Создать приглашение' : deactivate ? 'Подтвердить отключение' : 'Сохранить'}
          </Button>
        </form>
      )}
    </Modal>
  );
}
