import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { CheckCircle2, Clock, FileText, Lock } from 'lucide-react-native';
import { calculateEarnedRoadmapXp } from '@career-nav/domain';
import type {
  CareerRoadmap,
  ChildLink,
  ProfessionalTrial,
  RoadmapStep,
  SkillProfile,
  StudentProfile,
} from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  BarChart,
  Button,
  Card,
  EmptyState,
  FilterChips,
  ProgressBar,
  ProgressRing,
  Screen,
  SegmentedTabs,
  StatTile,
  Text,
  type BadgeTone,
  type BarChartDatum,
  type FilterChipOption,
  type SegmentedTabOption,
} from '@/components/ui';
import { pluralizeRu } from '@/localization';
import { repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import {
  ChildSwitcherBar,
  OfflineBanner,
  ScreenError,
  ScreenSkeleton,
  formatShortDate,
  useAsyncResource,
  useParentNavigation,
  useSelectedChild,
} from './support';

export type ParentProgressTabKey = 'roadmap' | 'diagnostics' | 'trials';
type TrialFilterKey = 'all' | 'enrolled';

const PROGRESS_TABS: readonly SegmentedTabOption<ParentProgressTabKey>[] = [
  { value: 'roadmap', label: 'Маршрут' },
  { value: 'diagnostics', label: 'Диагностика' },
  { value: 'trials', label: 'Профпробы' },
];

const TRIAL_FILTERS: readonly FilterChipOption<TrialFilterKey>[] = [
  { value: 'all', label: 'Все профпробы' },
  { value: 'enrolled', label: 'Начатые и завершённые' },
];

interface ProgressBundle {
  children: ChildLink[];
  profile: StudentProfile | null;
  skillProfile: SkillProfile | null;
  roadmap: CareerRoadmap | null;
  trials: ProfessionalTrial[];
}

export interface ParentProgressScreenProps {
  initialTab?: ParentProgressTabKey;
}

function resolveRouteTab(fallback: ParentProgressTabKey): ParentProgressTabKey {
  try {
    const route = useRoute();
    if (route?.name === 'Diagnostics') {
      return 'diagnostics';
    }
    if (route?.name === 'Trials') {
      return 'trials';
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function resolveStepBadge(status: RoadmapStep['status']): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'COMPLETED':
      return { label: 'Выполнено', tone: 'success' };
    case 'ACTIVE':
      return { label: 'В работе', tone: 'brand' };
    case 'LOCKED':
      return { label: 'Следующий этап', tone: 'neutral' };
  }
}

function resolveTrialBadge(status: ProfessionalTrial['studentStatus']): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'COMPLETED':
      return { label: 'Завершена', tone: 'success' };
    case 'IN_PROGRESS':
      return { label: 'В процессе', tone: 'brand' };
    case 'NOT_STARTED':
      return { label: 'Доступна', tone: 'neutral' };
    case 'LOCKED':
      return { label: 'Закрыта', tone: 'warning' };
  }
}

