import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  Award,
  BookOpen,
  Calculator,
  Check,
  Compass,
  Cpu,
  Flame,
  GraduationCap,
  Lock,
  Star,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import type { CareerRoadmap, RoadmapStep } from '@career-nav/shared-types';
import { calculateEarnedRoadmapXp, calculateRoadmapProgress } from '@career-nav/domain';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  Button,
  Card,
  EmptyState,
  FilterChips,
  HERO_IMAGES,
  ProgressBar,
  Screen,
  Text,
} from '@/components/ui';
import { IS_MOCK_MODE, isForceMockMode, repositories } from '@/services/api';
import { completeStudentRoadmapStep, getMockDb } from '@/services/mock';
import { useTheme } from '@/theme';
import {
  ScreenError,
  ScreenSkeleton,
  formatShortDate,
  openRoadmapTarget,
  useAsyncResource,
  useSafeToast,
  useStudentNavigation,
} from './support';

export type RoadmapFilter = 'all' | 'active' | 'done';

const FILTER_OPTIONS = [
  { value: 'all', label: 'Все' },
  { value: 'active', label: 'В работе' },
  { value: 'done', label: 'Завершено' },
] as const;

const S_CURVE_OFFSETS = [0, -56, -72, -16, 56, 70, 14] as const;
const NODE_DIAMETER = 58;
const NODE_DEPTH = 5;
const CALLOUT_TOTAL_HEIGHT = 28;
const MAP_TOP_PADDING = 24;
const MAP_BOTTOM_PADDING = 24;
const NODE_ROW_BASE_HEIGHT = 156;
const TROPHY_TOP_PADDING = 18;
const TROPHY_NODE_HEIGHT = 156;
const DEFAULT_MAP_WIDTH = 340;
const DEFAULT_POPOVER_HEIGHT = 212;

const STAGE_ICONS: readonly LucideIcon[] = [
  Compass,
  Cpu,
  Calculator,
  BookOpen,
  Award,
  GraduationCap,
];

function getStageIcon(step: RoadmapStep): LucideIcon {
  if (step.order >= 6 && step.category === 'ADMISSION') {
    return GraduationCap;
  }
  switch (step.targetRoute) {
    case 'Diagnostics':
      return Compass;
    case 'Trials':
    case 'Courses':
      return Cpu;
    case 'AdmissionCalculator':
      return Calculator;
    case 'Specialties':
    case 'SpecialtyMatching':
      return BookOpen;
    case 'Achievements':
      return Award;
    default:
      return STAGE_ICONS[(Math.max(1, step.order) - 1) % STAGE_ICONS.length] ?? Compass;
  }
}

export function filterRoadmapSteps(
  steps: readonly RoadmapStep[],
  filter: RoadmapFilter,
): RoadmapStep[] {
  const sorted = [...steps].sort((a, b) => a.order - b.order);
  if (filter === 'active') {
    return sorted.filter((step) => step.status === 'ACTIVE');
  }
  if (filter === 'done') {
    return sorted.filter((step) => step.status === 'COMPLETED');
  }
  return sorted;
}

export async function toggleRoadmapStepCompletion(step: RoadmapStep): Promise<CareerRoadmap> {
  if (!IS_MOCK_MODE && !isForceMockMode()) {
    if (step.status !== 'COMPLETED' && repositories.student.completeRoadmapStep) {
      return repositories.student.completeRoadmapStep(step.id);
    }
    if (step.status === 'COMPLETED' && repositories.student.reopenRoadmapStep) {
      return repositories.student.reopenRoadmapStep(step.id);
    }
  }
  if (step.status !== 'COMPLETED') {
    return completeStudentRoadmapStep(step.id);
  }
  const db = getMockDb();
  const roadmap =
    db.roadmapsByStudentId[step.roadmapId] ??
    Object.values(db.roadmapsByStudentId).find((item) =>
      item.steps.some((candidate) => candidate.id === step.id),
    );
  if (!roadmap) {
    return repositories.student.getRoadmap();
  }
  const target = roadmap.steps.find((candidate) => candidate.id === step.id);
  if (target) {
    target.status = 'ACTIVE';
    target.completedAt = undefined;
    roadmap.completionPercent = calculateRoadmapProgress(roadmap.steps);
    roadmap.updatedAt = new Date().toISOString();
  }
  return {
    ...roadmap,
    steps: roadmap.steps.map((candidate) => ({ ...candidate })),
  };
}

