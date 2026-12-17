import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CheckCircle2, ChevronLeft, ChevronRight, Compass } from 'lucide-react-native';
import { evaluateAdaptiveStep, type AdaptivePhase } from '@career-nav/domain';
import type {
  DiagnosticAnswer,
  DiagnosticAttempt,
  DiagnosticQuestion,
} from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  Button,
  Card,
  Checkbox,
  ProgressBar,
  RadioGroup,
  Screen,
  Text,
} from '@/components/ui';
import { IS_MOCK_MODE, isForceMockMode, repositories } from '@/services/api';
import { getAdaptiveQuestionBank, submitAdaptiveAnswer } from '@/services/mock';
import { useTheme } from '@/theme';
import { AsyncBoundary, useAsyncResource, useErrorToast } from './shared';
import { useResolvedDiagnosticsNav, type DiagnosticRunnerScreenProps } from './types';

interface RunnerData {
  diagnosticId: string;
  questions: DiagnosticQuestion[];
  attempt: DiagnosticAttempt;
}

const PHASE_LABELS: Record<AdaptivePhase, { badge: string; inline: string }> = {
  CORE: { badge: 'Базовый профиль', inline: 'базовый профиль' },
  CLARIFYING: { badge: 'Уточнение направления', inline: 'уточняем направление' },
  DEEP: { badge: 'Глубокая проверка', inline: 'глубокая проверка' },
  SOFT_SKILL: { badge: 'Личные качества', inline: 'личные качества' },
  READY: { badge: 'Профиль сформирован', inline: 'профиль готов' },
};

function shortenDirectionTitle(title: string): string {
  if (title.includes('Информационные системы')) {
    return 'Разработку ПО';
  }
  if (title.includes('информационной безопасности')) {
    return 'Кибербезопасность';
  }
  if (title.includes('Сетевое и системное')) {
    return 'Сети и администрирование';
  }
  if (title.includes('электронных приборов')) {
    return 'Электронику и приборы';
  }
  if (title.includes('Мехатроника')) {
    return 'Робототехнику';
  }
  if (title.includes('Управление качеством')) {
    return 'Управление качеством';
  }
  return title;
}

async function loadRunner(diagnosticId?: string, attemptId?: string): Promise<RunnerData> {
  const useMockBank = IS_MOCK_MODE || isForceMockMode();
  const [{ diagnostic, questions: apiQuestions }, adaptiveBank] = await Promise.all([
    repositories.diagnostics.getActiveDiagnostic(),
    useMockBank ? getAdaptiveQuestionBank().catch(() => [] as DiagnosticQuestion[]) : Promise.resolve([] as DiagnosticQuestion[]),
  ]);
  const current = await repositories.diagnostics.getCurrentAttempt();
  const attempt =
    current && (!attemptId || current.id === attemptId)
      ? current
      : await repositories.diagnostics.startAttempt(diagnosticId ?? diagnostic.id);

  const questions = useMockBank && adaptiveBank.length > 0 ? adaptiveBank : apiQuestions;
  return { diagnosticId: diagnostic.id, questions, attempt };
}

function isAnswered(question: DiagnosticQuestion, answer: DiagnosticAnswer | undefined): boolean {
  if (!answer) {
    return false;
  }
  if (question.type === 'SCALE') {
    return answer.scaleValue !== undefined;
  }
  return (answer.selectedOptionIds?.length ?? 0) > 0;
}

interface QuestionBodyProps {
  question: DiagnosticQuestion;
  answer: DiagnosticAnswer | undefined;
  onSingle: (optionId: string) => void;
  onToggle: (optionId: string, checked: boolean) => void;
  onScale: (value: number) => void;
}

