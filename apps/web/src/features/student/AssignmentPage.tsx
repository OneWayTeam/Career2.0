import type { AssignmentCheckMode, SubmissionStatus } from '@career-nav/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Flag,
  MessageSquare,
  RefreshCw,
  Send,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { type DragEvent, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  type AssignmentWorkspaceData,
  formatLearningError,
  learningQueryKeys,
  learningRepository,
  type UploadedAssignmentFile,
} from '@/services/learningRepository';
import { formatShortDate, studentQueryKeys } from '@/services/studentRepository';
import { Badge, Button, Card, ErrorState, ProgressBar, Skeleton, useToast } from '@/ui';
import { getSafeResourceUrl } from './LessonPage';
import { safeDecodeRouteParam } from './TrialDetailPage';
import './student.css';
import './diagnostics.css';
import './learning.css';
import './education-hub.css';

export function getCheckModeLabel(mode: AssignmentCheckMode): string {
  switch (mode) {
    case 'AUTO_TEST':
      return 'Автотест';
    case 'AI_RUBRIC':
      return 'AI-рубрика';
    default:
      return 'Проверка преподавателем';
  }
}

export function getSubmissionStatusMeta(status: SubmissionStatus): {
  label: string;
  tone: 'neutral' | 'info' | 'brand' | 'success' | 'warning' | 'revision';
} {
  switch (status) {
    case 'DRAFT':
      return { label: 'Черновик', tone: 'neutral' };
    case 'SUBMITTED':
      return { label: 'Отправлено', tone: 'info' };
    case 'AI_PENDING':
      return { label: 'Проверяется ИИ', tone: 'info' };
    case 'AI_SCORED':
      return { label: 'Оценено ИИ', tone: 'brand' };
    case 'APPEALED':
      return { label: 'На апелляции', tone: 'warning' };
    case 'MANUAL_PENDING':
      return { label: 'На проверке преподавателя', tone: 'info' };
    case 'ACCEPTED':
      return { label: 'Зачтено', tone: 'success' };
    case 'REVISION_REQUIRED':
      return { label: 'Требуется доработка', tone: 'revision' };
  }
}

function isAwaitingReview(status?: SubmissionStatus): boolean {
  return (
    status === 'AI_PENDING' ||
    status === 'MANUAL_PENDING' ||
    status === 'SUBMITTED' ||
    status === 'APPEALED'
  );
}

function AssignmentSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <Skeleton variant="line" />
      <Skeleton variant="block" />
      <Skeleton variant="block" />
    </div>
  );
}

