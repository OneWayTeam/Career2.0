import React, { useCallback, useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';
import {
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Link2,
  PlayCircle,
} from 'lucide-react-native';
import type { Lesson, LessonAttachment, ProfessionalTrial } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  HERO_IMAGES,
  Screen,
  Text,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  AsyncBoundary,
  SectionHeading,
  getLessonTypeLabel,
  useAsyncResource,
  useErrorToast,
  useSafeToast,
} from './shared';
import { useResolvedEducationNav, useResolvedRouteParams, type LessonScreenProps } from './types';

const DEFAULT_TRIAL_ID = 'course_trial_1';
const DEFAULT_LESSON_ID = 'les_c1_2';

const LESSON_IMAGE_ASSET_MAP: Record<string, ImageSourcePropType> = {
  'asset://guap-campus': HERO_IMAGES.campus,
  'asset://guap-college': HERO_IMAGES.college,
  'asset://guap-trials': HERO_IMAGES.trials,
  'asset://guap-diagnostics': HERO_IMAGES.diagnostics,
  'asset://guap-robotics-practice': HERO_IMAGES.trials,
  'asset://guap-aerospace-lab': HERO_IMAGES.campus,
};

function resolveLessonImageSource(uri: string): ImageSourcePropType {
  return LESSON_IMAGE_ASSET_MAP[uri] ?? { uri };
}

type MarkdownBlock =
  | { kind: 'subheading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullet'; text: string }
  | { kind: 'tip'; text: string }
  | { kind: 'code'; text: string };

interface ParsedLessonContent {
  heading: string | null;
  blocks: MarkdownBlock[];
}

