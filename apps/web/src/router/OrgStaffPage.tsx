import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { demoStaff, orgStaffRepository, type OrgStaffMember } from '@/services/orgStaffRepository';
import { useAuthStore } from '@/store/authStore';
import { Badge, Button, Card, EmptyState, ErrorState, FilterChips, Input, Skeleton } from '@/ui';
import { subRoleNames } from './roles';

const filters = Object.entries(subRoleNames).map(([value, label]) => ({ value, label }));
const statuses = {
  ACTIVE: { label: 'Активен', tone: 'success' },
  INVITED: { label: 'Ожидает', tone: 'warning' },
  DEACTIVATED: { label: 'Отключён', tone: 'neutral' },
} as const;
const formatDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeZone: 'UTC' });

function StaffRow({ member }: { member: OrgStaffMember }) {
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
    </li>
  );
}

export function OrgStaffPage() {
  const session = useAuthStore((state) => state.session);
  const orgId = session?.user.organizationId;
  const demo = session?.source === 'mock';
  const [search, setSearch] = useState('');
  const [roles, setRoles] = useState<string[]>([]);

  const query = useQuery({
    queryKey: ['org-staff', session?.user.id, orgId],
    queryFn: ({ signal }) => {
      if (!orgId) throw new Error('В профиле отсутствует организация');
      return orgStaffRepository.list(orgId, signal);
    },
    enabled: !demo && Boolean(orgId),
    retry: false,
  });
  const staff = demo ? demoStaff : query.data;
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
                <StaffRow key={member.id} member={member} />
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
    </div>
  );
}
