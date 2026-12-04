import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pressable } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type {
  DiagnosticAnswer,
  DiagnosticAttempt,
  DiagnosticQuestion,
} from '@career-nav/shared-types';
import {
  AppHeader,
  Button,
  Card,
  Checkbox,
  ProgressBar,
  RadioGroup,
  Screen,
  Text,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useTheme } from '@/theme';
import { AsyncBoundary, useAsyncResource, useErrorToast } from './shared';
import { useResolvedDiagnosticsNav, type DiagnosticRunnerScreenProps } from './types';

interface RunnerData {
  diagnosticId: string;
  questions: DiagnosticQuestion[];
  attempt: DiagnosticAttempt;
}

async function loadRunner(diagnosticId?: string, attemptId?: string): Promise<RunnerData> {
  const { diagnostic, questions } = await repositories.diagnostics.getActiveDiagnostic();
  const current = await repositories.diagnostics.getCurrentAttempt();
  const attempt =
    current && (!attemptId || current.id === attemptId)
      ? current
      : await repositories.diagnostics.startAttempt(diagnosticId ?? diagnostic.id);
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
                    backgroundColor: selected ? theme.colors.primarySubtle : theme.colors.surface,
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
        title="Диагностика"
        subtitle="Прогресс сохраняется автоматически"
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

function RunnerBody({ data, onSubmitted, onError, spacing }: RunnerBodyProps): React.ReactElement {
  const { theme } = useTheme();
  const { questions, attempt } = data;
  const [answers, setAnswers] = useState<Record<string, DiagnosticAnswer>>(() =>
    Object.fromEntries(attempt.answers.map((answer) => [answer.questionId, answer])),
  );
  const [index, setIndex] = useState(() =>
    Math.max(0, Math.min(attempt.currentQuestionIndex, questions.length - 1)),
  );
  const [submitting, setSubmitting] = useState(false);

  const total = questions.length;
  const question = questions[index];
  const answeredCount = useMemo(
    () => questions.filter((item) => isAnswered(item, answers[item.id])).length,
    [questions, answers],
  );

  const setAnswer = useCallback((questionId: string, patch: Partial<DiagnosticAnswer>) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        questionId,
        answeredAt: new Date().toISOString(),
        ...patch,
      },
    }));
  }, []);

  const buildAttempt = useCallback(
    (nextIndex: number): DiagnosticAttempt => ({
      ...attempt,
      status: 'IN_PROGRESS',
      currentQuestionIndex: nextIndex,
      answers: questions.flatMap((item) => {
        const answer = answers[item.id];
        return answer && isAnswered(item, answer) ? [answer] : [];
      }),
    }),
    [attempt, questions, answers],
  );

  if (!question) {
    return (
      <View style={{ padding: spacing }}>
        <Text variant="bodySmall" color="textSecondary">
          В диагностике пока нет опубликованных вопросов
        </Text>
      </View>
    );
  }

  const answer = answers[question.id];
  const canProceed = isAnswered(question, answer);
  const isLast = index === total - 1;

  const goTo = async (nextIndex: number): Promise<void> => {
    try {
      await repositories.diagnostics.saveAttemptProgress(buildAttempt(nextIndex));
    } catch (error: unknown) {
      onError(error);
    }
    setIndex(nextIndex);
  };

  const submit = async (): Promise<void> => {
    setSubmitting(true);
    try {
      await repositories.diagnostics.saveAttemptProgress(buildAttempt(index));
      const result = await repositories.diagnostics.submitAttempt(attempt.id);
      onSubmitted(result.id);
    } catch (error: unknown) {
      onError(error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ padding: spacing, gap: theme.spacing[24] }}>
      <View style={{ gap: theme.spacing[8] }}>
        <View style={styles.counterRow}>
          <Text testID="question-counter" variant="label" color="textPrimary" tabular>
            Вопрос {index + 1} из {total}
          </Text>
          <Text variant="caption" color="textSecondary" tabular>
            Отвечено: {answeredCount}
          </Text>
        </View>
        <ProgressBar
          testID="diagnostic-progress"
          label="Прогресс диагностики"
          value={(answeredCount / total) * 100}
          height={8}
        />
      </View>

      {question.caseContext ? (
        <Card variant="subtle" padding={16} testID="question-context">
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
        answer={answer}
        onSingle={(optionId) => setAnswer(question.id, { selectedOptionIds: [optionId] })}
        onToggle={(optionId, checked) => {
          const current = answer?.selectedOptionIds ?? [];
          const next = checked
            ? [...current.filter((id) => id !== optionId), optionId]
            : current.filter((id) => id !== optionId);
          setAnswer(question.id, { selectedOptionIds: next });
        }}
        onScale={(value) => setAnswer(question.id, { scaleValue: value })}
      />

      <View style={[styles.navRow, { gap: theme.spacing[12] }]}>
        <Button
          testID="diagnostic-previous"
          label="Назад"
          variant="secondary"
          disabled={index === 0 || submitting}
          leftIcon={<ChevronLeft size={18} color={theme.colors.textPrimary} strokeWidth={1.5} />}
          style={styles.navButton}
          onPress={() => void goTo(index - 1)}
        />
        {isLast ? (
          <Button
            testID="diagnostic-submit"
            label="Завершить"
            disabled={answeredCount < total}
            loading={submitting}
            style={styles.navButton}
            onPress={() => void submit()}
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
            onPress={() => void goTo(index + 1)}
          />
        )}
      </View>
      {isLast && answeredCount < total ? (
        <Text variant="caption" color="textSecondary" tabular>
          Чтобы завершить, ответьте на все вопросы: осталось {total - answeredCount}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
});