export function ParentProgressScreen({
  initialTab = 'roadmap',
}: ParentProgressScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const nav = useParentNavigation();
  const routeInitialTab = resolveRouteTab(initialTab);
  const [activeTab, setActiveTab] = useState<ParentProgressTabKey>(routeInitialTab);
  const [trialFilter, setTrialFilter] = useState<TrialFilterKey>('all');
  const selectedChildId = useAppStore((state) => state.selectedChildId);

  useEffect(() => {
    setActiveTab(routeInitialTab);
  }, [routeInitialTab]);

  const loadProgress = useCallback(async (): Promise<ProgressBundle> => {
    const children = await repositories.parent.listChildren();
    if (children.length === 0) {
      return {
        children,
        profile: null,
        skillProfile: null,
        roadmap: null,
        trials: [],
      };
    }

    const currentChildId = useAppStore.getState().selectedChildId;
    const targetChild = children.find((c) => c.studentId === currentChildId) ?? children[0];

    if (!targetChild) {
      return {
        children,
        profile: null,
        skillProfile: null,
        roadmap: null,
        trials: [],
      };
    }

    const [report, trialsPage] = await Promise.all([
      repositories.parent.getChildReport(targetChild.studentId),
      repositories.parent.listChildTrials(targetChild.studentId, { page: 1, pageSize: 30 }),
    ]);

    return {
      children,
      profile: report.profile,
      skillProfile: report.skillProfile,
      roadmap: report.roadmap,
      trials: trialsPage.items,
    };
  }, []);

  const resource = useAsyncResource<ProgressBundle>(loadProgress, selectedChildId ?? 'initial');
  const childrenList = resource.data?.children ?? [];
  const { activeChild, selectChild } = useSelectedChild(childrenList);

  const roadmap = resource.data?.roadmap ?? null;
  const skillProfile = resource.data?.skillProfile ?? null;
  const trials = resource.data?.trials ?? [];

  const chartData = useMemo<readonly BarChartDatum[]>(() => {
    if (!skillProfile) {
      return [];
    }
    return skillProfile.hardSkills.map((skill, index) => ({
      label: skill.name,
      value: skill.score,
      tone: index === 0 ? 'primary' : index < 3 ? 'secondary' : 'tertiary',
    }));
  }, [skillProfile]);

  const filteredTrials = useMemo(() => {
    if (trialFilter === 'enrolled') {
      return trials.filter(
        (trial) => trial.studentStatus === 'IN_PROGRESS' || trial.studentStatus === 'COMPLETED',
      );
    }
    return trials;
  }, [trialFilter, trials]);

  const completedStepsCount = useMemo(
    () => roadmap?.steps.filter((step) => step.status === 'COMPLETED').length ?? 0,
    [roadmap],
  );

  const earnedXp = useMemo(
    () => (roadmap ? calculateEarnedRoadmapXp(roadmap.steps) : 0),
    [roadmap],
  );

  const completedTrialsCount = useMemo(
    () => trials.filter((t) => t.studentStatus === 'COMPLETED').length,
    [trials],
  );

  const inProgressTrialsCount = useMemo(
    () => trials.filter((t) => t.studentStatus === 'IN_PROGRESS').length,
    [trials],
  );

  return (
    <Screen edges={['top', 'left', 'right']} testID="parent-progress-screen">
      <AppHeader
        title="Прогресс ребёнка"
        subtitle={activeChild?.studentName}
        onBack={nav.canGoBack() ? nav.goBack : undefined}
        rightAction={
          activeChild ? (
            <Button
              testID="parent-progress-open-reports"
              label="Отчёт"
              variant="ghost"
              size="sm"
              leftIcon={<FileText size={16} color={theme.colors.textLink} strokeWidth={1.5} />}
              onPress={() =>
                nav.navigate('ParentProgressTab', {
                  screen: 'Reports',
                  params: { childId: activeChild.studentId },
                })
              }
            />
          ) : undefined
        }
      />
      <OfflineBanner />

      {resource.status === 'loading' ? <ScreenSkeleton testID="parent-progress-loading" /> : null}

      {resource.status === 'error' ? (
        <ScreenError
          testID="parent-progress-error"
          message={resource.errorMessage}
          onRetry={resource.reload}
        />
      ) : null}

      {resource.status === 'ready' && childrenList.length === 0 ? (
        <View style={{ padding: theme.spacing[20] }}>
          <EmptyState
            testID="parent-progress-no-children"
            title="Нет привязанных профилей"
            description="Привяжите профиль ученика на главном экране или в разделе согласий родителей, чтобы отслеживать результаты"
            actionLabel="К обзору"
            onAction={() => nav.navigate('ParentHomeTab', { screen: 'Dashboard' })}
          />
        </View>
      ) : null}

      {resource.status === 'ready' && activeChild ? (
        <AnimatedScreen style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: theme.spacing[20],
              paddingBottom: 112,
              gap: theme.spacing[24],
            }}
          >
            {childrenList.length > 1 ? (
              <ChildSwitcherBar
                childrenList={childrenList}
                selectedStudentId={activeChild.studentId}
                onSelectChild={selectChild}
                testID="progress-child-switcher"
              />
            ) : null}

            <SegmentedTabs
              testID="parent-progress-tabs"
              options={PROGRESS_TABS}
              value={activeTab}
              onChange={setActiveTab}
            />

            {activeTab === 'roadmap' ? (
              <View testID="parent-progress-roadmap-panel" style={{ gap: theme.spacing[20] }}>
                {roadmap ? (
                  <>
                    <Card variant="goal" padding={16} testID="parent-roadmap-summary">
                      <View style={[styles.summaryRow, { gap: theme.spacing[16] }]}>
                        <ProgressRing
                          testID="parent-progress-ring"
                          value={roadmap.completionPercent}
                          size={68}
                          label="Выполнение маршрута"
                        />
                        <View style={styles.flex}>
                          <Text variant="caption" color="textSecondary">
                            Текущая цель траектории
                          </Text>
                          <Text variant="title" style={{ marginTop: theme.spacing[4] }}>
                            {roadmap.currentGoalTitle}
                          </Text>
                          <Text
                            variant="caption"
                            color="textSecondary"
                            tabular
                            style={{ marginTop: theme.spacing[4] }}
                          >
                            {`Выполнено ${completedStepsCount} из ${roadmap.steps.length} этапов • ${earnedXp} XP`}
                          </Text>
                        </View>
                      </View>
                    </Card>

                    {roadmap.steps.length > 0 ? (
                      <View style={{ gap: theme.spacing[12] }}>
                        {roadmap.steps.map((step) => {
                          const badge = resolveStepBadge(step.status);
                          return (
                            <Card
                              key={step.id}
                              padding={16}
                              testID={`parent-roadmap-step-${step.id}`}
                            >
                              <View style={[styles.stepHeader, { gap: theme.spacing[12] }]}>
                                <View style={[styles.stepIconWrap, { gap: theme.spacing[8] }]}>
                                  {step.status === 'COMPLETED' ? (
                                    <CheckCircle2
                                      size={18}
                                      color={theme.colors.success}
                                      strokeWidth={1.5}
                                    />
                                  ) : step.status === 'ACTIVE' ? (
                                    <Clock
                                      size={18}
                                      color={theme.colors.brandBlue}
                                      strokeWidth={1.5}
                                    />
                                  ) : (
                                    <Lock
                                      size={18}
                                      color={theme.colors.textSecondary}
                                      strokeWidth={1.5}
                                    />
                                  )}
                                  <Text variant="caption" color="textSecondary" tabular>
                                    {`Этап ${step.order}`}
                                  </Text>
                                </View>
                                <Badge label={badge.label} tone={badge.tone} />
                              </View>

                              <Text variant="title" style={{ marginTop: theme.spacing[8] }}>
                                {step.title}
                              </Text>
                              <Text
                                variant="bodySmall"
                                color="textSecondary"
                                style={{ marginTop: theme.spacing[4] }}
                              >
                                {step.description}
                              </Text>

                              <View
                                style={[
                                  styles.stepMeta,
                                  { marginTop: theme.spacing[12], gap: theme.spacing[12] },
                                ]}
                              >
                                <Text variant="caption" color="textSecondary" tabular>
                                  {`Награда: +${step.xpReward} XP`}
                                </Text>
                                {step.completedAt ? (
                                  <Text variant="caption" color="textSecondary" tabular>
                                    {`Завершён ${formatShortDate(step.completedAt)}`}
                                  </Text>
                                ) : null}
                              </View>
                            </Card>
                          );
                        })}
                      </View>
                    ) : (
                      <EmptyState
                        testID="parent-roadmap-empty"
                        title="Этапы маршрута скрыты"
                        description="Ученик ограничил видимость индивидуального маршрута в настройках доступа"
                      />
                    )}
                  </>
                ) : null}
              </View>
            ) : null}

            {activeTab === 'diagnostics' ? (
              <View testID="parent-progress-diagnostics-panel" style={{ gap: theme.spacing[20] }}>
                {skillProfile ? (
                  <>
                    <Card padding={16} testID="parent-diagnostics-card">
                      <Text variant="title">Инженерные и ИТ-компетенции</Text>
                      <Text
                        variant="caption"
                        color="textSecondary"
                        tabular
                        style={{ marginTop: theme.spacing[4] }}
                      >
                        {`Обновлено ${formatShortDate(skillProfile.updatedAt)} • Комплексная диагностика ГУАП`}
                      </Text>

                      <BarChart
                        testID="parent-diagnostics-chart"
                        data={chartData}
                        maxValue={100}
                        orientation="horizontal"
                        unit="%"
                        accessibilityLabel="Профиль предметных компетенций ребёнка"
                        style={{ marginTop: theme.spacing[16] }}
                      />
                    </Card>

                    <View style={{ gap: theme.spacing[8] }}>
                      <Text variant="title">Ведущие направления</Text>
                      <View style={[styles.tagsRow, { gap: theme.spacing[8] }]}>
                        {skillProfile.dominantTracks.map((track) => (
                          <Badge key={track} label={track} tone="brand" />
                        ))}
                      </View>
                    </View>

                    <View style={{ gap: theme.spacing[12] }}>
                      <Text variant="title">Гибкие навыки</Text>
                      {skillProfile.softSkills.map((soft) => (
                        <Card key={soft.id} padding={16} testID={`parent-soft-skill-${soft.id}`}>
                          <View style={styles.stepHeader}>
                            <Text variant="label" style={styles.flex}>
                              {soft.name}
                            </Text>
                            <Badge
                              label={`${soft.levelLabel} • ${soft.score}%`}
                              tone={soft.score >= 75 ? 'success' : 'brand'}
                            />
                          </View>
                          <Text
                            variant="bodySmall"
                            color="textSecondary"
                            style={{ marginTop: theme.spacing[8] }}
                          >
                            {soft.description}
                          </Text>
                        </Card>
                      ))}
                    </View>
                  </>
                ) : (
                  <EmptyState
                    testID="parent-diagnostics-empty"
                    title="Диагностика ещё не пройдена"
                    description="Профиль компетенций появится после того, как ученик завершит профориентационную диагностику ГУАП"
                    actionLabel="Посмотреть маршрут"
                    onAction={() => setActiveTab('roadmap')}
                  />
                )}
              </View>
            ) : null}

            {activeTab === 'trials' ? (
              <View testID="parent-progress-trials-panel" style={{ gap: theme.spacing[20] }}>
                <View style={[styles.statsRow, { gap: theme.spacing[12] }]}>
                  <StatTile
                    testID="parent-trials-stat-completed"
                    label="Завершено проб"
                    value={completedTrialsCount}
                    delta={pluralizeRu(
                      completedTrialsCount,
                      'сертификат',
                      'сертификата',
                      'сертификатов',
                    )}
                    deltaTone={completedTrialsCount > 0 ? 'success' : 'neutral'}
                    style={styles.flex}
                  />
                  <StatTile
                    testID="parent-trials-stat-active"
                    label="В процессе"
                    value={inProgressTrialsCount}
                    delta={`Всего доступно: ${trials.length}`}
                    style={styles.flex}
                  />
                </View>

                <FilterChips
                  testID="parent-trials-filter"
                  options={TRIAL_FILTERS}
                  selected={[trialFilter]}
                  onToggle={(next) => setTrialFilter(next)}
                />

                {filteredTrials.length > 0 ? (
                  <View style={{ gap: theme.spacing[12] }}>
                    {filteredTrials.map((trial) => {
                      const statusBadge = resolveTrialBadge(trial.studentStatus);
                      return (
                        <Card key={trial.id} padding={16} testID={`parent-trial-card-${trial.id}`}>
                          <View style={[styles.stepHeader, { gap: theme.spacing[8] }]}>
                            <Text variant="caption" color="textSecondary" style={styles.flex}>
                              {trial.organizationName}
                            </Text>
                            <Badge label={statusBadge.label} tone={statusBadge.tone} />
                          </View>

                          <Text variant="title" style={{ marginTop: theme.spacing[8] }}>
                            {trial.title}
                          </Text>
                          <Text
                            variant="bodySmall"
                            color="textSecondary"
                            style={{ marginTop: theme.spacing[4] }}
                          >
                            {trial.shortDescription}
                          </Text>

                          <ProgressBar
                            testID={`parent-trial-progress-${trial.id}`}
                            label={`Освоено уроков (${pluralizeRu(trial.lessonsCount, 'урок', 'урока', 'уроков')}, ${trial.durationHours} ч)`}
                            value={trial.progressPercent}
                            showValue
                            style={{ marginTop: theme.spacing[12] }}
                          />

                          {trial.skillTags.length > 0 ? (
                            <View
                              style={[
                                styles.tagsRow,
                                { gap: theme.spacing[8], marginTop: theme.spacing[12] },
                              ]}
                            >
                              {trial.skillTags.map((tag) => (
                                <Badge key={tag} label={tag} tone="neutral" />
                              ))}
                            </View>
                          ) : null}
                        </Card>
                      );
                    })}
                  </View>
                ) : (
                  <EmptyState
                    testID="parent-trials-filtered-empty"
                    title="Нет начатых профпроб"
                    description="Покажите все доступные профпробы ГУАП и партнёров, чтобы выбрать практикум вместе с ребёнком"
                    actionLabel="Показать все"
                    onAction={() => setTrialFilter('all')}
                  />
                )}
              </View>
            ) : null}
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
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepIconWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
  },
});
