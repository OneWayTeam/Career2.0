import { type AdaptivePhase, evaluateAdaptiveStep } from '@career-nav/domain';
import type {
  DiagnosticAnswer,
  DiagnosticAttempt,
  DiagnosticQuestion,
} from '@career-nav/shared-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  clearRunnerDraft,
  diagnosticsQueryKeys,
  diagnosticsRepository,
  loadRunnerDraft,
  saveRunnerDraft,
} from '@/services/diagnosticsRepository';
import { studentQueryKeys } from '@/services/studentRepository';
import { Badge, Button, Card, ErrorState, Modal, ProgressBar, Skeleton, useToast } from '@/ui';
import './student.css';
import './diagnostics.css';
import './education-hub.css';

interface RunnerBootstrapData {
  diagnosticId: string;
  diagnosticTitle: string;
  questions: DiagnosticQuestion[];
  attempt: DiagnosticAttempt;
}

const PHASE_META: Record<AdaptivePhase, { label: string; short: string }> = {
  CORE: { label: 'Базовая оценка интересов', short: 'базовая оценка' },
  CLARIFYING: { label: 'Уточнение топ-направлений', short: 'уточнение топ-направлений' },
  DEEP: { label: 'Глубокая проверка направления', short: 'глубокая проверка' },
  SOFT_SKILL: { label: 'Оценка гибких качеств', short: 'гибкие качества' },
  READY: { label: 'Профиль сформирован', short: 'профиль готов' },
};

function isQuestionAnswered(
  question: DiagnosticQuestion,
  answer: DiagnosticAnswer | undefined,
): boolean {
  if (!answer) return false;
  if (question.type === 'SCALE') {
    return typeof answer.scaleValue === 'number';
  }
  return (answer.selectedOptionIds?.length ?? 0) > 0;
}

function buildInitialHistory(
  questions: readonly DiagnosticQuestion[],
  existingAnswers: readonly DiagnosticAnswer[],
): string[] {
  const validIds = new Set(questions.map((q) => q.id));
  const answeredIds = existingAnswers
    .map((a) => a.questionId)
    .filter((id, index, arr) => validIds.has(id) && arr.indexOf(id) === index);

  const validAnswers = existingAnswers.filter((a) => validIds.has(a.questionId));
  const stepState = evaluateAdaptiveStep(questions, validAnswers);

  if (stepState.nextQuestionId && !answeredIds.includes(stepState.nextQuestionId)) {
    return [...answeredIds, stepState.nextQuestionId];
  }
  if (answeredIds.length > 0) {
    return answeredIds;
  }
  return questions[0] ? [questions[0].id] : [];
}

async function bootstrapRunner(
  attemptId: string | undefined,
  signal?: AbortSignal,
): Promise<RunnerBootstrapData> {
  const { diagnostic, questions } = await diagnosticsRepository.getActiveDiagnostic(signal);

  let attempt: DiagnosticAttempt | null = null;
  if (attemptId) {
    try {
      const found = await diagnosticsRepository.getAttemptById(attemptId, signal);
      if (found.status !== 'COMPLETED') {
        attempt = found;
      }
    } catch {
      attempt = null;
    }
  }

  if (!attempt) {
    attempt = await diagnosticsRepository.getCurrentAttempt(signal);
  }

  if (!attempt || attempt.status === 'COMPLETED') {
    attempt = await diagnosticsRepository.startAttempt(diagnostic.id, true);
  }

  return {
    diagnosticId: diagnostic.id,
    diagnosticTitle: diagnostic.title,
    questions,
    attempt,
  };
}

function RunnerSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <Skeleton variant="line" />
      <Skeleton variant="block" />
      <Skeleton variant="block" />
    </div>
  );
}

