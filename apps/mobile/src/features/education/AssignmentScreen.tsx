import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Award, CheckCircle2, Link2, MessageSquareText, Send } from 'lucide-react-native';
import type { Assignment, AssignmentSubmission } from '@career-nav/shared-types';
import { AppHeader, Badge, Button, Card, Divider, Input, Screen, Text } from '@/components/ui';
import { IS_MOCK_MODE, normalizeError, repositories } from '@/services/api';
import { getMockDb } from '@/services/mock';
import { useTheme } from '@/theme';
import {
  AsyncBoundary,
  SectionHeading,
  formatDateRu,
  getCheckModeLabel,
  getSubmissionStatusMeta,
  useAsyncResource,
  useSafeToast,
} from './shared';
import {
  useResolvedEducationNav,
  useResolvedRouteParams,
  type AssignmentScreenProps,
} from './types';

const DEFAULT_ASSIGNMENT_ID = 'asgn_c1_manual';

const assignmentFormSchema = z
  .object({
    textAnswer: z.string().trim().max(10000, 'Ответ не должен превышать 10 000 символов'),
    attachmentUrl: z
      .string()
      .trim()
      .refine(
        (val) => val.length === 0 || z.string().url().safeParse(val).success,
        'Укажите корректную ссылку (https://...)',
      ),
  })
  .refine((values) => values.textAnswer.length >= 10 || values.attachmentUrl.length > 0, {
    message: 'Добавьте текстовое решение (минимум 10 символов) или ссылку на работу',
    path: ['textAnswer'],
  });

type AssignmentFormValues = z.infer<typeof assignmentFormSchema>;

interface LoadedAssignmentData {
  assignment: Assignment;
  linkedSubmission: AssignmentSubmission | null;
}

async function loadAssignmentScreen(
  assignmentId: string,
  submissionId?: string,
): Promise<LoadedAssignmentData> {
  const assignment = await repositories.education.getAssignment(assignmentId);
  let linkedSubmission: AssignmentSubmission | null = null;

  if (submissionId && IS_MOCK_MODE) {
    const found = getMockDb().submissions.find((item) => item.id === submissionId);
    if (found) {
      linkedSubmission = {
        ...found,
        attachmentUrls: [...found.attachmentUrls],
        rubricScores: found.rubricScores.map((score) => ({ ...score })),
      };
    }
  }

  return { assignment, linkedSubmission };
}

export function AssignmentScreen({
  navigation: navigationProp,
  route,
  initialSubmission,
}: AssignmentScreenProps = {}): React.ReactElement {
  const navigation = useResolvedEducationNav(navigationProp);
  const params = useResolvedRouteParams(route?.params);
  const assignmentId = params.assignmentId ?? DEFAULT_ASSIGNMENT_ID;
  const submissionId = params.submissionId;

  const resource = useAsyncResource(
    () => loadAssignmentScreen(assignmentId, submissionId),
    [assignmentId, submissionId],
  );

  return (
    <Screen testID="assignment-screen" scroll keyboardAvoiding>
      <AppHeader
        title="Практическое задание"
        subtitle="Проверка компетенций ГУАП"
        onBack={() => navigation.goBack()}
      />
      <AsyncBoundary resource={resource} skeletonRows={4} testID="assignment-view">
        {({ assignment, linkedSubmission }) => (
          <AssignmentBody
            key={assignment.id}
            assignment={assignment}
            initialSubmission={initialSubmission ?? linkedSubmission}
          />
        )}
      </AsyncBoundary>
    </Screen>
  );
}

interface AssignmentBodyProps {
  assignment: Assignment;
  initialSubmission: AssignmentSubmission | null;
}