export function AssignmentPage() {
  const params = useParams<{ trialId?: string; assignmentId?: string }>();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const pathMatch = pathname.match(/^\/student\/trials\/([^/]+)\/assignments\/([^/]+)\/?$/);
  const trialId = params.trialId ?? safeDecodeRouteParam(pathMatch?.[1]);
  const assignmentId = params.assignmentId ?? safeDecodeRouteParam(pathMatch?.[2]);
  const lessonIdHint = searchParams.get('lessonId') ?? undefined;
  const workspaceQueryKey = learningQueryKeys.assignmentDetail(trialId, assignmentId, lessonIdHint);

  const workspaceQuery = useQuery({
    queryKey: workspaceQueryKey,
    queryFn: ({ signal }) =>
      learningRepository.getAssignmentWorkspace(trialId, assignmentId, lessonIdHint, signal),
    enabled: trialId.length > 0 && assignmentId.length > 0,
    retry: false,
    refetchInterval: (query) =>
      isAwaitingReview(query.state.data?.latestSubmission?.status) ? 5_000 : false,
  });

  if (workspaceQuery.isPending) {
    return <AssignmentSkeleton />;
  }

  if (!workspaceQuery.data) {
    return (
      <div className="student-workspace diagnostics-page">
        <Card>
          <ErrorState
            title="Не удалось загрузить практическое задание"
            description={formatLearningError(
              workspaceQuery.error,
              'Проверьте подключение и повторите попытку или вернитесь к программе профпробы.',
            )}
            onRetry={() => void workspaceQuery.refetch()}
          />
          {trialId && (
            <div className="diagnostics-hub-btn-row learning-inline-action">
              <Button
                variant="secondary"
                onClick={() => navigate(`/student/trials/${encodeURIComponent(trialId)}`)}
              >
                <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>К программе пробы</span>
              </Button>
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <AssignmentWorkspaceView
      key={workspaceQuery.data.assignment.id}
      data={workspaceQuery.data}
      workspaceQueryKey={workspaceQueryKey}
      onBackToTrial={() => navigate(`/student/trials/${encodeURIComponent(trialId)}`)}
      onRefreshStatus={() => void workspaceQuery.refetch()}
      isRefreshing={workspaceQuery.isFetching}
    />
  );
}

interface AssignmentWorkspaceViewProps {
  data: AssignmentWorkspaceData;
  workspaceQueryKey: ReturnType<typeof learningQueryKeys.assignmentDetail>;
  onBackToTrial: () => void;
  onRefreshStatus: () => void;
  isRefreshing: boolean;
}

function AssignmentWorkspaceView({
  data,
  workspaceQueryKey,
  onBackToTrial,
  onRefreshStatus,
  isRefreshing,
}: AssignmentWorkspaceViewProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);

  const { trial, assignment, latestSubmission: submission, comments } = data;

  const [textAnswer, setTextAnswer] = useState(data.latestSubmission?.textAnswer ?? '');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [uploadedFiles, setUploadedFiles] = useState<UploadedAssignmentFile[]>(
    data.latestSubmission?.attachmentFiles ?? [],
  );
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [appealOpen, setAppealOpen] = useState(false);
  const [appealReason, setAppealReason] = useState('');
  const [commentBody, setCommentBody] = useState('');

  const effectiveStatus: SubmissionStatus = submission?.status ?? 'DRAFT';
  const statusMeta = getSubmissionStatusMeta(effectiveStatus);
  const isPendingReview = isAwaitingReview(submission?.status);

  const submitMutation = useMutation({
    onMutate: () => queryClient.cancelQueries({ queryKey: workspaceQueryKey }),
    mutationFn: () =>
      learningRepository.submitAssignment(trial.id, assignment, {
        textAnswer: assignment.checkMode === 'AUTO_TEST' ? undefined : textAnswer.trim(),
        autoTestAnswers: assignment.checkMode === 'AUTO_TEST' ? quizAnswers : undefined,
        uploadedFiles:
          assignment.checkMode === 'AUTO_TEST' || !assignment.allowFileUpload ? [] : uploadedFiles,
      }),
    onSuccess: (created) => {
      queryClient.setQueryData<AssignmentWorkspaceData>(workspaceQueryKey, (prev) => {
        if (!prev) return prev;
        const isNewSubmission = prev.latestSubmission?.id !== created.id;
        return {
          ...prev,
          latestSubmission: created,
          comments: isNewSubmission ? [] : prev.comments,
        };
      });
      void queryClient.invalidateQueries({ queryKey: workspaceQueryKey });
      void queryClient.invalidateQueries({ queryKey: learningQueryKeys.trialDetail(trial.id) });
      void queryClient.invalidateQueries({ queryKey: ['student', 'learning', 'trials'] });
      void queryClient.invalidateQueries({ queryKey: studentQueryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: studentQueryKeys.achievements });
      showToast({
        tone: created.status === 'REVISION_REQUIRED' ? 'info' : 'success',
        message:
          created.status === 'ACCEPTED'
            ? `Задание зачтено: ${created.totalScore ?? assignment.maxScore} из ${assignment.maxScore} б.`
            : created.status === 'AI_SCORED'
              ? `AI-проверка завершена: ${created.totalScore ?? 0} из ${assignment.maxScore} б.`
              : created.status === 'REVISION_REQUIRED'
                ? 'Проверка завершена. Работу нужно доработать.'
                : 'Работа отправлена на проверку',
      });
    },
    onError: (error) => {
      showToast({
        tone: 'error',
        message: formatLearningError(error, 'Не удалось отправить работу. Попробуйте ещё раз.'),
      });
    },
    onSettled: () => {
      submitting.current = false;
    },
  });

  const appealMutation = useMutation({
    mutationFn: () => {
      if (!submission) throw new Error('Нет отправленной работы для апелляции');
      return learningRepository.appealSubmission(submission.id, appealReason);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<AssignmentWorkspaceData>(workspaceQueryKey, (prev) =>
        prev ? { ...prev, latestSubmission: updated } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: workspaceQueryKey });
      void queryClient.invalidateQueries({ queryKey: learningQueryKeys.trialDetail(trial.id) });
      setAppealOpen(false);
      setAppealReason('');
      showToast({ tone: 'info', message: 'Апелляция отправлена преподавателю ГУАП' });
    },
    onError: (error) => {
      showToast({
        tone: 'error',
        message: formatLearningError(error, 'Не удалось отправить апелляцию. Попробуйте ещё раз.'),
      });
    },
  });

  const commentMutation = useMutation({
    mutationFn: () => {
      if (!submission) throw new Error('Сначала отправьте работу, чтобы оставить комментарий');
      return learningRepository.addSubmissionComment(submission.id, commentBody);
    },
    onSuccess: (created) => {
      queryClient.setQueryData<AssignmentWorkspaceData>(workspaceQueryKey, (prev) => {
        if (!prev) return prev;
        const alreadyExists = prev.comments.some((item) => item.id === created.id);
        return {
          ...prev,
          comments: alreadyExists ? prev.comments : [...prev.comments, created],
        };
      });
      void queryClient.invalidateQueries({ queryKey: workspaceQueryKey });
      setCommentBody('');
    },
    onError: (error) => {
      showToast({
        tone: 'error',
        message: formatLearningError(
          error,
          'Не удалось отправить комментарий. Попробуйте ещё раз.',
        ),
      });
    },
  });

  async function handleDownloadAttachment(file: UploadedAssignmentFile) {
    const directSafeUrl = file.url ? getSafeResourceUrl(file.url) : null;
    if (directSafeUrl) {
      const link = document.createElement('a');
      link.href = directSafeUrl;
      link.download = file.filename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
      return;
    }

    if (!file.fileId) {
      showToast({
        tone: 'error',
        message: `Файл «${file.filename}» недоступен для скачивания.`,
      });
      return;
    }

    setDownloadingFileId(file.fileId);
    try {
      const rawSignedUrl = await learningRepository.getSubmissionAttachmentUrl(file.fileId);
      const safeSignedUrl = getSafeResourceUrl(rawSignedUrl);
      if (!safeSignedUrl) {
        showToast({
          tone: 'error',
          message: `Небезопасная ссылка для файла «${file.filename}» заблокирована.`,
        });
        return;
      }
      const link = document.createElement('a');
      link.href = safeSignedUrl;
      link.download = file.filename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    } catch (error) {
      showToast({
        tone: 'error',
        message: formatLearningError(
          error,
          `Не удалось скачать файл «${file.filename}» — хранилище временно недоступно.`,
        ),
      });
    } finally {
      setDownloadingFileId(null);
    }
  }

  async function handleFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);

    for (const file of Array.from(fileList)) {
      setUploadProgress(5);
      try {
        const uploaded = await learningRepository.uploadAssignmentFile(file, (percent) => {
          setUploadProgress(percent);
        });
        setUploadedFiles((prev) => [...prev, uploaded]);
        showToast({ tone: 'success', message: `Файл «${uploaded.filename}» загружен` });
      } catch (error) {
        const message = formatLearningError(error, 'Не удалось загрузить файл.');
        setUploadError(message);
        showToast({ tone: 'error', message });
      } finally {
        setUploadProgress(null);
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (uploadProgress !== null) return;
    void handleFilesSelected(event.dataTransfer.files);
  }

  const canSubmitAutoTest =
    assignment.checkMode === 'AUTO_TEST' &&
    assignment.autoTestQuestions.length > 0 &&
    assignment.autoTestQuestions.every((q) => Boolean(quizAnswers[q.id]));

  const canSubmitWritten =
    assignment.checkMode !== 'AUTO_TEST' &&
    (textAnswer.trim().length >= 10 || uploadedFiles.length > 0);

  const canSubmit =
    (assignment.checkMode === 'AUTO_TEST' ? canSubmitAutoTest : canSubmitWritten) &&
    !isPendingReview &&
    !submitMutation.isPending &&
    uploadProgress === null;

  const canAppeal = Boolean(
    submission &&
    (submission.status === 'AI_SCORED' ||
      submission.status === 'REVISION_REQUIRED' ||
      submission.status === 'ACCEPTED'),
  );

  const hasResultCard = Boolean(
    submission &&
    (submission.totalScore !== undefined ||
      submission.feedbackComment ||
      submission.rubricScores.length > 0 ||
      submission.attachmentFiles.length > 0 ||
      submission.status === 'APPEALED' ||
      submission.status === 'SUBMITTED' ||
      submission.status === 'AI_PENDING' ||
      submission.status === 'MANUAL_PENDING'),
  );

  return (
    <div className="student-workspace diagnostics-page edu-subpage" data-testid="assignment-page">
      <div className="runner-top-bar">
        <div>
          <div className="trial-card-badges">
            <span data-testid="assignment-mode-badge">
              <Badge tone="brand">{getCheckModeLabel(assignment.checkMode)}</Badge>
            </span>
            <span data-testid="assignment-status-badge">
              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            </span>
          </div>
          <h1>{assignment.title}</h1>
          <p className="student-page-subtitle">{trial.title}</p>
        </div>

        <Button variant="secondary" onClick={onBackToTrial}>
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>К программе пробы</span>
        </Button>
      </div>

      <Card variant="goal" className="trial-hero-card" data-testid="assignment-brief-card">
        <p className="diagnostics-last-result-summary">{assignment.instructions}</p>
        <div className="trial-card-meta-row">
          <span>Максимум: {assignment.maxScore} б.</span>
          <span>Проходной балл: {assignment.passingScore} б.</span>
          {submission && (
            <span>
              Попытка №{submission.attemptNumber} · {formatShortDate(submission.submittedAt)}
            </span>
          )}
        </div>
      </Card>

      {submission?.status === 'REVISION_REQUIRED' && (
        <div
          className="assignment-revision-alert"
          role="status"
          data-testid="assignment-revision-alert"
        >
          <strong>
            <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" /> Требуется доработка:
          </strong>{' '}
          {submission.feedbackComment ??
            'Ознакомьтесь с комментариями по критериям рубрики и отправьте обновлённое решение.'}
        </div>
      )}

      {assignment.rubric.length > 0 && (
        <section className="diagnostics-section" aria-labelledby="assignment-rubric-heading">
          <div className="diagnostics-section-head">
            <h2 id="assignment-rubric-heading">Критерии оценивания (рубрика)</h2>
          </div>
          <Card className="assignment-table-scroll" data-testid="assignment-rubric-card">
            <table className="assignment-rubric-table">
              <thead>
                <tr>
                  <th>Критерий</th>
                  <th>Описание</th>
                  <th>Балл</th>
                  {submission && submission.rubricScores.length > 0 && <th>Комментарий</th>}
                </tr>
              </thead>
              <tbody>
                {assignment.rubric.map((criterion) => {
                  const scored = submission?.rubricScores.find(
                    (item) => item.criterionId === criterion.id,
                  );
                  return (
                    <tr key={criterion.id} data-testid={`rubric-row-${criterion.id}`}>
                      <td>
                        <strong>{criterion.title}</strong>
                      </td>
                      <td>{criterion.description}</td>
                      <td>
                        {scored
                          ? `${scored.score} / ${criterion.maxScore}`
                          : `до ${criterion.maxScore}`}
                      </td>
                      {submission && submission.rubricScores.length > 0 && (
                        <td>{scored?.comment ?? '—'}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </section>
      )}

      {hasResultCard && submission && (
        <Card className="trial-hero-card" data-testid="assignment-result-card">
          <div className="diagnostics-last-result-top">
            <div className="trial-card-badges">
              <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
              <strong>Результат проверки</strong>
              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            </div>
            {submission.totalScore !== undefined && (
              <strong data-testid="assignment-total-score">
                {submission.totalScore} / {assignment.maxScore} б.
              </strong>
            )}
          </div>

          {submission.feedbackComment ? (
            <p
              className="diagnostics-last-result-summary"
              data-testid="assignment-feedback-comment"
            >
              {submission.feedbackComment}
            </p>
          ) : isPendingReview ? (
            <p className="diagnostics-last-result-summary">
              {submission.status === 'AI_PENDING'
                ? 'Работа поставлена в очередь на автоматическую проверку по AI-рубрике. Как только оценка будет готова, баллы появятся здесь.'
                : 'Работа отправлена преподавателю ГУАП и ожидает ручной проверки.'}
            </p>
          ) : null}

          {isPendingReview && (
            <div>
              <Button
                variant="secondary"
                disabled={isRefreshing}
                data-testid="assignment-refresh-status-btn"
                onClick={onRefreshStatus}
              >
                <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{isRefreshing ? 'Обновляем…' : 'Обновить статус проверки'}</span>
              </Button>
            </div>
          )}

          {submission.attachmentFiles.length > 0 && (
            <div className="assignment-file-list" data-testid="submission-attached-files">
              {submission.attachmentFiles.map((file) => {
                const isDownloading = downloadingFileId === file.fileId;
                return (
                  <div key={file.fileId} className="assignment-file-chip">
                    <button
                      type="button"
                      className="assignment-file-link"
                      disabled={isDownloading}
                      data-testid={`submission-file-download-${file.fileId}`}
                      onClick={() => void handleDownloadAttachment(file)}
                    >
                      <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>{file.filename}</span>
                    </button>
                    <Button
                      variant="quiet"
                      disabled={isDownloading}
                      aria-label={`Скачать файл ${file.filename}`}
                      onClick={() => void handleDownloadAttachment(file)}
                    >
                      <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>{isDownloading ? 'Загрузка…' : 'Скачать'}</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {submission.appealReason && (
            <p className="diagnostics-empty-copy" data-testid="assignment-appeal-reason-echo">
              <strong>Ваша апелляция:</strong> {submission.appealReason}
            </p>
          )}

          {canAppeal && !appealOpen && (
            <div>
              <Button
                variant="secondary"
                data-testid="assignment-open-appeal-btn"
                onClick={() => setAppealOpen(true)}
              >
                <Flag size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Подать апелляцию преподавателю</span>
              </Button>
            </div>
          )}

          {appealOpen && (
            <div className="learning-controls-stack" data-testid="assignment-appeal-form">
              <label htmlFor="appeal-reason-input">
                <strong>Аргументация апелляции</strong>
              </label>
              <textarea
                id="appeal-reason-input"
                className="assignment-textarea"
                data-testid="assignment-appeal-input"
                placeholder="Опишите, какой критерий просите пересмотреть преподавателем ГУАП..."
                value={appealReason}
                onChange={(event) => setAppealReason(event.target.value)}
              />
              {appealReason.trim().length < 5 && (
                <p className="assignment-field-hint">
                  Минимум 5 символов для отправки апелляции (сейчас: {appealReason.trim().length}
                  /5).
                </p>
              )}
              <div className="diagnostics-hub-btn-row">
                <Button
                  disabled={appealReason.trim().length < 5 || appealMutation.isPending}
                  data-testid="assignment-submit-appeal-btn"
                  onClick={() => appealMutation.mutate()}
                >
                  {appealMutation.isPending ? 'Отправка…' : 'Отправить апелляцию'}
                </Button>
                <Button variant="secondary" onClick={() => setAppealOpen(false)}>
                  Отмена
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <section className="diagnostics-section" aria-labelledby="assignment-submit-heading">
        <div className="diagnostics-section-head">
          <h2 id="assignment-submit-heading">
            {submission?.status === 'REVISION_REQUIRED'
              ? 'Отправить доработанное решение'
              : submission
                ? 'Отправить новую попытку'
                : 'Выполнение задания'}
          </h2>
        </div>

        <Card className="trial-hero-card" data-testid="assignment-form-card">
          {assignment.checkMode === 'AUTO_TEST' ? (
            <div className="assignment-quiz-stack" data-testid="assignment-autotest-form">
              {assignment.autoTestQuestions.map((question, qIdx) => (
                <div key={question.id} className="assignment-quiz-question">
                  <h3>
                    {qIdx + 1}. {question.prompt} ({question.points} б.)
                  </h3>
                  <div
                    className="runner-options-list"
                    role="radiogroup"
                    aria-label={question.prompt}
                  >
                    {question.options.map((option, optIdx) => {
                      const selected = quizAnswers[question.id] === option;
                      return (
                        <button
                          key={`${question.id}-${optIdx}`}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          data-selected={selected ? 'true' : 'false'}
                          data-testid={`autotest-${question.id}-opt-${optIdx}`}
                          className="runner-option-btn"
                          onClick={() =>
                            setQuizAnswers((prev) => ({ ...prev, [question.id]: option }))
                          }
                        >
                          <span className="runner-option-indicator" aria-hidden="true">
                            {selected && <Check size={13} strokeWidth={2.5} />}
                          </span>
                          <span className="runner-option-text">{option}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {assignment.autoTestQuestions.length > 0 && !canSubmitAutoTest && (
                <p className="assignment-field-hint">
                  Ответьте на все вопросы автотеста:{' '}
                  {assignment.autoTestQuestions.filter((q) => Boolean(quizAnswers[q.id])).length} из{' '}
                  {assignment.autoTestQuestions.length}.
                </p>
              )}
            </div>
          ) : (
            <div className="learning-controls-stack">
              <label htmlFor="assignment-text-answer">
                <strong>Текст решения</strong>
              </label>
              <textarea
                id="assignment-text-answer"
                className="assignment-textarea"
                data-testid="assignment-text-input"
                placeholder={
                  assignment.allowFileUpload
                    ? 'Опишите ход решения, алгоритм или выводы (минимум 10 символов или прикрепите файл)...'
                    : 'Опишите ход решения, алгоритм или выводы (минимум 10 символов)...'
                }
                value={textAnswer}
                onChange={(event) => setTextAnswer(event.target.value)}
              />
              {!canSubmitWritten && (
                <p className="assignment-field-hint" data-testid="assignment-submit-hint">
                  Для отправки введите минимум 10 символов текста (сейчас:{' '}
                  {textAnswer.trim().length}
                  /10){assignment.allowFileUpload ? ' или прикрепите файл' : ''}.
                </p>
              )}

              {assignment.allowFileUpload && (
                <div className="learning-controls-stack">
                  <div
                    className="assignment-dropzone"
                    data-dragging={isDragging ? 'true' : 'false'}
                    data-testid="assignment-dropzone"
                    onDragOver={(event) => {
                      event.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                  >
                    <UploadCloud size={24} strokeWidth={1.75} aria-hidden="true" />
                    <p className="diagnostics-empty-copy">
                      Перетащите файл сюда или выберите с устройства (PDF, PNG, JPG, TXT, ZIP до 20
                      МБ)
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.zip"
                      data-testid="assignment-file-input"
                      aria-label="Прикрепить файл к заданию"
                      className="ui-visually-hidden"
                      onChange={(event) => void handleFilesSelected(event.target.files)}
                    />
                    <Button
                      variant="secondary"
                      disabled={uploadProgress !== null}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Выбрать файл
                    </Button>
                  </div>

                  {uploadProgress !== null && (
                    <div data-testid="assignment-upload-progress">
                      <ProgressBar
                        label={`Загрузка файла: ${uploadProgress}%`}
                        value={uploadProgress}
                        max={100}
                      />
                    </div>
                  )}

                  {uploadError && (
                    <div
                      className="assignment-error-alert"
                      role="alert"
                      data-testid="assignment-upload-error"
                    >
                      <span className="lesson-attachment-left">
                        <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>{uploadError}</span>
                      </span>
                      <Button
                        variant="quiet"
                        iconOnly
                        aria-label="Скрыть сообщение об ошибке загрузки"
                        onClick={() => setUploadError(null)}
                      >
                        <X size={15} strokeWidth={1.75} aria-hidden="true" />
                      </Button>
                    </div>
                  )}

                  {uploadedFiles.length > 0 && (
                    <div className="assignment-file-list" data-testid="assignment-attached-files">
                      {uploadedFiles.map((file) => {
                        const isDownloading = downloadingFileId === file.fileId;
                        return (
                          <div key={file.fileId} className="assignment-file-chip">
                            <button
                              type="button"
                              className="assignment-file-link"
                              disabled={isDownloading}
                              data-testid={`assignment-file-download-${file.fileId}`}
                              onClick={() => void handleDownloadAttachment(file)}
                            >
                              <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
                              <span>{file.filename}</span>
                            </button>
                            <span className="assignment-file-actions">
                              <Button
                                variant="quiet"
                                iconOnly
                                disabled={isDownloading}
                                aria-label={`Скачать файл ${file.filename}`}
                                onClick={() => void handleDownloadAttachment(file)}
                              >
                                <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                              </Button>
                              <Button
                                variant="quiet"
                                iconOnly
                                aria-label={`Удалить файл ${file.filename}`}
                                onClick={() =>
                                  setUploadedFiles((prev) =>
                                    prev.filter((item) => item.fileId !== file.fileId),
                                  )
                                }
                              >
                                <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                              </Button>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <Button
              disabled={!canSubmit}
              data-testid="assignment-submit-btn"
              onClick={() => {
                if (!canSubmit || submitting.current) return;
                submitting.current = true;
                submitMutation.mutate();
              }}
            >
              <Send size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>
                {submitMutation.isPending
                  ? 'Отправка…'
                  : isPendingReview
                    ? 'Ожидает проверки'
                    : assignment.checkMode === 'AUTO_TEST'
                      ? 'Проверить ответы'
                      : 'Отправить на проверку'}
              </span>
            </Button>
          </div>
        </Card>
      </section>

      {submission && (
        <section className="diagnostics-section" aria-labelledby="assignment-comments-heading">
          <div className="diagnostics-section-head">
            <h2 id="assignment-comments-heading">Переписка с проверяющим</h2>
            <Badge tone="neutral">
              <MessageSquare size={12} strokeWidth={1.75} aria-hidden="true" />
              <span>{comments.length}</span>
            </Badge>
          </div>

          <Card className="trial-hero-card" data-testid="assignment-comments-card">
            {comments.length === 0 ? (
              <p className="diagnostics-empty-copy">
                Комментариев пока нет — вы можете задать вопрос преподавателю ГУАП по этой работе.
              </p>
            ) : (
              <div className="assignment-comments-list" data-testid="assignment-comments-list">
                {comments.map((msg) => (
                  <div
                    key={msg.id}
                    className={`assignment-comment-bubble ${
                      msg.senderRole === 'STUDENT' ? 'assignment-comment-bubble--student' : ''
                    }`}
                  >
                    <div className="assignment-comment-head">
                      <strong>
                        {msg.senderName} ·{' '}
                        {msg.senderRole === 'STUDENT' ? 'Школьник' : 'Преподаватель'}
                      </strong>
                      <span>{formatShortDate(msg.createdAt)}</span>
                    </div>
                    <p className="assignment-comment-body">{msg.body}</p>
                  </div>
                ))}
              </div>
            )}

            <form
              className="learning-search-row"
              onSubmit={(event) => {
                event.preventDefault();
                if (commentBody.trim().length > 0 && !commentMutation.isPending) {
                  commentMutation.mutate();
                }
              }}
            >
              <input
                type="text"
                className="assignment-comment-input"
                aria-label="Комментарий к работе"
                data-testid="assignment-comment-input"
                placeholder="Написать комментарий преподавателю..."
                value={commentBody}
                onChange={(event) => setCommentBody(event.target.value)}
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={commentBody.trim().length === 0 || commentMutation.isPending}
                data-testid="assignment-send-comment-btn"
              >
                <Send size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Отправить</span>
              </Button>
            </form>
          </Card>
        </section>
      )}
    </div>
  );
}