export function DiagnosticRunnerPage() {
  const params = useParams<{ attemptId?: string }>();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const pathMatch = pathname.match(/^\/student\/diagnostics\/run\/([^/]+)\/?$/);
  const attemptId =
    params.attemptId ?? (pathMatch?.[1] ? decodeURIComponent(pathMatch[1]) : undefined);

  const runnerQuery = useQuery({
    queryKey: ['student', 'diagnostics', 'runner', attemptId ?? 'current'],
    queryFn: ({ signal }) => bootstrapRunner(attemptId, signal),
    retry: false,
    staleTime: 0,
  });

  if (runnerQuery.isPending) {
    return <RunnerSkeleton />;
  }

  if (runnerQuery.isError || !runnerQuery.data) {
    return (
      <div className="student-workspace diagnostics-page">
        <Card>
          <ErrorState
            title="Не удалось загрузить адаптивную диагностику"
            description="Проверьте подключение и повторите попытку или вернитесь в раздел диагностики."
            onRetry={() => void runnerQuery.refetch()}
          />
        </Card>
      </div>
    );
  }

  return (
    <AdaptiveRunnerSession
      key={runnerQuery.data.attempt.id}
      data={runnerQuery.data}
      onExit={() => navigate('/student/diagnostics')}
      onCompleted={(resultId) =>
        navigate(`/student/diagnostics/results/${resultId}`, { replace: true })
      }
    />
  );
}

interface AdaptiveRunnerSessionProps {
  data: RunnerBootstrapData;
  onExit: () => void;
  onCompleted: (resultId: string) => void;
}