function QuestionBody({
  question,
  answer,
  onSingle,
  onToggle,
  onScale,
}: QuestionBodyProps): React.ReactElement {
  const { theme } = useTheme();

  if (question.type === 'SCALE') {
    const min = question.scaleMin ?? 1;
    const max = question.scaleMax ?? 5;
    const values = Array.from({ length: max - min + 1 }, (_, index) => min + index);
    return (
      <View style={{ gap: theme.spacing[12] }}>
        <View style={[styles.scaleRow, { gap: theme.spacing[8] }]}>
          {values.map((value) => {
            const selected = answer?.scaleValue === value;
            return (
              <Pressable
                key={value}
                testID={`scale-${value}`}
                accessibilityRole="radio"
                accessibilityLabel={`Оценка ${value}`}
                accessibilityState={{ selected }}
                onPress={() => onScale(value)}
                style={[
                  styles.scaleButton,
                  {
                    minHeight: theme.touchTargets.minSize,
                    borderRadius: theme.radii.md,
                    borderWidth: selected ? 1.5 : 1,
                    borderColor: selected ? theme.colors.primary : theme.colors.border,
                    backgroundColor: theme.colors.surface,
                  },
                ]}
              >
                <Text variant="action" color={selected ? 'primary' : 'textPrimary'} tabular>
                  {value}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={[styles.scaleLabels, { gap: theme.spacing[12] }]}>
          <Text variant="caption" color="textSecondary" style={styles.scaleLabel}>
            {question.scaleMinLabel}
          </Text>
          <Text variant="caption" color="textSecondary" align="right" style={styles.scaleLabel}>
            {question.scaleMaxLabel}
          </Text>
        </View>
      </View>
    );
  }

  const options = question.options ?? [];

  if (question.type === 'MULTI') {
    const selected = new Set(answer?.selectedOptionIds ?? []);
    return (
      <Card padding={16}>
        <View style={{ gap: theme.spacing[8] }}>
          {options.map((option) => (
            <Checkbox
              key={option.id}
              testID={`option-${option.id}`}
              label={option.label}
              checked={selected.has(option.id)}
              onChange={(checked) => onToggle(option.id, checked)}
            />
          ))}
        </View>
      </Card>
    );
  }

  return (
    <RadioGroup
      testID="question-options"
      variant="card"
      value={answer?.selectedOptionIds?.[0]}
      onChange={onSingle}
      options={options.map((option) => ({ value: option.id, label: option.label }))}
    />
  );
}

export function DiagnosticRunnerScreen({
  navigation: navigationProp,
  route,
}: DiagnosticRunnerScreenProps = {}): React.ReactElement {
  const navigation = useResolvedDiagnosticsNav(navigationProp);
  const { theme } = useTheme();
  const showError = useErrorToast();
  const diagnosticId = route?.params?.diagnosticId;
  const attemptId = route?.params?.attemptId;
  const resource = useAsyncResource(
    () => loadRunner(diagnosticId, attemptId),
    [diagnosticId, attemptId],
  );

  return (
    <Screen testID="diagnostic-runner-screen" scroll>
      <AppHeader
        title="Адаптивная диагностика"
        subtitle="Колледж ГУАП · вопросы подбираются под ответы"
        onBack={() => navigation.goBack()}
      />
      <AsyncBoundary resource={resource} skeletonRows={3} testID="diagnostic-runner">
        {(data) => (
          <RunnerBody
            key={data.attempt.id}
            data={data}
            onSubmitted={(resultId) => navigation.navigate('DiagnosticResults', { resultId })}
            onError={showError}
            spacing={theme.spacing[20]}
          />
        )}
      </AsyncBoundary>
    </Screen>
  );
}

interface RunnerBodyProps {
  data: RunnerData;
  onSubmitted: (resultId: string) => void;
  onError: (error: unknown) => void;
  spacing: number;
}

function buildInitialHistory(
  questions: readonly DiagnosticQuestion[],
  existingAnswers: readonly DiagnosticAnswer[],
): string[] {
  const validIds = new Set(questions.map((q) => q.id));
  const answeredIds = existingAnswers
    .map((a) => a.questionId)
    .filter((id, idx, arr) => validIds.has(id) && arr.indexOf(id) === idx);

  const validCommitted = existingAnswers.filter((a) => validIds.has(a.questionId));
  const stepState = evaluateAdaptiveStep(questions, validCommitted);

  if (stepState.nextQuestionId && !answeredIds.includes(stepState.nextQuestionId)) {
    return [...answeredIds, stepState.nextQuestionId];
  }
  if (answeredIds.length > 0) {
    return answeredIds;
  }
  return questions[0] ? [questions[0].id] : [];
}

function RunnerBody({ data, onSubmitted, onError, spacing }: RunnerBodyProps): React.ReactElement {
  const { theme } = useTheme();
  const { questions, attempt } = data;

  const questionMap = useMemo(
    () => new Map<string, DiagnosticQuestion>(questions.map((q) => [q.id, q])),
    [questions],
  );

  const [committedAnswers, setCommittedAnswers] = useState<DiagnosticAnswer[]>(() =>
    attempt.answers.filter((a) => questionMap.has(a.questionId)),
  );
  const [draftAnswers, setDraftAnswers] = useState<Record<string, DiagnosticAnswer>>(() =>
    Object.fromEntries(
      attempt.answers
        .filter((a) => questionMap.has(a.questionId))
        .map((answer) => [answer.questionId, answer]),
    ),
  );
  const [historyIds, setHistoryIds] = useState<string[]>(() =>
    buildInitialHistory(questions, attempt.answers),
  );
  const [cursor, setCursor] = useState<number>(() => {
    const initialHistory = buildInitialHistory(questions, attempt.answers);
    return Math.max(0, initialHistory.length - 1);
  });
  const [submitting, setSubmitting] = useState(false);

  const currentQuestionId = historyIds[cursor];
  const question = currentQuestionId ? questionMap.get(currentQuestionId) : undefined;
  const currentDraft = question ? draftAnswers[question.id] : undefined;

  const committedState = useMemo(
    () => evaluateAdaptiveStep(questions, committedAnswers),
    [questions, committedAnswers],
  );

  const previewAnswers = useMemo<DiagnosticAnswer[]>(() => {
    if (!question || !currentDraft || !isAnswered(question, currentDraft)) {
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

  const setAnswer = useCallback((questionId: string, patch: Partial<DiagnosticAnswer>) => {
    setDraftAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        questionId,
        answeredAt: new Date().toISOString(),
        ...patch,
      },
    }));
  }, []);

  if (!question) {
    return (
      <View style={{ padding: spacing }}>
        <Text variant="bodySmall" color="textSecondary">
          В диагностике пока нет опубликованных вопросов
        </Text>
      </View>
    );
  }

  const canProceed = isAnswered(question, currentDraft);
  const isAtFrontier = cursor === historyIds.length - 1;
  const shouldShowFinish =
    committedState.shouldFinish || (isAtFrontier && canProceed && previewState.shouldFinish);

  const displayConfidence = canProceed
    ? previewState.confidencePercent
    : committedState.confidencePercent;
  const activePhase = shouldShowFinish ? 'READY' : committedState.phase;
  const phaseMeta = PHASE_LABELS[activePhase];

  const top1 = previewState.leadingDirections[0];
  const top2 = previewState.leadingDirections[1];
  const conciseReason =
    committedState.phase === 'CLARIFYING' && top1 && top2
      ? `Сравниваем «${shortenDirectionTitle(top1.title)}» и «${shortenDirectionTitle(top2.title)}»`
      : shouldShowFinish
        ? previewState.reason
        : committedState.reason;

  const persistAnswers = async (
    nextAnswers: DiagnosticAnswer[],
    latestAnswer?: DiagnosticAnswer,
    nextIdx: number = nextAnswers.length,
  ): Promise<void> => {
    if (latestAnswer && (IS_MOCK_MODE || isForceMockMode())) {
      await submitAdaptiveAnswer(attempt.id, latestAnswer).catch(() => undefined);
    }
    await repositories.diagnostics.saveAttemptProgress({
      ...attempt,
      status: 'IN_PROGRESS',
      currentQuestionIndex: nextIdx,
      answers: nextAnswers,
    });
  };

  const handlePrevious = (): void => {
    if (cursor > 0) {
      setCursor(cursor - 1);
    }
  };

  const handleNext = async (): Promise<void> => {
    if (!currentDraft || !canProceed) {
      return;
    }

    const existingIdx = committedAnswers.findIndex((a) => a.questionId === question.id);
    const nextCommitted =
      existingIdx >= 0
        ? committedAnswers.map((item, idx) => (idx === existingIdx ? currentDraft : item))
        : [...committedAnswers, currentDraft];

    setCommittedAnswers(nextCommitted);

    try {
      await persistAnswers(nextCommitted, currentDraft, cursor + 1);
    } catch (error: unknown) {
      onError(error);
    }

    if (cursor < historyIds.length - 1) {
      setCursor(cursor + 1);
      return;
    }

    const nextStep = evaluateAdaptiveStep(questions, nextCommitted);
    if (!nextStep.shouldFinish && nextStep.nextQuestionId) {
      setHistoryIds((prev) =>
        prev.includes(nextStep.nextQuestionId!) ? prev : [...prev, nextStep.nextQuestionId!],
      );
      setCursor(historyIds.length);
    }
  };

  const handleSubmit = async (): Promise<void> => {
    setSubmitting(true);
    try {
      const finalAnswers = previewAnswers;
      setCommittedAnswers(finalAnswers);
      await persistAnswers(finalAnswers, currentDraft, finalAnswers.length);
      const result = await repositories.diagnostics.submitAttempt(attempt.id);
      onSubmitted(result.id);
    } catch (error: unknown) {
      onError(error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ padding: spacing, gap: theme.spacing[20], paddingBottom: 112 }}>
      <Card variant="surface" padding={16}>
        <View style={{ gap: theme.spacing[12] }}>
          <View style={styles.counterRow}>
            <Text testID="question-counter" variant="label" color="textPrimary" tabular>
              {`Вопрос ${cursor + 1} · ${phaseMeta.inline}`}
            </Text>
            <Badge
              testID="diagnostic-phase-badge"
              label={phaseMeta.badge}
              tone={shouldShowFinish ? 'success' : 'brand'}
              showDot
            />
          </View>

          <ProgressBar
            testID="diagnostic-confidence"
            label={`Уверенность системы: ${displayConfidence}%`}
            value={displayConfidence}
            tone={displayConfidence >= 85 ? 'success' : 'brand'}
            showValue
            height={8}
          />

          <View style={[styles.reasonRow, { gap: theme.spacing[8] }]}>
            {shouldShowFinish ? (
              <CheckCircle2 size={15} color={theme.colors.success} strokeWidth={1.7} />
            ) : (
              <Compass size={15} color={theme.colors.brandBlue} strokeWidth={1.7} />
            )}
            <Text
              testID="diagnostic-adaptive-reason"
              variant="caption"
              color="textSecondary"
              style={styles.reasonText}
            >
              {conciseReason}
            </Text>
          </View>
        </View>
      </Card>

      <AnimatedScreen key={question.id} style={{ gap: theme.spacing[20] }}>
        {question.caseContext ? (
          <Card variant="goal" padding={16} testID="question-context">
            <Text variant="bodySmall" color="textSecondary">
              {question.caseContext}
            </Text>
          </Card>
        ) : null}

        <View style={{ gap: theme.spacing[4] }}>
          <Text testID="question-prompt" variant="title" color="textPrimary">
            {question.prompt}
          </Text>
          {question.type === 'MULTI' ? (
            <Text variant="caption" color="textSecondary">
              Можно выбрать несколько вариантов
            </Text>
          ) : null}
        </View>

        <QuestionBody
          question={question}
          answer={currentDraft}
          onSingle={(optionId) => setAnswer(question.id, { selectedOptionIds: [optionId] })}
          onToggle={(optionId, checked) => {
            const current = currentDraft?.selectedOptionIds ?? [];
            const next = checked
              ? [...current.filter((id) => id !== optionId), optionId]
              : current.filter((id) => id !== optionId);
            setAnswer(question.id, { selectedOptionIds: next });
          }}
          onScale={(value) => setAnswer(question.id, { scaleValue: value })}
        />
      </AnimatedScreen>

      <View style={[styles.navRow, { gap: theme.spacing[12] }]}>
        <Button
          testID="diagnostic-previous"
          label="Назад"
          variant="secondary"
          disabled={cursor === 0 || submitting}
          leftIcon={<ChevronLeft size={18} color={theme.colors.textPrimary} strokeWidth={1.5} />}
          style={styles.navButton}
          onPress={handlePrevious}
        />
        {shouldShowFinish ? (
          <Button
            testID="diagnostic-submit"
            label="Завершить и получить профиль"
            disabled={!canProceed && !committedState.shouldFinish}
            loading={submitting}
            style={styles.submitButton}
            onPress={() => void handleSubmit()}
          />
        ) : (
          <Button
            testID="diagnostic-next"
            label="Далее"
            disabled={!canProceed}
            rightIcon={
              <ChevronRight size={18} color={theme.colors.textInverse} strokeWidth={1.5} />
            }
            style={styles.navButton}
            onPress={() => void handleNext()}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  reasonText: {
    flex: 1,
  },
  scaleRow: {
    flexDirection: 'row',
  },
  scaleButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  scaleLabel: {
    flex: 1,
  },
  navRow: {
    flexDirection: 'row',
  },
  navButton: {
    flex: 1,
  },
  submitButton: {
    flex: 1.6,
  },
});
