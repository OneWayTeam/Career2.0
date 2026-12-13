import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Link as LinkIcon,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  orgGroupsRepository as repository,
  type GroupStudent,
  type SchoolGroup,
} from '@/services/orgGroupsRepository';
import { useAuthStore } from '@/store/authStore';
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Skeleton,
  useToast,
} from '@/ui';
import { OrgPageBanner } from './OrgPageBanner';
import './org-groups.css';

type ActivityFilter = 'ALL' | 'ACTIVE' | 'NONE';
type TrialFilter = 'ALL' | 'COMPLETED' | 'IN_PROGRESS' | 'NONE';

const EM_DASH = '—';
const dateFormatter = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });

const groupsKey = (orgId: string, userId: string) => ['org-school-groups', orgId, userId] as const;
const studentsKey = (orgId: string, userId: string, groupId: string) =>
  ['org-group-students', orgId, userId, groupId] as const;

const ACTIVITY_OPTIONS: ReadonlyArray<{ value: ActivityFilter; label: string }> = [
  { value: 'ALL', label: 'Все' },
  { value: 'ACTIVE', label: 'Есть активность' },
  { value: 'NONE', label: 'Нет данных' },
];

const TRIAL_OPTIONS: ReadonlyArray<{ value: TrialFilter; label: string }> = [
  { value: 'ALL', label: 'Все' },
  { value: 'COMPLETED', label: 'Есть пройденные' },
  { value: 'IN_PROGRESS', label: 'В процессе' },
  { value: 'NONE', label: 'Без проб' },
];

