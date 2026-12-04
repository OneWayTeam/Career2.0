import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckCircle2, Paperclip, RotateCcw } from 'lucide-react-native';
import type { Assignment, AssignmentSubmission, RubricCriterion } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Input,
  Screen,
  Text,
  type BadgeTone,
} from '@/components/ui';
import { normalizeError, repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  OrgAccessDenied,
  OrgOfflineBanner,
  OrgScreenError,
  OrgScreenSkeleton,
  formatShortDate,
  useActiveOrgActor,
  useAsyncResource,
  useOrgNavigation,
  useOrgRouteParams,
  useSafeToast,
} from './support';

export interface OrgReviewDetailScreenProps {
  submissionIdOverride?: string;
}

interface ReviewDetailBundle {
  submission: AssignmentSubmission;
  assignment: Assignment;
}

const FALLBACK_RUBRIC: readonly RubricCriterion[] = [
  {
    id: 'rub_default_1',
    title: 'Полнота инженерного решения',
    description: 'Корректность структуры контракта и обработка граничных условий',
    maxScore: 100,
  },
];

function resolveSubmissionTone(status: AssignmentSubmission['status']): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'ACCEPTED':
      return { label: 'Зачтено', tone: 'success' };
    case 'REVISION_REQUIRED':
      return { label: 'На доработке', tone: 'revision' };
    case 'APPEALED':
      return { label: 'Апелляция', tone: 'warning' };
    default:
      return { label: 'На проверке', tone: 'info' };
  }
}

