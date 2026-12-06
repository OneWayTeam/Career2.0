import { hasPermission } from '@career-nav/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  demoSpecialties,
  demoTrials,
  orgTrialsRepository,
  type OrgTrial,
  type TrialForm,
} from '@/services/orgTrialsRepository';
import { useAuthStore } from '@/store/authStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  SegmentedTabs,
  Skeleton,
  useToast,
} from '@/ui';
import { OrgTrialEditor } from './OrgTrialEditor';

const statuses = {
  DRAFT: { label: 'Черновик', tone: 'neutral' },
  REVIEW: { label: 'На проверке', tone: 'warning' },
  PUBLISHED: { label: 'Опубликована', tone: 'success' },
  ARCHIVED: { label: 'В архиве', tone: 'neutral' },
} as const;
const filters = [
  { value: 'all', label: 'Все' },
  { value: 'PUBLISHED', label: 'Опубликована' },
  { value: 'DRAFT', label: 'Черновик' },
];
const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeZone: 'UTC' });
const hours = new Intl.NumberFormat('ru-RU');
const classes: Record<string, string> = { SCHOOL_9: '8–9', SCHOOL_10_11: '10–11' };

export function OrgCoursesPage() {
  const { session, activeOrgSubRole } = useAuthStore();
  const orgId = session?.user.organizationId;
  const demo = session?.source === 'mock';
  const canEdit = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:manage_courses');
  const canPublish = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:publish_courses');
  const client = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [editor, setEditor] = useState<OrgTrial | 'new' | null>(null);
  const [pending, setPending] = useState(false);
  const queryKey = ['org-trials', session?.user.id, orgId, demo];
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      demo ? Promise.resolve(demoTrials) : orgTrialsRepository.list(orgId ?? '', signal),
    enabled: demo || Boolean(orgId),
    staleTime: demo ? Infinity : 0,
    retry: false,
  });

  const save = async (values: TrialForm, id?: string): Promise<{ id: string }> => {
    if (demo) {
      const { specialtyIds, ...metadata } = values;
      const savedId = id ?? crypto.randomUUID();
      const now = new Date().toISOString();
      const specialties = demoSpecialties.filter((s) => specialtyIds.includes(s.id));

      client.setQueryData<OrgTrial[]>(queryKey, (prev = []) => {
        const existing = id ? prev.find((row) => row.id === id) : undefined;
        const nextRow: OrgTrial = {
          ...metadata,
          id: savedId,
          status: existing?.status ?? 'DRAFT',
          updatedAt: now,
          isProTrial: true,
          specialties,
          _count: existing?._count ?? { lessons: 0 },
        };

        return [nextRow, ...prev.filter((row) => row.id !== savedId)];
      });

      return { id: savedId };
    }

    if (!orgId) {
      throw new Error('Организация не выбрана');
    }

    const saved = await orgTrialsRepository.save(orgId, values, id);
    await client.invalidateQueries({ queryKey });
    return { id: saved.id };
  };

  const setPublication = async (id: string, publish: boolean) => {
    let updated: { id: string; status: OrgTrial['status']; updatedAt: string };

    if (demo) {
      updated = {
        id,
        status: publish ? 'PUBLISHED' : 'DRAFT',
        updatedAt: new Date().toISOString(),
      };
    } else {
      if (!orgId) {
        throw new Error('Организация не выбрана');
      }
      updated = await orgTrialsRepository.publish(orgId, id, publish);
    }

    await client.cancelQueries({ queryKey });
    client.setQueryData<OrgTrial[]>(queryKey, (prev) =>
      prev?.map((row) =>
        row.id === updated.id
          ? { ...row, status: updated.status, updatedAt: updated.updatedAt }
          : row,
      ),
    );
  };

  const togglePublication = async (trial: OrgTrial) => {
    if (pending) return;

    const nextPublish = trial.status === 'DRAFT';
    setPending(true);

    try {
      await setPublication(trial.id, nextPublish);
      showToast({
        tone: 'success',
        message: nextPublish ? 'Профпроба опубликована' : 'Профпроба снята с публикации',
      });
    } catch {
      showToast({
        tone: 'error',
        message: nextPublish
          ? 'Не удалось опубликовать профпробу'
          : 'Не удалось снять профпробу с публикации',
      });
    } finally {
      setPending(false);
    }
  };

  const term = search.trim().toLocaleLowerCase('ru');
  const matches = query.data?.filter(
    ({ title, specialties }) =>
      title.toLocaleLowerCase('ru').includes(term) ||
      specialties.some(({ code }) => code.includes(term)),
  );

  function results(status: string) {
    if (!demo && !orgId)
      return (
        <ErrorState
          title="В профиле отсутствует организация"
          description="Обратитесь к администратору организации."
        />
      );
    if (query.isPending)
      return (
        <div aria-busy="true">
          <Skeleton />
          <p role="status">Загружаем профпробы</p>
        </div>
      );
    if (query.isError)
      return (
        <ErrorState
          title="Не удалось загрузить профпробы"
          description="Проверьте подключение и повторите попытку."
          onRetry={() => void query.refetch()}
        />
      );
    const trials = matches?.filter((trial) => status === 'all' || trial.status === status) ?? [];
    if (!trials.length)
      return (
        <EmptyState
          title={term || status !== 'all' ? 'Профпробы не найдены' : 'Пока нет профпроб'}
          description={
            term || status !== 'all'
              ? 'Измените запрос или выберите другой статус.'
              : 'Здесь появятся профпробы организации.'
          }
        />
      );
    return (
      <ul className="org-trial-list">
        {trials.map((trial) => {
          const badge = statuses[trial.status];
          return (
            <li key={trial.id}>
              <h2>{trial.title}</h2>
              <dl className="org-trial-fields">
                <div>
                  <dt>Коды СПО</dt>
                  <dd>{trial.specialties.map(({ code }) => code).join(', ') || 'Не указаны'}</dd>
                </div>
                <div>
                  <dt>Классы</dt>
                  <dd>{classes[trial.level] ?? 'Не указаны'}</dd>
                </div>
                <div>
                  <dt>Формат</dt>
                  <dd>
                    <Badge>
                      {trial.deliveryFormat === 'ONLINE' ? 'Онлайн' : 'Офлайн · Кампус ГУАП'}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt>Уроки</dt>
                  <dd>{trial._count.lessons}</dd>
                </div>
                <div>
                  <dt>Часы</dt>
                  <dd>{hours.format(trial.durationHours)}</dd>
                </div>
                <div>
                  <dt>Статус</dt>
                  <dd>
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                  </dd>
                </div>
                <div>
                  <dt>Обновлена</dt>
                  <dd>
                    <time dateTime={trial.updatedAt}>{date.format(new Date(trial.updatedAt))}</time>
                  </dd>
                </div>
              </dl>
              <div className="org-staff-actions">
                {canEdit && (
                  <Button variant="secondary" disabled={pending} onClick={() => setEditor(trial)}>
                    Редактировать
                  </Button>
                )}
                {canPublish && trial.status === 'PUBLISHED' && (
                  <Button
                    variant="quiet"
                    disabled={pending}
                    onClick={() => void togglePublication(trial)}
                  >
                    Снять с публикации
                  </Button>
                )}
                {canPublish &&
                  trial.status === 'DRAFT' &&
                  (trial._count.lessons > 0 ? (
                    <Button disabled={pending} onClick={() => void togglePublication(trial)}>
                      Опубликовать
                    </Button>
                  ) : (
                    <p>Добавьте хотя бы один урок для публикации</p>
                  ))}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <Card>
      <div className="org-trial-toolbar">
        <h1>Профпробы</h1>
        {canEdit && (orgId || demo) && (
          <Button disabled={pending} onClick={() => setEditor('new')}>
            <Plus aria-hidden="true" size={16} />
            Создать профпробу
          </Button>
        )}
      </div>
      <div className="org-staff-controls">
        <Input
          type="search"
          label="Поиск по названию или коду СПО"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <SegmentedTabs
          label="Статус профпробы"
          value={filter}
          onChange={setFilter}
          tabs={filters.map((tab) => ({
            ...tab,
            content: tab.value === filter ? results(tab.value) : null,
          }))}
        />
      </div>
      {editor ? (
        <OrgTrialEditor
          orgId={orgId ?? ''}
          demo={demo}
          trial={editor === 'new' ? undefined : editor}
          close={() => setEditor(null)}
          save={save}
          changePublication={setPublication}
          canPublish={canPublish}
        />
      ) : null}
    </Card>
  );
}