interface NodePosition {
  x: number;
  y: number;
}

interface MapNodeItemProps {
  step: RoadmapStep;
  totalSteps: number;
  hasAnyCompleted: boolean;
  offsetX: number;
  mapWidth: number;
  expanded: boolean;
  busy: boolean;
  onToggleExpand: (stepId: string) => void;
  onToggleComplete: (step: RoadmapStep) => void;
  onOpen: (step: RoadmapStep) => void;
  onPopoverLayout: (height: number) => void;
}

const MapNodeItem = React.memo(function MapNodeItem({
  step,
  totalSteps,
  hasAnyCompleted,
  offsetX,
  mapWidth,
  expanded,
  busy,
  onToggleExpand,
  onToggleComplete,
  onOpen,
  onPopoverLayout,
}: MapNodeItemProps): React.ReactElement {
  const { theme, isDark, reduceMotion } = useTheme();
  const pulseAnim = useRef(new Animated.Value(0)).current;

  const isDone = step.status === 'COMPLETED';
  const isLocked = step.status === 'LOCKED';
  const isActive = step.status === 'ACTIVE';
  const StageIcon = getStageIcon(step);

  useEffect(() => {
    if (!isActive || reduceMotion) {
      pulseAnim.setValue(0);
      return undefined;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isActive, pulseAnim, reduceMotion]);

  const haloScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.32],
  });
  const haloOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.42, 0.14, 0],
  });

  const topColor = isDone
    ? '#16A34A'
    : isActive
      ? theme.colors.primary
      : isDark
        ? '#273248'
        : '#CBD5E1';
  const lipColor = isDone
    ? '#15803D'
    : isActive
      ? isDark
        ? '#1D4ED8'
        : '#003D7A'
      : isDark
        ? '#182032'
        : '#94A3B8';
  const iconColor = isLocked ? (isDark ? '#94A3B8' : '#64748B') : '#FFFFFF';
  const calloutLabel = hasAnyCompleted ? 'ПРОДОЛЖИТЬ' : 'НАЧАТЬ';
  const accentColor = isActive
    ? theme.colors.primary
    : isDone
      ? theme.colors.success
      : theme.colors.borderStrong;

  const nodeCenterX = mapWidth / 2 + offsetX;
  const pointerLeft = Math.max(28, Math.min(mapWidth - 44, nodeCenterX - 7));

  const handlePopoverLayout = useCallback(
    (event: LayoutChangeEvent) => {
      onPopoverLayout(event.nativeEvent.layout.height);
    },
    [onPopoverLayout],
  );

  return (
    <View style={styles.nodeSlotOuter}>
      <View style={[styles.nodeRowAnchor, { height: NODE_ROW_BASE_HEIGHT }]}>
        <View style={[styles.nodeCluster, { transform: [{ translateX: offsetX }] }]}>
          {isActive ? (
            <View style={styles.calloutWrap} pointerEvents="none">
              <View
                style={[
                  styles.calloutBubble,
                  {
                    backgroundColor: isDark ? theme.colors.surfaceElevated : theme.colors.surface,
                    borderColor: theme.colors.primary,
                  },
                ]}
              >
                <Text variant="micro" style={[styles.calloutText, { color: theme.colors.primary }]}>
                  {calloutLabel}
                </Text>
              </View>
              <View style={[styles.calloutArrow, { backgroundColor: theme.colors.primary }]} />
            </View>
          ) : (
            <View style={styles.calloutSpacer} />
          )}

          <View style={styles.discFrame}>
            {isActive && !reduceMotion ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.pulseHalo,
                  {
                    backgroundColor: theme.colors.primary,
                    transform: [{ scale: haloScale }],
                    opacity: haloOpacity,
                  },
                ]}
              />
            ) : null}

            <Pressable
              testID={`roadmap-stage-${step.id}`}
              onPress={() => onToggleExpand(step.id)}
              accessibilityRole="button"
              accessibilityLabel={`Этап ${step.order}: ${step.title}`}
              accessibilityState={{ expanded }}
              style={[styles.nodePressable, { opacity: isLocked ? 0.8 : 1 }]}
            >
              {({ pressed }) => (
                <View style={styles.discStack}>
                  <View style={[styles.discLip, { backgroundColor: lipColor }]} />
                  <View
                    style={[
                      styles.discTop,
                      {
                        backgroundColor: topColor,
                        borderColor: expanded
                          ? '#F59E0B'
                          : isActive
                            ? 'rgba(255, 255, 255, 0.44)'
                            : 'rgba(255, 255, 255, 0.22)',
                        borderWidth: expanded ? 2.5 : 2,
                        transform: [{ translateY: pressed ? 3 : 0 }],
                      },
                    ]}
                  >
                    {isDone ? (
                      <Check size={24} color={iconColor} strokeWidth={2.7} />
                    ) : isLocked ? (
                      <Lock size={22} color={iconColor} strokeWidth={2} />
                    ) : (
                      <StageIcon size={23} color={iconColor} strokeWidth={2.1} />
                    )}
                  </View>

                  {isDone ? (
                    <View
                      style={[
                        styles.starBadge,
                        { borderColor: isDark ? theme.colors.surface : '#FFFFFF' },
                      ]}
                      pointerEvents="none"
                    >
                      <Star size={10} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.8} />
                    </View>
                  ) : null}
                </View>
              )}
            </Pressable>
          </View>

          <View
            style={[
              styles.nodeCaptionPill,
              {
                backgroundColor: isDark ? 'rgba(19, 25, 38, 0.92)' : 'rgba(255, 255, 255, 0.95)',
                borderColor: isActive ? theme.colors.primary : theme.colors.border,
              },
            ]}
          >
            <Text
              variant="caption"
              color={isLocked ? 'textSecondary' : 'textPrimary'}
              align="center"
              numberOfLines={2}
              style={styles.nodeCaptionText}
            >
              {step.title}
            </Text>
          </View>
        </View>
      </View>

      {expanded ? (
        <View style={styles.popoverWrap} onLayout={handlePopoverLayout}>
          <View
            style={[
              styles.popoverPointer,
              {
                left: pointerLeft,
                backgroundColor: isDark ? theme.colors.surfaceElevated : theme.colors.surface,
                borderColor: accentColor,
              },
            ]}
          />
          <Card
            variant={isActive ? 'goal' : 'surface'}
            padding={16}
            style={{
              backgroundColor: isDark ? theme.colors.surfaceElevated : undefined,
              borderWidth: 1.5,
              borderColor: accentColor,
            }}
          >
            <View style={{ gap: theme.spacing[12] }}>
              <View style={styles.popoverHeaderRow}>
                <View style={styles.popoverTitleCol}>
                  <Text variant="caption" color="textSecondary" tabular>
                    {`Этап ${step.order} из ${totalSteps}`}
                  </Text>
                  <Text
                    variant="label"
                    color={isLocked ? 'textSecondary' : 'textPrimary'}
                    style={{ marginTop: theme.spacing[2] }}
                  >
                    {step.title}
                  </Text>
                </View>
                <Badge label={`+${step.xpReward} XP`} tone="brand" />
              </View>

              <Text variant="bodySmall" color="textSecondary">
                {step.description}
              </Text>

              <View style={[styles.badgeRow, { gap: theme.spacing[8] }]}>
                {isDone ? (
                  <Badge
                    label={
                      step.completedAt
                        ? `Завершён ${formatShortDate(step.completedAt)}`
                        : 'Завершён'
                    }
                    tone="success"
                  />
                ) : isLocked ? (
                  <Badge label="Откроется после предыдущего этапа" tone="neutral" />
                ) : (
                  <Badge label="Активный этап" tone="info" showDot />
                )}
              </View>

              <View style={[styles.popoverActions, { gap: theme.spacing[8] }]}>
                <Button
                  testID={`roadmap-toggle-${step.id}`}
                  label={
                    isDone
                      ? 'Выполнено — вернуть'
                      : isLocked
                        ? 'Закрыто'
                        : `Завершить этап · +${step.xpReward} XP`
                  }
                  variant={isDone ? 'secondary' : 'primary'}
                  size="sm"
                  disabled={isLocked}
                  loading={busy}
                  onPress={() => onToggleComplete(step)}
                />
                <Button
                  testID={`roadmap-open-${step.id}`}
                  label="Открыть модуль"
                  variant="secondary"
                  size="sm"
                  disabled={isLocked}
                  onPress={() => onOpen(step)}
                />
              </View>
            </View>
          </Card>
        </View>
      ) : null}
    </View>
  );
});

