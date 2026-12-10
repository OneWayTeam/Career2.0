import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Compass,
  GraduationCap,
  MapPin,
  Monitor,
  RefreshCw,
  UserRound,
} from 'lucide-react';
import { useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  diagnosticsQueryKeys,
  diagnosticsRepository,
  type EnrichedDiagnosticResult,
  type RecommendedTrialItem,
} from '@/services/diagnosticsRepository';
import { formatShortDate } from '@/services/studentRepository';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, useToast } from '@/ui';
import { AxisDistributionChart, CompetenceRadarChart } from './DiagnosticCharts';
import { EducationHubTabs } from './EducationHubTabs';
import './student.css';
import './diagnostics.css';

interface ResultsBundle {
  diagnosticId: string;
  result: EnrichedDiagnosticResult | null;
  matchedSpecialties: Awaited<ReturnType<typeof diagnosticsRepository.getMatchedSpecialties>>;
  trials: RecommendedTrialItem[];
}

async function loadResultsBundle(
  resultId: string | undefined,
  signal?: AbortSignal,
): Promise<ResultsBundle> {
  const [{ diagnostic }, result, allTrials] = await Promise.all([
    diagnosticsRepository.getActiveDiagnostic(signal),
    resultId
      ? diagnosticsRepository.getResultById(resultId, signal)
      : diagnosticsRepository.getLatestResult(signal),
    diagnosticsRepository.listTrials(undefined, signal),
  ]);

  if (!result) {
    return {
      diagnosticId: diagnostic.id,
      result: null,
      matchedSpecialties: [],
      trials: allTrials.slice(0, 3),
    };
  }

  const matchedSpecialties = await diagnosticsRepository.getMatchedSpecialties(result, signal);
  return {
    diagnosticId: diagnostic.id,
    result,
    matchedSpecialties,
    trials: allTrials,
  };
}

function ResultsSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <EducationHubTabs activeTab="diagnostics" />
      <Skeleton variant="block" />
      <Skeleton variant="block" />
    </div>
  );
}