export function OrgReviewDetailScreen({
  submissionIdOverride,
}: OrgReviewDetailScreenProps = {}): React.ReactElement {
  const { theme } = useTheme();
  const nav = useOrgNavigation();
  const routeParams = useOrgRouteParams('ReviewDetail');
  const toast = useSafeToast();
  const { can } = useActiveOrgActor();

  const canReview = can('org:review_submissions');
  const targetSubmissionId = submissionIdOverride ?? routeParams?.submissionId ?? 'sub_pending_1';

  const bundleResource = useAsyncResource<ReviewDetailBundle>(async () => {
    const queue = await repositories.organization.listReviewQueue({ page: 1, pageSize: 50 });
    const found =
      queue.items.find((item) => item.id === targetSubmissionId) ?? queue.items[0] ?? null;
    if (!found) {
      throw new Error('Работа для проверки не найдена');
    }
    const assignment = await repositories.education.getAssignment(found.assignmentId);
    return { submission: found, assignment };
  }, targetSubmissionId);

  const [scoresByCriterion, setScoresByCriterion] = useState<Record<string, string>>({});
  const [feedbackComment, setFeedbackComment] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submittingDecision, setSubmittingDecision] = useState<
    'ACCEPTED' | 'REVISION_REQUIRED' | null
  >(null);

  const criteria = useMemo<readonly RubricCriterion[]>(() => {
    const list = bundleResource.data?.assignment.rubric ?? [];
    return list.length > 0 ? list : FALLBACK_RUBRIC;
  }, [bundleResource.data?.assignment.rubric]);

  useEffect(() => {
    const sub = bundleResource.data?.submission;
    if (!sub) {
      return;
    }
    const initialScores: Record<string, string> = {};
    for (const criterion of criteria) {
      const existing = sub.rubricScores.find((r) => r.criterionId === criterion.id);
      initialScores[criterion.id] = String(
        existing ? existing.score : Math.round(criterion.maxScore * 0.85),
      );
    }
    setScoresByCriterion(initialScores);
    setFeedbackComment(sub.feedbackComment ?? '');
    setValidationError(null);
  }, [bundleResource.data?.submission, criteria]);

  const computedTotalScore = useMemo(() => {
    return criteria.reduce((acc, criterion) => {
      const parsed = Number(scoresByCriterion[criterion.id] ?? 0);
      if (!Number.isFinite(parsed)) {
        return acc;
      }
      return acc + Math.max(0, Math.min(criterion.maxScore, Math.round(parsed)));
    }, 0);
  }, [criteria, scoresByCriterion]);

  const handleSubmitDecision = useCallback(
    async (decision: 'ACCEPTED' | 'REVISION_REQUIRED') => {
      const currentBundle = bundleResource.data;
      if (!currentBundle || !canReview) {
        return;
      }

      const trimmedFeedback = feedbackComment.trim();
      if (decision === 'REVISION_REQUIRED' && trimmedFeedback.length < 10) {
        setValidationError('При возврате на доработку укажите комментарий (минимум 10 символов)');
        return;
      }

      const rubricScores = criteria.map((criterion) => {
        const raw = Number(scoresByCriterion[criterion.id] ?? 0);
        const clamped = Number.isFinite(raw)
          ? Math.max(0, Math.min(criterion.maxScore, Math.round(raw)))
          : 0;
        return {
          criterionId: criterion.id,
          score: clamped,
          comment: '',
        };
      });

      setValidationError(null);
      setSubmittingDecision(decision);
      try {
        const updatedSubmission = await repositories.organization.submitReviewDecision({
          submissionId: currentBundle.submission.id,
          decision,
          rubricScores,
          feedbackComment:
            trimmedFeedback ||
            (decision === 'ACCEPTED'
              ? 'Решение соответствует критериям инженерной рубрики ГУАП'
              : ''),
        });

        bundleResource.setData({
          ...currentBundle,
          submission: updatedSubmission,
        });

        toast.showToast({
          message:
            decision === 'ACCEPTED'
              ? 'Работа зачтена, уведомление отправлено ученику'
              : 'Работа отправлена на доработку',
          tone: decision === 'ACCEPTED' ? 'success' : 'warning',
        });
      } catch (error) {
        const normalized = normalizeError(error);
        setValidationError(normalized.message);
        toast.showToast({
          message: normalized.message,
          tone: 'error',
        });
      } finally {
        setSubmittingDecision(null);
      }
    },
    [bundleResource, canReview, criteria, feedbackComment, scoresByCriterion, toast],
  );

  if (!canReview) {
    return (
      <Screen testID="org-review-detail-screen">
        <OrgAccessDenied
          testID="org-review-detail-access-denied"
          description="Оценивание решений по рубрике доступно только подроли «Преподаватель-эксперт»"
          requiredSubRole="TEACHER_REVIEWER"
        />
      </Screen>
    );
  }

  if (bundleResource.status === 'loading') {
    return (
      <Screen testID="org-review-detail-screen">
        <OrgScreenSkeleton testID="org-review-detail-loading" />
      </Screen>
    );
  }

  if (bundleResource.status === 'error' || !bundleResource.data) {
    return (
      <Screen testID="org-review-detail-screen">
        <OrgScreenError
          testID="org-review-detail-error"
          message={bundleResource.errorMessage}
          onRetry={bundleResource.reload}
        />
      </Screen>
    );
  }

  const { submission, assignment } = bundleResource.data;
  const statusMeta = resolveSubmissionTone(submission.status);

  return (
    <Screen scroll keyboardAvoiding testID="org-review-detail-screen">
      <AppHeader
        testID="org-review-detail-header"
        title="Проверка работы"
        subtitle={submission.studentName}
        onBack={nav.canGoBack() ? nav.goBack : undefined}
        rightAction={
          <Badge
            testID="review-detail-status-badge"
            label={statusMeta.label}
            tone={statusMeta.tone}
            showDot
          />
        }
      />

      <View
        style={{
          paddingHorizontal: theme.spacing[20],
          paddingTop: theme.spacing[16],
          gap: theme.spacing[16],
        }}
      >
        <OrgOfflineBanner />

        <Card padding={16} testID="review-submission-card">
          <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
            <Text variant="caption" color="textSecondary" tabular>
              {`Попытка №${submission.attemptNumber} • Сдано ${formatShortDate(submission.submittedAt)}`}
            </Text>
            <Text variant="caption" color="brandBlue" tabular>
              {`Проходной: ${assignment.passingScore} из ${assignment.maxScore}`}
            </Text>
          </View>

          <Text variant="title" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
            {assignment.title}
          </Text>

          <View
            style={[
              styles.answerBox,
              {
                marginTop: theme.spacing[12],
                padding: theme.spacing[12],
                borderRadius: theme.radii.md,
                backgroundColor: theme.colors.surfaceSubtle,
              },
            ]}
          >
            <Text variant="caption" color="textSecondary">
              Ответ ученика ({submission.studentName})
            </Text>
            <Text
              testID="review-submission-answer"
              variant="bodySmall"
              color="textPrimary"
              style={{ marginTop: theme.spacing[4] }}
            >
              {submission.textAnswer ?? 'Текстовый ответ не заполнен'}
            </Text>
          </View>

          {submission.attachmentUrls.length > 0 ? (
            <View
              style={[styles.attachments, { marginTop: theme.spacing[12], gap: theme.spacing[8] }]}
            >
              {submission.attachmentUrls.map((url) => (
                <View key={url} style={[styles.attachmentRow, { gap: theme.spacing[8] }]}>
                  <Paperclip size={16} color={theme.colors.brandBlue} strokeWidth={1.5} />
                  <Text variant="caption" color="textLink" numberOfLines={1} style={styles.flex}>
                    {url.split('/').pop() ?? url}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </Card>

        <Card padding={16} testID="review-rubric-card">
          <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
            <Text variant="title" color="textPrimary">
              Оценка по рубрике
            </Text>
            <Text testID="review-total-score" variant="title" color="brandBlue" tabular>
              {`${computedTotalScore} / ${assignment.maxScore}`}
            </Text>
          </View>

          <View style={{ marginTop: theme.spacing[12], gap: theme.spacing[12] }}>
            {criteria.map((criterion) => (
              <View
                key={criterion.id}
                style={[
                  styles.criterionBox,
                  {
                    paddingBottom: theme.spacing[12],
                    borderBottomColor: theme.colors.border,
                  },
                ]}
              >
                <Input
                  testID={`review-rubric-score-${criterion.id}`}
                  label={`${criterion.title} (макс. ${criterion.maxScore})`}
                  helper={criterion.description}
                  keyboardType="numeric"
                  value={scoresByCriterion[criterion.id] ?? '0'}
                  onChangeText={(val) =>
                    setScoresByCriterion((prev) => ({
                      ...prev,
                      [criterion.id]: val.replace(/[^0-9]/g, ''),
                    }))
                  }
                />
              </View>
            ))}
          </View>
        </Card>

        <Card padding={16}>
          <Input
            testID="review-feedback-input"
            label="Комментарий проверяющего"
            multiline
            value={feedbackComment}
            onChangeText={(text) => {
              setFeedbackComment(text);
              if (validationError) {
                setValidationError(null);
              }
            }}
            error={validationError ?? undefined}
            placeholder="Отметьте сильные стороны работы и рекомендации по улучшению"
            helper="При возврате на доработку требуется минимум 10 символов"
          />

          <View
            style={[styles.actionsRow, { marginTop: theme.spacing[16], gap: theme.spacing[12] }]}
          >
            <Button
              testID="review-revision-btn"
              variant="secondary"
              label="На доработку"
              loading={submittingDecision === 'REVISION_REQUIRED'}
              disabled={submittingDecision !== null}
              leftIcon={<RotateCcw size={18} color={theme.colors.textPrimary} strokeWidth={1.5} />}
              onPress={() => void handleSubmitDecision('REVISION_REQUIRED')}
              style={styles.flex}
            />
            <Button
              testID="review-approve-btn"
              variant="primary"
              label="Зачесть"
              loading={submittingDecision === 'ACCEPTED'}
              disabled={submittingDecision !== null}
              leftIcon={
                <CheckCircle2 size={18} color={theme.colors.textInverse} strokeWidth={1.5} />
              }
              onPress={() => void handleSubmitDecision('ACCEPTED')}
              style={styles.flex}
            />
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  answerBox: {
    width: '100%',
  },
  attachments: {
    width: '100%',
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  criterionBox: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
});
