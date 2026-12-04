import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import type { CareerRoadmap, RoadmapStep } from '@career-nav/shared-types';
import { calculateEarnedRoadmapXp, calculateRoadmapProgress } from '@career-nav/domain';
import {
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

interface StageRowProps {
  step: RoadmapStep;
  expanded: boolean;
  busy: boolean;
  isFirst: boolean;
  isLast: boolean;
  onToggleExpand: (stepId: string) => void;
  onToggleComplete: (step: RoadmapStep) => void;
  onOpen: (step: RoadmapStep) => void;
}

const StageRow = React.memo(function StageRow({
  step,
  expanded,
  busy,
  isFirst,
  isLast,
  onToggleExpand,
  onToggleComplete,
  onOpen,
}: StageRowProps): React.ReactElement {
  const { theme } = useTheme();
  const isDone = step.status === 'COMPLETED';
  const isLocked = step.status === 'LOCKED';
  const isActive = step.status === 'ACTIVE';

  const nodeDot = isDone ? (
    <View
      style={[
        styles.nodeDot,
        {
          backgroundColor: theme.colors.progressComplete,
          borderColor: theme.colors.progressComplete,
        },
      ]}
    >
      <Check size={10} color={theme.colors.textInverse} strokeWidth={2} />
    </View>
  ) : isActive ? (
    <View
      style={[
        styles.nodeDot,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.primary,
          borderWidth: 2,
        },
      ]}
    >
      <View
        style={[
          styles.activeNodeCore,
          {
            backgroundColor: theme.colors.primary,
          },
        ]}
      />
    </View>
  ) : (
    <View
      style={[
        styles.nodeDot,
        {
          backgroundColor: theme.colors.surfaceSubtle,
          borderColor: theme.colors.borderStrong,
        },
      ]}
    />
  );

  return (
    <View style={styles.stageWrap}>
      <View style={styles.axisColumn}>
        <View
          style={[
            styles.topSegment,
            {
              backgroundColor: isFirst
                ? 'transparent'
                : isDone || isActive
                  ? theme.colors.primary
                  : theme.colors.border,
            },
          ]}
        />
        {nodeDot}
        <View
          style={[
            styles.bottomSegment,
            {
              backgroundColor: isLast
                ? 'transparent'
                : isDone
                  ? theme.colors.progressComplete
                  : isActive
                    ? theme.colors.primary
                    : theme.colors.border,
            },
          ]}
        />
      </View>

      <View style={[styles.stageBody, { paddingBottom: isLast ? 0 : theme.spacing[12] }]}>
        <Card variant={isActive ? 'goal' : 'surface'} padding={16} disabled={false}>
          <View style={[styles.headerRow, { gap: theme.spacing[12] }]}>
            <Pressable
              testID={`roadmap-stage-${step.id}`}
              onPress={() => onToggleExpand(step.id)}
              accessibilityRole="button"
              accessibilityLabel={`Этап ${step.order}: ${step.title}`}
              accessibilityState={{ expanded }}
              style={[styles.stageHeader, { minHeight: theme.touchTargets.minSize }]}
            >
              <View style={styles.stageTitleBlock}>
                <Text variant="caption" color="textSecondary" tabular>
                  {`Этап ${step.order} из 6`}
                </Text>
                <Text
                  variant="label"
                  color={isLocked ? 'textSecondary' : 'textPrimary'}
                  style={{ marginTop: theme.spacing[2] }}
                >
                  {step.title}
                </Text>
              </View>
              {expanded ? (
                <ChevronUp size={18} color={theme.colors.textSecondary} strokeWidth={1.5} />
              ) : (
                <ChevronDown size={18} color={theme.colors.textSecondary} strokeWidth={1.5} />
              )}
            </Pressable>

            <Button
              testID={`roadmap-toggle-${step.id}`}
              label={isDone ? 'Выполнено' : isLocked ? 'Закрыто' : 'Завершить'}
              variant={isDone ? 'secondary' : 'primary'}
              size="sm"
              disabled={isLocked}
              loading={busy}
              onPress={() => onToggleComplete(step)}
            />
          </View>

          {expanded ? (
            <View
              style={{
                gap: theme.spacing[12],
                marginTop: theme.spacing[12],
                paddingTop: theme.spacing[12],
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: theme.colors.border,
              }}
            >
              <Text variant="bodySmall" color="textSecondary">
                {step.description}
              </Text>
              <View style={[styles.badgeRow, { gap: theme.spacing[8] }]}>
                <Badge label={`${step.xpReward} XP`} tone="brand" />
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
                  <Badge label="В работе" tone="info" showDot />
                )}
              </View>
              <View style={[styles.actionRow, { gap: theme.spacing[8] }]}>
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
          ) : null}
        </Card>
      </View>
    </View>
  );
});

