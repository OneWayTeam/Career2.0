import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  orgGroupsRepository as repository,
  type GroupStudent,
  type SchoolGroup,
} from '@/services/orgGroupsRepository';
import { useAuthStore } from '@/store/authStore';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Input, Skeleton, useToast } from '@/ui';
import { OrgPageBanner } from './OrgPageBanner';
import './org-groups.css';

const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
const studentsKey = (orgId: string, userId: string, groupId: string) => [
  'org-group-students',
  orgId,
  userId,
  groupId,
];

function GroupEditor({
  group,
  orgId,
  onSaved,
  onCancel,
}: {
  group?: SchoolGroup;
  orgId: string;
  onSaved: (group: SchoolGroup) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(group?.name ?? '');
  const save = useMutation({
    mutationFn: () => repository.save(orgId, name.trim(), group?.id),
    onSuccess: onSaved,
  });
  return (
    <form
      className="org-groups-stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (!save.isPending && name.trim().length >= 2) save.mutate();
      }}
    >
      <Input
        label="Название класса"
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
        placeholder="ГБОУ СОШ № 321 · 9А"
        required
        minLength={2}
        maxLength={160}
      />
      {save.isError && <p role="alert">Не удалось сохранить класс. Попробуйте ещё раз.</p>}
      <div className="org-groups-actions">
        <Button type="submit" disabled={name.trim().length < 2 || save.isPending}>
          Сохранить класс
        </Button>
        <Button variant="quiet" disabled={save.isPending} onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </form>
  );
}

