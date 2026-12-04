import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check, CheckCircle2, Clock, FileCheck2, PlayCircle } from 'lucide-react-native';
import type { Lesson, ProfessionalTrial } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Screen,
  Text,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  AsyncBoundary,
  SectionHeading,
  getLessonTypeLabel,
  stripMarkdownHeading,
  useAsyncResource,
  useErrorToast,
  useSafeToast,
} from './shared';
import { useResolvedEducationNav, useResolvedRouteParams, type LessonScreenProps } from './types';

const DEFAULT_TRIAL_ID = 'course_trial_1';
const DEFAULT_LESSON_ID = 'les_c1_2';

interface LessonData {
  trial: ProfessionalTrial;
  lesson: Lesson | null;
  totalLessons: number;
}

async function loadLesson(trialId: string, lessonId: string): Promise<LessonData> {
  const { trial, lessons } = await repositories.education.getTrialDetail(trialId);
  const found = lessons.find((item) => item.id === lessonId) ?? lessons[0] ?? null;
  return {
    trial,
    lesson: found,
    totalLessons: lessons.length,
  };
}

function buildKeyTakeaways(lesson: Lesson, courseTitle: string): string[] {
  if (lesson.checklistItems && lesson.checklistItems.length > 0) {
    return lesson.checklistItems.map((item) => item.text);
  }
  return [
    `Изучены базовые принципы темы «${lesson.title}» в рамках модуля «${courseTitle}»`,
    'Инженерные решения фиксируются через проверяемые контракты, метрики и журналы телеметрии',
    'Полученные знания применяются в итоговом практическом задании кафедры ГУАП',
  ];
}

export function LessonScreen({
  navigation: navigationProp,
  route,
}: LessonScreenProps = {}): React.ReactElement {
  const navigation = useResolvedEducationNav(navigationProp);
  const params = useResolvedRouteParams(route?.params);
  const { theme } = useTheme();

  const trialId = params.trialId ?? DEFAULT_TRIAL_ID;
  const lessonId = params.lessonId ?? DEFAULT_LESSON_ID;
  const resource = useAsyncResource(() => loadLesson(trialId, lessonId), [trialId, lessonId]);

  return (
    <Screen testID="lesson-screen" scroll>
      <AppHeader
        title="Учебный урок"
        subtitle="Материал модуля"
        onBack={() => navigation.goBack()}
      />
      <AsyncBoundary resource={resource} skeletonRows={3} testID="lesson-view">
        {({ trial, lesson, totalLessons }) => {
          if (!lesson) {
            return (
              <View style={{ padding: theme.spacing[20] }}>
                <EmptyState
                  testID="lesson-empty"
                  title="Урок не найден"
                  description="Вернитесь к программе курса и выберите доступный модуль"
                  actionLabel="К программе курса"
                  onAction={() => navigation.goBack()}
                />
              </View>
            );
          }

          return (
            <LessonBody
              key={lesson.id}
              trial={trial}
              lesson={lesson}
              totalLessons={totalLessons}
              onLessonCompleted={(updatedLesson) =>
                resource.update((prev) => ({ ...prev, lesson: updatedLesson }))
              }
              onOpenAssignment={(assignmentId) =>
                navigation.navigate('Assignment', {
                  trialId: trial.id,
                  assignmentId,
                })
              }
            />
          );
        }}
      </AsyncBoundary>
    </Screen>
  );
}

interface LessonBodyProps {
  trial: ProfessionalTrial;
  lesson: Lesson;
  totalLessons: number;
  onLessonCompleted: (updatedLesson: Lesson) => void;
  onOpenAssignment: (assignmentId: string) => void;
}

