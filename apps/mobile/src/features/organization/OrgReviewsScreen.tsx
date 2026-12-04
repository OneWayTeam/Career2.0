import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { ClipboardCheck, FileText, MessageSquare } from 'lucide-react-native';
import type { AssignmentSubmission, SubmissionStatus } from '@career-nav/shared-types';
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  FilterChips,
  Screen,
  SearchInput,
  Text,
  type BadgeTone,
  type FilterChipOption,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { getMockDb } from '@/services/mock';
import { useTheme } from '@/theme';
import {
  OrgAccessDenied,
  OrgOfflineBanner,
  OrgScreenError,
  OrgScreenSkeleton,
  OrgSubRoleHeaderBadge,
  formatShortDate,
  useActiveOrgActor,
  useAsyncResource,
  useOrgNavigation,
} from './support';

type ReviewQueueFilter = 'PENDING' | 'REVIEWED';

function isPendingSubmission(status: SubmissionStatus): boolean {
  return status === 'MANUAL_PENDING' || status === 'APPEALED' || status === 'SUBMITTED';
}

function getStatusBadgeMeta(status: SubmissionStatus): { label: string; tone: BadgeTone } {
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

export function OrgReviewsScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useOrgNavigation();
  const { subRole, can } = useActiveOrgActor();

  const canReview = can('org:review_submissions');

  const [queueFilter, setQueueFilter] = useState<ReviewQueueFilter>('PENDING');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [previewSubmission, setPreviewSubmission] = useState<AssignmentSubmission | null>(null);

  const queueResource = useAsyncResource(
    () => repositories.organization.listReviewQueue({ page: 1, pageSize: 50 }),
    subRole ?? 'TEACHER_REVIEWER',
  );

  const submissions = useMemo<AssignmentSubmission[]>(
    () => queueResource.data?.items ?? [],
    [queueResource.data],
  );

  const assignmentTitles = useMemo<Record<string, string>>(() => {
    const db = getMockDb();
    const map: Record<string, string> = {};
    for (const assignment of db.assignments) {
      map[assignment.id] = assignment.title;
    }
    return map;
  }, []);

  const filterOptions = useMemo<FilterChipOption<ReviewQueueFilter>[]>(
    () => [
      {
        value: 'PENDING',
        label: 'На проверке',
        count: submissions.filter((s) => isPendingSubmission(s.status)).length,
      },
      {
        value: 'REVIEWED',
        label: 'Проверено',
        count: submissions.filter((s) => !isPendingSubmission(s.status)).length,
      },
    ],
    [submissions],
  );

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((sub) => {
      const matchesQueue =
        queueFilter === 'PENDING'
          ? isPendingSubmission(sub.status)
          : !isPendingSubmission(sub.status);
      if (!matchesQueue) {
        return false;
      }
      if (!q) {
        return true;
      }
      const title = assignmentTitles[sub.assignmentId]?.toLowerCase() ?? '';
      return (
        sub.studentName.toLowerCase().includes(q) ||
        title.includes(q) ||
        (sub.textAnswer?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [assignmentTitles, queueFilter, searchQuery, submissions]);

  const handleOpenReviewDetail = useCallback(
    (submissionId: string) => {
      setPreviewSubmission(null);
      nav.navigateWorkspace('ReviewDetail', { submissionId });
    },
    [nav],
  );

  if (!canReview) {
    return (
      <Screen testID="org-reviews-screen">
        <OrgAccessDenied
          testID="org-reviews-access-denied"
          description="Очередь проверки практических работ доступна только подроли «Преподаватель-эксперт»."
          requiredSubRole="TEACHER_REVIEWER"
        />
      </Screen>
    );
  }

  if (queueResource.status === 'loading') {
    return (
      <Screen testID="org-reviews-screen">
        <OrgScreenSkeleton testID="org-reviews-loading" />
      </Screen>
    );
  }

  if (queueResource.status === 'error') {
    return (
      <Screen testID="org-reviews-screen">
        <OrgScreenError
          testID="org-reviews-error"
          message={queueResource.errorMessage}
          onRetry={queueResource.reload}
        />
      </Screen>
    );
  }

  return (
    <Screen testID="org-reviews-screen">
      <FlatList
        data={filteredSubmissions}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing[20],
          paddingTop: theme.spacing[16],
          paddingBottom: theme.spacing[40],
          gap: theme.spacing[12],
        }}
        ListHeaderComponent={
          <View style={{ gap: theme.spacing[16], marginBottom: theme.spacing[4] }}>
            <OrgOfflineBanner />

            <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
              <View style={styles.flex}>
                <Text variant="section" color="textPrimary" accessibilityRole="header">
                  Проверка работ
                </Text>
                <Text
                  variant="caption"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[4] }}
                >
                  Практические задания профпроб и апелляции по рубрике
                </Text>
              </View>
              <OrgSubRoleHeaderBadge />
            </View>

            <FilterChips
              testID="org-reviews-filter"
              options={filterOptions}
              selected={[queueFilter]}
              onToggle={(next) => setQueueFilter(next)}
            />

            <SearchInput
              testID="org-reviews-search"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Поиск по ученику или заданию"
            />
          </View>
        }
        renderItem={({ item }) => {
          const badge = getStatusBadgeMeta(item.status);
          const assignmentTitle =
            assignmentTitles[item.assignmentId] ?? 'Практическое задание профпробы';

          return (
            <Card testID={`org-review-card-${item.id}`} padding={16}>
              <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                <Badge label={badge.label} tone={badge.tone} showDot />
                <Text variant="caption" color="textSecondary" tabular>
                  {`Попытка №${item.attemptNumber} • ${formatShortDate(item.submittedAt)}`}
                </Text>
              </View>

              <Text variant="title" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
                {item.studentName}
              </Text>

              <Text
                variant="bodySmall"
                color="textSecondary"
                style={{ marginTop: theme.spacing[4] }}
              >
                {assignmentTitle}
              </Text>

              {item.totalScore !== undefined ? (
                <Text
                  variant="caption"
                  color="brandBlue"
                  tabular
                  style={{ marginTop: theme.spacing[8] }}
                >
                  {`Итоговый балл: ${item.totalScore} / 100`}
                </Text>
              ) : null}

              <View
                style={[styles.actionsRow, { marginTop: theme.spacing[16], gap: theme.spacing[8] }]}
              >
                <Button
                  testID={`org-review-preview-${item.id}`}
                  size="sm"
                  variant="secondary"
                  label="Краткий просмотр"
                  leftIcon={
                    <FileText size={16} color={theme.colors.textPrimary} strokeWidth={1.75} />
                  }
                  onPress={() => setPreviewSubmission(item)}
                  style={styles.flex}
                />
                <Button
                  testID={`org-review-open-${item.id}`}
                  size="sm"
                  variant="primary"
                  label="Оценить работу"
                  leftIcon={
                    <ClipboardCheck size={16} color={theme.colors.textInverse} strokeWidth={1.75} />
                  }
                  onPress={() => handleOpenReviewDetail(item.id)}
                  style={styles.flex}
                />
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            testID="org-reviews-empty"
            title={
              queueFilter === 'PENDING'
                ? 'Все работы на проверке разобраны'
                : 'Проверенных работ по запросу нет'
            }
            description="Переключите вкладку очереди или очистите поисковый запрос"
            actionLabel={queueFilter === 'PENDING' ? 'Показать проверенные' : 'На проверке'}
            onAction={() => {
              setSearchQuery('');
              setQueueFilter((prev) => (prev === 'PENDING' ? 'REVIEWED' : 'PENDING'));
            }}
          />
        }
      />

      <BottomSheet
        testID="org-review-preview-sheet"
        visible={Boolean(previewSubmission)}
        onClose={() => setPreviewSubmission(null)}
        title={previewSubmission?.studentName ?? 'Ответ студента'}
        subtitle={
          previewSubmission
            ? (assignmentTitles[previewSubmission.assignmentId] ?? 'Практическое задание')
            : undefined
        }
        footer={
          previewSubmission ? (
            <Button
              testID="org-review-sheet-open-detail"
              label="Перейти к оцениванию по рубрике"
              fullWidth
              onPress={() => handleOpenReviewDetail(previewSubmission.id)}
            />
          ) : undefined
        }
      >
        {previewSubmission ? (
          <View style={{ gap: theme.spacing[12] }}>
            <Card variant="subtle" padding={12}>
              <Text variant="caption" color="textSecondary">
                Текст решения
              </Text>
              <Text variant="bodySmall" color="textPrimary" style={{ marginTop: theme.spacing[4] }}>
                {previewSubmission.textAnswer ?? 'Текстовый комментарий не приложен'}
              </Text>
            </Card>
            {previewSubmission.feedbackComment ? (
              <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                <MessageSquare size={16} color={theme.colors.textSecondary} strokeWidth={1.75} />
                <Text variant="caption" color="textSecondary" style={styles.flex}>
                  {previewSubmission.feedbackComment}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
});