export function CareerRoadmapScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useStudentNavigation();
  const { showToast } = useSafeToast();
  const loader = useCallback(() => repositories.student.getRoadmap(), []);
  const roadmapResource = useAsyncResource<CareerRoadmap>(loader);
  const { setData } = roadmapResource;
  const [filter, setFilter] = useState<RoadmapFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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

  const visibleSteps = useMemo(
    () => (roadmap ? filterRoadmapSteps(roadmap.steps, filter) : []),
    [roadmap, filter],
  );

  const header = roadmap ? (
    <View style={{ gap: theme.spacing[16], paddingBottom: theme.spacing[24] }}>
      <Card variant="goal" padding={16}>
        <Text variant="caption" color="textSecondary">
          Целевая траектория
        </Text>
        <Text variant="title" style={{ marginTop: theme.spacing[4] }}>
          {roadmap.currentGoalTitle}
        </Text>
        <ProgressBar
          testID="roadmap-progress"
          label={`Выполнено ${roadmap.steps.filter((s) => s.status === 'COMPLETED').length} из ${roadmap.steps.length}`}
          value={roadmap.completionPercent}
          showValue
          style={{ marginTop: theme.spacing[16] }}
        />
        <Text
          variant="caption"
          color="textSecondary"
          tabular
          style={{ marginTop: theme.spacing[8] }}
        >
          {`Получено ${calculateEarnedRoadmapXp(roadmap.steps)} XP`}
        </Text>
      </Card>
      <FilterChips
        testID="roadmap-filter"
        options={FILTER_OPTIONS}
        selected={[filter]}
        onToggle={(value) => setFilter(value)}
      />
    </View>
  ) : null;

  return (
    <Screen edges={['top', 'left', 'right']} testID="career-roadmap-screen">
      <AppHeader title="Карьерный маршрут" subtitle="6 этапов до цели" />
      {roadmapResource.status === 'loading' ? <ScreenSkeleton testID="roadmap-loading" /> : null}
      {roadmapResource.status === 'error' ? (
        <ScreenError
          testID="roadmap-error"
          message={roadmapResource.errorMessage}
          onRetry={roadmapResource.reload}
        />
      ) : null}
      {roadmapResource.status === 'ready' && roadmap ? (
        <FlatList
          data={visibleSteps}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={header ?? undefined}
          contentContainerStyle={{
            padding: theme.spacing[20],
            paddingBottom: theme.spacing[40],
          }}
          ListEmptyComponent={
            <EmptyState
              testID="roadmap-empty"
              title="Здесь пока пусто"
              description="Измените фильтр, чтобы увидеть остальные этапы маршрута"
              actionLabel="Показать все этапы"
              onAction={() => setFilter('all')}
            />
          }
          renderItem={({ item, index }) => (
            <StageRow
              step={item}
              expanded={expandedId === item.id}
              busy={busyId === item.id}
              isFirst={index === 0}
              isLast={index === visibleSteps.length - 1}
              onToggleExpand={handleExpand}
              onToggleComplete={handleToggleComplete}
              onOpen={handleOpen}
            />
          )}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stageWrap: {
    flexDirection: 'row',
    gap: 12,
  },
  axisColumn: {
    width: 24,
    alignItems: 'center',
  },
  topSegment: {
    width: 2,
    height: 24,
  },
  nodeDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeNodeCore: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  bottomSegment: {
    flex: 1,
    width: 2,
  },
  stageBody: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stageHeader: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stageTitleBlock: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
