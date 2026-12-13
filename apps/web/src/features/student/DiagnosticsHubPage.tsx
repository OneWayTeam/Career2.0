import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ClipboardList,
  Clock,
  Compass,
  Layers,
  RefreshCw,
  UserRound,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { diagnosticsQueryKeys, diagnosticsRepository } from '@/services/diagnosticsRepository';
import { formatShortDate } from '@/services/studentRepository';
import { Badge, Button, Card, ErrorState, Skeleton, useToast } from '@/ui';
import './student.css';
import './diagnostics.css';
import './education-hub.css';

function DiagnosticsHubSkeleton() {
  return (
    <div className="student-skeleton-stack" aria-busy="true">
      <Skeleton variant="block" />
      <Skeleton variant="block" />
    </div>
  );
}

export function DiagnosticsHubPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const hubQuery = useQuery({
    queryKey: diagnosticsQueryKeys.hub,
    queryFn: ({ signal }) => diagnosticsRepository.getHubSummary(signal),
    retry: false,
  });

  const startMutation = useMutation({
    mutationFn: ({
      diagnosticId,
      resumeExisting,
    }: {
      diagnosticId: string;
      resumeExisting: boolean;
    }) => diagnosticsRepository.startAttempt(diagnosticId, resumeExisting),
    onSuccess: (attempt) => {
      void queryClient.invalidateQueries({ queryKey: diagnosticsQueryKeys.hub });
      void queryClient.invalidateQueries({ queryKey: diagnosticsQueryKeys.attempt });
      navigate(`/student/diagnostics/run/${attempt.id}`);
    },
    onError: () => {
      showToast({
        tone: 'error',
        message: 'Не удалось запустить диагностику. Попробуйте ещё раз',
      });
    },
  });

  if (hubQuery.isPending) {
    return <DiagnosticsHubSkeleton />;
  }

  if (hubQuery.isError || !hubQuery.data) {
    return (
      <div className="diagnostics-page">
        <Card>
          <ErrorState
            title="Не удалось загрузить раздел диагностики"
            description="Проверьте подключение и повторите попытку, чтобы начать или продолжить адаптивный тест."
            onRetry={() => void hubQuery.refetch()}
          />
        </Card>
      </div>
    );
  }

  const { diagnostic, attempt, latestResult } = hubQuery.data;
  const answeredCount = attempt?.answers.length ?? 0;

  const statusMeta = attempt
    ? { label: 'В процессе', tone: 'warning' as const }
    : latestResult
      ? { label: 'Пройдена', tone: 'success' as const }
      : { label: 'Не пройдена', tone: 'neutral' as const };

  return (
    <div className="diagnostics-page" data-testid="diagnostics-hub-page">
      <div className="edu-diag-grid">
        <Card variant="goal" className="edu-diag-card" data-testid="diagnostic-status-card">
          <div className="diagnostics-hub-card-head">
            <span data-testid="diagnostic-status-badge">
              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            </span>
            <span className="diagnostics-hub-version">
              Адаптивный режим · v{diagnostic.version}
            </span>
          </div>

          <div className="edu-diag-card-copy">
            <h2>{diagnostic.title}</h2>
            <p>{diagnostic.description}</p>
          </div>

          <ul className="edu-diag-specs" aria-label="Параметры диагностики">
            <li>
              <span className="edu-diag-spec-label">
                <ClipboardList size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Вопросы</span>
              </span>
              <span className="edu-diag-spec-value">7–16 адаптивных</span>
            </li>
            <li>
              <span className="edu-diag-spec-label">
                <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Время</span>
              </span>
              <span className="edu-diag-spec-value">~{diagnostic.estimatedMinutes} мин</span>
            </li>
            <li>
              <span className="edu-diag-spec-label">
                <Layers size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Охват</span>
              </span>
              <span className="edu-diag-spec-value">6 направлений СПО</span>
            </li>
          </ul>

          {attempt ? (
            <div className="edu-diag-actions">
              <p className="diagnostics-hub-progress-note">
                Отвечено на {answeredCount} вопр. · прогресс сохранён
              </p>
              <div className="diagnostics-hub-btn-row">
                <Button
                  data-testid="diagnostic-continue-btn"
                  onClick={() => navigate(`/student/diagnostics/run/${attempt.id}`)}
                >
                  <span>Продолжить</span>
                  <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </Button>
                <Button
                  variant="secondary"
                  disabled={startMutation.isPending}
                  data-testid="diagnostic-restart-btn"
                  onClick={() =>
                    startMutation.mutate({ diagnosticId: diagnostic.id, resumeExisting: false })
                  }
                >
                  <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Начать заново</span>
                </Button>
              </div>
            </div>
          ) : latestResult ? (
            <div className="edu-diag-actions">
              <div className="diagnostics-hub-btn-row">
                <Button
                  data-testid="diagnostic-view-results-btn"
                  onClick={() => navigate(`/student/diagnostics/results/${latestResult.id}`)}
                >
                  <span>Посмотреть результаты</span>
                  <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </Button>
                <Button
                  variant="secondary"
                  disabled={startMutation.isPending}
                  data-testid="diagnostic-retake-btn"
                  onClick={() =>
                    startMutation.mutate({ diagnosticId: diagnostic.id, resumeExisting: false })
                  }
                >
                  <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>{startMutation.isPending ? 'Запуск…' : 'Пройти заново'}</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="edu-diag-actions">
              <div className="diagnostics-hub-btn-row">
                <Button
                  disabled={startMutation.isPending}
                  data-testid="diagnostic-start-btn"
                  onClick={() =>
                    startMutation.mutate({ diagnosticId: diagnostic.id, resumeExisting: true })
                  }
                >
                  <Compass size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {startMutation.isPending ? 'Подготовка теста…' : 'Начать диагностику'}
                  </span>
                </Button>
              </div>
            </div>
          )}
        </Card>

        {latestResult ? (
          <Card className="edu-diag-result-card" data-testid="diagnostic-last-result-card">
            <div className="edu-diag-result-head">
              <h2 id="last-result-heading">Последний результат</h2>
              <span className="diagnostics-date-label">
                {formatShortDate(latestResult.calculatedAt)}
              </span>
            </div>

            <div className="edu-diag-confidence">
              <span className="edu-diag-confidence-value">{latestResult.confidencePercent}%</span>
              <div className="edu-diag-confidence-meta">
                <span>Уверенность профиля</span>
                <span>
                  Подобрано специальностей СПО: {latestResult.recommendedSpecialtyIds.length}
                </span>
              </div>
            </div>

            <p className="diagnostics-last-result-summary">{latestResult.summary}</p>

            {latestResult.skillProfile.dominantTracks.length > 0 && (
              <div className="edu-trial-tags">
                {latestResult.skillProfile.dominantTracks.map((track) => (
                  <span key={track} className="edu-trial-tag">
                    {track}
                  </span>
                ))}
              </div>
            )}

            <div className="edu-diag-result-footer">
              <Button
                variant="secondary"
                data-testid="diagnostic-open-skills-btn"
                onClick={() => navigate('/student/skills')}
              >
                <UserRound size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>Профиль навыков</span>
              </Button>
              <Button
                variant="secondary"
                onClick={() => navigate(`/student/diagnostics/results/${latestResult.id}`)}
              >
                <span>Подробный отчёт</span>
                <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="edu-diag-result-card" data-testid="diagnostic-no-result-card">
            <div className="edu-diag-result-head">
              <h2 id="last-result-heading">Последний результат</h2>
            </div>
            <p className="diagnostics-empty-copy">
              Завершённых попыток пока нет — пройдите адаптивную диагностику, чтобы получить карту
              компетенций и рейтинг специальностей Колледжа ГУАП.
            </p>
            <div className="edu-diag-result-footer">
              <Button
                variant="secondary"
                data-testid="diagnostic-open-skills-btn"
                onClick={() => navigate('/student/skills')}
              >
                <UserRound size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>Профиль навыков</span>
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