function LessonBody({
  trial,
  lesson,
  totalLessons,
  onLessonCompleted,
  onOpenAssignment,
}: LessonBodyProps): React.ReactElement {
  const { theme } = useTheme();
  const { showToast } = useSafeToast();
  const showError = useErrorToast();
  const [completing, setCompleting] = useState(false);
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      (lesson.checklistItems ?? []).map((item) => [item.id, item.checked || lesson.isCompleted]),
    ),
  );

  const parsedContent = useMemo(() => {
    if (lesson.theoryMarkdown) {
      return stripMarkdownHeading(lesson.theoryMarkdown);
    }
    if (lesson.videoTranscript) {
      return { heading: 'Конспект видеоразбора', paragraphs: [lesson.videoTranscript] };
    }
    return {
      heading: 'Методические указания',
      paragraphs: [
        `Ознакомьтесь с контрольными пунктами урока «${lesson.title}» и переходите к практической проверке.`,
      ],
    };
  }, [lesson.theoryMarkdown, lesson.videoTranscript, lesson.title]);

  const takeaways = useMemo(() => buildKeyTakeaways(lesson, trial.title), [lesson, trial.title]);

  const handleCompleteLesson = useCallback(async () => {
    setCompleting(true);
    try {
      const updated = await repositories.education.completeLesson(trial.id, lesson.id);
      onLessonCompleted(updated);
      showToast({
        message: 'Урок завершён, прогресс сохранён',
        tone: 'success',
      });
    } catch (error: unknown) {
      showError(error);
    } finally {
      setCompleting(false);
    }
  }, [trial.id, lesson.id, onLessonCompleted, showToast, showError]);

  return (
    <View style={{ padding: theme.spacing[20], gap: theme.spacing[24] }}>
      <View style={{ gap: theme.spacing[12] }}>
        <View style={[styles.rowBetween, { gap: theme.spacing[8] }]}>
          <View style={[styles.badgesLeft, { gap: theme.spacing[8] }]}>
            <Badge tone="brand" label={getLessonTypeLabel(lesson.type)} />
            <Text variant="caption" color="textSecondary" tabular>
              Модуль {lesson.order} из {totalLessons}
            </Text>
          </View>

          {lesson.isCompleted ? (
            <Badge testID="lesson-completed-badge" tone="success" showDot label="Урок пройден" />
          ) : (
            <View style={[styles.durationTag, { gap: theme.spacing[4] }]}>
              <Clock size={14} color={theme.colors.textSecondary} strokeWidth={1.75} />
              <Text variant="caption" color="textSecondary" tabular>
                {lesson.durationMinutes} мин
              </Text>
            </View>
          )}
        </View>

        <Text variant="section" color="textPrimary">
          {lesson.title}
        </Text>
        <Text variant="caption" color="textSecondary">
          {trial.title}
        </Text>
      </View>

      {lesson.videoUrl ? (
        <Card variant="subtle" padding={16} testID="lesson-video-card">
          <View style={[styles.videoRow, { gap: theme.spacing[12] }]}>
            <PlayCircle size={24} color={theme.colors.brandBlue} strokeWidth={1.75} />
            <View style={styles.flex}>
              <Text variant="label" color="textPrimary">
                Видеозапись лабораторного разбора ГУАП
              </Text>
              <Text variant="caption" color="textSecondary" numberOfLines={1}>
                {lesson.videoUrl}
              </Text>
            </View>
          </View>
        </Card>
      ) : null}

      <Card padding={20} testID="lesson-reading-card">
        <View style={{ gap: theme.spacing[12] }}>
          {parsedContent.heading ? (
            <Text variant="title" color="textPrimary">
              {parsedContent.heading}
            </Text>
          ) : null}
          {parsedContent.paragraphs.map((paragraph, index) => (
            <Text key={index} variant="body" color="textPrimary">
              {paragraph}
            </Text>
          ))}
        </View>
      </Card>

      {lesson.checklistItems && lesson.checklistItems.length > 0 ? (
        <View>
          <SectionHeading title="Контрольный список" />
          <Card padding={16} testID="lesson-checklist-card">
            <View style={{ gap: theme.spacing[4] }}>
              {lesson.checklistItems.map((item) => (
                <Checkbox
                  key={item.id}
                  testID={`lesson-check-${item.id}`}
                  label={item.text}
                  checked={Boolean(checklistState[item.id])}
                  onChange={(next) => setChecklistState((prev) => ({ ...prev, [item.id]: next }))}
                />
              ))}
            </View>
          </Card>
        </View>
      ) : null}

      <Card variant="goal" padding={20} testID="lesson-takeaways-card">
        <View style={{ gap: theme.spacing[12] }}>
          <Text variant="title" color="textPrimary">
            Ключевые выводы урока
          </Text>
          <View style={{ gap: theme.spacing[8] }}>
            {takeaways.map((point, index) => (
              <View key={index} style={[styles.takeawayRow, { gap: theme.spacing[12] }]}>
                <Check size={16} color={theme.colors.brandBlue} strokeWidth={2} />
                <Text variant="bodySmall" color="textPrimary" style={styles.flex}>
                  {point}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </Card>

      {lesson.assignmentId ? (
        <Button
          testID="lesson-open-assignment"
          label="Перейти к практическому заданию"
          variant="secondary"
          fullWidth
          leftIcon={<FileCheck2 size={18} color={theme.colors.textPrimary} strokeWidth={1.75} />}
          onPress={() => {
            if (lesson.assignmentId) {
              onOpenAssignment(lesson.assignmentId);
            }
          }}
        />
      ) : null}

      <Button
        testID="complete-lesson-button"
        label={lesson.isCompleted ? 'Урок завершён' : 'Завершить урок'}
        disabled={lesson.isCompleted}
        loading={completing}
        fullWidth
        leftIcon={
          lesson.isCompleted ? (
            <CheckCircle2 size={18} color={theme.colors.textDisabled} strokeWidth={1.75} />
          ) : undefined
        }
        onPress={() => void handleCompleteLesson()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  durationTag: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  videoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  takeawayRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  flex: {
    flex: 1,
  },
});
