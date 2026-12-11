import type { LessonType } from '@career-nav/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  FileCheck2,
  Layers,
  ListChecks,
  Lock,
  MapPin,
  Monitor,
  PlayCircle,
} from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  formatLearningError,
  learningQueryKeys,
  learningRepository,
  type TrialDetailData,
  type TrialLessonSummary,
} from '@/services/learningRepository';
import { formatShortDate } from '@/services/studentRepository';
import { Avatar, Badge, Button, Card, ErrorState, ProgressBar, Skeleton, useToast } from '@/ui';
import { getTrialStatusDisplay } from './TrialsListPage';
import './student.css';
import './diagnostics.css';
import './learning.css';

export function getLessonTypeLabel(type: LessonType): string {
  switch (type) {
    case 'VIDEO':
      return 'Видео';
    case 'CHECKLIST':
      return 'Чек-лист';
    case 'ASSIGNMENT':
      return 'Практика';
    default:
      return 'Теория';
  }
}

function getLessonTypeIcon(type: LessonType) {
  switch (type) {
    case 'VIDEO':
      return PlayCircle;
    case 'CHECKLIST':
      return ListChecks;
    case 'ASSIGNMENT':
      return FileCheck2;
    default:
      return BookOpen;
  }
}

export function safeDecodeRouteParam(value: string | undefined): string {
  if (!value) return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return '';
  }
}

function buildLessonHref(trialId: string, lesson: TrialLessonSummary): string {
  if (lesson.type === 'ASSIGNMENT' && lesson.assignmentId) {
    return `/student/trials/${encodeURIComponent(trialId)}/assignments/${encodeURIComponent(lesson.assignmentId)}?lessonId=${encodeURIComponent(lesson.id)}`;
  }
  return `/student/trials/${encodeURIComponent(trialId)}/lessons/${encodeURIComponent(lesson.id)}`;
}

function TrialDetailSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <Skeleton variant="line" />
      <Skeleton variant="block" />
      <Skeleton variant="block" />
    </div>
  );
}