export function DiagnosticResultsPage() {
  const params = useParams<{ resultId?: string }>();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const pathMatch = pathname.match(/^\/student\/diagnostics\/results\/([^/]+)\/?$/);
  const resultId =
    params.resultId ?? (pathMatch?.[1] ? decodeURIComponent(pathMatch[1]) : undefined);

  const resultsQuery = useQuery({
    queryKey: resultId ? diagnosticsQueryKeys.result(resultId) : diagnosticsQueryKeys.latestResult,
    queryFn: ({ signal }) => loadResultsBundle(resultId, signal),
    retry: false,
  });

  const retakeMutation = useMutation({
    mutationFn: (diagnosticId: string) => diagnosticsRepository.startAttempt(diagnosticId, false),
    onSuccess: (attempt) => {
      void queryClient.invalidateQueries({ queryKey: diagnosticsQueryKeys.hub });
      void queryClient.invalidateQueries({ queryKey: diagnosticsQueryKeys.attempt });
      navigate(`/student/diagnostics/run/${attempt.id}`);
    },
    onError: () => {
      showToast({ tone: 'error', message: 'Не удалось начать новую попытку диагностики' });
    },
  });

  const bundle = resultsQuery.data;
  const result = bundle?.result ?? null;

  const topSpecialties = useMemo(() => {
    if (!bundle || !result) return [];
    const spoOnly = bundle.matchedSpecialties.filter((item) => item.specialty.level === 'SPO');
    const source = spoOnly.length > 0 ? spoOnly : bundle.matchedSpecialties;
    return source.slice(0, 3);
  }, [bundle, result]);

  const recommendedTrials = useMemo(() => {
    if (!bundle || !result) return [];
    const byId = new Map(bundle.trials.map((trial) => [trial.id, trial]));
    const prioritized = result.recommendedTrialIds
      .map((id) => byId.get(id))
      .filter((trial): trial is RecommendedTrialItem => Boolean(trial));
    if (prioritized.length > 0) return prioritized.slice(0, 3);
    return bundle.trials.slice(0, 3);
  }, [bundle, result]);

  if (resultsQuery.isPending) {
    return <ResultsSkeleton />;
  }

  if (resultsQuery.isError || !bundle) {
    return (
      <div className="student-workspace diagnostics-page">
        <EducationHubTabs activeTab="diagnostics" />
        <Card>
          <ErrorState
            title="Не удалось загрузить результаты диагностики"
            description="Проверьте подключение и повторите попытку."
            onRetry={() => void resultsQuery.refetch()}
          />
        </Card>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="student-workspace diagnostics-page" data-testid="diagnostic-results-empty">
        <EducationHubTabs activeTab="diagnostics" />
        <Card>
          <EmptyState
            title="Результаты диагностики ещё не сформированы"
            description="Пройдите адаптивный тест, чтобы увидеть карту склонностей, графики компетенций и подходящие специальности Колледжа ГУАП."
            action={
              <Button
                disabled={retakeMutation.isPending}
                onClick={() => retakeMutation.mutate(bundle.diagnosticId)}
              >
                Начать диагностику
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const chartAxes =
    result.directionScores.length > 0
      ? result.directionScores
      : result.skillProfile.hardSkills.map((skill) => ({
          label: skill.name,
          score: skill.score,
        }));

  const leadingTrack = result.skillProfile.dominantTracks[0] ?? 'Инженерно-цифровой профиль';

  return (
    <div className="student-workspace diagnostics-page" data-testid="diagnostic-results-page">
      <div className="runner-top-bar">
        <div>
          <h1>Результаты диагностики</h1>
          <p className="student-page-subtitle">
            Профиль склонностей и рекомендации Колледжа (ФПТИ) СПО ГУАП
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/student/diagnostics')}>
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>К хабу диагностики</span>
        </Button>
      </div>

      <EducationHubTabs activeTab="diagnostics" />

      <Card variant="goal" className="results-summary-card" data-testid="results-summary-card">
        <div className="results-summary-head">
          <div className="diagnostics-chip-row">
            <Badge tone="success">Ведущий профиль: {leadingTrack}</Badge>
            <span data-testid="results-confidence-badge">
              <Badge tone="brand">Уверенность {result.confidencePercent}%</Badge>
            </span>
          </div>
          <span className="diagnostics-date-label" data-testid="results-date">
            {formatShortDate(result.calculatedAt)}
          </span>
        </div>

        <h2 className="results-summary-title">{result.summary}</h2>

        <div className="diagnostics-chip-row">
          {result.skillProfile.dominantTracks.map((track) => (
            <Badge key={track} tone="info">
              {track}
            </Badge>
          ))}
        </div>
      </Card>

      <section className="diagnostics-section" aria-labelledby="results-charts-heading">
        <div className="diagnostics-section-head">
          <h2 id="results-charts-heading">Распределение по профессиональным осям</h2>
        </div>
        <div className="results-charts-grid">
          <Card className="results-chart-card">
            <h3>Радар склонностей (0–100)</h3>
            <CompetenceRadarChart axes={chartAxes} />
          </Card>
          <Card className="results-chart-card">
            <h3>Баллы по направлениям</h3>
            <AxisDistributionChart axes={chartAxes} />
          </Card>
        </div>
      </section>

      <section className="diagnostics-section" aria-labelledby="results-specialties-heading">
        <div className="diagnostics-section-head">
          <h2 id="results-specialties-heading">Рекомендованные специальности Колледжа СПО ГУАП</h2>
        </div>

        <div className="results-specialties-grid" data-testid="results-specialties-list">
          {topSpecialties.map(({ specialty, matchPercent, matchingSkills }) => (
            <Card
              key={specialty.id}
              className="results-specialty-card"
              data-testid={`result-specialty-${specialty.code}`}
            >
              <div className="results-specialty-head">
                <Badge tone="brand">{specialty.code}</Badge>
                <Badge tone={matchPercent >= 75 ? 'success' : 'info'}>
                  Совпадение {matchPercent}%
                </Badge>
              </div>

              <div>
                <h3 className="results-specialty-title">{specialty.title}</h3>
                <p className="results-specialty-institute">{specialty.instituteName}</p>
              </div>

              <div className="results-specialty-metrics">
                <span>
                  <GraduationCap size={15} strokeWidth={1.75} aria-hidden="true" />
                  Проходной аттестата: {specialty.cutoffScoreLastYear.toFixed(2)}
                </span>
                <span>
                  <Compass size={15} strokeWidth={1.75} aria-hidden="true" />
                  Бюджетных мест: {specialty.budgetPlaces}
                </span>
              </div>

              {matchingSkills.length > 0 && (
                <p className="results-specialty-skills">
                  Сильные совпадения: {matchingSkills.join(', ')}
                </p>
              )}

              <Button
                variant="secondary"
                data-testid={`open-specialty-${specialty.code}`}
                onClick={() =>
                  navigate(`/student/specialties?code=${encodeURIComponent(specialty.code)}`)
                }
              >
                <span>Карточка специальности</span>
                <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </Card>
          ))}
        </div>
      </section>

      <section className="diagnostics-section" aria-labelledby="results-trials-heading">
        <div className="diagnostics-section-head">
          <h2 id="results-trials-heading">Рекомендованные профпробы ГУАП</h2>
        </div>

        <div className="trials-grid" data-testid="results-trials-list">
          {recommendedTrials.map((trial) => (
            <Card key={trial.id} className="trial-card" data-testid={`result-trial-${trial.id}`}>
              <div className="trial-card-top">
                <Badge tone={trial.format === 'ONLINE' ? 'info' : 'warning'}>
                  {trial.format === 'ONLINE' ? (
                    <>
                      <Monitor size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>Онлайн</span>
                    </>
                  ) : (
                    <>
                      <MapPin size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>Офлайн</span>
                    </>
                  )}
                </Badge>
                <span className="trial-duration">
                  <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>{trial.durationHours} ч</span>
                </span>
              </div>

              <div className="trial-card-body">
                <h3>{trial.title}</h3>
                <p>{trial.shortDescription}</p>
              </div>

              <div className="diagnostics-chip-row">
                {trial.skillTags.slice(0, 3).map((tag) => (
                  <Badge key={tag} tone="neutral">
                    {tag}
                  </Badge>
                ))}
              </div>

              <div className="trial-card-actions">
                <Button
                  variant="secondary"
                  onClick={() => {
                    const params = new URLSearchParams();
                    if (trial.skillTags[0]) params.set('skill', trial.skillTags[0]);
                    if (trial.skillCodes[0]) params.set('skillCode', trial.skillCodes[0]);
                    const qs = params.toString();
                    navigate(qs ? `/student/trials?${qs}` : '/student/trials');
                  }}
                >
                  <span>Открыть профпробу</span>
                  <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <div className="diagnostics-hub-btn-row">
        <Button data-testid="results-open-skills-btn" onClick={() => navigate('/student/skills')}>
          <UserRound size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Открыть профиль навыков</span>
        </Button>
        <Button
          variant="secondary"
          disabled={retakeMutation.isPending}
          data-testid="results-retake-btn"
          onClick={() => retakeMutation.mutate(bundle.diagnosticId)}
        >
          <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{retakeMutation.isPending ? 'Запуск…' : 'Пройти диагностику заново'}</span>
        </Button>
      </div>
    </div>
  );
}
