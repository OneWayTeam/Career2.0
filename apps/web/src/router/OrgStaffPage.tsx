import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { demoStaff, orgStaffRepository, type OrgStaffMember } from '@/services/orgStaffRepository';
import { useAuthStore } from '@/store/authStore';
import { Badge, Button, Card, EmptyState, ErrorState, FilterChips, Input, Skeleton } from '@/ui';
import { OrgStaffDialog, type StaffAction } from './OrgStaffDialog';
import { subRoleNames } from './roles';
import { OrgPageBanner } from './OrgPageBanner';
import './org-staff-page.css';

const filters = Object.entries(subRoleNames).map(([value, label]) => ({ value, label }));
const statuses = {
  ACTIVE: { label: 'Активен', tone: 'success' },
  INVITED: { label: 'Ожидает', tone: 'warning' },
  DEACTIVATED: { label: 'Отключён', tone: 'neutral' },
} as const;
const formatDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeZone: 'UTC' });

function StaffRow({
  member,
  onAction,
}: {
  member: OrgStaffMember;
  onAction: (action: StaffAction) => void;
}) {
  const status = statuses[member.status];
  return (
    <li className="org-team-row">
      <dl className="org-team-row-fields">
        <div className="org-team-person">
          <dt>Сотрудник</dt>
          <dd className="org-team-name">
            <strong>{member.user.fullName}</strong>
          </dd>
          <dd className="org-team-email">{member.user.email}</dd>
        </div>
        <div>
          <dt>Подроли</dt>
          <dd className="org-team-roles">
            {member.subRoles.length ? (
              member.subRoles.map((role) => <Badge key={role}>{subRoleNames[role]}</Badge>)
            ) : (
              <span className="org-team-empty-roles">Подроли не назначены</span>
            )}
          </dd>
        </div>
        <div className="org-team-date">
          <dt>Дата добавления</dt>
          <dd>
            <time dateTime={member.invitedAt}>{formatDate.format(new Date(member.invitedAt))}</time>
          </dd>
        </div>
        <div className="org-team-status">
          <dt>Статус</dt>
          <dd>
            <Badge tone={status.tone}>{status.label}</Badge>
          </dd>
        </div>
      </dl>
      {member.status !== 'DEACTIVATED' && (
        <div className="org-team-actions">
          <Button variant="secondary" onClick={() => onAction({ kind: 'edit', member })}>
            Изменить подроли
          </Button>
          <Button variant="quiet" onClick={() => onAction({ kind: 'deactivate', member })}>
            {member.status === 'INVITED' ? 'Отозвать приглашение' : 'Отключить доступ'}
          </Button>
        </div>
      )}
    </li>
  );
}

