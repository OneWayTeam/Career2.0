import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Award, CalendarClock, CheckCircle2, Layers, MonitorPlay } from 'lucide-react-native';
import type { Lesson, ProfessionalTrial } from '@career-nav/shared-types';
import {
  AppHeader,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Divider,
  ListItem,
  ProgressBar,
  Screen,
  Text,
} from '@/components/ui';
import { IS_MOCK_MODE, isForceMockMode, repositories } from '@/services/api';
import { enrollStudentInTrial } from '@/services/mock';
import { getCourseFormatMeta } from '@/services/mock/organizationRepo';
import { useTheme } from '@/theme';
import {
  AsyncBoundary,
  SectionHeading,
  getEducationStageLabel,
  getLessonTypeLabel,
  getMentorForCourse,
  getTrialStatusMeta,
  useAsyncResource,
  useErrorToast,
  useSafeToast,
} from './shared';
import {
  useResolvedEducationNav,
  useResolvedRouteParams,
  type TrialDetailScreenProps,
} from './types';

const DEFAULT_TRIAL_ID = 'course_trial_1';

interface TrialDetailData {
  trial: ProfessionalTrial;
  lessons: Lesson[];
}

async function loadTrialDetail(trialId: string): Promise<TrialDetailData> {
  return repositories.education.getTrialDetail(trialId);
}

export function TrialDetailScreen({
  navigation: navigationProp,
  route,
}: TrialDetailScreenProps = {}): React.ReactElement {
  const navigation = useResolvedEducationNav(navigationProp);
  const params = useResolvedRouteParams(route?.params);
  const trialId = params.trialId ?? DEFAULT_TRIAL_ID;
  const resource = useAsyncResource(() => loadTrialDetail(trialId), [trialId]);

  return (
    <Screen testID="trial-detail-screen" scroll>
      <AppHeader
        title="О профпробе"
        subtitle="Практический модуль ГУАП"
        onBack={() => navigation.goBack()}
      />
      <AsyncBoundary resource={resource} skeletonRows={4} testID="trial-detail">
        {(data) => (
          <TrialDetailBody
            data={data}
            onUpdated={(next) => resource.update(() => next)}
            onOpenLesson={(lesson) => {
              if (lesson.type === 'ASSIGNMENT' && lesson.assignmentId) {
                navigation.navigate('Assignment', {
                  trialId: data.trial.id,
                  assignmentId: lesson.assignmentId,
                });
                return;
              }
              navigation.navigate('Lesson', {
                trialId: data.trial.id,
                lessonId: lesson.id,
              });
            }}
          />
        )}
      </AsyncBoundary>
    </Screen>
  );
}

interface TrialDetailBodyProps {
  data: TrialDetailData;
  onUpdated: (next: TrialDetailData) => void;
  onOpenLesson: (lesson: Lesson) => void;
}

