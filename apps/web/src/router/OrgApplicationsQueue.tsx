import { ApiError } from '@career-nav/api-contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { orgAdmissionsRepository } from '@/services/orgAdmissionsRepository';
import {
  editableApplicationStatuses,
  orgApplicationsRepository as repository,
  type EditableApplicationStatus,
  type OrgApplication,
} from '@/services/orgApplicationsRepository';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Skeleton,
  useToast,
} from '@/ui';

const statuses = {
  PENDING: { label: 'Новая', tone: 'info' },
  IN_REVIEW: { label: 'На рассмотрении', tone: 'warning' },
  RECOMMENDED: { label: 'Рекомендована', tone: 'success' },
  REJECTED: { label: 'Отклонена', tone: 'error' },
  CONFIRMED: { label: 'Зачислен', tone: 'success' },
} as const;
const gpa = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pageSize = 20;
type EditableApplication = OrgApplication & { status: EditableApplicationStatus };

function ApplicationEditor({
  item,
  orgId,
  onSaved,
  onClose,
  onStale,
}: {
  item: EditableApplication;
  orgId: string;
  onSaved: () => void;
  onClose: () => void;
  onStale: () => void;
}) {
  const { showToast } = useToast();
  const [status, setStatus] = useState(item.status);
  const [comment, setComment] = useState('');
  const mutation = useMutation({
    mutationFn: () =>
      repository.update(orgId, item.id, {
        expectedStatus: item.status,
        status,
        comment: comment.trim(),
      }),
    onSuccess: onSaved,
    onError: (error) => {
      if (error instanceof ApiError && error.statusCode === 409) {
        onStale();
        showToast({ tone: 'error', message: 'Статус заявки уже изменился. Обновите список' });
        return;
      }
      showToast({ tone: 'error', message: 'Не удалось обновить статус заявки' });
    },
  });
  const conflict = mutation.error instanceof ApiError && mutation.error.statusCode === 409;
  return (
    <Modal
      open
      title="Изменить статус заявки"
      onClose={() => {
        if (!mutation.isPending) onClose();
      }}
    >
      <form
        className="org-admissions-stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!mutation.isPending && !conflict && status !== item.status && comment.trim())
            mutation.mutate();
        }}
      >
        <p>
          {item.fullName ?? 'Абитуриент'} · {item.specialty.title}
        </p>
        <label className="ui-field">
          Статус заявки
          <select
            className="ui-theme-select"
            value={status}
            disabled={mutation.isPending || conflict}
            onChange={(event) => {
              const next = editableApplicationStatuses.find(
                (value) => value === event.currentTarget.value,
              );
              if (next) setStatus(next);
            }}
          >
            {editableApplicationStatuses.map((value) => (
              <option key={value} value={value}>
                {statuses[value].label}
              </option>
            ))}
          </select>
        </label>
        <label className="ui-field">
          Комментарий для абитуриента
          <textarea
            rows={4}
            maxLength={1000}
            required
            disabled={mutation.isPending || conflict}
            value={comment}
            onChange={(event) => setComment(event.currentTarget.value)}
          />
        </label>
        {mutation.isError && (
          <p role="alert">
            {conflict
              ? 'Статус уже изменился. Закройте окно и откройте заявку снова.'
              : 'Не удалось сохранить статус. Попробуйте ещё раз.'}
          </p>
        )}
        <div className="org-admissions-actions">
          <Button
            type="submit"
            disabled={mutation.isPending || conflict || status === item.status || !comment.trim()}
          >
            Сохранить статус
          </Button>
          <Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>
            Отмена
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function OrgApplicationsQueue({ orgId, userId }: { orgId: string; userId: string }) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<{
    search: string;
    status?: OrgApplication['status'];
    specialtyId?: string;
    page: number;
  }>({ search: '', page: 1 });
  const [editing, setEditing] = useState<EditableApplication>();
  const client = useQueryClient();
  const { showToast } = useToast();
  const prefix = ['org-applications', orgId, userId];
  useEffect(() => {
    const timer = window.setTimeout(
      () =>
        setFilters((previous) =>
          previous.search === search.trim()
            ? previous
            : { ...previous, search: search.trim(), page: 1 },
        ),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [search]);
  const specialties = useQuery({
    queryKey: ['org-admissions-specialties', orgId, userId],
    queryFn: ({ signal }) => orgAdmissionsRepository.list(orgId, signal),
    retry: false,
  });
  const query = useQuery({
    queryKey: [...prefix, filters],
    queryFn: ({ signal }) =>
      repository.list(orgId, { ...filters, search: filters.search || undefined }, signal),
    retry: false,
  });
  const total = query.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = filters.page;
  useEffect(() => {
    if (query.isSuccess && page > pages) {
      setFilters((previous) => ({ ...previous, page: pages }));
    }
  }, [page, pages, query.isSuccess]);

  return (
    <section className="org-admissions-stack" aria-labelledby="applications-heading">
      <h2 id="applications-heading">Заявки абитуриентов</h2>
      <Card className="org-admissions-actions org-admissions-filters">
        <Input
          label="Поиск по ФИО"
          type="search"
          maxLength={120}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <label>
          Специальность
          <select
            className="ui-theme-select"
            value={filters.specialtyId ?? ''}
            disabled={!specialties.isSuccess}
            onChange={(event) => {
              const specialtyId = event.currentTarget.value || undefined;
              setFilters((previous) => ({ ...previous, specialtyId, page: 1 }));
            }}
          >
            <option value="">Все специальности</option>
            {specialties.data
              ?.filter(({ level }) => level === 'SPO')
              .map(({ id, title, code }) => (
                <option key={id} value={id}>
                  {code} · {title}
                </option>
              ))}
          </select>
        </label>
        {specialties.isError && (
          <Button variant="secondary" onClick={() => void specialties.refetch()}>
            Повторить загрузку специальностей
          </Button>
        )}
        <label>
          Статус
          <select
            className="ui-theme-select"
            value={filters.status ?? ''}
            onChange={(event) => {
              const status = (Object.keys(statuses) as OrgApplication['status'][]).find(
                (key) => key === event.currentTarget.value,
              );
              setFilters((previous) => ({ ...previous, status, page: 1 }));
            }}
          >
            <option value="">Все статусы</option>
            {Object.entries(statuses).map(([key, { label }]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </Card>
      {query.isPending && (
        <div aria-busy="true">
          <Skeleton variant="block" />
        </div>
      )}
      {query.isError && (
        <ErrorState
          title="Не удалось загрузить заявки"
          description="Попробуйте ещё раз."
          onRetry={() => void query.refetch()}
        />
      )}
      {query.isSuccess && !query.data.items.length && (
        <EmptyState
          title="Заявки не найдены"
          description="Измените фильтры или поисковый запрос."
        />
      )}
      <div className="org-admissions-grid">
        {query.data?.items.map((item) => (
          <Card key={item.id} className="org-app-card">
            <header className="org-app-card-head">
              <div className="org-staff-identity">
                <Avatar name={item.fullName ?? 'Абитуриент'} size="sm" />
                <div className="org-staff-person">
                  <h3>{item.fullName ?? 'Имя не указано'}</h3>
                  <span>
                    {item.specialty.code} · {item.specialty.title} ·{' '}
                    {item.fundingType === 'BUDGET' ? 'Бюджет' : 'Контракт'}
                  </span>
                </div>
              </div>
              <Badge tone={statuses[item.status].tone}>{statuses[item.status].label}</Badge>
            </header>

            <div className="org-app-card-meta">
              <p>
                {item.certificateGpa === null ? 'Балл заявки' : 'Средний балл аттестата'}:{' '}
                <strong>{gpa.format(item.certificateGpa ?? item.gpa)}</strong>
              </p>
              <p>
                Пройденные профпробы:{' '}
                {item.completedTrials.length
                  ? item.completedTrials.map(({ title }) => title).join(', ')
                  : 'Нет завершённых проб'}
              </p>
              {item.reviewerComment && item.status !== 'PENDING' && (
                <p className="org-app-comment">Комментарий: {item.reviewerComment}</p>
              )}
            </div>

            {item.status !== 'CONFIRMED' && (
              <div className="org-app-card-foot">
                <Button
                  variant="secondary"
                  aria-label={`Изменить статус заявки: ${item.fullName ?? 'абитуриент'}`}
                  onClick={() => {
                    if (item.status !== 'CONFIRMED') setEditing({ ...item, status: item.status });
                  }}
                >
                  Изменить статус
                </Button>
              </div>
            )}
          </Card>
        ))}
      </div>
      {query.isSuccess && pages > 1 && (
        <nav className="org-admissions-actions" aria-label="Страницы заявок">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setFilters((previous) => ({ ...previous, page: page - 1 }))}
          >
            Назад
          </Button>
          <span>
            Страница {page} из {pages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= pages}
            onClick={() => setFilters((previous) => ({ ...previous, page: page + 1 }))}
          >
            Далее
          </Button>
        </nav>
      )}
      {editing && (
        <ApplicationEditor
          item={editing}
          orgId={orgId}
          onClose={() => setEditing(undefined)}
          onStale={() => void client.invalidateQueries({ queryKey: prefix })}
          onSaved={() => {
            void client.invalidateQueries({ queryKey: prefix });
            setEditing(undefined);
            showToast({ tone: 'success', message: 'Статус заявки сохранён' });
          }}
        />
      )}
    </section>
  );
}