function formatPercent(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? `${Math.round(value)}%` : EM_DASH;
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function formatBooleanFlag(
  value: boolean | null | undefined,
  yesLabel: string,
  noLabel: string,
): string {
  if (value === true) return yesLabel;
  if (value === false) return noLabel;
  return EM_DASH;
}

function countKnownBoolean(
  students: readonly GroupStudent[] | undefined,
  selector: (student: GroupStudent) => boolean | null | undefined,
): string {
  if (!students) return EM_DASH;
  if (students.length === 0) return '0';
  if (!students.every((student) => typeof selector(student) === 'boolean')) return EM_DASH;
  return String(students.filter((student) => selector(student) === true).length);
}

function buildInviteUrl(inviteCode: string): string {
  const url = new URL('/student/groups/join', window.location.origin);
  url.searchParams.set('code', inviteCode);
  return url.toString();
}

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function ProgressMeter({ value, label }: { value: number; label: string }) {
  const percent = clampPercent(value);
  return (
    <div
      className="org-groups-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <span className="org-groups-progress-fill" style={{ inlineSize: `${percent}%` }} />
    </div>
  );
}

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
  const { showToast } = useToast();
  const [name, setName] = useState(group?.name ?? '');
  const save = useMutation({
    mutationFn: () => repository.save(orgId, name.trim(), group?.id),
    onSuccess: onSaved,
    onError: () => showToast({ tone: 'error', message: 'Не удалось сохранить класс' }),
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
        disabled={save.isPending}
      />
      {save.isError && (
        <p className="org-groups-error-text" role="alert">
          Не удалось сохранить класс. Попробуйте ещё раз.
        </p>
      )}
      <div className="org-groups-actions">
        <Button type="submit" disabled={name.trim().length < 2 || save.isPending}>
          Сохранить класс
        </Button>
        <Button type="button" variant="quiet" disabled={save.isPending} onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </form>
  );
}

function GroupHeaderCard({
  group,
  students,
  onRequestRotate,
}: {
  group: SchoolGroup;
  students?: readonly GroupStudent[];
  onRequestRotate: () => void;
}) {
  const { showToast } = useToast();
  const [copiedKind, setCopiedKind] = useState<'code' | 'link' | null>(null);

  const inviteCode = group.inviteCode ?? null;
  const studentsMetric =
    typeof group.studentsCount === 'number'
      ? String(group.studentsCount)
      : students
        ? String(students.length)
        : EM_DASH;
  const diagnosedMetric = countKnownBoolean(students, (student) => student.hasCompletedDiagnostics);
  const completedTrialsMetric = students
    ? String(
        students.filter((student) => student.trials.some((trial) => trial.status === 'COMPLETED'))
          .length,
      )
    : EM_DASH;
  const appliedMetric = countKnownBoolean(students, (student) => student.hasApplied);

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!inviteCode) return;
    const target = kind === 'code' ? inviteCode : buildInviteUrl(inviteCode);
    const copied = await copyText(target);
    if (!copied) {
      showToast({ tone: 'error', message: 'Не удалось скопировать в буфер обмена' });
      return;
    }
    setCopiedKind(kind);
    window.setTimeout(() => {
      setCopiedKind((current) => (current === kind ? null : current));
    }, 2000);
    showToast({
      tone: 'success',
      message: kind === 'code' ? 'Код приглашения скопирован' : 'Ссылка-приглашение скопирована',
    });
  };

  return (
    <Card className="org-groups-stack org-groups-header-card">
      <div className="org-groups-header-top">
        <div className="org-groups-stack-xs">
          <h2>{group.name}</h2>
          <p className="org-groups-muted">
            Среднее выполнение маршрута: {formatPercent(group.averageProgress)}
          </p>
        </div>
      </div>

      <div className="org-groups-invite-panel">
        <div className="org-groups-invite-meta">
          <span className="org-groups-field-label">Код приглашения</span>
          <code className="org-groups-invite-code" data-empty={!inviteCode || undefined}>
            {inviteCode ?? EM_DASH}
          </code>
        </div>
        <div className="org-groups-actions">
          <Button
            type="button"
            variant="secondary"
            disabled={!inviteCode}
            onClick={() => void handleCopy('code')}
          >
            {copiedKind === 'code' ? (
              <Check size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>Копировать код</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!inviteCode}
            onClick={() => void handleCopy('link')}
          >
            {copiedKind === 'link' ? (
              <Check size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <LinkIcon size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>Копировать ссылку</span>
          </Button>
          <Button type="button" variant="quiet" onClick={onRequestRotate}>
            <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Обновить код</span>
          </Button>
        </div>
      </div>

      <dl className="org-groups-kpis">
        <div className="org-groups-kpi">
          <dt>Школьников</dt>
          <dd>{studentsMetric}</dd>
        </div>
        <div className="org-groups-kpi">
          <dt>Прошли диагностику</dt>
          <dd>{diagnosedMetric}</dd>
        </div>
        <div className="org-groups-kpi">
          <dt>Пройдено профпроб</dt>
          <dd>{completedTrialsMetric}</dd>
        </div>
        <div className="org-groups-kpi">
          <dt>Подали заявку</dt>
          <dd>{appliedMetric}</dd>
        </div>
      </dl>
    </Card>
  );
}

function StudentDrawer({
  student,
  open,
  onClose,
  orgId,
  groupId,
  userId,
  draft,
  onDraftChange,
  onDraftSaved,
}: {
  student?: GroupStudent;
  open: boolean;
  onClose: () => void;
  orgId: string;
  groupId: string;
  userId: string;
  draft: string | null;
  onDraftChange: (studentId: string, value: string) => void;
  onDraftSaved: (studentId: string) => void;
}) {
  const client = useQueryClient();
  const { showToast } = useToast();

  const save = useMutation({
    mutationFn: (vars: { studentId: string; content: string; noteId?: string }) =>
      repository.saveNote(orgId, groupId, vars.studentId, vars.content, vars.noteId),
    onSuccess: async (curatorNote, vars) => {
      await client.cancelQueries({ queryKey: studentsKey(orgId, userId, groupId) });
      client.setQueryData<{ students: GroupStudent[] }>(
        studentsKey(orgId, userId, groupId),
        (data) =>
          data && {
            students: data.students.map((item) =>
              item.studentId === vars.studentId ? { ...item, curatorNote } : item,
            ),
          },
      );
      onDraftSaved(vars.studentId);
      showToast({ tone: 'success', message: 'Заметка сохранена' });
    },
    onError: () => showToast({ tone: 'error', message: 'Не удалось сохранить заметку' }),
  });

  const displayName = student ? student.fullName || student.email : 'Карточка школьника';
  const educationStageLabel =
    student?.educationStage === 'SCHOOL_9'
      ? '8–9 класс'
      : student?.educationStage === 'SCHOOL_10_11'
        ? '10–11 класс'
        : student?.educationStage || EM_DASH;
  const recommendations = student
    ? student.specialties.filter((specialty) => specialty.id !== student.goalSpecialty?.id)
    : [];
  const content = student ? (draft ?? student.curatorNote?.content ?? '') : '';
  const showSaveError = Boolean(
    student && save.isError && save.variables?.studentId === student.studentId,
  );

  return (
    <Drawer open={open} onClose={onClose} title={displayName} side="end">
      {student ? (
        <div className="org-groups-stack org-groups-drawer-body">
          <div className="org-groups-drawer-summary">
            <p className="org-groups-muted">{student.email}</p>
            <p className="org-groups-muted">Ступень: {educationStageLabel}</p>
            <p className="org-groups-muted">
              Последняя активность:{' '}
              {student.lastActivityAt
                ? dateFormatter.format(new Date(student.lastActivityAt))
                : 'нет данных'}
            </p>
            <dl className="org-groups-drawer-metrics">
              <div>
                <dt>Маршрут</dt>
                <dd>{formatPercent(student.roadmapCompletionPercent)}</dd>
              </div>
              <div>
                <dt>Диагностика</dt>
                <dd>
                  {formatBooleanFlag(student.hasCompletedDiagnostics, 'Пройдена', 'Не пройдена')}
                </dd>
              </div>
              <div>
                <dt>Заявка</dt>
                <dd>{formatBooleanFlag(student.hasApplied, 'Подана', 'Не подана')}</dd>
              </div>
            </dl>
          </div>

          <section className="org-groups-stack-xs" aria-labelledby="drawer-goal-heading">
            <h3 id="drawer-goal-heading">Текущая цель</h3>
            {student.goalSpecialty ? (
              <div className="org-groups-goal-box">
                <Badge tone="info">Цель СПО</Badge>
                <span>{student.goalSpecialty.title}</span>
              </div>
            ) : (
              <p className="org-groups-muted">Цель пока не выбрана.</p>
            )}
          </section>

          <section className="org-groups-stack-xs" aria-labelledby="drawer-recommendations-heading">
            <h3 id="drawer-recommendations-heading">Рекомендации</h3>
            {recommendations.length ? (
              <ul className="org-groups-list">
                {recommendations.map((specialty) => (
                  <li key={specialty.id}>{specialty.title}</li>
                ))}
              </ul>
            ) : (
              <p className="org-groups-muted">Нет рекомендаций по специальностям СПО.</p>
            )}
          </section>

          <section className="org-groups-stack-xs" aria-labelledby="drawer-trials-heading">
            <h3 id="drawer-trials-heading">История профпроб</h3>
            {student.trials.length ? (
              <ul className="org-groups-trials-list">
                {student.trials.map((trial) => (
                  <li key={trial.id} className="org-groups-trial-item">
                    <span>{trial.title}</span>
                    <Badge tone={trial.status === 'COMPLETED' ? 'success' : 'info'}>
                      {trial.status === 'COMPLETED' ? 'Пройдена' : 'В процессе'}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="org-groups-muted">Нет активных или пройденных профпроб.</p>
            )}
          </section>

          <form
            className="org-groups-stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (!save.isPending && content.trim().length >= 2) {
                save.mutate({
                  studentId: student.studentId,
                  content: content.trim(),
                  noteId: student.curatorNote?.id,
                });
              }
            }}
          >
            <label className="org-groups-stack-xs">
              <span>Заметка куратора</span>
              <textarea
                value={content}
                maxLength={4000}
                minLength={2}
                disabled={save.isPending}
                placeholder="Зафиксируйте интересы школьника, прогресс и рекомендации..."
                onChange={(event) => {
                  if (save.isError) save.reset();
                  onDraftChange(student.studentId, event.currentTarget.value);
                }}
              />
            </label>
            {showSaveError && (
              <p className="org-groups-error-text" role="alert">
                Не удалось сохранить заметку. Попробуйте ещё раз.
              </p>
            )}
            <div className="org-groups-actions">
              <Button
                type="submit"
                variant="secondary"
                disabled={draft === null || content.trim().length < 2 || save.isPending}
              >
                Сохранить заметку
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </Drawer>
  );
}

function GroupStudentsWorkspace({
  orgId,
  userId,
  group,
  onRequestRotate,
}: {
  orgId: string;
  userId: string;
  group: SchoolGroup;
  onRequestRotate: () => void;
}) {
  const [search, setSearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('ALL');
  const [trialFilter, setTrialFilter] = useState<TrialFilter>('ALL');
  const [activeStudentId, setActiveStudentId] = useState<string>();
  const [drafts, setDrafts] = useState<Record<string, string | null>>({});

  const query = useQuery({
    queryKey: studentsKey(orgId, userId, group.id),
    queryFn: ({ signal }) => repository.students(orgId, group.id, signal),
    retry: false,
  });

  const students = query.data?.students;

  const filteredStudents = useMemo(() => {
    if (!students) return [];
    const normalized = search.trim().toLowerCase();
    return students.filter((student) => {
      if (normalized) {
        const nameMatch = (student.fullName ?? '').toLowerCase().includes(normalized);
        const emailMatch = student.email.toLowerCase().includes(normalized);
        if (!nameMatch && !emailMatch) return false;
      }
      if (activityFilter === 'ACTIVE' && !student.lastActivityAt) return false;
      if (activityFilter === 'NONE' && student.lastActivityAt) return false;
      if (
        trialFilter === 'COMPLETED' &&
        !student.trials.some((trial) => trial.status === 'COMPLETED')
      ) {
        return false;
      }
      if (
        trialFilter === 'IN_PROGRESS' &&
        !student.trials.some((trial) => trial.status === 'IN_PROGRESS')
      ) {
        return false;
      }
      if (trialFilter === 'NONE' && student.trials.length > 0) return false;
      return true;
    });
  }, [activityFilter, search, students, trialFilter]);

  const activeStudent = students?.find((student) => student.studentId === activeStudentId);
  const hasFilters = Boolean(search.trim()) || activityFilter !== 'ALL' || trialFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setActivityFilter('ALL');
    setTrialFilter('ALL');
  };

  return (
    <div className="org-groups-stack">
      <GroupHeaderCard group={group} students={students} onRequestRotate={onRequestRotate} />

      {query.isPending && (
        <Card className="org-groups-stack" aria-busy="true">
          <Skeleton />
          <Skeleton variant="block" />
        </Card>
      )}

      {query.isError && (
        <ErrorState
          title="Не удалось загрузить список"
          description="Попробуйте ещё раз."
          onRetry={() => void query.refetch()}
        />
      )}

      {students && students.length === 0 && (
        <EmptyState
          title="В классе пока нет школьников"
          description="Школьники появятся здесь после присоединения к классу по коду или ссылке."
        />
      )}

      {students && students.length > 0 && (
        <Card className="org-groups-stack">
          <div className="org-groups-toolbar">
            <div className="org-groups-search-field">
              <Input
                label="Поиск школьников"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder="Имя или email школьника"
                trailingAction={
                  <span className="org-groups-search-icon" aria-hidden="true">
                    <Search size={16} strokeWidth={1.75} />
                  </span>
                }
              />
            </div>

            <div className="org-groups-filters">
              <div
                className="org-groups-filter-group"
                role="group"
                aria-label="Фильтр по активности"
              >
                <span className="org-groups-field-label">Активность</span>
                <div className="org-groups-chip-row">
                  {ACTIVITY_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="org-groups-chip"
                      aria-pressed={activityFilter === option.value}
                      onClick={() => setActivityFilter(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="org-groups-filter-group"
                role="group"
                aria-label="Фильтр по профпробам"
              >
                <span className="org-groups-field-label">Профпробы</span>
                <div className="org-groups-chip-row">
                  {TRIAL_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="org-groups-chip"
                      aria-pressed={trialFilter === option.value}
                      onClick={() => setTrialFilter(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="org-groups-stack">
              <EmptyState
                title="Школьники не найдены"
                description="Измените поисковый запрос или сбросьте активные фильтры."
              />
              {hasFilters && (
                <div className="org-groups-center-action">
                  <Button type="button" variant="secondary" onClick={resetFilters}>
                    Сбросить фильтры
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div
              className="org-groups-table-wrap"
              role="region"
              aria-label={`Школьники класса ${group.name}`}
              tabIndex={0}
            >
              <table className="org-groups-table">
                <thead>
                  <tr>
                    <th scope="col">Школьник</th>
                    <th scope="col">Маршрут</th>
                    <th scope="col">Профпробы</th>
                    <th scope="col">Цель</th>
                    <th scope="col">Активность</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student) => {
                    const completedCount = student.trials.filter(
                      (trial) => trial.status === 'COMPLETED',
                    ).length;
                    const isSelected = activeStudentId === student.studentId;
                    const primaryName = student.fullName || student.email;
                    const roadmapValue = student.roadmapCompletionPercent;

                    return (
                      <tr
                        key={student.studentId}
                        className="org-groups-table-row"
                        data-active={isSelected || undefined}
                        onClick={(event) => {
                          if (
                            event.target instanceof Element &&
                            event.target.closest('button, a, input')
                          ) {
                            return;
                          }
                          setActiveStudentId(student.studentId);
                        }}
                      >
                        <td>
                          <button
                            type="button"
                            className="org-groups-student-trigger"
                            aria-haspopup="dialog"
                            aria-expanded={isSelected}
                            onClick={() => setActiveStudentId(student.studentId)}
                          >
                            <span className="org-groups-student-name">{primaryName}</span>
                            {student.fullName && (
                              <span className="org-groups-student-email">{student.email}</span>
                            )}
                          </button>
                        </td>
                        <td className="org-groups-tabular">
                          {typeof roadmapValue === 'number' && Number.isFinite(roadmapValue) ? (
                            <div className="org-groups-cell-progress">
                              <span>{formatPercent(roadmapValue)}</span>
                              <ProgressMeter
                                value={roadmapValue}
                                label={`Выполнение маршрута: ${formatPercent(roadmapValue)}`}
                              />
                            </div>
                          ) : (
                            EM_DASH
                          )}
                        </td>
                        <td className="org-groups-tabular">
                          {student.trials.length > 0 ? (
                            <span className="org-groups-trial-summary">
                              {completedCount} из {student.trials.length}
                            </span>
                          ) : (
                            '0'
                          )}
                        </td>
                        <td>{student.goalSpecialty?.title ?? EM_DASH}</td>
                        <td className="org-groups-tabular">
                          {student.lastActivityAt
                            ? dateFormatter.format(new Date(student.lastActivityAt))
                            : 'Нет данных'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <StudentDrawer
        student={activeStudent}
        open={Boolean(activeStudent)}
        onClose={() => setActiveStudentId(undefined)}
        orgId={orgId}
        groupId={group.id}
        userId={userId}
        draft={activeStudent ? (drafts[activeStudent.studentId] ?? null) : null}
        onDraftChange={(studentId, value) =>
          setDrafts((current) => ({ ...current, [studentId]: value }))
        }
        onDraftSaved={(studentId) => setDrafts((current) => ({ ...current, [studentId]: null }))}
      />
    </div>
  );
}

function GroupsWorkspace({ orgId, userId }: { orgId: string; userId: string }) {
  const [selectedId, setSelectedId] = useState<string>();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [editor, setEditor] = useState<'new' | SchoolGroup>();
  const [rotateTarget, setRotateTarget] = useState<SchoolGroup>();
  const [deleteTarget, setDeleteTarget] = useState<SchoolGroup>();
  const [menuState, setMenuState] = useState<{
    groupId: string;
    point?: { x: number; y: number };
  }>();
  const [menuPosition, setMenuPosition] = useState<{ left: number; top: number }>({
    left: 0,
    top: 0,
  });
  const sidebarId = useId();
  const menuId = useId();
  const menuEntryRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const client = useQueryClient();
  const { showToast } = useToast();

  const key = groupsKey(orgId, userId);
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => repository.list(orgId, signal),
    retry: false,
  });

  const rotateMutation = useMutation({
    mutationFn: (groupId: string) => repository.regenerateInviteCode(orgId, groupId),
    onSuccess: async (updated, groupId) => {
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<SchoolGroup[]>(key, (data = []) =>
        data.map((item) => (item.id === groupId ? { ...item, ...updated } : item)),
      );
      setRotateTarget(undefined);
      showToast({ tone: 'success', message: 'Код приглашения обновлён' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (groupId: string) => repository.remove(orgId, groupId),
    onSuccess: async (_result, groupId) => {
      await client.cancelQueries({ queryKey: key });
      let nextSelectedId: string | undefined;
      client.setQueryData<SchoolGroup[]>(key, (data = []) => {
        const remaining = data.filter((item) => item.id !== groupId);
        nextSelectedId = remaining[0]?.id;
        return remaining;
      });
      void client.invalidateQueries({ queryKey: key });
      setSelectedId((current) => (current === groupId ? nextSelectedId : current));
      setDeleteTarget(undefined);
      showToast({ tone: 'success', message: 'Класс удалён' });
    },
  });

  const closeMenu = (restoreFocus: boolean) => {
    setMenuState(undefined);
    const trigger = returnFocusRef.current;
    returnFocusRef.current = null;
    if (restoreFocus) {
      requestAnimationFrame(() => trigger?.focus());
    }
  };

  const openMenu = (
    groupId: string,
    trigger: HTMLElement | null,
    point?: { x: number; y: number },
  ) => {
    returnFocusRef.current = trigger;
    if (point) {
      setMenuPosition({ left: point.x, top: point.y });
    }
    setMenuState({ groupId, point });
  };

  const selected = query.data?.find(({ id }) => id === selectedId) ?? query.data?.[0];
  const menuGroup = menuState ? query.data?.find(({ id }) => id === menuState.groupId) : undefined;

  useLayoutEffect(() => {
    if (!menuState || !menuGroup) return;
    const menuEl = menuRef.current;
    if (!menuEl) return;

    const padding = 8;
    const gap = 4;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const bubbleRect = menuEl.getBoundingClientRect();

    let rawLeft: number;
    let rawTop: number;

    if (menuState.point) {
      rawLeft = menuState.point.x;
      const fitsBelow = menuState.point.y + bubbleRect.height <= viewportHeight - padding;
      const aboveTop = menuState.point.y - bubbleRect.height;
      const hasMoreSpaceAbove =
        menuState.point.y - padding > viewportHeight - menuState.point.y - padding;
      rawTop =
        !fitsBelow && (aboveTop >= padding || hasMoreSpaceAbove) ? aboveTop : menuState.point.y;
    } else {
      const triggerRect = returnFocusRef.current?.getBoundingClientRect();
      if (triggerRect) {
        rawLeft = triggerRect.right - bubbleRect.width;
        const belowTop = triggerRect.bottom + gap;
        const aboveTop = triggerRect.top - gap - bubbleRect.height;
        const fitsBelow = belowTop + bubbleRect.height <= viewportHeight - padding;
        const hasMoreSpaceAbove =
          triggerRect.top - padding > viewportHeight - triggerRect.bottom - padding;
        rawTop = !fitsBelow && (aboveTop >= padding || hasMoreSpaceAbove) ? aboveTop : belowTop;
      } else {
        rawLeft = padding;
        rawTop = padding;
      }
    }

    const maxLeft = Math.max(padding, viewportWidth - bubbleRect.width - padding);
    const maxTop = Math.max(padding, viewportHeight - bubbleRect.height - padding);
    const left = Math.max(padding, Math.min(rawLeft, maxLeft));
    const top = Math.max(padding, Math.min(rawTop, maxTop));

    setMenuPosition((current) =>
      current.left === left && current.top === top ? current : { left, top },
    );
  }, [menuGroup, menuState]);

  useEffect(() => {
    if (!menuState) return;
    if (editor || rotateTarget || deleteTarget || !menuGroup) {
      closeMenu(false);
      return;
    }
    menuRef.current?.querySelector('button')?.focus();

    const isInsideMenuOrTrigger = (target: EventTarget | null) =>
      target instanceof Node &&
      Boolean(menuRef.current?.contains(target) || menuEntryRef.current?.contains(target));

    const onPointerDown = (event: PointerEvent) => {
      if (!isInsideMenuOrTrigger(event.target)) {
        closeMenu(false);
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!isInsideMenuOrTrigger(event.target)) {
        closeMenu(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      }
    };
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) {
        return;
      }
      closeMenu(false);
    };
    const onResize = () => {
      closeMenu(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [deleteTarget, editor, menuGroup, menuState, rotateTarget]);

  return (
    <div className="org-groups-columns" data-sidebar-collapsed={!isSidebarOpen || undefined}>
      <div className="org-groups-sidebar-heading">
        <Button
          type="button"
          variant="secondary"
          aria-label={isSidebarOpen ? 'Скрыть классы' : 'Показать классы'}
          aria-expanded={isSidebarOpen}
          aria-controls={sidebarId}
          onClick={() => {
            closeMenu(false);
            setIsSidebarOpen((open) => !open);
          }}
        >
          {isSidebarOpen ? (
            <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
          )}
        </Button>
        <h2>Классы</h2>
      </div>

      <aside id={sidebarId} className="org-groups-sidebar-wrap" hidden={!isSidebarOpen}>
        <Card className="org-groups-stack org-groups-sidebar">
          <div className="org-groups-sidebar-header">
            <div className="org-groups-sidebar-actions">
              <Button type="button" onClick={() => setEditor('new')}>
                <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Создать класс</span>
              </Button>
            </div>
          </div>

          {query.isPending && (
            <div className="org-groups-stack" aria-busy="true">
              <Skeleton />
              <Skeleton />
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

          {query.data?.length === 0 && (
            <EmptyState title="Классов пока нет" description="Создайте первый класс." />
          )}

          {query.data && query.data.length > 0 && (
            <nav className="org-groups-nav" aria-label="Школьные классы">
              {query.data.map((group) => {
                const isSelected = selected?.id === group.id;
                const isMenuOpen = menuState?.groupId === group.id;
                const countLabel =
                  typeof group.studentsCount === 'number' ? `${group.studentsCount} шк.` : EM_DASH;
                const progressLabel = formatPercent(group.averageProgress);

                return (
                  <div
                    key={group.id}
                    ref={isMenuOpen ? menuEntryRef : undefined}
                    className="org-groups-nav-entry"
                  >
                    <div className="org-groups-nav-row" data-selected={isSelected || undefined}>
                      <button
                        type="button"
                        className="org-groups-nav-item"
                        aria-current={isSelected ? 'true' : undefined}
                        onClick={() => {
                          closeMenu(false);
                          setSelectedId(group.id);
                        }}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          const hasPoint = event.clientX !== 0 || event.clientY !== 0;
                          openMenu(
                            group.id,
                            event.currentTarget,
                            hasPoint ? { x: event.clientX, y: event.clientY } : undefined,
                          );
                        }}
                        onKeyDown={(event) => {
                          if (
                            event.key === 'ContextMenu' ||
                            (event.shiftKey && event.key === 'F10')
                          ) {
                            event.preventDefault();
                            openMenu(group.id, event.currentTarget);
                          }
                        }}
                      >
                        <span className="org-groups-nav-title">{group.name}</span>
                        <span className="org-groups-nav-meta">
                          <span>Учеников: {countLabel}</span>
                          <span>Маршрут: {progressLabel}</span>
                        </span>
                        {typeof group.averageProgress === 'number' &&
                          Number.isFinite(group.averageProgress) && (
                            <ProgressMeter
                              value={group.averageProgress}
                              label={`Среднее выполнение маршрута класса ${group.name}: ${progressLabel}`}
                            />
                          )}
                      </button>
                      <button
                        type="button"
                        className="org-groups-nav-more"
                        aria-label={`Действия для класса ${group.name}`}
                        aria-expanded={isMenuOpen}
                        aria-controls={isMenuOpen ? menuId : undefined}
                        style={{ alignSelf: 'start' }}
                        onClick={(event) => {
                          if (isMenuOpen) {
                            closeMenu(false);
                          } else {
                            openMenu(group.id, event.currentTarget);
                          }
                        }}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          const hasPoint = event.clientX !== 0 || event.clientY !== 0;
                          openMenu(
                            group.id,
                            event.currentTarget,
                            hasPoint ? { x: event.clientX, y: event.clientY } : undefined,
                          );
                        }}
                        onKeyDown={(event) => {
                          if (
                            event.key === 'ContextMenu' ||
                            (event.shiftKey && event.key === 'F10')
                          ) {
                            event.preventDefault();
                            openMenu(group.id, event.currentTarget);
                          }
                        }}
                      >
                        <MoreVertical size={16} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </nav>
          )}
        </Card>
      </aside>

      {menuGroup &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            id={menuId}
            ref={menuRef}
            className="org-groups-nav-menu"
            role="group"
            aria-label={`Действия для класса ${menuGroup.name}`}
            style={{ left: menuPosition.left, top: menuPosition.top }}
          >
            <button
              type="button"
              className="org-groups-nav-menu-item"
              onClick={() => {
                closeMenu(false);
                setEditor(menuGroup);
              }}
            >
              <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Редактировать класс</span>
            </button>
            <button
              type="button"
              className="org-groups-nav-menu-item org-groups-nav-menu-item-danger"
              onClick={() => {
                closeMenu(false);
                deleteMutation.reset();
                setDeleteTarget(menuGroup);
              }}
            >
              <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Удалить класс</span>
            </button>
          </div>,
          document.body,
        )}

      <section className="org-groups-detail" aria-label="Детали выбранного класса">
        {selected ? (
          <GroupStudentsWorkspace
            key={selected.id}
            orgId={orgId}
            userId={userId}
            group={selected}
            onRequestRotate={() => {
              rotateMutation.reset();
              setRotateTarget(selected);
            }}
          />
        ) : (
          !query.isPending &&
          !query.isError && (
            <EmptyState
              title="Класс не выбран"
              description="Создайте класс или выберите его из списка, чтобы увидеть школьников."
            />
          )
        )}
      </section>

      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(undefined)}
        title={editor === 'new' ? 'Создать класс' : 'Редактировать класс'}
      >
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
                  ? data.map((group) => (group.id === saved.id ? { ...group, ...saved } : group))
                  : [saved, ...data],
              );
              void client.invalidateQueries({ queryKey: key });
              setSelectedId(saved.id);
              setEditor(undefined);
              showToast({ tone: 'success', message: 'Класс сохранён' });
            }}
          />
        )}
      </Modal>

      <Modal
        open={Boolean(rotateTarget)}
        onClose={() => {
          if (!rotateMutation.isPending) setRotateTarget(undefined);
        }}
        title="Обновить код приглашения?"
      >
        {rotateTarget && (
          <div className="org-groups-stack">
            <p>
              Текущий код класса «{rotateTarget.name}» перестанет действовать для новых подключений.
              Уже присоединившиеся школьники останутся в классе.
            </p>
            {rotateMutation.isError && (
              <p className="org-groups-error-text" role="alert">
                Не удалось обновить код приглашения. Попробуйте ещё раз.
              </p>
            )}
            <div className="org-groups-actions">
              <Button
                type="button"
                disabled={rotateMutation.isPending}
                onClick={() => rotateMutation.mutate(rotateTarget.id)}
              >
                Обновить код
              </Button>
              <Button
                type="button"
                variant="quiet"
                disabled={rotateMutation.isPending}
                onClick={() => setRotateTarget(undefined)}
              >
                Отмена
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeleteTarget(undefined);
        }}
        title="Удалить класс?"
      >
        {deleteTarget && (
          <div className="org-groups-stack">
            <p>
              Класс «{deleteTarget.name}» будет удалён. Его код приглашения перестанет действовать,
              подключиться по старому коду больше не получится.
            </p>
            {deleteMutation.isError && (
              <p className="org-groups-error-text" role="alert">
                Не удалось удалить класс. Попробуйте ещё раз.
              </p>
            )}
            <div className="org-groups-actions">
              <Button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
              >
                {deleteMutation.isPending ? 'Удаление...' : 'Удалить класс'}
              </Button>
              <Button
                type="button"
                variant="quiet"
                disabled={deleteMutation.isPending}
                onClick={() => setDeleteTarget(undefined)}
              >
                Отмена
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function OrgGroupsStudentsPage() {
  const session = useAuthStore((state) => state.session);
  const orgId = session?.user.organizationId;
  return (
    <section className="org-groups-stack org-groups-page">
      <OrgPageBanner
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
