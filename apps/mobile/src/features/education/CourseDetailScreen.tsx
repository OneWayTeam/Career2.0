import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  ListChecks,
  Video,
} from 'lucide-react-native';
import type { Assignment, Lesson, LessonType, ProfessionalTrial } from '@career-nav/shared-types';
import {
  AppHeader,
  Avatar,
  Badge,
  Button,
  Card,
  ListItem,
  ProgressBar,
  Screen,
  Text,
} from '@/components/ui';
import { IS_MOCK_MODE, isForceMockMode, repositories } from '@/services/api';
import { enrollStudentInTrial } from '@/services/mock';
import { useTheme } from '@/theme';
import {
  AsyncBoundary,
  SectionHeading,
  getCheckModeLabel,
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
  type CourseDetailScreenProps,
} from './types';

const DEFAULT_COURSE_ID = 'course_trial_1';

interface CourseDetailData {
  course: ProfessionalTrial;
  lessons: Lesson[];
  assignments: Assignment[];
}

async function loadCourseDetail(courseId: string): Promise<CourseDetailData> {
  const { trial: course, lessons } = await repositories.education.getTrialDetail(courseId);
  const assignmentIds = lessons.flatMap((lesson) =>
    lesson.assignmentId ? [lesson.assignmentId] : [],
  );
  const assignments = await Promise.all(
    assignmentIds.map((id) => repositories.education.getAssignment(id)),
  );
  return { course, lessons, assignments };
}

export function CourseDetailScreen({
  navigation: navigationProp,
  route,
}: CourseDetailScreenProps = {}): React.ReactElement {
  const navigation = useResolvedEducationNav(navigationProp);
  const params = useResolvedRouteParams(route?.params);
  const courseId = params.courseId ?? DEFAULT_COURSE_ID;
  const resource = useAsyncResource(() => loadCourseDetail(courseId), [courseId]);
  const { reload } = resource;

  useEffect(() => navigation.addListener?.('focus', reload), [navigation, reload]);

  return (
    <Screen testID="course-detail-screen" scroll>
      <AppHeader
        title="Программа курса"
        subtitle="Учебный план и задания"
        onBack={() => navigation.goBack()}
      />
      <AsyncBoundary resource={resource} skeletonRows={4} testID="course-detail">
        {(data) => (
          <CourseDetailBody
            data={data}
            onRefresh={reload}
            onOpenLesson={(lessonId) =>
              navigation.navigate('Lesson', {
                trialId: data.course.id,
                lessonId,
              })
            }
            onOpenAssignment={(assignmentId) =>
              navigation.navigate('Assignment', {
                trialId: data.course.id,
                assignmentId,
              })
            }
          />
        )}
      </AsyncBoundary>
    </Screen>
  );
}

interface CourseDetailBodyProps {
  data: CourseDetailData;
  onRefresh: () => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenAssignment: (assignmentId: string) => void;
}