export function TrialDetailPage() {
  const params = useParams<{ trialId?: string }>();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const pathMatch = pathname.match(/^\/student\/trials\/([^/]+)\/?$/);
  const trialId = params.trialId ?? safeDecodeRouteParam(pathMatch?.[1]);

  const detailQuery = useQuery({
    queryKey: learningQueryKeys.trialDetail(trialId),
    queryFn: ({ signal }) => learningRepository.getTrialDetail(trialId, signal),
    enabled: trialId.length > 0,
    retry: false,
  });

  const enrollMutation = useMutation({
    mutationFn: () => learningRepository.enrollInTrial(trialId),
    onSuccess: (updated) => {
      queryClient.setQueryData<TrialDetailData>(learningQueryKeys.trialDetail(trialId), updated);
      void queryClient.invalidateQueries({ queryKey: ['student', 'learning', 'trials'] });
      showToast({
        tone: 'success',
        message: 'Вы записаны на профпробу — уроки и практика открыты',
      });
    },
    onError: (error) => {
      showToast({
        tone: 'error',
        message: formatLearningError(
          error,
          'Не удалось записаться на профпробу. Попробуйте ещё раз.',
        ),
      });
    },
  });

  if (detailQuery.isPending) {
    return <TrialDetailSkeleton />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="student-workspace diagnostics-page">
        <Card>
          <ErrorState
            title="Не удалось загрузить профпробу"
            description={formatLearningError(
              detailQuery.error,
              'Проверьте подключение или вернитесь в каталог профпроб Колледжа ГУАП.',
            )}
            onRetry={() => void detailQuery.refetch()}
          />
          <div className="diagnostics-hub-btn-row learning-inline-action">
            <Button variant="secondary" onClick={() => navigate('/student/trials')}>
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>К каталогу профпроб</span>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const { trial, mentor, lessons, certificate, submissions } = detailQuery.data;
  const isLockedTrial = trial.studentStatus === 'LOCKED';
  const isEnrolled = trial.studentStatus === 'IN_PROGRESS' || trial.studentStatus === 'COMPLETED';
  const hasEarnedCertificate =
    Boolean(certificate) || (trial.hasCertificate && trial.studentStatus === 'COMPLETED');
  const statusMeta = getTrialStatusDisplay(trial.studentStatus);
  const completedLessons = lessons.filter((l) => l.isCompleted).length;
  const nextStepLesson = lessons.find((l) => !l.isCompleted) ?? lessons[0];
  const latestSubmission = submissions[0] ?? null;
  const waitingForReview =
    latestSubmission !== null &&
    (latestSubmission.status === 'AI_PENDING' ||
      latestSubmission.status === 'MANUAL_PENDING' ||
      latestSubmission.status === 'SUBMITTED' ||
      latestSubmission.status === 'AI_SCORED' ||
      latestSubmission.status === 'APPEALED');
  const needsRevision = latestSubmission?.status === 'REVISION_REQUIRED';

  return (
    <div className="student-workspace diagnostics-page" data-testid="trial-detail-page">
      <div className="runner-top-bar">
        <div>
          <h1>{trial.title}</h1>
          <p className="student-page-subtitle">{trial.organizationName}</p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/student/trials')}>
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>К каталогу профпроб</span>
        </Button>
      </div>

      <Card variant="goal" className="trial-hero-card" data-testid="trial-detail-overview">
        <div className="trial-card-top">
          <div className="trial-card-badges">
            <span data-testid="trial-detail-format">
              <Badge tone={trial.format === 'ONLINE' ? 'info' : 'warning'}>
                {trial.format === 'ONLINE' ? (
                  <>
                    <Monitor size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>Онлайн</span>
                  </>
                ) : (
                  <>
                    <MapPin size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>Офлайн · Кампус ГУАП</span>
                  </>
                )}
              </Badge>
            </span>
            <span data-testid="trial-detail-status">
              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            </span>
          </div>
          <Badge tone="neutral">{trial.targetGradesLabel}</Badge>
        </div>

        <p className="diagnostics-last-result-summary">{trial.shortDescription}</p>

        <div className="trial-card-meta-row">
          <span className="trial-card-meta-item">
            <Clock size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Длительность: {trial.durationHours} ч</span>
          </span>
          <span className="trial-card-meta-item">
            <Layers size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>
              Этапов: {completedLessons} из {lessons.length}
            </span>
          </span>
          {trial.hasPractice && (
            <span className="trial-card-meta-item trial-card-meta-item--practice">
              <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Практика с проверкой</span>
            </span>
          )}
        </div>

        {trial.skillTags.length > 0 && (
          <div className="diagnostics-chip-row">
            {trial.skillTags.map((tag) => (
              <Badge key={tag} tone="brand">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        <div className="trial-progress-block">
          <div className="trial-progress-head">
            <span>Прогресс прохождения</span>
            <span data-testid="trial-detail-progress-value">{trial.progressPercent}%</span>
          </div>
          <ProgressBar
            label={`Прогресс профпробы: ${trial.progressPercent}%`}
            value={trial.progressPercent}
            max={100}
          />
        </div>

        <div className="diagnostics-hub-btn-row">
          {isLockedTrial ? (
            <Button variant="secondary" disabled data-testid="trial-locked-btn">
              <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Скоро откроется</span>
            </Button>
          ) : !isEnrolled ? (
            <Button
              disabled={enrollMutation.isPending}
              data-testid="trial-enroll-btn"
              onClick={() => enrollMutation.mutate()}
            >
              <span>{enrollMutation.isPending ? 'Записываем…' : 'Записаться на профпробу'}</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          ) : (
            nextStepLesson && (
              <Button
                data-testid="trial-continue-btn"
                onClick={() => navigate(buildLessonHref(trial.id, nextStepLesson))}
              >
                <span>
                  {trial.studentStatus === 'COMPLETED' ? 'Повторить материалы' : 'Продолжить'}
                </span>
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            )
          )}
        </div>
      </Card>

      {mentor && (
        <section className="diagnostics-section" aria-labelledby="trial-mentor-heading">
          <div className="diagnostics-section-head">
            <h2 id="trial-mentor-heading">Наставник ГУАП</h2>
          </div>
          <Card className="trial-mentor-card" data-testid="trial-mentor-card">
            <Avatar name={mentor.name} size="lg" />
            <div className="trial-mentor-info">
              <strong>{mentor.name}</strong>
              <span>{mentor.role}</span>
              <span className="trial-mentor-dept">{mentor.department}</span>
            </div>
          </Card>
        </section>
      )}

      <section className="diagnostics-section" aria-labelledby="trial-program-heading">
        <div className="diagnostics-section-head">
          <h2 id="trial-program-heading">Программа уроков и практики</h2>
          <Badge tone="neutral">
            {completedLessons} / {lessons.length} выполнено
          </Badge>
        </div>

        <div className="trial-program-list" data-testid="trial-program-list">
          {lessons.map((lesson, idx) => {
            const TypeIcon = getLessonTypeIcon(lesson.type);
            const isLocked = !isEnrolled;

            return (
              <div
                key={lesson.id}
                className={`trial-program-row ${isLocked ? 'trial-program-row--locked' : ''}`}
                data-testid={`trial-program-item-${lesson.id}`}
              >
                <div className="trial-program-left">
                  {lesson.isCompleted ? (
                    <CheckCircle2
                      size={20}
                      strokeWidth={2}
                      className="trial-program-icon trial-program-icon--done"
                      aria-hidden="true"
                    />
                  ) : isLocked ? (
                    <Lock
                      size={18}
                      strokeWidth={1.75}
                      className="trial-program-icon"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      size={18}
                      strokeWidth={1.75}
                      className="trial-program-icon"
                      aria-hidden="true"
                    />
                  )}

                  <div className="trial-program-copy">
                    <p className="trial-program-title">
                      {idx + 1}. {lesson.title}
                    </p>
                    <div className="trial-program-sub">
                      <Badge tone={lesson.type === 'ASSIGNMENT' ? 'brand' : 'neutral'}>
                        <TypeIcon size={12} strokeWidth={1.75} aria-hidden="true" />
                        <span>{getLessonTypeLabel(lesson.type)}</span>
                      </Badge>
                      <span>{lesson.durationMinutes} мин</span>
                      {lesson.isCompleted && <Badge tone="success">Пройдено</Badge>}
                    </div>
                  </div>
                </div>

                <Button
                  variant={lesson.isCompleted ? 'secondary' : 'primary'}
                  disabled={isLocked}
                  data-testid={`open-program-step-${lesson.id}`}
                  onClick={() => navigate(buildLessonHref(trial.id, lesson))}
                >
                  <span>
                    {isLockedTrial
                      ? 'Скоро'
                      : isLocked
                        ? 'Запишитесь'
                        : lesson.type === 'ASSIGNMENT'
                          ? 'Открыть задание'
                          : lesson.isCompleted
                            ? 'Повторить'
                            : 'Открыть урок'}
                  </span>
                  {!isLocked && <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />}
                </Button>
              </div>
            );
          })}
        </div>
      </section>

      {hasEarnedCertificate ? (
        <Card className="trial-certificate-card" data-testid="trial-certificate-card">
          <div className="trial-certificate-head">
            <Award size={24} strokeWidth={1.75} aria-hidden="true" />
            <h3>Сертификат о прохождении профпробы</h3>
            <Badge tone="success">Получен</Badge>
          </div>
          <p className="diagnostics-last-result-summary">
            Все обязательные этапы профпробы «{trial.title}» выполнены и зачтены.
          </p>
          {certificate && (
            <div className="trial-card-meta-row">
              <span>Номер: {certificate.certificateNumber}</span>
              <span>Выдан: {formatShortDate(certificate.issuedAt)}</span>
            </div>
          )}
        </Card>
      ) : trial.hasCertificate ? (
        <Card
          variant="subtle"
          className="trial-hero-card"
          data-testid="trial-certificate-progress-card"
        >
          <div className="trial-certificate-head">
            <Award size={22} strokeWidth={1.75} aria-hidden="true" />
            <h3>Сертификат Колледжа ГУАП</h3>
            <Badge tone={waitingForReview ? 'info' : needsRevision ? 'revision' : 'neutral'}>
              {waitingForReview
                ? 'Ожидает зачёта работы'
                : needsRevision
                  ? 'Требуется доработка'
                  : `Выполнено ${completedLessons} из ${lessons.length}`}
            </Badge>
          </div>
          <p className="diagnostics-last-result-summary">
            {waitingForReview
              ? 'Практическое задание отправлено на проверку. Сертификат и 100% прогресса откроются автоматически сразу после того, как преподаватель ГУАП зачтёт работу.'
              : needsRevision
                ? 'Проверяющий оставил замечания по практическому заданию. Отправьте доработанное решение — после зачёта сертификат откроется автоматически.'
                : 'Завершите все уроки программы и получите зачёт по практическому заданию, чтобы автоматически получить именной сертификат Колледжа (ФПТИ) СПО ГУАП.'}
          </p>
        </Card>
      ) : null}
    </div>
  );
}