function AdaptiveRunnerSession({ data, onExit, onCompleted }: AdaptiveRunnerSessionProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { questions, attempt } = data;

  const questionMap = useMemo(
    () => new Map<string, DiagnosticQuestion>(questions.map((q) => [q.id, q])),
    [questions],
  );

  const restoredDraft = useMemo(() => loadRunnerDraft(attempt.id), [attempt.id]);

  const [committedAnswers, setCommittedAnswers] = useState<DiagnosticAnswer[]>(() =>
    attempt.answers.filter((a) => questionMap.has(a.questionId)),
  );

  const [draftAnswers, setDraftAnswers] = useState<Record<string, DiagnosticAnswer>>(() => {
    const fromAttempt = Object.fromEntries(
      attempt.answers.filter((a) => questionMap.has(a.questionId)).map((a) => [a.questionId, a]),
    );
    if (!restoredDraft) return fromAttempt;

    const merged: Record<string, DiagnosticAnswer> = { ...fromAttempt };
    for (const [qId, ans] of Object.entries(restoredDraft.draftAnswers)) {
      if (questionMap.has(qId) && !merged[qId]) {
        merged[qId] = ans;
      }
    }
    return merged;
  });

  const [historyIds, setHistoryIds] = useState<string[]>(() => {
    const computed = buildInitialHistory(questions, attempt.answers);
    if (restoredDraft && restoredDraft.historyIds.length >= computed.length) {
      const valid = restoredDraft.historyIds.filter((id) => questionMap.has(id));
      if (valid.length > 0) return valid;
    }
    return computed;
  });

  const [cursor, setCursor] = useState<number>(() => {
    const computed = buildInitialHistory(questions, attempt.answers);
    if (restoredDraft) {
      const validLength = restoredDraft.historyIds.filter((id) => questionMap.has(id)).length;
      if (validLength > 0) {
        return Math.min(Math.max(0, restoredDraft.cursor), validLength - 1);
      }
    }
    return Math.max(0, computed.length - 1);
  });

  const [isSaving, setIsSaving] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [exitModalOpen, setExitModalOpen] = useState(false);

  const currentQuestionId = historyIds[cursor];
  const question = currentQuestionId ? questionMap.get(currentQuestionId) : undefined;
  const currentDraft = question ? draftAnswers[question.id] : undefined;

  useEffect(() => {
    saveRunnerDraft({
      attemptId: attempt.id,
      historyIds,
      cursor,
      draftAnswers,
      updatedAt: new Date().toISOString(),
    });
  }, [attempt.id, cursor, draftAnswers, historyIds]);

  const hasProgress = committedAnswers.length > 0 || Object.keys(draftAnswers).length > 0;

  useEffect(() => {
    if (!hasProgress) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasProgress]);

  const committedState = useMemo(
    () => evaluateAdaptiveStep(questions, committedAnswers),
    [committedAnswers, questions],
  );

  const previewAnswers = useMemo<DiagnosticAnswer[]>(() => {
    if (!question || !currentDraft || !isQuestionAnswered(question, currentDraft)) {
      return committedAnswers;
    }
    const existingIndex = committedAnswers.findIndex((a) => a.questionId === question.id);
    if (existingIndex >= 0) {
      return committedAnswers.map((item, idx) => (idx === existingIndex ? currentDraft : item));
    }
    return [...committedAnswers, currentDraft];
  }, [committedAnswers, currentDraft, question]);

  const previewState = useMemo(
    () => evaluateAdaptiveStep(questions, previewAnswers),
    [previewAnswers, questions],
  );

  const setDraftForQuestion = useCallback(
    (questionId: string, patch: Partial<DiagnosticAnswer>) => {
      setSaveError(null);
      setDraftAnswers((prev) => ({
        ...prev,
        [questionId]: {
          ...prev[questionId],
          questionId,
          answeredAt: new Date().toISOString(),
          ...patch,
        },
      }));
    },
    [],
  );

  if (!question) {
    return (
      <div className="student-workspace diagnostics-page">
        <Card>
          <p className="diagnostics-empty-copy">В диагностике пока нет опубликованных вопросов.</p>
          <Button variant="secondary" onClick={onExit}>
            Вернуться к диагностике
          </Button>
        </Card>
      </div>
    );
  }

  const canProceed = isQuestionAnswered(question, currentDraft);
  const isAtFrontier = cursor === historyIds.length - 1;
  const shouldShowFinish =
    committedState.shouldFinish || (isAtFrontier && canProceed && previewState.shouldFinish);

  const displayConfidence = canProceed
    ? previewState.confidencePercent
    : committedState.confidencePercent;

  const activePhase: AdaptivePhase = shouldShowFinish
    ? 'READY'
    : committedState.phase === 'READY'
      ? 'CORE'
      : committedState.phase;

  const phaseMeta = PHASE_META[activePhase];
  const reasonText = shouldShowFinish ? previewState.reason : committedState.reason;

  async function handleNext() {
    if (!question || !currentDraft || !canProceed || isSaving || isCompleting) return;

    setIsSaving(true);
    setSaveError(null);
    try {
      await diagnosticsRepository.submitAnswer(attempt.id, currentDraft);

      const existingIdx = committedAnswers.findIndex((a) => a.questionId === question.id);
      const nextCommitted =
        existingIdx >= 0
          ? committedAnswers.map((item, idx) => (idx === existingIdx ? currentDraft : item))
          : [...committedAnswers, currentDraft];

      setCommittedAnswers(nextCommitted);

      if (cursor < historyIds.length - 1) {
        setCursor(cursor + 1);
        return;
      }

      const nextStep = evaluateAdaptiveStep(questions, nextCommitted);
      if (!nextStep.shouldFinish && nextStep.nextQuestionId) {
        const nextId = nextStep.nextQuestionId;
        const existingHistoryIdx = historyIds.indexOf(nextId);
        if (existingHistoryIdx >= 0) {
          setCursor(existingHistoryIdx);
        } else {
          setHistoryIds((prev) => [...prev, nextId]);
          setCursor(historyIds.length);
        }
      }
    } catch {
      const msg = 'Не удалось сохранить ответ. Проверьте соединение и повторите попытку.';
      setSaveError(msg);
      showToast({ tone: 'error', message: msg });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleComplete() {
    if (!question || isSaving || isCompleting) return;

    setIsCompleting(true);
    setSaveError(null);
    try {
      if (currentDraft && canProceed) {
        await diagnosticsRepository.submitAnswer(attempt.id, currentDraft);
      }
      const result = await diagnosticsRepository.completeAttempt(attempt.id);
      clearRunnerDraft(attempt.id);
      void queryClient.invalidateQueries({ queryKey: diagnosticsQueryKeys.hub });
      void queryClient.invalidateQueries({ queryKey: diagnosticsQueryKeys.attempt });
      void queryClient.invalidateQueries({ queryKey: diagnosticsQueryKeys.latestResult });
      void queryClient.invalidateQueries({ queryKey: diagnosticsQueryKeys.skills });
      void queryClient.invalidateQueries({ queryKey: studentQueryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: studentQueryKeys.roadmap });
      void queryClient.invalidateQueries({ queryKey: studentQueryKeys.achievements });
      showToast({ tone: 'success', message: 'Адаптивная диагностика завершена' });
      onCompleted(result.id);
    } catch {
      const msg = 'Не удалось завершить диагностику. Попробуйте ещё раз.';
      setSaveError(msg);
      showToast({ tone: 'error', message: msg });
    } finally {
      setIsCompleting(false);
    }
  }

  function handleExitRequest() {
    if (hasProgress) {
      setExitModalOpen(true);
    } else {
      onExit();
    }
  }

  const options = question.options ?? [];
  const scaleMin = question.scaleMin ?? 1;
  const scaleMax = question.scaleMax ?? 5;
  const scaleValues = Array.from({ length: scaleMax - scaleMin + 1 }, (_, idx) => scaleMin + idx);

  return (
    <div
      className="student-workspace diagnostics-page edu-subpage"
      data-testid="diagnostic-runner-page"
    >
      <div className="runner-top-bar">
        <div>
          <h1>Адаптивная диагностика</h1>
          <p className="student-page-subtitle">
            {data.diagnosticTitle} · вопросы подбираются динамически под ваши ответы
          </p>
        </div>
        <Button variant="secondary" data-testid="runner-exit-btn" onClick={handleExitRequest}>
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Выйти к хабу</span>
        </Button>
      </div>

      <Card className="runner-status-card" data-testid="runner-status-card">
        <div className="runner-phase-row">
          <span className="runner-step-counter" data-testid="runner-step-counter">
            Вопрос {cursor + 1} · {phaseMeta.short}
          </span>
          <span data-testid="runner-phase-badge">
            <Badge
              tone={shouldShowFinish ? 'success' : activePhase === 'CLARIFYING' ? 'info' : 'brand'}
            >
              {phaseMeta.label}
            </Badge>
          </span>
        </div>

        <div>
          <div className="runner-confidence-meta">
            <span>Уверенность профиля</span>
            <span data-testid="runner-confidence-value">{displayConfidence}%</span>
          </div>
          <ProgressBar
            label={`Уверенность профиля: ${displayConfidence}%`}
            value={displayConfidence}
            max={100}
          />
        </div>

        <div className="runner-reason" data-testid="runner-adaptive-reason">
          {shouldShowFinish ? (
            <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Compass size={16} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{reasonText}</span>
        </div>
      </Card>

      <Card key={question.id} className="runner-question-card" data-testid="runner-question-card">
        {question.caseContext && (
          <div className="runner-case-box" data-testid="runner-case-context">
            {question.caseContext}
          </div>
        )}

        <div className="runner-question-head">
          <h2 data-testid="runner-question-prompt">{question.prompt}</h2>
          {question.type === 'MULTI' && (
            <p className="runner-multi-hint">Можно выбрать несколько вариантов</p>
          )}
        </div>

        {question.type === 'SCALE' ? (
          <div className="runner-scale-wrap" role="radiogroup" aria-label={question.prompt}>
            <div className="runner-scale-grid">
              {scaleValues.map((value) => {
                const selected = currentDraft?.scaleValue === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-selected={selected ? 'true' : 'false'}
                    data-testid={`runner-scale-${value}`}
                    className="runner-scale-btn"
                    onClick={() => setDraftForQuestion(question.id, { scaleValue: value })}
                  >
                    {value}
                  </button>
                );
              })}
            </div>
            {(question.scaleMinLabel || question.scaleMaxLabel) && (
              <div className="runner-scale-labels">
                <span>{question.scaleMinLabel ?? scaleMin}</span>
                <span>{question.scaleMaxLabel ?? scaleMax}</span>
              </div>
            )}
          </div>
        ) : question.type === 'MULTI' ? (
          <div className="runner-options-list" role="group" aria-label={question.prompt}>
            {options.map((option) => {
              const selectedIds = currentDraft?.selectedOptionIds ?? [];
              const selected = selectedIds.includes(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  role="checkbox"
                  aria-checked={selected}
                  data-selected={selected ? 'true' : 'false'}
                  data-testid={`runner-option-${option.id}`}
                  className="runner-option-btn"
                  onClick={() => {
                    const next = selected
                      ? selectedIds.filter((id) => id !== option.id)
                      : [...selectedIds, option.id];
                    setDraftForQuestion(question.id, { selectedOptionIds: next });
                  }}
                >
                  <span
                    className="runner-option-indicator runner-option-indicator--multi"
                    aria-hidden="true"
                  >
                    {selected && <Check size={13} strokeWidth={2.5} />}
                  </span>
                  <span className="runner-option-text">
                    <span>{option.label}</span>
                    {option.description && (
                      <span className="runner-option-desc">{option.description}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="runner-options-list" role="radiogroup" aria-label={question.prompt}>
            {options.map((option) => {
              const selected = currentDraft?.selectedOptionIds?.[0] === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-selected={selected ? 'true' : 'false'}
                  data-testid={`runner-option-${option.id}`}
                  className="runner-option-btn"
                  onClick={() =>
                    setDraftForQuestion(question.id, { selectedOptionIds: [option.id] })
                  }
                >
                  <span className="runner-option-indicator" aria-hidden="true">
                    {selected && <Check size={13} strokeWidth={2.5} />}
                  </span>
                  <span className="runner-option-text">
                    <span>{option.label}</span>
                    {option.description && (
                      <span className="runner-option-desc">{option.description}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {saveError && (
        <div className="runner-error-banner" role="alert" data-testid="runner-save-error">
          <span>{saveError}</span>
          <Button
            variant="secondary"
            disabled={isSaving || isCompleting}
            onClick={() => void (shouldShowFinish ? handleComplete() : handleNext())}
          >
            <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Повторить</span>
          </Button>
        </div>
      )}

      <div className="runner-footer-nav">
        <Button
          variant="secondary"
          disabled={cursor === 0 || isSaving || isCompleting}
          data-testid="runner-prev-btn"
          onClick={() => {
            setSaveError(null);
            setCursor((prev) => Math.max(0, prev - 1));
          }}
        >
          <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Назад</span>
        </Button>

        {shouldShowFinish ? (
          <Button
            disabled={(!canProceed && !committedState.shouldFinish) || isSaving || isCompleting}
            data-testid="runner-finish-btn"
            onClick={() => void handleComplete()}
          >
            <span>{isCompleting ? 'Расчёт профиля…' : 'Завершить и открыть результаты'}</span>
          </Button>
        ) : (
          <Button
            disabled={!canProceed || isSaving || isCompleting}
            data-testid="runner-next-btn"
            onClick={() => void handleNext()}
          >
            <span>{isSaving ? 'Сохранение…' : 'Далее'}</span>
            <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </Button>
        )}
      </div>

      <Modal
        open={exitModalOpen}
        onClose={() => setExitModalOpen(false)}
        title="Выйти из диагностики?"
        footer={
          <div className="student-modal-footer-actions">
            <Button variant="secondary" onClick={() => setExitModalOpen(false)}>
              Остаться в тесте
            </Button>
            <Button
              variant="danger"
              data-testid="runner-confirm-exit-btn"
              onClick={() => {
                setExitModalOpen(false);
                onExit();
              }}
            >
              Выйти и сохранить прогресс
            </Button>
          </div>
        }
      >
        <p className="student-modal-copy">
          Ваши сохранённые ответы не пропадут — вы сможете вернуться и продолжить адаптивную
          диагностику с текущего шага.
        </p>
      </Modal>
    </div>
  );
}
