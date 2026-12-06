import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { demoStaff, orgStaffRepository, type OrgStaffMember } from '@/services/orgStaffRepository';
import { useAuthStore } from '@/store/authStore';
import { Badge, Button, Card, EmptyState, ErrorState, FilterChips, Input, Skeleton } from '@/ui';
import { OrgStaffDialog, type StaffAction } from './OrgStaffDialog';
import { subRoleNames } from './roles';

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
    <li className="org-staff-row">
      <dl>
        <div>
          <dt>Сотрудник</dt>
          <dd>
            <strong>{member.user.fullName}</strong>
          </dd>
          <dd>{member.user.email}</dd>
        </div>
        <div>
          <dt>Подроли</dt>
          <dd className="org-staff-roles">
            {member.subRoles.length
              ? member.subRoles.map((role) => <Badge key={role}>{subRoleNames[role]}</Badge>)
              : 'Подроли не назначены'}
          </dd>
        </div>
        <div>
          <dt>Дата добавления</dt>
          <dd>
            <time dateTime={member.invitedAt}>{formatDate.format(new Date(member.invitedAt))}</time>
          </dd>
        </div>
        <div>
          <dt>Статус</dt>
          <dd>
            <Badge tone={status.tone}>{status.label}</Badge>
          </dd>
        </div>
      </dl>
      {member.status !== 'DEACTIVATED' && (
        <div className="org-staff-actions">
          <Button variant="secondary" onClick={() => onAction({ kind: 'edit', member })}>
            Изменить подроли
          </Button>
          <Button variant="quiet" onClick={() => onAction({ kind: 'deactivate', member })}>
            Отключить доступ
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

  const queryKey = ['org-staff', session?.user.id, orgId];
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

  return (
    <div className="org-dashboard org-staff">
      <Card>
        <h1>Сотрудники</h1>
        {orgId && (
          <Button onClick={() => setAction({ kind: 'invite' })}>Пригласить сотрудника</Button>
        )}
        {demo && <p>Демо-данные</p>}
        <div className="org-staff-controls">
          <Input
            label="Поиск по имени или email"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
          />
          <FilterChips
            label="Подроли сотрудников"
            options={filters}
            value={roles}
            onChange={setRoles}
          />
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
            <ul aria-label="Реестр сотрудников" className="org-staff-list">
              {results.map((member) => (
                <StaffRow key={member.id} member={member} onAction={setAction} />
              ))}
            </ul>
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
          onlyAdmin={
            action.kind !== 'invite' &&
            action.member.status === 'ACTIVE' &&
            action.member.subRoles.includes('ORG_ADMIN') &&
            staff?.filter(
              (member) => member.status === 'ACTIVE' && member.subRoles.includes('ORG_ADMIN'),
            ).length === 1
          }
          onClose={() => setAction(null)}
          onSaved={(member) => {
            if (demo)
              setMockStaff((current) =>
                current.map((item) => (item.id === member?.id ? member : item)),
              );
            else {
              if (member)
                queryClient.setQueryData<OrgStaffMember[]>(queryKey, (current) =>
                  current?.map((item) => (item.id === member.id ? member : item)),
                );
              void queryClient.invalidateQueries({ queryKey });
            }
          }}
        />
      )}
    </div>
  );
}