function AssignmentBody({
  assignment,
  initialSubmission,
}: AssignmentBodyProps): React.ReactElement {
  const { theme } = useTheme();
  const { showToast } = useSafeToast();
  const [submission, setSubmission] = useState<AssignmentSubmission | null>(initialSubmission);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AssignmentFormValues>({
    resolver: zodResolver(assignmentFormSchema),
    defaultValues: {
      textAnswer: initialSubmission?.textAnswer ?? '',
      attachmentUrl: initialSubmission?.attachmentUrls[0] ?? '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const created = await repositories.education.submitAssignment(assignment.id, {
        textAnswer: values.textAnswer.length > 0 ? values.textAnswer : undefined,
        attachmentUrls: values.attachmentUrl.length > 0 ? [values.attachmentUrl] : [],
      });
      setSubmission(created);
      showToast({
        message: 'Решение отправлено на проверку',
        tone: 'success',
      });
    } catch (error: unknown) {
      setSubmitError(normalizeError(error).message);
    }
  });

  const statusMeta = submission ? getSubmissionStatusMeta(submission.status) : null;
  const hasReviewResult = Boolean(
    submission &&
    (submission.totalScore !== undefined ||
      submission.feedbackComment ||
      submission.rubricScores.length > 0),
  );

  return (
    <View style={{ padding: theme.spacing[20], gap: theme.spacing[24] }}>
      <Card variant="goal" padding={20} testID="assignment-brief-card">
        <View style={{ gap: theme.spacing[12] }}>
          <View style={[styles.rowBetween, { gap: theme.spacing[8] }]}>
            <Badge tone="brand" label={getCheckModeLabel(assignment.checkMode)} />
            {statusMeta ? (
              <Badge
                testID="assignment-status-badge"
                tone={statusMeta.tone}
                showDot
                label={statusMeta.label}
              />
            ) : (
              <Badge testID="assignment-status-badge" tone="neutral" label="Не отправлено" />
            )}
          </View>

          <Text variant="section" color="textPrimary">
            {assignment.title}
          </Text>
          <Text variant="bodySmall" color="textSecondary">
            {assignment.instructions}
          </Text>

          <Divider />

          <View style={[styles.scoreMetaRow, { gap: theme.spacing[16] }]}>
            <View style={[styles.scoreMetaItem, { gap: theme.spacing[4] }]}>
              <Award size={16} color={theme.colors.brandBlue} strokeWidth={1.75} />
              <Text variant="caption" color="textPrimary" tabular>
                Максимум: {assignment.maxScore} б.
              </Text>
            </View>
            <Text variant="caption" color="textSecondary" tabular>
              Проходной порог: {assignment.passingScore} б.
            </Text>
          </View>
        </View>
      </Card>

      <View>
        <SectionHeading
          title="Критерии оценивания"
          caption={`${assignment.rubric.length} критерия`}
        />
        <Card padding={16} testID="assignment-rubric-card">
          <View style={{ gap: theme.spacing[12] }}>
            {assignment.rubric.map((criterion, index) => {
              const scored = submission?.rubricScores.find(
                (item) => item.criterionId === criterion.id,
              );
              return (
                <View key={criterion.id} style={{ gap: theme.spacing[4] }}>
                  {index > 0 ? <Divider style={{ marginBottom: theme.spacing[8] }} /> : null}
                  <View style={[styles.rowBetween, { gap: theme.spacing[8] }]}>
                    <Text variant="label" color="textPrimary" style={styles.flex}>
                      {criterion.title}
                    </Text>
                    <Text variant="caption" color="brandBlue" tabular>
                      {scored
                        ? `${scored.score} / ${criterion.maxScore} б.`
                        : `${criterion.maxScore} б.`}
                    </Text>
                  </View>
                  <Text variant="caption" color="textSecondary">
                    {criterion.description}
                  </Text>
                  {scored?.comment ? (
                    <Text
                      variant="caption"
                      color="textPrimary"
                      style={{ marginTop: theme.spacing[4] }}
                    >
                      {scored.comment}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        </Card>
      </View>

      {submission ? (
        <Card variant="subtle" padding={16} testID="assignment-submitted-banner">
          <View style={[styles.bannerRow, { gap: theme.spacing[12] }]}>
            <CheckCircle2 size={20} color={theme.colors.success} strokeWidth={1.75} />
            <View style={styles.flex}>
              <Text testID="assignment-submission-state" variant="label" color="textPrimary">
                Статус: отправлено ({statusMeta?.label})
              </Text>
              <Text variant="caption" color="textSecondary" tabular>
                Попытка № {submission.attemptNumber} • {formatDateRu(submission.submittedAt)}
              </Text>
            </View>
          </View>
        </Card>
      ) : null}

      {hasReviewResult && submission ? (
        <View>
          <SectionHeading title="Отзыв проверяющего" />
          <Card padding={16} testID="reviewer-feedback-card">
            <View style={{ gap: theme.spacing[12] }}>
              <View style={[styles.rowBetween, { gap: theme.spacing[8] }]}>
                <View style={[styles.scoreMetaItem, { gap: theme.spacing[8] }]}>
                  <MessageSquareText size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />
                  <Text variant="label" color="textPrimary">
                    Итоговая оценка
                  </Text>
                </View>
                {submission.totalScore !== undefined ? (
                  <Text testID="reviewer-score-value" variant="title" color="brandBlue" tabular>
                    {submission.totalScore} / {assignment.maxScore} б.
                  </Text>
                ) : null}
              </View>

              {submission.feedbackComment ? (
                <Text testID="reviewer-feedback-text" variant="bodySmall" color="textPrimary">
                  {submission.feedbackComment}
                </Text>
              ) : null}
            </View>
          </Card>
        </View>
      ) : null}

      <View>
        <SectionHeading title={submission ? 'Отправить обновлённое решение' : 'Ваше решение'} />
        <Card padding={16} testID="assignment-form-card">
          <View style={{ gap: theme.spacing[16] }}>
            <Controller
              control={control}
              name="textAnswer"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  testID="assignment-answer-input"
                  label="Описание решения"
                  placeholder="Опишите архитектуру, расчёты или приведите фрагмент схемы"
                  multiline
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.textAnswer?.message}
                  maxLength={10000}
                  showCharacterCount
                />
              )}
            />

            <Controller
              control={control}
              name="attachmentUrl"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  testID="assignment-link-input"
                  label="Ссылка на репозиторий или документ (необязательно)"
                  placeholder="https://github.com/student/guap-lab"
                  autoCapitalize="none"
                  keyboardType="url"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.attachmentUrl?.message}
                  leftIcon={
                    <Link2 size={18} color={theme.colors.textSecondary} strokeWidth={1.75} />
                  }
                />
              )}
            />

            {submitError ? (
              <Text variant="caption" color="error" accessibilityRole="alert">
                {submitError}
              </Text>
            ) : null}

            <Button
              testID="submit-assignment-button"
              label="Отправить решение"
              fullWidth
              loading={isSubmitting}
              leftIcon={<Send size={18} color={theme.colors.textInverse} strokeWidth={1.75} />}
              onPress={() => void onSubmit()}
            />
          </View>
        </Card>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scoreMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scoreMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
});