function parseLessonMarkdown(markdown: string): ParsedLessonContent {
  const rawLines = markdown.split('\n');
  let heading: string | null = null;
  const blocks: MarkdownBlock[] = [];
  let inCodeFence = false;
  let codeLines: string[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      if (inCodeFence) {
        if (codeLines.length > 0) {
          blocks.push({ kind: 'code', text: codeLines.join('\n') });
        }
        codeLines = [];
        inCodeFence = false;
      } else {
        inCodeFence = true;
      }
      continue;
    }

    if (inCodeFence) {
      codeLines.push(rawLine);
      continue;
    }

    if (trimmed.length === 0) {
      continue;
    }

    if (trimmed.startsWith('# ') && heading === null) {
      heading = trimmed.replace(/^#\s+/, '');
      continue;
    }

    if (trimmed.startsWith('#')) {
      blocks.push({ kind: 'subheading', text: trimmed.replace(/^#+\s*/, '') });
      continue;
    }

    if (trimmed.startsWith('>')) {
      blocks.push({ kind: 'tip', text: trimmed.replace(/^>\s*/, '') });
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      blocks.push({ kind: 'bullet', text: trimmed.replace(/^[-*]\s+/, '') });
      continue;
    }

    blocks.push({ kind: 'paragraph', text: trimmed });
  }

  if (inCodeFence && codeLines.length > 0) {
    blocks.push({ kind: 'code', text: codeLines.join('\n') });
  }

  return { heading, blocks };
}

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

  const parsedContent = useMemo<ParsedLessonContent>(() => {
    if (lesson.theoryMarkdown && lesson.theoryMarkdown.trim().length > 0) {
      return parseLessonMarkdown(lesson.theoryMarkdown);
    }
    if (lesson.videoTranscript) {
      return {
        heading: 'Конспект видеоразбора',
        blocks: [{ kind: 'paragraph', text: lesson.videoTranscript }],
      };
    }
    return {
      heading: 'Методические указания',
      blocks: [
        {
          kind: 'paragraph',
          text: `Ознакомьтесь с контрольными пунктами урока «${lesson.title}» и переходите к практической проверке.`,
        },
      ],
    };
  }, [lesson.theoryMarkdown, lesson.videoTranscript, lesson.title]);

  const takeaways = useMemo(() => buildKeyTakeaways(lesson, trial.title), [lesson, trial.title]);

  const handleOpenExternalUrl = useCallback(
    async (url: string, label: string) => {
      try {
        const supported = await Linking.canOpenURL(url);
        if (supported) {
          await Linking.openURL(url);
          return;
        }
        showToast({
          message: `Материал «${label}» доступен по ссылке: ${url}`,
          tone: 'info',
        });
      } catch {
        showToast({
          message: `Материал «${label}» доступен по ссылке: ${url}`,
          tone: 'info',
        });
      }
    },
    [showToast],
  );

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

  const renderAttachmentIcon = (kind: LessonAttachment['kind']): React.ReactElement => {
    if (kind === 'LINK') {
      return <Link2 size={18} color={theme.colors.brandBlue} strokeWidth={1.5} />;
    }
    if (kind === 'IMAGE') {
      return <ImageIcon size={18} color={theme.colors.brandBlue} strokeWidth={1.5} />;
    }
    return <FileText size={18} color={theme.colors.brandBlue} strokeWidth={1.5} />;
  };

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
              <Clock size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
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

      {lesson.description && lesson.description.trim().length > 0 ? (
        <Card variant="subtle" padding={16} testID="lesson-description-card">
          <View style={{ gap: theme.spacing[4] }}>
            <Text variant="label" color="textSecondary">
              О чём этот урок
            </Text>
            <Text variant="body" color="textPrimary">
              {lesson.description}
            </Text>
          </View>
        </Card>
      ) : null}

      {lesson.imageUrls && lesson.imageUrls.length > 0 ? (
        <View style={{ gap: theme.spacing[8] }} testID="lesson-images-gallery">
          {lesson.imageUrls.length === 1 ? (
            <View
              style={[
                styles.singleImageContainer,
                {
                  borderRadius: theme.radii.md,
                  backgroundColor: theme.colors.surfaceSubtle,
                },
              ]}
            >
              <Image
                testID="lesson-image-0"
                source={resolveLessonImageSource(lesson.imageUrls[0] ?? '')}
                style={styles.fullImage}
                resizeMode="cover"
              />
            </View>
          ) : (
            <>
              <Text variant="caption" color="textSecondary">
                {`Иллюстрации и фото урока (${lesson.imageUrls.length})`}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: theme.spacing[12] }}
              >
                {lesson.imageUrls.map((uri, idx) => (
                  <View
                    key={`${uri}-${idx}`}
                    style={[
                      styles.galleryImageContainer,
                      {
                        borderRadius: theme.radii.md,
                        backgroundColor: theme.colors.surfaceSubtle,
                      },
                    ]}
                  >
                    <Image
                      testID={`lesson-image-${idx}`}
                      source={resolveLessonImageSource(uri)}
                      style={styles.fullImage}
                      resizeMode="cover"
                    />
                  </View>
                ))}
              </ScrollView>
            </>
          )}
        </View>
      ) : null}

      {lesson.videoUrl ? (
        <Card variant="subtle" padding={16} testID="lesson-video-card">
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleOpenExternalUrl(lesson.videoUrl ?? '', 'Видеоразбор урока')}
            style={({ pressed }) => [
              styles.videoRow,
              { gap: theme.spacing[12], opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <PlayCircle size={20} color={theme.colors.brandBlue} strokeWidth={1.5} />
            <View style={styles.flex}>
              <Text variant="label" color="textPrimary">
                Видеозапись лабораторного разбора ГУАП
              </Text>
              <Text variant="caption" color="textSecondary" numberOfLines={1}>
                {lesson.videoUrl}
              </Text>
            </View>
            <ExternalLink size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
          </Pressable>
        </Card>
      ) : null}

      <Card padding={20} testID="lesson-reading-card">
        <View style={{ gap: theme.spacing[12] }}>
          {parsedContent.heading ? (
            <Text variant="title" color="textPrimary">
              {parsedContent.heading}
            </Text>
          ) : null}
          {parsedContent.blocks.map((block, index) => {
            if (block.kind === 'subheading') {
              return (
                <Text
                  key={index}
                  variant="label"
                  color="textPrimary"
                  style={{ marginTop: index > 0 ? theme.spacing[4] : 0 }}
                >
                  {block.text}
                </Text>
              );
            }
            if (block.kind === 'bullet') {
              return (
                <View key={index} style={[styles.bulletRow, { gap: theme.spacing[8] }]}>
                  <View
                    style={[
                      styles.bulletDot,
                      {
                        backgroundColor: theme.colors.brandBlue,
                        borderRadius: theme.radii.full,
                      },
                    ]}
                  />
                  <Text variant="body" color="textPrimary" style={styles.flex}>
                    {block.text}
                  </Text>
                </View>
              );
            }
            if (block.kind === 'tip') {
              return (
                <View
                  key={index}
                  style={[
                    styles.tipBox,
                    {
                      backgroundColor: theme.colors.primarySubtle,
                      borderLeftColor: theme.colors.brandBlue,
                      borderRadius: theme.radii.sm,
                      padding: theme.spacing[12],
                    },
                  ]}
                >
                  <Text variant="bodySmall" color="textPrimary">
                    {block.text}
                  </Text>
                </View>
              );
            }
            if (block.kind === 'code') {
              return (
                <View
                  key={index}
                  style={[
                    styles.codeBox,
                    {
                      backgroundColor: theme.colors.surfaceSubtle,
                      borderColor: theme.colors.border,
                      borderRadius: theme.radii.sm,
                      padding: theme.spacing[12],
                    },
                  ]}
                >
                  <Text variant="caption" color="textPrimary" style={styles.codeText}>
                    {block.text}
                  </Text>
                </View>
              );
            }
            return (
              <Text key={index} variant="body" color="textPrimary">
                {block.text}
              </Text>
            );
          })}
        </View>
      </Card>

      {lesson.attachments && lesson.attachments.length > 0 ? (
        <View>
          <SectionHeading title="Дополнительные материалы" />
          <Card padding={12} testID="lesson-attachments-card">
            <View style={{ gap: theme.spacing[8] }}>
              {lesson.attachments.map((attachment) => (
                <Pressable
                  key={attachment.id}
                  testID={`lesson-attachment-${attachment.id}`}
                  accessibilityRole="button"
                  onPress={() => void handleOpenExternalUrl(attachment.url, attachment.name)}
                  style={({ pressed }) => [
                    styles.attachmentRow,
                    {
                      backgroundColor: theme.colors.surfaceSubtle,
                      borderColor: theme.colors.border,
                      borderRadius: theme.radii.md,
                      padding: theme.spacing[12],
                      gap: theme.spacing[12],
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                >
                  {renderAttachmentIcon(attachment.kind)}
                  <View style={styles.flex}>
                    <Text variant="label" color="textPrimary" numberOfLines={1}>
                      {attachment.name}
                    </Text>
                    <Text variant="caption" color="textSecondary" numberOfLines={1}>
                      {attachment.url}
                    </Text>
                  </View>
                  <ExternalLink size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
                </Pressable>
              ))}
            </View>
          </Card>
        </View>
      ) : null}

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
                <Check size={16} color={theme.colors.brandBlue} strokeWidth={1.5} />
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
          leftIcon={<FileCheck2 size={18} color={theme.colors.textPrimary} strokeWidth={1.5} />}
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
            <CheckCircle2 size={18} color={theme.colors.textDisabled} strokeWidth={1.5} />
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
  singleImageContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
    overflow: 'hidden',
  },
  galleryImageContainer: {
    width: 260,
    height: 168,
    overflow: 'hidden',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  videoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  bulletDot: {
    width: 6,
    height: 6,
    marginTop: 8,
  },
  tipBox: {
    borderLeftWidth: 3,
  },
  codeBox: {
    borderWidth: 1,
  },
  codeText: {
    fontFamily: 'monospace',
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  takeawayRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  flex: {
    flex: 1,
  },
});
