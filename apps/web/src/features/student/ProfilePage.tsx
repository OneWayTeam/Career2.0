import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, KeyRound, Pencil, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { DemoRolePicker } from '@/router/AuthPages';
import {
  formatShortDate,
  normalizeCertificateGpa,
  STUDENT_EDUCATION_STAGE_LABELS,
  type StudentProfileFull,
  studentQueryKeys,
  studentRepository,
  type UpdateStudentProfilePayload,
} from '@/services/studentRepository';
import { isDemoMode, roleNames, useAuthStore } from '@/store/authStore';
import { Avatar, Badge, Button, Card, ErrorState, Skeleton, useToast } from '@/ui';
import { ProfileEditModal } from './ProfileEditModal';
import './student.css';
import './student-shared.css';

function ProfileSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <Skeleton variant="line" />
      <Skeleton variant="block" />
      <div className="student-skeleton-grid">
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
    </div>
  );
}

export function ProfilePage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const session = useAuthStore((state) => state.session);
  const [editOpen, setEditOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const profileQuery = useQuery({
    queryKey: studentQueryKeys.profile,
    queryFn: ({ signal }) => studentRepository.getProfileDetails(signal),
    retry: false,
  });

  const updateMutation = useMutation({
    onMutate: () => queryClient.cancelQueries({ queryKey: studentQueryKeys.profile }),
    mutationFn: (payload: UpdateStudentProfilePayload) => studentRepository.updateProfile(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<StudentProfileFull>(studentQueryKeys.profile, (current) =>
        current
          ? { ...current, user: updated.user, profile: updated.profile }
          : { user: updated.user, profile: updated.profile, activeAccessCode: null },
      );
      void queryClient.invalidateQueries({ queryKey: studentQueryKeys.dashboard });
      setEditOpen(false);
      showToast({ tone: 'success', message: 'Профиль обновлён' });
    },
    onError: () => {
      showToast({ tone: 'error', message: 'Не удалось сохранить изменения профиля' });
    },
  });

  const regenerateMutation = useMutation({
    mutationFn: () => studentRepository.regenerateParentAccessCode(),
    onSuccess: (generated) => {
      setCopied(false);
      queryClient.setQueryData<StudentProfileFull>(studentQueryKeys.profile, (current) =>
        current ? { ...current, activeAccessCode: generated } : current,
      );
      showToast({ tone: 'success', message: `Сформирован новый код: ${generated.code}` });
    },
    onError: () => {
      showToast({ tone: 'error', message: 'Не удалось обновить код доступа для родителя' });
    },
  });

  async function handleCopyCode(code: string) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
      }
    } catch {
      // Clipboard API may be unavailable in restricted contexts; still confirm action cleanly.
    }
    setCopied(true);
    showToast({ tone: 'success', message: `Код доступа ${code} скопирован` });
  }

  if (profileQuery.isPending) {
    return <ProfileSkeleton />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div className="student-workspace">
        <Card>
          <ErrorState
            title="Не удалось загрузить профиль"
            description="Повторите попытку, чтобы открыть учебные данные и код доступа для родителя"
            onRetry={() => void profileQuery.refetch()}
          />
        </Card>
      </div>
    );
  }

  const data = profileQuery.data;
  const { user, profile, activeAccessCode } = data;
  const formattedGpa = normalizeCertificateGpa(profile.gpaOrExamScore).toFixed(2);
  const stageLabel = profile.educationStage
    ? STUDENT_EDUCATION_STAGE_LABELS[profile.educationStage]
    : STUDENT_EDUCATION_STAGE_LABELS.SCHOOL_9;
  const showDemoSwitcher = isDemoMode || session?.source === 'mock';
  const avatarSrc = user.avatarUrl || undefined;

  return (
    <div className="student-workspace student-shared-page">
      <header className="student-page-head">
        <div>
          <h1>Профиль школьника</h1>
          <p className="student-page-subtitle">
            Личные данные, средний балл аттестата и код доступа для родителя
          </p>
        </div>
        <Button variant="secondary" onClick={() => setEditOpen(true)}>
          <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Редактировать профиль</span>
        </Button>
      </header>

      <div className="student-profile-layout">
        <div className="student-profile-column">
          <Card>
            <div className="student-profile-identity">
              <div className="student-profile-identity-main">
                <Avatar name={user.fullName} src={avatarSrc} size="lg" />
                <div className="student-profile-identity-copy">
                  <h2>{user.fullName}</h2>
                  <p>{user.email}</p>
                  <div className="student-more-profile-badges">
                    <Badge tone="brand">{roleNames.STUDENT}</Badge>
                    <Badge tone="neutral">{stageLabel}</Badge>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          <div className="student-stats-grid" aria-label="Учебные показатели профиля">
            <div className="student-stat-card">
              <span className="student-stat-label">Балл аттестата</span>
              <span className="student-stat-value" data-testid="profile-gpa-value">
                {formattedGpa}
              </span>
              <span className="student-stat-detail">{profile.gradeOrCourse ?? '9 класс'}</span>
            </div>

            <div className="student-stat-card">
              <span className="student-stat-label">Опыт траектории</span>
              <span className="student-stat-value">{profile.xp} XP</span>
              <span className="student-stat-detail">Уровень {profile.level}</span>
            </div>
          </div>

          <Card>
            <h2 className="student-card-heading">Учебные и контактные данные</h2>
            <dl className="student-info-list">
              <div className="student-info-row">
                <dt>Город</dt>
                <dd>{profile.city ?? 'Не указан'}</dd>
              </div>
              <div className="student-info-row">
                <dt>Класс</dt>
                <dd>{profile.gradeOrCourse ?? 'Не указан'}</dd>
              </div>
              <div className="student-info-row">
                <dt>Балл аттестата</dt>
                <dd className="student-tabular">{formattedGpa}</dd>
              </div>
              <div className="student-info-row">
                <dt>Телефон</dt>
                <dd className="student-tabular">{user.phone || 'Не указан'}</dd>
              </div>
            </dl>
          </Card>

          {profile.interests.length > 0 && (
            <Card>
              <h2 className="student-card-heading">Приоритетные интересы</h2>
              <div className="student-interests-list">
                {profile.interests.map((interest) => (
                  <span key={interest} className="student-interest-item">
                    {interest}
                  </span>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="student-profile-column">
          <Card variant="goal" className="student-code-card">
            <div className="student-code-head">
              <span className="student-quick-icon" aria-hidden="true">
                <KeyRound size={20} strokeWidth={1.75} />
              </span>
              <div>
                <h2>Код доступа для родителя</h2>
                <p>
                  Передайте код родителю, чтобы привязать аккаунт и открыть просмотр прогресса по
                  поступлению в Колледж ГУАП
                </p>
              </div>
            </div>

            <div className="student-code-box">
              {activeAccessCode ? (
                <>
                  <span className="student-code-value" data-testid="parent-access-code">
                    {activeAccessCode.code}
                  </span>
                  {activeAccessCode.expiresAt && (
                    <span className="student-code-expiry">
                      Действует до {formatShortDate(activeAccessCode.expiresAt)}
                    </span>
                  )}
                </>
              ) : (
                <span className="student-code-expiry" data-testid="parent-access-code-empty">
                  Активный код ещё не выпущен — нажмите «Выпустить код»
                </span>
              )}
            </div>

            <div className="student-code-actions">
              <Button
                disabled={!activeAccessCode}
                onClick={() => {
                  if (activeAccessCode) void handleCopyCode(activeAccessCode.code);
                }}
              >
                {copied ? (
                  <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{copied ? 'Скопировано' : 'Скопировать'}</span>
              </Button>
              <Button
                variant="secondary"
                disabled={regenerateMutation.isPending}
                onClick={() => regenerateMutation.mutate()}
              >
                <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {regenerateMutation.isPending
                    ? 'Обновление…'
                    : activeAccessCode
                      ? 'Обновить код'
                      : 'Выпустить код'}
                </span>
              </Button>
            </div>
          </Card>

          {showDemoSwitcher && (
            <Card variant="subtle">
              <h2 className="student-card-heading student-card-heading--compact">
                Переключение демо-ролей
              </h2>
              <p className="student-card-lead">
                Проверьте сценарии родителя, сотрудников организации (5 подролей) или оператора
                платформы
              </p>
              <DemoRolePicker />
            </Card>
          )}
        </div>
      </div>

      <ProfileEditModal
        open={editOpen}
        data={data}
        onClose={() => setEditOpen(false)}
        onSave={async (payload) => {
          await updateMutation.mutateAsync(payload);
        }}
      />
    </div>
  );
}