export function OrgStaffPage() {
  const session = useAuthStore((state) => state.session);
  const orgId = session?.user.organizationId;
  const demo = session?.source === 'mock';
  const queryClient = useQueryClient();
  const [action, setAction] = useState<StaffAction | null>(null);
  const [mockStaff, setMockStaff] = useState(demoStaff);
  const [search, setSearch] = useState('');
  const [roles, setRoles] = useState<string[]>([]);

  const queryKey = ['org-team', session?.user.id, orgId];
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => {
      if (!orgId) throw new Error('В профиле отсутствует организация');
      return orgStaffRepository.list(orgId, signal);
    },
    enabled: !demo && Boolean(orgId),
    retry: false,
  });
  const staff = demo ? mockStaff : query.data;
  const normalized = search.trim().toLocaleLowerCase('ru');
  const results = staff?.filter(
    ({ user, subRoles }) =>
      (user.fullName.toLocaleLowerCase('ru').includes(normalized) ||
        user.email.toLowerCase().includes(normalized)) &&
      (roles.length === 0 || subRoles.some((role) => roles.includes(role))),
  );

  function reset() {
    setSearch('');
    setRoles([]);
  }

  function applySaved(saved: OrgStaffMember | undefined, removedId?: string) {
    if (demo) {
      setMockStaff((current) => {
        if (removedId) return current.filter((item) => item.id !== removedId);
        if (!saved) return current;
        const exists = current.some((item) => item.id === saved.id);
        if (exists) return current.map((item) => (item.id === saved.id ? saved : item));
        const withoutSamePending = current.filter(
          (item) =>
            !(
              item.status === 'INVITED' &&
              item.user.email.toLowerCase() === saved.user.email.toLowerCase()
            ),
        );
        return [...withoutSamePending, saved];
      });
      return;
    }

    if (removedId) {
      queryClient.setQueryData<OrgStaffMember[]>(queryKey, (current) =>
        current?.filter((item) => item.id !== removedId),
      );
    } else if (saved) {
      queryClient.setQueryData<OrgStaffMember[]>(queryKey, (current) => {
        if (!current) return [saved];
        const exists = current.some((item) => item.id === saved.id);
        if (exists) return current.map((item) => (item.id === saved.id ? saved : item));
        const withoutSamePending = current.filter(
          (item) =>
            !(
              item.status === 'INVITED' &&
              item.user.email.toLowerCase() === saved.user.email.toLowerCase()
            ),
        );
        return [...withoutSamePending, saved];
      });
    }
    void queryClient.invalidateQueries({ queryKey });
  }

  const isSelf =
    action !== null &&
    action.kind !== 'invite' &&
    (Boolean(action.member.user.id && action.member.user.id === session?.user.id) ||
      action.member.user.email.toLowerCase() === session?.user.email.toLowerCase());

  return (
    <div className="org-team">
      <OrgPageBanner
        art="org"
        kicker="Команда организации · Права доступа"
        title="Сотрудники"
        description={
          demo
            ? 'Демо-данные · Управление подролями и приглашениями сотрудников организации'
            : 'Управление подролями, приглашениями и доступом сотрудников к разделам кабинета'
        }
        actions={
          orgId ? (
            <Button onClick={() => setAction({ kind: 'invite' })}>Пригласить сотрудника</Button>
          ) : undefined
        }
      />

      <Card>
        <div className="org-team-controls">
          <div className="org-team-search-field">
            <Input
              label="Поиск по имени или email"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              leadingIcon={
                <span className="org-team-search-icon">
                  <Search size={16} aria-hidden="true" />
                </span>
              }
            />
          </div>
          <div className="org-team-filter-group">
            <span className="org-team-filter-label" aria-hidden="true">
              Подроли
            </span>
            <div className="org-team-filters">
              <FilterChips
                label="Подроли сотрудников"
                options={filters}
                value={roles}
                onChange={setRoles}
              />
            </div>
          </div>
        </div>
      </Card>

      {!demo && (!orgId || query.isError) && (
        <ErrorState
          title="Реестр недоступен"
          description={
            orgId ? 'Не удалось загрузить список сотрудников' : 'В профиле отсутствует организация'
          }
          onRetry={orgId ? () => void query.refetch() : undefined}
        />
      )}
      {!demo && orgId && query.isPending && !query.isError && <Skeleton />}
      {results && (
        <Card>
          {results.length ? (
            <div className="org-team-directory">
              <div className="org-team-directory-head">
                <h2 className="org-team-directory-title">Реестр сотрудников</h2>
                <span className="org-team-directory-count">{results.length}</span>
              </div>
              <div className="org-team-table">
                <div className="org-team-columns-head" aria-hidden="true">
                  <span>Сотрудник</span>
                  <span>Подроли</span>
                  <span>Дата добавления</span>
                  <span>Статус</span>
                  <span className="org-team-columns-actions">Действия</span>
                </div>
                <ul aria-label="Реестр сотрудников" className="org-team-list">
                  {results.map((member) => (
                    <StaffRow key={member.id} member={member} onAction={setAction} />
                  ))}
                </ul>
              </div>
            </div>
          ) : normalized || roles.length > 0 ? (
            <EmptyState
              title="Сотрудники не найдены"
              description="Измените запрос или сбросьте фильтры"
              action={
                <Button variant="secondary" onClick={reset}>
                  Сбросить поиск и фильтры
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="Сотрудников пока нет"
              description="Добавленные сотрудники появятся в реестре"
            />
          )}
        </Card>
      )}
      {action && orgId && (
        <OrgStaffDialog
          action={action}
          orgId={orgId}
          demo={demo}
          isSelf={isSelf}
          onlyAdmin={
            action.kind !== 'invite' &&
            action.member.status === 'ACTIVE' &&
            action.member.subRoles.includes('ORG_ADMIN') &&
            staff?.filter(
              (member) => member.status === 'ACTIVE' && member.subRoles.includes('ORG_ADMIN'),
            ).length === 1
          }
          onClose={() => setAction(null)}
          onSaved={applySaved}
        />
      )}
    </div>
  );
}
