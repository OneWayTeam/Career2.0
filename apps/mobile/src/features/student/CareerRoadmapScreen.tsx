import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  Award,
  BookOpen,
  Briefcase,
  Calculator,
  Check,
  Compass,
  Cpu,
  Flame,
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
  ProgressBar,
  Screen,
  Text,
} from '@/components/ui';
import { repositories } from '@/services/api';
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

const S_CURVE_OFFSETS = [0, -68, -90, -24, 68, 86, 20] as const;
const NODE_DIAMETER = 76;
const NODE_DEPTH = 6;
const NODE_ROW_BASE_HEIGHT = 138;
const TROPHY_NODE_HEIGHT = 148;
const DEFAULT_MAP_WIDTH = 340;
const DEFAULT_POPOVER_HEIGHT = 212;
const DEFAULT_STREAK_DAYS = 5;

const STAGE_ICONS: readonly LucideIcon[] = [Compass, Cpu, Calculator, BookOpen, Award, Briefcase];

function getStageIcon(step: RoadmapStep): LucideIcon {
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
    case 'Vacancies':
      return Briefcase;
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

  const topColor = isDone ? '#16A34A' : isActive ? '#005AAA' : isDark ? '#334155' : '#CBD5E1';
  const lipColor = isDone ? '#15803D' : isActive ? '#003D7A' : isDark ? '#1E293B' : '#94A3B8';
  const iconColor = isLocked ? (isDark ? '#94A3B8' : '#64748B') : '#FFFFFF';
  const calloutLabel = hasAnyCompleted ? 'ПРОДОЛЖИТЬ' : 'НАЧАТЬ';

  const nodeCenterX = mapWidth / 2 + offsetX;
  const pointerLeft = Math.max(24, Math.min(mapWidth - 40, nodeCenterX - 8));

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
                    backgroundColor: theme.colors.surface,
                    borderColor: '#005AAA',
                  },
                ]}
              >
                <Text variant="micro" style={styles.calloutText}>
                  {calloutLabel}
                </Text>
              </View>
              <View style={styles.calloutArrow} />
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
              style={[styles.nodePressable, { opacity: isLocked ? 0.78 : 1 }]}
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
                            ? 'rgba(255, 255, 255, 0.42)'
                            : 'rgba(255, 255, 255, 0.22)',
                        borderWidth: expanded ? 3 : 2,
                        transform: [{ translateY: pressed ? 4 : 0 }],
                      },
                    ]}
                  >
                    {isDone ? (
                      <Check size={30} color={iconColor} strokeWidth={2.8} />
                    ) : isLocked ? (
                      <Lock size={24} color={iconColor} strokeWidth={2} />
                    ) : (
                      <StageIcon size={28} color={iconColor} strokeWidth={2.1} />
                    )}
                  </View>

                  {isDone ? (
                    <View style={styles.starBadge} pointerEvents="none">
                      <Star size={12} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.8} />
                    </View>
                  ) : null}
                </View>
              )}
            </Pressable>
          </View>

          <Text
            variant="micro"
            color={isLocked ? 'textSecondary' : 'textPrimary'}
            align="center"
            numberOfLines={2}
            style={styles.nodeCaption}
          >
            {step.title}
          </Text>
        </View>
      </View>

      {expanded ? (
        <View style={styles.popoverWrap} onLayout={handlePopoverLayout}>
          <View
            style={[
              styles.popoverPointer,
              {
                left: pointerLeft,
                backgroundColor: theme.colors.surface,
                borderColor: isActive ? '#005AAA' : isDone ? '#16A34A' : theme.colors.borderStrong,
              },
            ]}
          />
          <Card
            variant={isActive ? 'goal' : 'surface'}
            padding={16}
            style={{
              borderWidth: 1.5,
              borderColor: isActive ? '#005AAA' : isDone ? '#16A34A' : theme.colors.borderStrong,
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
    const maxSafeOffset = Math.max(0, (mapWidth - 156) / 2);
    const offsetScale = maxSafeOffset < 90 ? maxSafeOffset / 90 : 1;

    const offsets = visibleSteps.map((_, idx) => {
      const raw = S_CURVE_OFFSETS[idx % S_CURVE_OFFSETS.length] ?? 0;
      return Math.round(raw * offsetScale);
    });

    const positions: NodePosition[] = [];
    let currentY = 0;

    visibleSteps.forEach((step, idx) => {
      const x = mapWidth / 2 + (offsets[idx] ?? 0);
      // Center of the 76px disc inside the 138px row (callout spacer 26px + half disc 38px)
      const y = currentY + 26 + NODE_DIAMETER / 2;
      positions.push({ x, y });
      currentY += NODE_ROW_BASE_HEIGHT;
      if (expandedId === step.id) {
        currentY += expandedCardHeight + 12;
      }
    });

    const trophyPos: NodePosition = {
      x: mapWidth / 2,
      y: currentY + 20 + NODE_DIAMETER / 2,
    };

    return {
      nodeOffsets: offsets,
      nodePositions: positions,
      trophyPosition: trophyPos,
      totalSvgHeight: currentY + TROPHY_NODE_HEIGHT,
    };
  }, [expandedCardHeight, expandedId, mapWidth, visibleSteps]);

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
                <Flame size={16} color="#F97316" strokeWidth={2.2} />
                <Text variant="label" color="textPrimary" tabular>
                  {`${DEFAULT_STREAK_DAYS} дн.`}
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
                <Zap size={16} color="#005AAA" strokeWidth={2.2} />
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
                <Trophy size={16} color="#D97706" strokeWidth={2.2} />
                <Text variant="label" color="textPrimary" tabular testID="roadmap-level-value">
                  {`Уровень ${level}`}
                </Text>
              </View>
            </View>

            {/* Chapter Progress Banner */}
            <Card variant="goal" padding={16}>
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
                style={styles.mapCanvas}
                onLayout={handleMapLayout}
                testID="roadmap-winding-map"
              >
                {/* Winding S-Curve Bezier Path Layer */}
                <Svg
                  width={mapWidth}
                  height={totalSvgHeight}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                >
                  {pathSegments.map((segment) =>
                    segment.completed ? (
                      <React.Fragment key={segment.key}>
                        <Path
                          d={segment.d}
                          stroke="#16A34A"
                          strokeOpacity={0.18}
                          strokeWidth={14}
                          strokeLinecap="round"
                          fill="none"
                        />
                        <Path
                          d={segment.d}
                          stroke="#16A34A"
                          strokeWidth={8}
                          strokeLinecap="round"
                          fill="none"
                        />
                      </React.Fragment>
                    ) : (
                      <Path
                        key={segment.key}
                        d={segment.d}
                        stroke={isDark ? '#334155' : '#CBD5E1'}
                        strokeWidth={6}
                        strokeDasharray="10 10"
                        strokeLinecap="round"
                        fill="none"
                      />
                    ),
                  )}
                </Svg>

                {/* Interactive 3D Winding Nodes */}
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
                              ? '#1E293B'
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
                              ? '#334155'
                              : '#E2E8F0',
                          borderColor: allCompleted ? '#FEF3C7' : 'rgba(255, 255, 255, 0.25)',
                          borderWidth: 2.5,
                        },
                      ]}
                    >
                      <Trophy
                        size={30}
                        color={allCompleted ? '#FFFFFF' : isDark ? '#94A3B8' : '#64748B'}
                        strokeWidth={2.1}
                      />
                    </View>
                  </View>

                  <View style={styles.trophyMeta}>
                    <Badge
                      label={allCompleted ? 'Глава пройдена · +500 XP' : 'Бонус главы · +500 XP'}
                      tone={allCompleted ? 'success' : 'brand'}
                    />
                    <Text variant="label" color="textPrimary" align="center">
                      Финал главы · Поступление в Колледж ГУАП
                    </Text>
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
    paddingBottom: 8,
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
    width: 148,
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
    color: '#005AAA',
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  calloutArrow: {
    width: 8,
    height: 8,
    backgroundColor: '#005AAA',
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
    backgroundColor: '#005AAA',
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
    top: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F59E0B',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeCaption: {
    marginTop: 6,
    maxWidth: 144,
  },
  popoverWrap: {
    width: '100%',
    marginTop: 4,
    marginBottom: 8,
    position: 'relative',
  },
  popoverPointer: {
    position: 'absolute',
    top: -6,
    width: 14,
    height: 14,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    transform: [{ rotate: '45deg' }],
    zIndex: 2,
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
    paddingTop: 20,
    gap: 10,
  },
  trophyMeta: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
});
