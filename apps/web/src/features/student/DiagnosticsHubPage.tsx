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
import { Badge, Button, Card, ErrorState, HeroBanner, Skeleton, useToast } from '@/ui';
import { EducationHubTabs } from './EducationHubTabs';
import './student.css';
import './diagnostics.css';

function DiagnosticsHubSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <EducationHubTabs activeTab="diagnostics" />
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
      <div className="student-workspace diagnostics-page">
        <EducationHubTabs activeTab="diagnostics" />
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
    <div className="student-workspace diagnostics-page" data-testid="diagnostics-hub-page">
      <header className="student-page-head">
        <div>
          <h1>Обучение и профориентация</h1>
          <p className="student-page-subtitle">
            Единый хаб профпроб, адаптивной диагностики и карты компетенций Колледжа ГУАП
          </p>
        </div>
      </header>

      <EducationHubTabs activeTab="diagnostics" />

      <HeroBanner
        image="diagnostics"
        heading="h2"
        title="Карта инженерных склонностей"
        description="Адаптивный подбор вопросов и персональный рейтинг специальностей Колледжа (ФПТИ) СПО ГУАП."
      >
        <div className="diagnostics-hero-badges">
          <Badge tone="brand">Адаптивный режим</Badge>
          <Badge tone="neutral">Версия {diagnostic.version}</Badge>
        </div>
      </HeroBanner>

      <Card variant="goal" className="diagnostics-hub-card" data-testid="diagnostic-status-card">
        <div className="diagnostics-hub-card-head">
          <span data-testid="diagnostic-status-badge">
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          </span>
          <span className="diagnostics-hub-version">v{diagnostic.version}</span>
        </div>

        <div className="diagnostics-hub-copy">
          <h2>{diagnostic.title}</h2>
          <p>{diagnostic.description}</p>
        </div>

        <ul className="diagnostics-meta-list" aria-label="Параметры диагностики">
          <li>
            <ClipboardList size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>7–16 адаптивных вопросов</span>
          </li>
          <li>
            <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Около {diagnostic.estimatedMinutes} мин</span>
          </li>
          <li>
            <Layers size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>6 направлений СПО ГУАП</span>
          </li>
        </ul>

        {attempt ? (
          <div className="diagnostics-hub-actions">
            <p className="diagnostics-hub-progress-note">
              Отвечено на {answeredCount} вопр. · прогресс сохранён
            </p>
            <div className="diagnostics-hub-btn-row">
              <Button
                data-testid="diagnostic-continue-btn"
                onClick={() => navigate(`/student/diagnostics/run/${attempt.id}`)}
              >
                <span>Продолжить</span>
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Button>
              <Button
                variant="secondary"
                disabled={startMutation.isPending}
                data-testid="diagnostic-restart-btn"
                onClick={() =>
                  startMutation.mutate({ diagnosticId: diagnostic.id, resumeExisting: false })
                }
              >
                <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Начать заново</span>
              </Button>
            </div>
          </div>
        ) : latestResult ? (
          <div className="diagnostics-hub-btn-row">
            <Button
              data-testid="diagnostic-view-results-btn"
              onClick={() => navigate(`/student/diagnostics/results/${latestResult.id}`)}
            >
              <span>Посмотреть результаты</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              disabled={startMutation.isPending}
              data-testid="diagnostic-retake-btn"
              onClick={() =>
                startMutation.mutate({ diagnosticId: diagnostic.id, resumeExisting: false })
              }
            >
              <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{startMutation.isPending ? 'Запуск…' : 'Пройти заново'}</span>
            </Button>
          </div>
        ) : (
          <div className="diagnostics-hub-btn-row">
            <Button
              disabled={startMutation.isPending}
              data-testid="diagnostic-start-btn"
              onClick={() =>
                startMutation.mutate({ diagnosticId: diagnostic.id, resumeExisting: true })
              }
            >
              <Compass size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{startMutation.isPending ? 'Подготовка теста…' : 'Начать диагностику'}</span>
            </Button>
          </div>
        )}
      </Card>

      <section className="diagnostics-section" aria-labelledby="last-result-heading">
        <div className="diagnostics-section-head">
          <h2 id="last-result-heading">Последний результат</h2>
          <Button
            variant="secondary"
            data-testid="diagnostic-open-skills-btn"
            onClick={() => navigate('/student/skills')}
          >
            <UserRound size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Профиль навыков</span>
          </Button>
        </div>

        {latestResult ? (
          <Card className="diagnostics-last-result-card" data-testid="diagnostic-last-result-card">
            <div className="diagnostics-last-result-top">
              <Badge tone="success">Уверенность {latestResult.confidencePercent}%</Badge>
              <span className="diagnostics-date-label">
                {formatShortDate(latestResult.calculatedAt)}
              </span>
            </div>
            <p className="diagnostics-last-result-summary">{latestResult.summary}</p>
            <div className="diagnostics-chip-row">
              {latestResult.skillProfile.dominantTracks.map((track) => (
                <Badge key={track} tone="brand">
                  {track}
                </Badge>
              ))}
            </div>
            <div className="diagnostics-last-result-footer">
              <span>
                Подобрано специальностей СПО: {latestResult.recommendedSpecialtyIds.length}
              </span>
              <Button
                variant="secondary"
                onClick={() => navigate(`/student/diagnostics/results/${latestResult.id}`)}
              >
                <span>Открыть подробный отчёт</span>
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>
          </Card>
        ) : (
          <Card data-testid="diagnostic-no-result-card">
            <p className="diagnostics-empty-copy">
              Завершённых попыток пока нет — пройдите адаптивную диагностику, чтобы получить карту
              компетенций и рейтинг специальностей Колледжа ГУАП.
            </p>
          </Card>
        )}
      </section>
    </div>
  );
}