export function CareerRoadmapScreen(): React.ReactElement {
  const { theme, isDark } = useTheme();
  const nav = useStudentNavigation();
  const { showToast } = useSafeToast();
  const loader = useCallback(() => repositories.student.getRoadmap(), []);
  const roadmapResource = useAsyncResource<CareerRoadmap>(loader);
  const { setData } = roadmapResource;
  const [filter, setFilter] = useState<RoadmapFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [mapWidth, setMapWidth] = useState<number>(DEFAULT_MAP_WIDTH);
  const [expandedCardHeight, setExpandedCardHeight] = useState<number>(DEFAULT_POPOVER_HEIGHT);

  const roadmap = roadmapResource.data;

  const handleToggleComplete = useCallback(
    (step: RoadmapStep) => {
      const wasCompleted = step.status === 'COMPLETED';
      setBusyId(step.id);
      toggleRoadmapStepCompletion(step)
        .then((next) => {
          setData(next);
          showToast({
            message: wasCompleted
              ? 'Этап возвращён в работу'
              : `Этап выполнен: +${step.xpReward} XP`,
            tone: 'success',
          });
        })
        .catch(() => {
          showToast({ message: 'Не удалось сохранить этап. Попробуйте ещё раз', tone: 'error' });
        })
        .finally(() => setBusyId(null));
    },
    [setData, showToast],
  );

  const handleOpen = useCallback(
    (step: RoadmapStep) => openRoadmapTarget(nav, step.targetRoute),
    [nav],
  );

  const handleExpand = useCallback(
    (stepId: string) => setExpandedId((current) => (current === stepId ? null : stepId)),
    [],
  );

  const handleMapLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0) {
      setMapWidth(nextWidth);
    }
  }, []);

  const visibleSteps = useMemo(
    () => (roadmap ? filterRoadmapSteps(roadmap.steps, filter) : []),
    [roadmap, filter],
  );

  const completedCount = useMemo(
    () => (roadmap ? roadmap.steps.filter((s) => s.status === 'COMPLETED').length : 0),
    [roadmap],
  );

  const earnedXp = useMemo(
    () => (roadmap ? calculateEarnedRoadmapXp(roadmap.steps) : 0),
    [roadmap],
  );

  const level = Math.max(1, Math.floor(earnedXp / 200) + 1);
  const allCompleted = roadmap
    ? completedCount === roadmap.steps.length && roadmap.steps.length > 0
    : false;

  const { nodeOffsets, nodePositions, trophyPosition, totalSvgHeight } = useMemo(() => {
    const maxSafeOffset = Math.max(0, mapWidth / 2 - 92);
    const offsetScale = maxSafeOffset < 72 ? maxSafeOffset / 72 : 1;

    const offsets = visibleSteps.map((_, idx) => {
      const raw = S_CURVE_OFFSETS[idx % S_CURVE_OFFSETS.length] ?? 0;
      return Math.round(raw * offsetScale);
    });

    const positions: NodePosition[] = [];
    let currentY = MAP_TOP_PADDING;

    visibleSteps.forEach((step, idx) => {
      const x = mapWidth / 2 + (offsets[idx] ?? 0);
      // Center of the 58px disc inside the 156px row (callout 28px + half disc 29px)
      const y = currentY + CALLOUT_TOTAL_HEIGHT + NODE_DIAMETER / 2;
      positions.push({ x, y });
      currentY += NODE_ROW_BASE_HEIGHT;
      if (expandedId === step.id) {
        currentY += expandedCardHeight + 12;
      }
    });

    const trophyPos: NodePosition = {
      x: mapWidth / 2,
      y: currentY + TROPHY_TOP_PADDING + NODE_DIAMETER / 2,
    };

    return {
      nodeOffsets: offsets,
      nodePositions: positions,
      trophyPosition: trophyPos,
      totalSvgHeight: currentY + TROPHY_NODE_HEIGHT + MAP_BOTTOM_PADDING,
    };
  }, [expandedCardHeight, expandedId, mapWidth, visibleSteps]);

  const constellationMarks = useMemo(() => {
    const marks: Array<{ key: string; x: number; y: number; kind: 'dot' | 'plus'; r: number }> = [];
    const bandCount = Math.max(4, Math.ceil(totalSvgHeight / 170));
    const xRatios = [0.12, 0.88, 0.16, 0.84, 0.24, 0.78];

    for (let i = 0; i < bandCount; i += 1) {
      const baseY = 58 + i * 165;
      if (baseY > totalSvgHeight - 30) {
        break;
      }
      const leftRatio = xRatios[i % xRatios.length] ?? 0.14;
      const rightRatio = xRatios[(i + 1) % xRatios.length] ?? 0.86;
      marks.push({
        key: `mark-a-${i}`,
        x: Math.round(mapWidth * leftRatio),
        y: baseY,
        kind: i % 2 === 0 ? 'plus' : 'dot',
        r: i % 3 === 0 ? 2.4 : 1.8,
      });
      marks.push({
        key: `mark-b-${i}`,
        x: Math.round(mapWidth * rightRatio),
        y: baseY + 74,
        kind: i % 2 === 0 ? 'dot' : 'plus',
        r: 2,
      });
    }
    return marks;
  }, [mapWidth, totalSvgHeight]);

  const pathSegments = useMemo(() => {
    const segments: Array<{
      key: string;
      d: string;
      completed: boolean;
    }> = [];

    for (let i = 0; i < nodePositions.length - 1; i += 1) {
      const from = nodePositions[i];
      const to = nodePositions[i + 1];
      const fromStep = visibleSteps[i];
      if (!from || !to || !fromStep) {
        continue;
      }
      const midY = (from.y + to.y) / 2;
      segments.push({
        key: `seg-${fromStep.id}-${i}`,
        d: `M ${from.x} ${from.y} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y}`,
        completed: fromStep.status === 'COMPLETED',
      });
    }

    if (nodePositions.length > 0) {
      const lastPos = nodePositions[nodePositions.length - 1];
      const lastStep = visibleSteps[visibleSteps.length - 1];
      if (lastPos && lastStep) {
        const midY = (lastPos.y + trophyPosition.y) / 2;
        segments.push({
          key: 'seg-trophy',
          d: `M ${lastPos.x} ${lastPos.y} C ${lastPos.x} ${midY}, ${trophyPosition.x} ${midY}, ${trophyPosition.x} ${trophyPosition.y}`,
          completed: allCompleted,
        });
      }
    }

    return segments;
  }, [allCompleted, nodePositions, trophyPosition, visibleSteps]);

  return (
    <Screen edges={['top', 'left', 'right']} testID="career-roadmap-screen">
      <AppHeader
        title="Карьерный маршрут"
        subtitle="Интерактивная карта поступления в Колледж ГУАП"
        onBack={nav.canGoBack() ? nav.goBack : undefined}
      />
      {roadmapResource.status === 'loading' ? <ScreenSkeleton testID="roadmap-loading" /> : null}
      {roadmapResource.status === 'error' ? (
        <ScreenError
          testID="roadmap-error"
          message={roadmapResource.errorMessage}
          onRetry={roadmapResource.reload}
        />
      ) : null}
      {roadmapResource.status === 'ready' && roadmap ? (
        <AnimatedScreen style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing[20],
              paddingTop: theme.spacing[12],
              paddingBottom: 112,
              gap: theme.spacing[16],
            }}
          >
            {/* Top Gamification HUD */}
            <View style={[styles.hudRow, { gap: theme.spacing[8] }]} testID="roadmap-hud">
              <View
                style={[
                  styles.hudPill,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Flame size={16} color={isDark ? '#FB923C' : '#F97316'} strokeWidth={2.2} />
                <Text variant="label" color="textPrimary" tabular>
                  {`${completedCount} этап.`}
                </Text>
              </View>

              <View
                style={[
                  styles.hudPill,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Zap size={16} color={theme.colors.primary} strokeWidth={2.2} />
                <Text variant="label" color="textPrimary" tabular testID="roadmap-xp-value">
                  {`${earnedXp} XP`}
                </Text>
              </View>

              <View
                style={[
                  styles.hudPill,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Trophy size={16} color={isDark ? '#FBBF24' : '#D97706'} strokeWidth={2.2} />
                <Text variant="label" color="textPrimary" tabular testID="roadmap-level-value">
                  {`Уровень ${level}`}
                </Text>
              </View>
            </View>

            {/* Chapter Progress Banner with Web Aerospace Launchpad Art */}
            <Card variant="goal" padding={0} style={{ overflow: 'hidden' }}>
              <Image
                source={HERO_IMAGES.launchpad}
                style={{ width: '100%', height: 112 }}
                resizeMode="cover"
              />
              <View style={{ padding: 16 }}>
                <Text variant="caption" color="brandBlue">
                  Глава 1 · Поступление в Колледж ГУАП
                </Text>
                <Text variant="title" style={{ marginTop: theme.spacing[4] }}>
                  {roadmap.currentGoalTitle}
                </Text>
                <ProgressBar
                  testID="roadmap-progress"
                  label={`Выполнено ${completedCount} из ${roadmap.steps.length}`}
                  value={roadmap.completionPercent}
                  showValue
                  style={{ marginTop: theme.spacing[12] }}
                />
              </View>
            </Card>

            <FilterChips
              testID="roadmap-filter"
              options={FILTER_OPTIONS}
              selected={[filter]}
              onToggle={(value) => setFilter(value)}
            />

            {visibleSteps.length === 0 ? (
              <EmptyState
                testID="roadmap-empty"
                title="Здесь пока пусто"
                description="Измените фильтр, чтобы увидеть остальные этапы маршрута"
                actionLabel="Показать все этапы"
                onAction={() => setFilter('all')}
              />
            ) : (
              <View
                style={[
                  styles.mapCanvas,
                  {
                    borderColor: theme.colors.border,
                    backgroundColor: isDark ? '#0D1526' : '#EEF4FF',
                  },
                ]}
                onLayout={handleMapLayout}
                testID="roadmap-winding-map"
              >
                {/* Decorative Aerospace Background & S-Curve Path Layer (behind nodes) */}
                <Svg
                  width={mapWidth}
                  height={totalSvgHeight}
                  style={styles.svgLayer}
                  pointerEvents="none"
                >
                  <Defs>
                    <LinearGradient id="roadmapCanvasBg" x1="0%" y1="0%" x2="100%" y2="100%">
                      <Stop offset="0%" stopColor={isDark ? '#0D1526' : '#EEF4FF'} />
                      <Stop offset="52%" stopColor={isDark ? '#111A2E' : '#F5F7FB'} />
                      <Stop offset="100%" stopColor={isDark ? '#0B1220' : '#EDF7F4'} />
                    </LinearGradient>
                  </Defs>

                  <Rect
                    x={0}
                    y={0}
                    width={mapWidth}
                    height={totalSvgHeight}
                    fill="url(#roadmapCanvasBg)"
                  />

                  {/* Delicate aerospace orbital arcs and contour rings */}
                  <G>
                    <Circle
                      cx={mapWidth * 0.96}
                      cy={132}
                      r={126}
                      stroke={isDark ? '#5AA6F8' : '#005AAA'}
                      strokeOpacity={isDark ? 0.11 : 0.09}
                      strokeWidth={1.2}
                      fill="none"
                    />
                    <Circle
                      cx={mapWidth * 0.96}
                      cy={132}
                      r={174}
                      stroke={isDark ? '#5AA6F8' : '#005AAA'}
                      strokeOpacity={isDark ? 0.08 : 0.07}
                      strokeWidth={1}
                      strokeDasharray="6 8"
                      fill="none"
                    />
                    <Ellipse
                      cx={mapWidth * 0.06}
                      cy={Math.min(totalSvgHeight * 0.48, 440)}
                      rx={142}
                      ry={192}
                      stroke={isDark ? '#4CC38A' : '#0D8A55'}
                      strokeOpacity={isDark ? 0.1 : 0.08}
                      strokeWidth={1.1}
                      fill="none"
                    />
                    <Circle
                      cx={mapWidth * 0.92}
                      cy={Math.max(totalSvgHeight - 210, 560)}
                      r={154}
                      stroke={isDark ? '#5AA6F8' : '#005AAA'}
                      strokeOpacity={isDark ? 0.1 : 0.08}
                      strokeWidth={1.1}
                      strokeDasharray="4 9"
                      fill="none"
                    />
                    <Path
                      d={`M -24 ${Math.round(totalSvgHeight * 0.28)} Q ${Math.round(mapWidth * 0.52)} ${Math.round(totalSvgHeight * 0.22)}, ${mapWidth + 24} ${Math.round(totalSvgHeight * 0.36)}`}
                      stroke={isDark ? '#5AA6F8' : '#005AAA'}
                      strokeOpacity={isDark ? 0.11 : 0.09}
                      strokeWidth={1}
                      strokeDasharray="5 10"
                      fill="none"
                    />
                    <Path
                      d={`M -24 ${Math.round(totalSvgHeight * 0.72)} Q ${Math.round(mapWidth * 0.48)} ${Math.round(totalSvgHeight * 0.66)}, ${mapWidth + 24} ${Math.round(totalSvgHeight * 0.8)}`}
                      stroke={isDark ? '#4CC38A' : '#0D8A55'}
                      strokeOpacity={isDark ? 0.1 : 0.08}
                      strokeWidth={1}
                      strokeDasharray="4 8"
                      fill="none"
                    />

                    {/* Subtle constellation dots and precision crosshair marks */}
                    {constellationMarks.map((mark) =>
                      mark.kind === 'dot' ? (
                        <Circle
                          key={mark.key}
                          cx={mark.x}
                          cy={mark.y}
                          r={mark.r}
                          fill={isDark ? '#5AA6F8' : '#005AAA'}
                          fillOpacity={isDark ? 0.14 : 0.12}
                        />
                      ) : (
                        <G key={mark.key}>
                          <Line
                            x1={mark.x - 4}
                            y1={mark.y}
                            x2={mark.x + 4}
                            y2={mark.y}
                            stroke={isDark ? '#5AA6F8' : '#005AAA'}
                            strokeOpacity={isDark ? 0.14 : 0.12}
                            strokeWidth={1.2}
                            strokeLinecap="round"
                          />
                          <Line
                            x1={mark.x}
                            y1={mark.y - 4}
                            x2={mark.x}
                            y2={mark.y + 4}
                            stroke={isDark ? '#5AA6F8' : '#005AAA'}
                            strokeOpacity={isDark ? 0.14 : 0.12}
                            strokeWidth={1.2}
                            strokeLinecap="round"
                          />
                        </G>
                      ),
                    )}
                  </G>

                  {/* Winding S-Curve Bezier Path */}
                  {pathSegments.map((segment) =>
                    segment.completed ? (
                      <React.Fragment key={segment.key}>
                        <Path
                          d={segment.d}
                          stroke="#16A34A"
                          strokeOpacity={0.2}
                          strokeWidth={12}
                          strokeLinecap="round"
                          fill="none"
                        />
                        <Path
                          d={segment.d}
                          stroke="#16A34A"
                          strokeWidth={6}
                          strokeLinecap="round"
                          fill="none"
                        />
                      </React.Fragment>
                    ) : (
                      <Path
                        key={segment.key}
                        d={segment.d}
                        stroke={isDark ? '#334155' : '#CBD5E1'}
                        strokeWidth={5}
                        strokeDasharray="9 9"
                        strokeLinecap="round"
                        fill="none"
                      />
                    ),
                  )}
                </Svg>

                {/* Interactive 3D Winding Nodes & Trophy Layer (above SVG path) */}
                <View style={styles.nodesLayer}>
                  {visibleSteps.map((step, index) => (
                    <MapNodeItem
                      key={step.id}
                      step={step}
                      totalSteps={roadmap.steps.length}
                      hasAnyCompleted={completedCount > 0}
                      offsetX={nodeOffsets[index] ?? 0}
                      mapWidth={mapWidth}
                      expanded={expandedId === step.id}
                      busy={busyId === step.id}
                      onToggleExpand={handleExpand}
                      onToggleComplete={handleToggleComplete}
                      onOpen={handleOpen}
                      onPopoverLayout={setExpandedCardHeight}
                    />
                  ))}

                  {/* Bottom Trophy Milestone Pedestal */}
                  <View style={styles.trophyPedestalWrap} testID="roadmap-trophy-milestone">
                    <View style={styles.discStack}>
                      <View
                        style={[
                          styles.discLip,
                          {
                            backgroundColor: allCompleted
                              ? '#B45309'
                              : isDark
                                ? '#182032'
                                : '#94A3B8',
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.discTop,
                          {
                            backgroundColor: allCompleted
                              ? '#F59E0B'
                              : isDark
                                ? '#273248'
                                : '#E2E8F0',
                            borderColor: allCompleted ? '#FEF3C7' : 'rgba(255, 255, 255, 0.25)',
                            borderWidth: 2,
                          },
                        ]}
                      >
                        <Trophy
                          size={24}
                          color={allCompleted ? '#FFFFFF' : isDark ? '#94A3B8' : '#64748B'}
                          strokeWidth={2.1}
                        />
                      </View>
                    </View>

                    <View
                      style={[
                        styles.trophyMeta,
                        {
                          backgroundColor: isDark
                            ? 'rgba(19, 25, 38, 0.92)'
                            : 'rgba(255, 255, 255, 0.95)',
                          borderColor: theme.colors.border,
                          overflow: 'hidden',
                          padding: 0,
                          width: '100%',
                          maxWidth: 320,
                        },
                      ]}
                    >
                      <Image
                        source={HERO_IMAGES.collegeStation}
                        style={{ width: '100%', height: 96 }}
                        resizeMode="cover"
                      />
                      <View style={{ padding: 12, alignItems: 'center', gap: 6 }}>
                        <Badge
                          label={allCompleted ? 'Глава пройдена · +500 XP' : 'Финиш · Колледж ГУАП'}
                          tone={allCompleted ? 'success' : 'brand'}
                        />
                        <Text
                          variant="caption"
                          color="textPrimary"
                          align="center"
                          style={styles.nodeCaptionText}
                        >
                          Финал главы · Поступление в Колледж ГУАП
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>
        </AnimatedScreen>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  hudRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hudPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  mapCanvas: {
    width: '100%',
    position: 'relative',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    paddingTop: MAP_TOP_PADDING,
    paddingBottom: MAP_BOTTOM_PADDING,
  },
  svgLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 0,
  },
  nodesLayer: {
    position: 'relative',
    zIndex: 2,
  },
  nodeSlotOuter: {
    width: '100%',
  },
  nodeRowAnchor: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  nodeCluster: {
    alignItems: 'center',
    width: 170,
  },
  calloutWrap: {
    height: 26,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 2,
  },
  calloutSpacer: {
    height: 26,
    marginBottom: 2,
  },
  calloutBubble: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  calloutText: {
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  calloutArrow: {
    width: 8,
    height: 8,
    transform: [{ rotate: '45deg' }],
    marginTop: -4,
  },
  discFrame: {
    width: NODE_DIAMETER,
    height: NODE_DIAMETER + NODE_DEPTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseHalo: {
    position: 'absolute',
    width: NODE_DIAMETER + 12,
    height: NODE_DIAMETER + 12,
    borderRadius: (NODE_DIAMETER + 12) / 2,
    top: -6,
  },
  nodePressable: {
    width: NODE_DIAMETER,
    height: NODE_DIAMETER + NODE_DEPTH,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  discStack: {
    width: NODE_DIAMETER,
    height: NODE_DIAMETER + NODE_DEPTH,
    position: 'relative',
  },
  discLip: {
    position: 'absolute',
    top: NODE_DEPTH,
    left: 0,
    width: NODE_DIAMETER,
    height: NODE_DIAMETER,
    borderRadius: NODE_DIAMETER / 2,
  },
  discTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: NODE_DIAMETER,
    height: NODE_DIAMETER,
    borderRadius: NODE_DIAMETER / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#F59E0B',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeCaptionPill: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    maxWidth: 164,
    borderWidth: 1,
    zIndex: 5,
  },
  nodeCaptionText: {
    fontWeight: '600',
  },
  popoverWrap: {
    width: '100%',
    paddingHorizontal: 14,
    marginTop: 4,
    marginBottom: 8,
    position: 'relative',
    zIndex: 6,
  },
  popoverPointer: {
    position: 'absolute',
    top: -6,
    width: 14,
    height: 14,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    transform: [{ rotate: '45deg' }],
    zIndex: 7,
  },
  popoverHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  popoverTitleCol: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  popoverActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  trophyPedestalWrap: {
    alignItems: 'center',
    paddingTop: TROPHY_TOP_PADDING,
    gap: 10,
  },
  trophyMeta: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    maxWidth: 256,
  },
});