function StudentCard({
  student,
  orgId,
  groupId,
  userId,
}: {
  student: GroupStudent;
  orgId: string;
  groupId: string;
  userId: string;
}) {
  const client = useQueryClient();
  const { showToast } = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const content = draft ?? student.curatorNote?.content ?? '';
  const save = useMutation({
    mutationFn: () =>
      repository.saveNote(
        orgId,
        groupId,
        student.studentId,
        content.trim(),
        student.curatorNote?.id,
      ),
    onSuccess: async (curatorNote) => {
      await client.cancelQueries({ queryKey: studentsKey(orgId, userId, groupId) });
      client.setQueryData<{ students: GroupStudent[] }>(
        studentsKey(orgId, userId, groupId),
        (data) =>
          data && {
            students: data.students.map((item) =>
              item.studentId === student.studentId ? { ...item, curatorNote } : item,
            ),
          },
      );
      setDraft(null);
      showToast({ tone: 'success', message: 'Заметка сохранена' });
    },
  });
  return (
    <Card className="org-student-card">
      <div className="org-student-head">
        <Avatar name={student.fullName || student.email} size="sm" />
        <div className="org-student-identity">
          <h3>{student.fullName || student.email}</h3>
          <p className="org-student-activity">
            Последняя активность:{' '}
            {student.lastActivityAt ? date.format(new Date(student.lastActivityAt)) : 'нет данных'}
          </p>
        </div>
      </div>
      <h4>Профпробы</h4>
      {student.trials.length ? (
        <ul className="org-student-trials">
          {student.trials.map((trial) => (
            <li key={trial.id}>
              {trial.title}{' '}
              <Badge tone={trial.status === 'COMPLETED' ? 'success' : 'info'}>
                {trial.status === 'COMPLETED' ? 'Пройдена' : 'В процессе'}
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p>Нет активных или пройденных профпроб.</p>
      )}
      <h4>Интерес к специальностям СПО</h4>
      {student.specialties.length ? (
        <ul>
          {student.specialties.map((specialty) => (
            <li key={specialty.id}>{specialty.title}</li>
          ))}
        </ul>
      ) : (
        <p>Нет выбранной специальности или рекомендаций.</p>
      )}
      <form
        className="org-groups-stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!save.isPending && content.trim().length >= 2) save.mutate();
        }}
      >
        <label className="org-groups-stack">
          Заметка куратора
          <textarea
            value={content}
            maxLength={4000}
            minLength={2}
            disabled={save.isPending}
            onChange={(event) => setDraft(event.currentTarget.value)}
          />
        </label>
        {save.isError && <p role="alert">Не удалось сохранить заметку. Попробуйте ещё раз.</p>}
        <div>
          <Button
            type="submit"
            variant="secondary"
            disabled={draft === null || content.trim().length < 2 || save.isPending}
          >
            Сохранить заметку
          </Button>
        </div>
      </form>
    </Card>
  );
}

function GroupStudents({
  orgId,
  userId,
  group,
}: {
  orgId: string;
  userId: string;
  group: SchoolGroup;
}) {
  const query = useQuery({
    queryKey: studentsKey(orgId, userId, group.id),
    queryFn: ({ signal }) => repository.students(orgId, group.id, signal),
    retry: false,
  });
  if (query.isPending)
    return (
      <div aria-busy="true">
        <Skeleton variant="block" />
      </div>
    );
  if (query.isError)
    return (
      <ErrorState
        title="Не удалось загрузить список"
        description="Попробуйте ещё раз."
        onRetry={() => void query.refetch()}
      />
    );
  const { students } = query.data;
  if (!students.length)
    return (
      <EmptyState
        title="В классе пока нет школьников"
        description="Школьники появятся здесь после присоединения к классу."
      />
    );
  return (
    <div className="org-groups-stack">
      {students.map((student) => (
        <StudentCard
          key={student.studentId}
          student={student}
          orgId={orgId}
          groupId={group.id}
          userId={userId}
        />
      ))}
    </div>
  );
}

function GroupsWorkspace({ orgId, userId }: { orgId: string; userId: string }) {
  const [selectedId, setSelectedId] = useState<string>();
  const [editor, setEditor] = useState<'new' | SchoolGroup>();
  const client = useQueryClient();
  const { showToast } = useToast();
  const key = ['org-school-groups', orgId, userId];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => repository.list(orgId, signal),
    retry: false,
  });
  const selected = query.data?.find(({ id }) => id === selectedId) ?? query.data?.[0];

  return (
    <div className="org-groups-columns">
      <Card className="org-groups-stack">
        <h2>Классы</h2>
        <Button onClick={() => setEditor('new')}>Создать класс</Button>
        {editor && (
          <GroupEditor
            key={editor === 'new' ? 'new' : editor.id}
            group={editor === 'new' ? undefined : editor}
            orgId={orgId}
            onCancel={() => setEditor(undefined)}
            onSaved={async (saved) => {
              await client.cancelQueries({ queryKey: key });
              client.setQueryData<SchoolGroup[]>(key, (data = []) =>
                data.some(({ id }) => id === saved.id)
                  ? data.map((group) => (group.id === saved.id ? saved : group))
                  : [saved, ...data],
              );
              void client.invalidateQueries({ queryKey: key });
              setSelectedId(saved.id);
              setEditor(undefined);
              showToast({ tone: 'success', message: 'Класс сохранён' });
            }}
          />
        )}
        {query.isPending && (
          <div aria-busy="true">
            <Skeleton />
          </div>
        )}
        {query.isError && (
          <ErrorState
            title="Не удалось загрузить классы"
            description="Попробуйте ещё раз."
            onRetry={() => void query.refetch()}
          />
        )}
        {query.data?.length === 0 && <p>Создайте первый класс.</p>}
        {query.data?.map((group) => (
          <Button
            key={group.id}
            variant={selected?.id === group.id ? 'secondary' : 'quiet'}
            aria-pressed={selected?.id === group.id}
            onClick={() => {
              setSelectedId(group.id);
              setEditor(undefined);
            }}
          >
            {group.name}
          </Button>
        ))}
      </Card>
      {selected && (
        <section className="org-groups-stack">
          <div className="org-group-selected-bar">
            <h2>{selected.name}</h2>
            <Button variant="secondary" onClick={() => setEditor(selected)}>
              Редактировать класс
            </Button>
          </div>
          <GroupStudents key={selected.id} orgId={orgId} userId={userId} group={selected} />
        </section>
      )}
    </div>
  );
}

export function OrgGroupsStudentsPage() {
  const session = useAuthStore((state) => state.session);
  const orgId = session?.user.organizationId;
  return (
    <section className="org-groups-stack org-groups-page">
      <OrgPageBanner
        art="trials"
        kicker="Сопровождение школьников · Кураторство"
        title="Школьные классы-партнёры"
        description="Учебные группы, прогресс школьников по профпробам и индивидуальные заметки кураторов"
      />
      {orgId && session && session.source !== 'mock' ? (
        <GroupsWorkspace
          key={`${orgId}:${session.user.id}`}
          orgId={orgId}
          userId={session.user.id}
        />
      ) : (
        <EmptyState title="Классы недоступны" description="Войдите под аккаунтом организации." />
      )}
    </section>
  );
}