function CourseDetailBody({
  data,
  onRefresh,
  onOpenLesson,
  onOpenAssignment,
}: CourseDetailBodyProps): React.ReactElement {
  const { theme } = useTheme();
  const { showToast } = useSafeToast();
  const showError = useErrorToast();
  const { course, lessons, assignments } = data;
  const instructor = getMentorForCourse(course.id, course.organizationName);
  const statusMeta = getTrialStatusMeta(course.studentStatus);
  const [enrolling, setEnrolling] = useState(false);

  const renderLessonIcon = (type: LessonType, completed: boolean): React.ReactElement => {
    if (completed) {
      return <CheckCircle2 size={18} color={theme.colors.success} strokeWidth={1.5} />;
    }
    const color = theme.colors.brandBlue;
    switch (type) {
      case 'THEORY':
        return <BookOpen size={18} color={color} strokeWidth={1.5} />;
      case 'VIDEO':
        return <Video size={18} color={color} strokeWidth={1.5} />;
      case 'CHECKLIST':
        return <ListChecks size={18} color={color} strokeWidth={1.5} />;
      case 'ASSIGNMENT':
        return <FileCheck2 size={18} color={color} strokeWidth={1.5} />;
    }
  };

  const handlePrimaryCta = useCallback(async () => {
    if (course.studentStatus === 'NOT_STARTED') {
      setEnrolling(true);
      try {
        if (!IS_MOCK_MODE && !isForceMockMode() && repositories.education.enrollTrial) {
          await repositories.education.enrollTrial(course.id);
        } else {
          await enrollStudentInTrial(course.id);
        }
        onRefresh();
        showToast({
          message: 'Вы записаны на курс, можно переходить к первому уроку',
          tone: 'success',
        });
      } catch (error: unknown) {
        showError(error);
      } finally {
        setEnrolling(false);
      }
      return;
    }

    const nextLesson = lessons.find((item) => !item.isCompleted) ?? lessons[0];
    if (nextLesson) {
      onOpenLesson(nextLesson.id);
    }
  }, [course.id, course.studentStatus, lessons, onOpenLesson, onRefresh, showError, showToast]);

  const ctaLabel =
    course.studentStatus === 'NOT_STARTED'
      ? 'Записаться на курс'
      : course.studentStatus === 'COMPLETED'
        ? 'Повторить материалы'
        : 'Продолжить обучение';

  return (
    <View style={{ padding: theme.spacing[20], gap: theme.spacing[24] }}>
      <Card variant="goal" padding={20} testID="course-header-card">
        <View style={{ gap: theme.spacing[12] }}>
          <View style={[styles.rowBetween, { gap: theme.spacing[8] }]}>
            <Badge tone="brand" label={getEducationStageLabel(course.level)} />
            <Badge
              testID="course-status-badge"
              tone={statusMeta.tone}
              showDot
              label={statusMeta.label}
            />
          </View>

          <Text variant="caption" color="textSecondary">
            {course.organizationName}
          </Text>
          <Text variant="section" color="textPrimary">
            {course.title}
          </Text>
          <Text variant="bodySmall" color="textSecondary">
            {course.shortDescription}
          </Text>

          <View style={[styles.metaRow, { gap: theme.spacing[16] }]}>
            <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
              <Clock size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
              <Text variant="caption" color="textSecondary" tabular>
                {course.durationHours} ч
              </Text>
            </View>
            <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
              <BookOpen size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
              <Text variant="caption" color="textSecondary" tabular>
                {lessons.length} уроков
              </Text>
            </View>
            {course.hasCertificate ? (
              <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                <Award size={16} color={theme.colors.brandBlue} strokeWidth={1.5} />
                <Text variant="caption" color="brandBlue">
                  Сертификат ГУАП
                </Text>
              </View>
            ) : null}
          </View>

          <ProgressBar
            testID="course-detail-progress"
            label="Прогресс по курсу"
            value={course.progressPercent}
            showValue
          />

          <Button
            testID="course-primary-cta"
            label={ctaLabel}
            fullWidth
            loading={enrolling}
            onPress={() => void handlePrimaryCta()}
          />
        </View>
      </Card>

      <View>
        <SectionHeading title="Преподаватель курса" />
        <Card padding={16} testID="course-instructor-card">
          <View style={[styles.instructorRow, { gap: theme.spacing[12] }]}>
            <Avatar accessibilityLabel={instructor.name} size="lg" />
            <View style={styles.instructorText}>
              <Text variant="label" color="textPrimary">
                {instructor.name}
              </Text>
              <Text variant="bodySmall" color="textSecondary">
                {instructor.role}
              </Text>
              <Text variant="caption" color="brandBlue" style={{ marginTop: theme.spacing[4] }}>
                {instructor.department}
              </Text>
            </View>
          </View>
        </Card>
      </View>

      <View>
        <SectionHeading
          title="Программа уроков"
          caption={`${lessons.filter((l) => l.isCompleted).length}/${lessons.length} пройдено`}
        />
        <Card padding={0} style={styles.listCard} testID="course-syllabus-list">
          {lessons.map((lesson, idx) => (
            <ListItem
              key={lesson.id}
              testID={`syllabus-lesson-${lesson.id}`}
              title={`${lesson.order}. ${lesson.title}`}
              subtitle={`${getLessonTypeLabel(lesson.type)} • ${lesson.durationMinutes} мин`}
              leading={renderLessonIcon(lesson.type, lesson.isCompleted)}
              trailing={lesson.isCompleted ? <Badge tone="success" label="Пройден" /> : undefined}
              showChevron
              bordered={idx < lessons.length - 1}
              onPress={() => onOpenLesson(lesson.id)}
            />
          ))}
        </Card>
      </View>

      {assignments.length > 0 ? (
        <View>
          <SectionHeading title="Практические задания" caption={`${assignments.length}`} />
          <View style={{ gap: theme.spacing[12] }} testID="course-assignments-list">
            {assignments.map((assignment) => (
              <Card
                key={assignment.id}
                padding={16}
                testID={`course-assignment-${assignment.id}`}
                onPress={() => onOpenAssignment(assignment.id)}
                accessibilityLabel={assignment.title}
              >
                <View style={{ gap: theme.spacing[8] }}>
                  <View style={[styles.rowBetween, { gap: theme.spacing[8] }]}>
                    <Badge tone="brand" label={getCheckModeLabel(assignment.checkMode)} />
                    <Text variant="caption" color="textSecondary" tabular>
                      До {assignment.maxScore} баллов
                    </Text>
                  </View>
                  <Text variant="label" color="textPrimary">
                    {assignment.title}
                  </Text>
                  <Text variant="bodySmall" color="textSecondary" numberOfLines={2}>
                    {assignment.instructions}
                  </Text>
                </View>
              </Card>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  instructorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  instructorText: {
    flex: 1,
  },
  listCard: {
    overflow: 'hidden',
  },
});
