import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { Bell, FileText, ShieldCheck, TrendingUp, UserPlus } from 'lucide-react-native';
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
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Badge,
  Button,
  Card,
  EmptyState,
  HERO_IMAGES,
  HeroBanner,
  IconButton,
  ListItem,
  ProgressBar,
  ProgressRing,
  QuickActionGrid,
  Screen,
  StatTile,
  Text,
  type QuickActionItem,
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
  normalizeParentGpa,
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
  const { theme, isDark } = useTheme();
  const nav = useParentNavigation();
  const rawNav = useContext(NavigationContext);
  const user = useAuthStore((state) => state.user);
  const selectedChildId = useAppStore((state) => state.selectedChildId);
  const storeUnread = useAppStore((state) => state.unreadNotificationsCount);
  const hasSyncedUnread = useAppStore(
    (state) => (state as { hasSyncedUnreadCount?: boolean }).hasSyncedUnreadCount ?? false,
  );
  const setUnreadCount = useAppStore((state) => state.setUnreadCount);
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

  useEffect(() => {
    if (!resource.data) {
      return;
    }
    const synced =
      (useAppStore.getState() as { hasSyncedUnreadCount?: boolean }).hasSyncedUnreadCount ?? false;
    if (!synced) {
      setUnreadCount(resource.data.unreadNotifications);
    }
  }, [resource.data, setUnreadCount]);

  useEffect(() => {
    if (!rawNav || typeof rawNav.addListener !== 'function') {
      return undefined;
    }
    return rawNav.addListener('focus', () => {
      void repositories.notifications
        .listNotifications({ page: 1, pageSize: 50 })
        .then((page) => {
          setUnreadCount(page.items.filter((n) => n.status !== 'READ').length);
        })
        .catch(() => undefined);
    });
  }, [rawNav, setUnreadCount]);

  const childrenList = resource.data?.children ?? [];
  const { activeChild, selectChild } = useSelectedChild(childrenList);
  const snapshot = resource.data?.snapshot ?? null;
  const fetchedUnread = resource.data?.unreadNotifications ?? 0;
  const unreadCount = hasSyncedUnread ? storeUnread : fetchedUnread;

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

  const quickActions = useMemo<QuickActionItem[]>(() => {
    const childId = activeChild?.studentId;
    return [
      {
        key: 'progress',
        label: 'Прогресс',
        icon: TrendingUp,
        tone: 'emerald',
        testID: 'parent-quick-progress',
        onPress: () =>
          nav.navigate('ParentProgressTab', {
            screen: 'Progress',
            params: childId ? { childId } : undefined,
          }),
      },
      {
        key: 'reports',
        label: 'Отчёты',
        icon: FileText,
        tone: 'cobalt',
        testID: 'parent-quick-reports',
        onPress: () =>
          nav.navigate('ParentProgressTab', {
            screen: 'Reports',
            params: childId ? { childId } : undefined,
          }),
      },
      {
        key: 'consents',
        label: 'Согласия',
        icon: ShieldCheck,
        tone: 'indigo',
        badgeText: pendingConsentsCount > 0 ? String(pendingConsentsCount) : undefined,
        testID: 'parent-quick-consents',
        onPress: () => nav.navigate('ParentConsentsTab', { screen: 'Consents' }),
      },
      {
        key: 'notifications',
        label: 'Уведомления',
        icon: Bell,
        tone: 'raspberry',
        badgeText: unreadCount > 0 ? String(unreadCount) : undefined,
        testID: 'parent-quick-notifications',
        onPress: () => nav.navigate('ParentHomeTab', { screen: 'Notifications' } as never),
      },
    ];
  }, [activeChild?.studentId, nav, pendingConsentsCount, unreadCount]);

  return (
    <Screen edges={['top', 'left', 'right']} testID="parent-dashboard-screen">
      <AppHeader
        title="Кабинет родителя"
        subtitle={user?.fullName ?? 'Елена Соколова'}
        showLogo
        rightAction={
          <IconButton
            testID="parent-dashboard-notifications"
            accessibilityLabel={
              unreadCount > 0 ? `Уведомления, непрочитанных: ${unreadCount}` : 'Уведомления'
            }
            icon={<Bell size={18} color={theme.colors.textPrimary} strokeWidth={1.5} />}
            badgeDot={unreadCount > 0}
            onPress={() => nav.navigate('ParentHomeTab', { screen: 'Notifications' } as never)}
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
            description="Введите персональный код доступа из профиля ребёнка (например, GUAP26), чтобы видеть маршрут поступления в ГУАП и управлять согласиями родителей"
            actionLabel="Привязать ребёнка"
            onAction={() => setLinkSheetOpen(true)}
            icon={<UserPlus size={20} color={theme.colors.brandBlue} strokeWidth={1.5} />}
          />
        </View>
      ) : null}

      {resource.status === 'ready' && activeChild && snapshot ? (
        <AnimatedScreen style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: theme.spacing[20],
              paddingBottom: 112,
              gap: theme.spacing[20],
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

            <AnimatedStaggerItem index={0}>
              <HeroBanner
                tone="emerald"
                backgroundImage={HERO_IMAGES.diagnostics}
                eyebrow={`${ru.educationStages[snapshot.profile.educationStage]} · ${snapshot.profile.gradeOrCourse}`}
                badge={`Маршрут ${snapshot.roadmap.completionPercent}%`}
                title="Траектория Колледжа ГУАП"
                subtitle={snapshot.goalSpecialty ? snapshot.goalSpecialty.instituteName : undefined}
                testID="parent-child-goal-card"
              >
                <View style={styles.frostedChildCard}>
                  <View style={[styles.goalHeader, { gap: theme.spacing[12] }]}>
                    <View style={styles.flex}>
                      <Text
                        variant="title"
                        style={styles.heroWhiteText}
                        testID="parent-active-child-name"
                      >
                        {activeChild.studentName}
                      </Text>
                      <Text
                        variant="bodySmall"
                        style={[styles.heroMutedText, { marginTop: theme.spacing[4] }]}
                        testID="parent-active-child-goal"
                      >
                        {snapshot.goalSpecialty
                          ? `${snapshot.goalSpecialty.code} ${snapshot.goalSpecialty.title}`
                          : snapshot.roadmap.currentGoalTitle}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.ringBadgeWrap,
                        {
                          backgroundColor: isDark
                            ? 'rgba(15, 23, 42, 0.86)'
                            : 'rgba(255, 255, 255, 0.92)',
                        },
                      ]}
                    >
                      <ProgressRing
                        testID="parent-roadmap-ring"
                        value={snapshot.roadmap.completionPercent}
                        size={64}
                        label="Прогресс маршрута ребёнка"
                      />
                    </View>
                  </View>

                  {snapshot.goalSpecialty ? (
                    <View style={styles.readinessBar}>
                      <Text variant="micro" style={styles.heroMutedText} tabular>
                        {`Аттестат ${normalizeParentGpa(snapshot.profile.gpaOrExamScore).toFixed(2)} из ${normalizeParentGpa(snapshot.goalSpecialty.cutoffScoreLastYear).toFixed(2)}`}
                      </Text>
                      <Badge
                        testID="parent-readiness-badge"
                        label={`${calculateReadiness(
                          snapshot.profile.gpaOrExamScore,
                          snapshot.goalSpecialty.cutoffScoreLastYear,
                        )}%`}
                        tone={
                          normalizeParentGpa(snapshot.profile.gpaOrExamScore) >=
                          normalizeParentGpa(snapshot.goalSpecialty.cutoffScoreLastYear)
                            ? 'success'
                            : 'warning'
                        }
                      />
                    </View>
                  ) : null}

                  <View style={[styles.cardActions, { gap: theme.spacing[8] }]}>
                    <Pressable
                      testID="parent-open-progress"
                      accessibilityRole="button"
                      accessibilityLabel="Детали прогресса"
                      onPress={() =>
                        nav.navigate('ParentProgressTab', {
                          screen: 'Diagnostics',
                          params: { childId: activeChild.studentId },
                        })
                      }
                      style={({ pressed }) => [
                        styles.heroWhitePill,
                        {
                          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.86)' : '#FFFFFF',
                          borderWidth: isDark ? 1 : 0,
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : 'transparent',
                          opacity: pressed ? 0.88 : 1,
                        },
                      ]}
                    >
                      <Text variant="label" style={{ color: isDark ? '#FFFFFF' : '#0D7A4E' }}>
                        Детали прогресса
                      </Text>
                    </Pressable>

                    <Pressable
                      testID="parent-open-reports"
                      accessibilityRole="button"
                      accessibilityLabel="Сводный отчёт"
                      onPress={() =>
                        nav.navigate('ParentProgressTab', {
                          screen: 'Reports',
                          params: { childId: activeChild.studentId },
                        })
                      }
                      style={({ pressed }) => [
                        styles.heroGlassPill,
                        { opacity: pressed ? 0.82 : 1 },
                      ]}
                    >
                      <FileText size={15} color="#FFFFFF" strokeWidth={1.8} />
                      <Text variant="label" style={styles.heroWhiteText}>
                        Сводный отчёт
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </HeroBanner>
            </AnimatedStaggerItem>

            <AnimatedStaggerItem index={1} style={{ gap: theme.spacing[12] }}>
              <Text variant="label" color="textPrimary">
                Быстрые разделы
              </Text>
              <QuickActionGrid columns={4} items={quickActions} testID="parent-quick-grid" />
            </AnimatedStaggerItem>

            <AnimatedStaggerItem index={2}>
              <View style={[styles.statsRow, { gap: theme.spacing[12] }]}>
                <StatTile
                  testID="parent-stat-score"
                  label="Средний балл аттестата"
                  value={normalizeParentGpa(snapshot.profile.gpaOrExamScore).toFixed(2)}
                  delta={`Уровень траектории ${snapshot.profile.level}`}
                  style={styles.flex}
                />
                <StatTile
                  testID="parent-stat-consents"
                  label="Согласия родителей"
                  value={`${signedConsentsCount}/${snapshot.consents.length}`}
                  delta={
                    pendingConsentsCount > 0
                      ? `Ожидают подписи: ${pendingConsentsCount}`
                      : 'Все актуальны'
                  }
                  deltaTone={pendingConsentsCount > 0 ? 'warning' : 'success'}
                  style={styles.flex}
                />
              </View>
            </AnimatedStaggerItem>

            <View style={{ gap: theme.spacing[8] }}>
              <View style={styles.sectionHeader}>
                <Text variant="title">Итоги диагностики</Text>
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
                    style={[
                      styles.badgeRow,
                      { gap: theme.spacing[8], marginTop: theme.spacing[8] },
                    ]}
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
                <Text variant="title">Активные профпробы</Text>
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
                <Card padding={0} testID="parent-trials-summary">
                  {activeTrials.map((trial, index) => (
                    <ListItem
                      key={trial.id}
                      testID={`parent-dashboard-trial-${trial.id}`}
                      title={trial.title}
                      subtitle={`${trial.organizationName} · Прогресс ${trial.progressPercent}%`}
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
                </Card>
              ) : (
                <Card variant="subtle" padding={16} testID="parent-trials-empty">
                  <Text variant="bodySmall" color="textSecondary">
                    У ребёнка пока нет начатых профессиональных проб. Следующий рекомендованный
                    этап: {nextRoadmapStep ? nextRoadmapStep.title : 'выбор профпробы ГУАП'}
                  </Text>
                </Card>
              )}
            </View>
          </ScrollView>
        </AnimatedScreen>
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
  frostedChildCard: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    gap: 12,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ringBadgeWrap: {
    padding: 4,
    borderRadius: 999,
  },
  readinessBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroWhiteText: {
    color: '#FFFFFF',
  },
  heroMutedText: {
    color: 'rgba(255, 255, 255, 0.84)',
  },
  heroWhitePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
  },
  heroGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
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
});