function TrialDetailBody({
  data,
  onUpdated,
  onOpenLesson,
}: TrialDetailBodyProps): React.ReactElement {
  const { theme } = useTheme();
  const { showToast } = useSafeToast();
  const showError = useErrorToast();
  const { trial, lessons } = data;
  const mentor = getMentorForCourse(trial.id, trial.organizationName);
  const statusMeta = getTrialStatusMeta(trial.studentStatus);
  const formatMeta = getCourseFormatMeta(trial.id);

  const [checkedTasks, setCheckedTasks] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const lesson of lessons) {
      initial[lesson.id] = lesson.isCompleted;
      for (const chk of lesson.checklistItems ?? []) {
        initial[`${lesson.id}:${chk.id}`] = chk.checked || lesson.isCompleted;
      }
    }
    return initial;
  });
  const [mutating, setMutating] = useState(false);

  const handleEnroll = useCallback(async () => {
    setMutating(true);
    try {
      if (!IS_MOCK_MODE && !isForceMockMode() && repositories.education.enrollTrial) {
        await repositories.education.enrollTrial(trial.id);
      } else {
        await enrollStudentInTrial(trial.id);
      }
      const refreshed = await repositories.education.getTrialDetail(trial.id);
      onUpdated(refreshed);
      showToast({
        message: 'Вы записаны на профессиональную пробу',
        tone: 'success',
      });
    } catch (error: unknown) {
      showError(error);
    } finally {
      setMutating(false);
    }
  }, [trial.id, onUpdated, showToast, showError]);

  const handleToggleLessonTask = useCallback(
    async (lesson: Lesson, nextChecked: boolean) => {
      setCheckedTasks((prev) => ({ ...prev, [lesson.id]: nextChecked }));
      if (!nextChecked || lesson.isCompleted) {
        return;
      }
      try {
        await repositories.education.completeLesson(trial.id, lesson.id);
        const refreshed = await repositories.education.getTrialDetail(trial.id);
        onUpdated(refreshed);
      } catch (error: unknown) {
        showError(error);
      }
    },
    [trial.id, onUpdated, showError],
  );

  const handleCompleteTrial = useCallback(async () => {
    setMutating(true);
    try {
      for (const lesson of lessons) {
        if (!lesson.isCompleted) {
          await repositories.education.completeLesson(trial.id, lesson.id);
        }
      }
      const refreshed = await repositories.education.getTrialDetail(trial.id);
      const nextChecks: Record<string, boolean> = {};
      for (const lesson of refreshed.lessons) {
        nextChecks[lesson.id] = true;
      }
      setCheckedTasks((prev) => ({ ...prev, ...nextChecks }));
      onUpdated(refreshed);
      showToast({
        message: 'Профпроба завершена, прогресс сохранён',
        tone: 'success',
      });
    } catch (error: unknown) {
      showError(error);
    } finally {
      setMutating(false);
    }
  }, [lessons, trial.id, onUpdated, showToast, showError]);

  return (
    <View style={{ padding: theme.spacing[20], gap: theme.spacing[24] }}>
      <Card variant="goal" padding={20} testID="trial-overview-card">
        <View style={{ gap: theme.spacing[12] }}>
          <View style={[styles.rowBetween, { gap: theme.spacing[8] }]}>
            <View style={[styles.badgeGroup, { gap: theme.spacing[8] }]}>
              <Badge
                testID="trial-detail-status"
                tone={statusMeta.tone}
                showDot
                label={statusMeta.label}
              />
              <Badge
                testID="trial-detail-format"
                tone={formatMeta.isOnline ? 'info' : 'warning'}
                label={formatMeta.badgeLabel}
              />
            </View>
            <Badge tone="neutral" label={getEducationStageLabel(trial.level)} />
          </View>

          <Text variant="caption" color="textSecondary">
            {trial.organizationName}
          </Text>
          <Text variant="section" color="textPrimary">
            {trial.title}
          </Text>
          <Text variant="bodySmall" color="textSecondary">
            {trial.shortDescription}
          </Text>

          <View style={[styles.metaStrip, { gap: theme.spacing[16] }]}>
            <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
              <MonitorPlay size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
              <Text variant="caption" color="textSecondary">
                {`${formatMeta.detailLabel} · ${mentor.format}`}
              </Text>
            </View>
            <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
              <CalendarClock size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
              <Text variant="caption" color="textSecondary" tabular>
                {trial.durationHours} ч
              </Text>
            </View>
            <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
              <Layers size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
              <Text variant="caption" color="textSecondary" tabular>
                {lessons.length} этапа
              </Text>
            </View>
          </View>

          <ProgressBar
            testID="trial-detail-progress"
            label="Выполнение профпробы"
            value={trial.progressPercent}
            showValue
          />

          {trial.studentStatus === 'NOT_STARTED' ? (
            <Button
              testID="trial-enroll-button"
              label="Записаться на профпробу"
              fullWidth
              loading={mutating}
              onPress={() => void handleEnroll()}
            />
          ) : trial.studentStatus === 'COMPLETED' ? (
            <View style={[styles.completedBanner, { gap: theme.spacing[8] }]}>
              <Award size={18} color={theme.colors.success} strokeWidth={1.5} />
              <Text variant="label" color="success">
                Все этапы профпробы выполнены
              </Text>
            </View>
          ) : (
            <Button
              testID="trial-complete-button"
              label="Завершить профпробу"
              fullWidth
              loading={mutating}
              onPress={() => void handleCompleteTrial()}
            />
          )}
        </View>
      </Card>

      <View>
        <SectionHeading title="Наставник программы" />
        <Card padding={16} testID="trial-mentor-card">
          <View style={[styles.mentorRow, { gap: theme.spacing[12] }]}>
            <Avatar accessibilityLabel={mentor.name} size="lg" />
            <View style={styles.mentorInfo}>
              <Text variant="label" color="textPrimary">
                {mentor.name}
              </Text>
              <Text variant="bodySmall" color="textSecondary">
                {mentor.role}
              </Text>
              <Text variant="caption" color="brandBlue" style={{ marginTop: theme.spacing[4] }}>
                {mentor.department}
              </Text>
            </View>
          </View>
        </Card>
      </View>

      <View>
        <SectionHeading
          title="Чек-лист задач профпробы"
          caption={`${lessons.filter((l) => l.isCompleted).length}/${lessons.length}`}
        />
        <Card padding={16} testID="trial-tasks-checklist">
          <View style={{ gap: theme.spacing[8] }}>
            {lessons.map((lesson, idx) => (
              <View key={lesson.id} style={{ gap: theme.spacing[4] }}>
                {idx > 0 ? <Divider /> : null}
                <Checkbox
                  testID={`trial-task-${lesson.id}`}
                  checked={Boolean(checkedTasks[lesson.id])}
                  onChange={(next) => void handleToggleLessonTask(lesson, next)}
                  label={`${lesson.order}. ${lesson.title}`}
                  description={`${getLessonTypeLabel(lesson.type)} • ${lesson.durationMinutes} мин`}
                />
                {lesson.checklistItems?.map((subItem) => {
                  const subKey = `${lesson.id}:${subItem.id}`;
                  return (
                    <View key={subKey} style={{ paddingLeft: theme.spacing[24] }}>
                      <Checkbox
                        testID={`trial-subtask-${subItem.id}`}
                        checked={Boolean(checkedTasks[subKey])}
                        onChange={(next) =>
                          setCheckedTasks((prev) => ({ ...prev, [subKey]: next }))
                        }
                        label={subItem.text}
                      />
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        </Card>
      </View>

      <View>
        <SectionHeading title="Учебные материалы и практика" />
        <Card padding={0} style={styles.overflowHidden}>
          {lessons.map((lesson, idx) => (
            <ListItem
              key={lesson.id}
              testID={`trial-lesson-item-${lesson.id}`}
              title={lesson.title}
              subtitle={`${getLessonTypeLabel(lesson.type)} • ${lesson.durationMinutes} мин`}
              leading={
                <CheckCircle2
                  size={18}
                  color={lesson.isCompleted ? theme.colors.success : theme.colors.textDisabled}
                  strokeWidth={1.5}
                />
              }
              showChevron
              bordered={idx < lessons.length - 1}
              onPress={() => onOpenLesson(lesson)}
            />
          ))}
        </Card>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  completedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mentorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mentorInfo: {
    flex: 1,
  },
  overflowHidden: {
    overflow: 'hidden',
  },
});
