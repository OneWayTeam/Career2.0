import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Bell,
  BookOpen,
  Compass,
  FileCheck2,
  FileText,
  GraduationCap,
  UserPlus,
} from 'lucide-react-native';
import { getNextActiveRoadmapStep } from '@career-nav/domain';
import type {
  CareerRoadmap,
  ChildLink,
  Consent,
  ProfessionalTrial,
  SkillProfile,
  Specialty,
  StudentProfile,
} from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  ListItem,
  ProgressBar,
  ProgressRing,
  Screen,
  StatTile,
  Text,
} from '@/components/ui';
import { ru } from '@/localization';
import { repositories } from '@/services/api';
import { useAppStore, useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import {
  ChildSwitcherBar,
  LinkChildSheet,
  OfflineBanner,
  ScreenError,
  ScreenSkeleton,
  calculateReadiness,
  useAsyncResource,
  useParentNavigation,
  useSelectedChild,
} from './support';

interface ParentChildSnapshot {
  profile: StudentProfile;
  skillProfile: SkillProfile | null;
  roadmap: CareerRoadmap;
  goalSpecialty: Specialty | null;
  trials: ProfessionalTrial[];
  consents: Consent[];
}

interface ParentDashboardBundle {
  children: ChildLink[];
  snapshot: ParentChildSnapshot | null;
  unreadNotifications: number;
}

export function ParentDashboardScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useParentNavigation();
  const user = useAuthStore((state) => state.user);
  const selectedChildId = useAppStore((state) => state.selectedChildId);
  const [linkSheetOpen, setLinkSheetOpen] = useState(false);

  const loadBundle = useCallback(async (): Promise<ParentDashboardBundle> => {
    const [children, notificationsPage, consents] = await Promise.all([
      repositories.parent.listChildren(),
      repositories.notifications.listNotifications({ page: 1, pageSize: 50 }),
      repositories.parent.listConsents(),
    ]);

    const unreadNotifications = notificationsPage.items.filter((n) => n.status !== 'READ').length;

    if (children.length === 0) {
      return { children, snapshot: null, unreadNotifications };
    }

    const currentStoreChildId = useAppStore.getState().selectedChildId;
    const targetChild =
      children.find((item) => item.studentId === currentStoreChildId) ?? children[0];

    if (!targetChild) {
      return { children, snapshot: null, unreadNotifications };
    }

    const [report, trialsPage] = await Promise.all([
      repositories.parent.getChildReport(targetChild.studentId),
      repositories.parent.listChildTrials(targetChild.studentId, { page: 1, pageSize: 20 }),
    ]);

    let goalSpecialty: Specialty | null = null;
    const targetSpecialtyId =
      report.roadmap.currentGoalSpecialtyId ?? report.profile.enrolledSpecialtyId;
    if (targetSpecialtyId) {
      try {
        goalSpecialty = await repositories.career.getSpecialtyDetail(targetSpecialtyId);
      } catch {
        goalSpecialty = null;
      }
    }

    const childConsents = consents.filter((c) => c.subjectUserId === targetChild.studentId);

    return {
      children,
      unreadNotifications,
      snapshot: {
        profile: report.profile,
        skillProfile: report.skillProfile,
        roadmap: report.roadmap,
        goalSpecialty,
        trials: trialsPage.items,
        consents: childConsents,
      },
    };
  }, []);

  const resource = useAsyncResource<ParentDashboardBundle>(
    loadBundle,
    selectedChildId ?? 'initial',
  );

  const childrenList = resource.data?.children ?? [];
  const { activeChild, selectChild } = useSelectedChild(childrenList);
  const snapshot = resource.data?.snapshot ?? null;
  const unreadCount = resource.data?.unreadNotifications ?? 0;

  const activeTrials = useMemo(
    () =>
      snapshot
        ? snapshot.trials.filter(
            (trial) => trial.studentStatus === 'IN_PROGRESS' || trial.studentStatus === 'COMPLETED',
          )
        : [],
    [snapshot],
  );

  const nextRoadmapStep = useMemo(
    () => (snapshot ? getNextActiveRoadmapStep(snapshot.roadmap.steps) : null),
    [snapshot],
  );

  const handleLinkedChild = useCallback(() => {
    resource.reload();
  }, [resource]);

  const pendingConsentsCount = useMemo(
    () => snapshot?.consents.filter((c) => c.status === 'PENDING').length ?? 0,
    [snapshot],
  );

  const signedConsentsCount = useMemo(
    () => snapshot?.consents.filter((c) => c.status === 'SIGNED').length ?? 0,
    [snapshot],
  );

  return (
    <Screen edges={['top', 'left', 'right']} testID="parent-dashboard-screen">
      <AppHeader
        title="Кабинет родителя"
        subtitle={user?.fullName ?? 'Елена Соколова'}
        rightAction={
          <IconButton
            testID="parent-dashboard-notifications"
            accessibilityLabel={
              unreadCount > 0 ? `Уведомления, непрочитанных: ${unreadCount}` : 'Уведомления'
            }
            icon={<Bell size={22} color={theme.colors.textPrimary} strokeWidth={1.75} />}
            badgeDot={unreadCount > 0}
            onPress={() => nav.navigate('ParentMoreTab', { screen: 'Notifications' })}
          />
        }
      />
      <OfflineBanner />

      {resource.status === 'loading' ? <ScreenSkeleton testID="parent-dashboard-loading" /> : null}

      {resource.status === 'error' ? (
        <ScreenError
          testID="parent-dashboard-error"
          message={resource.errorMessage}
          onRetry={resource.reload}
        />
      ) : null}

      {resource.status === 'ready' && childrenList.length === 0 ? (
        <View style={{ padding: theme.spacing[20] }}>
          <EmptyState
            testID="parent-dashboard-empty"
            title="Дети ещё не привязаны"
            description="Введите персональный код доступа из профиля ребёнка (например, GUAP26), чтобы видеть маршрут поступления в ГУАП и управлять согласиями 152-ФЗ"
            actionLabel="Привязать ребёнка"
            onAction={() => setLinkSheetOpen(true)}
            icon={<UserPlus size={24} color={theme.colors.brandBlue} strokeWidth={1.75} />}
          />
        </View>
      ) : null}

      {resource.status === 'ready' && activeChild && snapshot ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            padding: theme.spacing[20],
            paddingBottom: theme.spacing[40],
            gap: theme.spacing[24],
          }}
        >
          <ChildSwitcherBar
            childrenList={childrenList}
            selectedStudentId={activeChild.studentId}
            onSelectChild={selectChild}
            onPressAddChild={() => setLinkSheetOpen(true)}
            testID="parent-child-switcher"
            addTestID="parent-link-child-open"
          />

          <Card variant="goal" padding={20} testID="parent-child-goal-card">
            <View style={[styles.goalHeader, { gap: theme.spacing[16] }]}>
              <View style={styles.flex}>
                <View style={[styles.badgeRow, { gap: theme.spacing[8] }]}>
                  <Badge label={ru.educationStages[snapshot.profile.educationStage]} tone="brand" />
                  <Badge label={snapshot.profile.gradeOrCourse} tone="neutral" />
                </View>
                <Text
                  variant="section"
                  style={{ marginTop: theme.spacing[12] }}
                  testID="parent-active-child-name"
                >
                  {activeChild.studentName}
                </Text>
                <Text
                  variant="bodySmall"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[4] }}
                  testID="parent-active-child-goal"
                >
                  {snapshot.goalSpecialty
                    ? `${snapshot.goalSpecialty.code} ${snapshot.goalSpecialty.title}`
                    : snapshot.roadmap.currentGoalTitle}
                </Text>
                {snapshot.goalSpecialty ? (
                  <Text
                    variant="caption"
                    color="textSecondary"
                    style={{ marginTop: theme.spacing[4] }}
                  >
                    {snapshot.goalSpecialty.instituteName}
                  </Text>
                ) : null}
              </View>

              <View style={styles.ringColumn}>
                <ProgressRing
                  testID="parent-roadmap-ring"
                  value={snapshot.roadmap.completionPercent}
                  size={72}
                  label="Прогресс маршрута ребёнка"
                />
                <Text
                  variant="caption"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[4] }}
                >
                  маршрут
                </Text>
              </View>
            </View>

            {snapshot.goalSpecialty ? (
              <View
                style={[
                  styles.readinessBar,
                  {
                    marginTop: theme.spacing[16],
                    paddingTop: theme.spacing[12],
                    borderTopWidth: 1,
                    borderTopColor: theme.colors.border,
                    gap: theme.spacing[12],
                  },
                ]}
              >
                <View style={styles.flex}>
                  <Text variant="caption" color="textSecondary">
                    Готовность по баллам к ориентиру приёма
                  </Text>
                  <Text variant="bodySmall" tabular style={{ marginTop: theme.spacing[2] }}>
                    {`Текущий ориентир ${snapshot.profile.gpaOrExamScore} из ${snapshot.goalSpecialty.cutoffScoreLastYear} б.`}
                  </Text>
                </View>
                <Badge
                  testID="parent-readiness-badge"
                  label={`${calculateReadiness(
                    snapshot.profile.gpaOrExamScore,
                    snapshot.goalSpecialty.cutoffScoreLastYear,
                  )}%`}
                  tone={
                    snapshot.profile.gpaOrExamScore >= snapshot.goalSpecialty.cutoffScoreLastYear
                      ? 'success'
                      : 'warning'
                  }
                />
              </View>
            ) : null}

            <View
              style={[styles.cardActions, { gap: theme.spacing[8], marginTop: theme.spacing[16] }]}
            >
              <Button
                testID="parent-open-progress"
                label="Детали прогресса"
                size="sm"
                onPress={() =>
                  nav.navigate('ParentProgressTab', {
                    screen: 'Diagnostics',
                    params: { childId: activeChild.studentId },
                  })
                }
              />
              <Button
                testID="parent-open-reports"
                label="Сводный отчёт"
                variant="secondary"
                size="sm"
                leftIcon={
                  <FileText size={16} color={theme.colors.textPrimary} strokeWidth={1.75} />
                }
                onPress={() =>
                  nav.navigate('ParentProgressTab', {
                    screen: 'Reports',
                    params: { childId: activeChild.studentId },
                  })
                }
              />
            </View>
          </Card>

          <View style={[styles.statsRow, { gap: theme.spacing[12] }]}>
            <StatTile
              testID="parent-stat-score"
              label="Баллы ученика"
              value={snapshot.profile.gpaOrExamScore}
              delta={`Уровень траектории ${snapshot.profile.level}`}
              icon={
                <GraduationCap size={16} color={theme.colors.textSecondary} strokeWidth={1.75} />
              }
              style={styles.flex}
            />
            <StatTile
              testID="parent-stat-consents"
              label="Согласия 152-ФЗ"
              value={`${signedConsentsCount}/${snapshot.consents.length}`}
              delta={
                pendingConsentsCount > 0
                  ? `Ожидают подписи: ${pendingConsentsCount}`
                  : 'Все актуальны'
              }
              deltaTone={pendingConsentsCount > 0 ? 'warning' : 'success'}
              icon={<FileCheck2 size={16} color={theme.colors.textSecondary} strokeWidth={1.75} />}
              style={styles.flex}
            />
          </View>

          <View style={{ gap: theme.spacing[8] }}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionTitleRow, { gap: theme.spacing[8] }]}>
                <Compass size={18} color={theme.colors.textSecondary} strokeWidth={1.75} />
                <Text variant="title">Итоги диагностики</Text>
              </View>
              <Button
                testID="parent-diagnostic-more"
                label="Компетенции"
                variant="ghost"
                size="sm"
                onPress={() =>
                  nav.navigate('ParentProgressTab', {
                    screen: 'Diagnostics',
                    params: { childId: activeChild.studentId },
                  })
                }
              />
            </View>

            {snapshot.skillProfile ? (
              <Card padding={16} testID="parent-diagnostic-highlight">
                <Text variant="caption" color="textSecondary">
                  Ведущие инженерные и ИТ-направления
                </Text>
                <View
                  style={[styles.badgeRow, { gap: theme.spacing[8], marginTop: theme.spacing[8] }]}
                >
                  {snapshot.skillProfile.dominantTracks.map((track) => (
                    <Badge key={track} label={track} tone="brand" />
                  ))}
                </View>

                <View style={{ gap: theme.spacing[12], marginTop: theme.spacing[16] }}>
                  {snapshot.skillProfile.hardSkills.slice(0, 3).map((skill) => (
                    <ProgressBar
                      key={skill.id}
                      label={skill.name}
                      value={skill.score}
                      showValue
                      height={6}
                    />
                  ))}
                </View>
              </Card>
            ) : (
              <Card variant="subtle" padding={16} testID="parent-diagnostic-pending">
                <Text variant="label">Диагностика ещё не завершена</Text>
                <Text
                  variant="bodySmall"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[4] }}
                >
                  Когда ученик пройдёт комплексную диагностику ГУАП, здесь появятся ведущие
                  компетенции и рекомендованные специальности
                </Text>
              </Card>
            )}
          </View>

          <View style={{ gap: theme.spacing[8] }}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionTitleRow, { gap: theme.spacing[8] }]}>
                <BookOpen size={18} color={theme.colors.textSecondary} strokeWidth={1.75} />
                <Text variant="title">Активные профпробы</Text>
              </View>
              <Button
                testID="parent-trials-more"
                label="Все пробы"
                variant="ghost"
                size="sm"
                onPress={() =>
                  nav.navigate('ParentProgressTab', {
                    screen: 'Trials',
                    params: { childId: activeChild.studentId },
                  })
                }
              />
            </View>

            {activeTrials.length > 0 ? (
              <View
                testID="parent-trials-summary"
                style={{
                  borderRadius: theme.radii.lg,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  overflow: 'hidden',
                }}
              >
                {activeTrials.map((trial, index) => (
                  <ListItem
                    key={trial.id}
                    testID={`parent-dashboard-trial-${trial.id}`}
                    title={trial.title}
                    subtitle={`${trial.organizationName} • Прогресс ${trial.progressPercent}%`}
                    trailing={
                      <Badge
                        label={trial.studentStatus === 'COMPLETED' ? 'Завершена' : 'В процессе'}
                        tone={trial.studentStatus === 'COMPLETED' ? 'success' : 'brand'}
                      />
                    }
                    bordered={index < activeTrials.length - 1}
                    showChevron
                    onPress={() =>
                      nav.navigate('ParentProgressTab', {
                        screen: 'Trials',
                        params: { childId: activeChild.studentId },
                      })
                    }
                  />
                ))}
              </View>
            ) : (
              <Card variant="subtle" padding={16} testID="parent-trials-empty">
                <Text variant="bodySmall" color="textSecondary">
                  У ребёнка пока нет начатых профессиональных проб. Следующий рекомендованный этап:{' '}
                  {nextRoadmapStep ? nextRoadmapStep.title : 'выбор профпробы ГУАП'}
                </Text>
              </Card>
            )}
          </View>
        </ScrollView>
      ) : null}

      <LinkChildSheet
        visible={linkSheetOpen}
        onClose={() => setLinkSheetOpen(false)}
        onLinked={handleLinkedChild}
        testID="dashboard-link-child-sheet"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  ringColumn: {
    alignItems: 'center',
  },
  readinessBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statsRow: {
    flexDirection: 'row',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
