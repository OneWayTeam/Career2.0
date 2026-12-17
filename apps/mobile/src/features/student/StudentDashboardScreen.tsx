import React, { useCallback, useContext, useEffect, useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import {
  Award,
  Bell,
  Calculator,
  Compass,
  Cpu,
  GraduationCap,
  Layers,
  Map,
  Moon,
  SlidersHorizontal,
  Sun,
  type LucideIcon,
} from 'lucide-react-native';
import { getNextActiveRoadmapStep } from '@career-nav/domain';
import type {
  Achievement,
  AppNotification,
  CareerRoadmap,
  Specialty,
  StudentProfile,
} from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Avatar,
  Badge,
  BrandLogo,
  Button,
  Card,
  HERO_IMAGES,
  HeroBanner,
  IconButton,
  ListItem,
  ProgressRing,
  QuickActionGrid,
  Screen,
  StatTile,
  Text,
  type QuickActionItem,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useAppStore, useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import {
  ScreenError,
  ScreenSkeleton,
  openRoadmapTarget,
  useAsyncResource,
  useStudentNavigation,
} from './support';

export interface DashboardData {
  profile: StudentProfile;
  roadmap: CareerRoadmap;
  achievements: Achievement[];
  notifications: AppNotification[];
  goalSpecialty: Specialty | null;
}

export interface AdmissionDeadline {
  id: string;
  title: string;
  dateLabel: string;
  hint: string;
  route: 'AdmissionCalculator' | 'Specialties';
}

interface StoryCardConfig {
  key: string;
  title: string;
  subtitle: string;
  accentColor: string;
  Icon?: LucideIcon;
  useBrandLogo?: boolean;
  onPress: () => void;
  testID: string;
}

/** Reference dates of the GUAP College (СПО) 2026 admission campaign. */
export const ADMISSION_DEADLINES: readonly AdmissionDeadline[] = [
  {
    id: 'docs',
    title: 'Приём аттестатов в Колледж ГУАП (бюджет)',
    dateLabel: '15.08.2026',
    hint: 'Проверьте средний балл аттестата в калькуляторе',
    route: 'AdmissionCalculator',
  },
  {
    id: 'consent',
    title: 'Подача оригинала аттестата на зачисление',
    dateLabel: '18.08.2026',
    hint: 'Сравните специальности СПО и проходные баллы',
    route: 'Specialties',
  },
  {
    id: 'enrollment_order',
    title: 'Приказ о зачислении в Колледж ГУАП',
    dateLabel: '22.08.2026',
    hint: 'Проверьте итоговые списки и специальности СПО',
    route: 'Specialties',
  },
];

function normalizeGpaValue(score: number): number {
  if (score <= 5) {
    return Math.round(score * 100) / 100;
  }
  const mapped = 3.4 + ((score - 170) / 110) * 1.4;
  return Math.round(Math.min(5, Math.max(3, mapped)) * 100) / 100;
}

export function calculateReadiness(score: number, cutoff: number): number {
  if (cutoff <= 0) {
    return 0;
  }
  const normalizedScore = normalizeGpaValue(score);
  const normalizedCutoff = normalizeGpaValue(cutoff);
  return Math.max(0, Math.min(100, Math.round((normalizedScore / normalizedCutoff) * 100)));
}

async function loadDashboard(): Promise<DashboardData> {
  const [profile, roadmap, achievements, notifications] = await Promise.all([
    repositories.student.getProfile(),
    repositories.student.getRoadmap(),
    repositories.student.getAchievements(),
    repositories.notifications.listNotifications({ page: 1, pageSize: 50 }),
  ]);
  let goalSpecialty: Specialty | null = null;
  if (roadmap.currentGoalSpecialtyId) {
    try {
      goalSpecialty = await repositories.career.getSpecialtyDetail(roadmap.currentGoalSpecialtyId);
    } catch {
      goalSpecialty = null;
    }
  }
  return { profile, roadmap, achievements, notifications: notifications.items, goalSpecialty };
}

export function StudentDashboardScreen(): React.ReactElement {
  const { theme, isDark, setMode, reduceMotion } = useTheme();
  const nav = useStudentNavigation();
  const rawNav = useContext(NavigationContext);
  const user = useAuthStore((state) => state.user);
  const storeUnread = useAppStore((state) => state.unreadNotificationsCount);
  const hasSyncedUnread = useAppStore(
    (state) => (state as { hasSyncedUnreadCount?: boolean }).hasSyncedUnreadCount ?? false,
  );
  const setUnreadCount = useAppStore((state) => state.setUnreadCount);
  const resource = useAsyncResource<DashboardData>(loadDashboard);
  const data = resource.data;

  useEffect(() => {
    if (!data) {
      return;
    }
    const fetched = data.notifications.filter((n) => n.status !== 'READ').length;
    const synced =
      (useAppStore.getState() as { hasSyncedUnreadCount?: boolean }).hasSyncedUnreadCount ?? false;
    if (!synced) {
      setUnreadCount(fetched);
    }
  }, [data, setUnreadCount]);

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

  const nextStep = useMemo(
    () => (data ? getNextActiveRoadmapStep(data.roadmap?.steps ?? []) : null),
    [data],
  );

  const openProfile = useCallback(() => nav.navigate('RoadmapTab', { screen: 'Profile' }), [nav]);

  const openNotifications = useCallback(
    () => nav.navigate('RoadmapTab', { screen: 'Notifications' }),
    [nav],
  );

  const toggleTheme = useCallback(() => {
    setMode(isDark ? 'light' : 'dark');
  }, [isDark, setMode]);

  const fetchedUnread = data?.notifications.filter((n) => n.status !== 'READ').length ?? 0;
  const unreadCount = hasSyncedUnread ? storeUnread : fetchedUnread;
  const unlocked = data?.achievements.filter((a) => a.progressPercent >= 100).length ?? 0;

  const studentGpa = data ? normalizeGpaValue(data.profile.gpaOrExamScore) : 4.65;
  const targetGpaCutoff = data?.goalSpecialty
    ? normalizeGpaValue(data.goalSpecialty.cutoffScoreLastYear)
    : 4.68;

  const readinessPercent =
    data?.goalSpecialty != null
      ? calculateReadiness(data.profile.gpaOrExamScore, data.goalSpecialty.cutoffScoreLastYear)
      : 0;

  const quickServices = useMemo<QuickActionItem[]>(
    () => [
      {
        key: 'diagnostics',
        label: 'Диагностика',
        icon: Compass,
        tone: 'emerald',
        testID: 'dashboard-quick-diagnostics',
        onPress: () => nav.navigate('TrialsTab', { screen: 'Diagnostics' }),
      },
      {
        key: 'trials',
        label: 'Онлайн-профпробы',
        icon: Cpu,
        tone: 'amber',
        testID: 'dashboard-quick-trials',
        onPress: () => nav.navigate('TrialsTab', { screen: 'Trials' }),
      },
      {
        key: 'roadmap',
        label: 'Карьерная карта',
        icon: Map,
        tone: 'indigo',
        testID: 'dashboard-quick-roadmap',
        onPress: () => nav.navigate('RoadmapTab', { screen: 'Roadmap' }),
      },
      {
        key: 'specialties',
        label: 'Специальности',
        icon: GraduationCap,
        tone: 'cobalt',
        testID: 'dashboard-quick-specialties',
        onPress: () => nav.navigate('CatalogTab', { screen: 'Specialties' }),
      },
    ],
    [nav],
  );

  const storyCards = useMemo<StoryCardConfig[]>(
    () => [
      {
        key: 'navi',
        title: 'Нави · Консультант',
        subtitle: 'Разбор аттестата и СПО',
        accentColor: theme.colors.brandBlue,
        useBrandLogo: true,
        testID: 'dashboard-story-navi',
        onPress: () => nav.navigate('AssistantTab', { screen: 'AiAssistant' }),
      },
      {
        key: 'matching',
        title: 'Подбор колледжа',
        subtitle: 'Рейтинг специальностей СПО',
        accentColor: theme.colors.categoryCobalt,
        Icon: SlidersHorizontal,
        testID: 'dashboard-story-matching',
        onPress: () => nav.navigate('CatalogTab', { screen: 'SpecialtyMatching' }),
      },
      {
        key: 'skills',
        title: 'Профиль навыков',
        subtitle: 'Hard и Soft компетенции',
        accentColor: theme.colors.categoryEmerald,
        Icon: Layers,
        testID: 'dashboard-story-skills',
        onPress: () => nav.navigate('TrialsTab', { screen: 'Skills' }),
      },
      {
        key: 'achievements',
        title: 'Достижения',
        subtitle: unlocked > 0 ? `Открыто наград: ${unlocked}` : 'Сертификаты ГУАП',
        accentColor: theme.colors.categoryAmber,
        Icon: Award,
        testID: 'dashboard-story-achievements',
        onPress: () => nav.navigate('MoreTab', { screen: 'Achievements' }),
      },
    ],
    [nav, theme.colors, unlocked],
  );

  const firstName = user?.fullName?.split(' ')[0] ?? 'Артём';

  return (
    <Screen edges={['top', 'left', 'right']} testID="student-dashboard-screen">
      <AppHeader
        title={firstName}
        subtitle="Колледж ГУАП · Карьерный навигатор"
        leftSlot={
          <Pressable
            testID="dashboard-profile-button"
            onPress={openProfile}
            accessibilityRole="button"
            accessibilityLabel={`Профиль: ${user?.fullName ?? firstName}`}
            style={({ pressed }) => [styles.brandProfileSlot, { opacity: pressed ? 0.78 : 1 }]}
          >
            <BrandLogo size={32} variant="badge" testID="dashboard-brand-logo" />
            <Avatar uri={user?.avatarUrl} size="sm" />
          </Pressable>
        }
        rightAction={
          <View style={[styles.topActions, { gap: theme.spacing[8] }]}>
            <IconButton
              testID="dashboard-theme-toggle"
              accessibilityLabel={isDark ? 'Включить светлую тему' : 'Включить тёмную тему'}
              icon={
                isDark ? (
                  <Sun size={18} color={theme.colors.categoryAmber} strokeWidth={1.7} />
                ) : (
                  <Moon size={18} color={theme.colors.textPrimary} strokeWidth={1.7} />
                )
              }
              onPress={toggleTheme}
            />
            <IconButton
              testID="dashboard-notifications"
              accessibilityLabel={
                unreadCount > 0 ? `Уведомления, непрочитанных: ${unreadCount}` : 'Уведомления'
              }
              icon={<Bell size={18} color={theme.colors.textPrimary} strokeWidth={1.7} />}
              badgeDot={unreadCount > 0}
              onPress={openNotifications}
            />
          </View>
        }
      />

      {resource.status === 'loading' ? <ScreenSkeleton testID="dashboard-loading" /> : null}
      {resource.status === 'error' ? (
        <ScreenError
          testID="dashboard-error"
          message={resource.errorMessage}
          onRetry={resource.reload}
        />
      ) : null}

      {resource.status === 'ready' && data ? (
        <AnimatedScreen style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing[20],
              paddingTop: theme.spacing[12],
              paddingBottom: 112,
              gap: theme.spacing[20],
            }}
          >
            <AnimatedStaggerItem index={0}>
              <HeroBanner
                tone="cobalt"
                backgroundImage={HERO_IMAGES.launchpad}
                artwork={
                  <Image
                    source={isDark ? HERO_IMAGES.rocketDark : HERO_IMAGES.rocket}
                    style={{ width: 76, height: 76, transform: [{ rotate: '25deg' }] }}
                    resizeMode="contain"
                  />
                }
                eyebrow="Целевая траектория СПО"
                badge={data.goalSpecialty ? data.goalSpecialty.code : 'Колледж ГУАП'}
                title={
                  data.goalSpecialty ? data.goalSpecialty.title : data.roadmap.currentGoalTitle
                }
                subtitle={
                  data.goalSpecialty
                    ? data.goalSpecialty.instituteName
                    : 'Колледж ГУАП · приём 2026'
                }
                metricValue={data.goalSpecialty ? `${readinessPercent}%` : undefined}
                metricLabel={data.goalSpecialty ? 'готовность по аттестату' : undefined}
                metricTestID="dashboard-readiness"
                testID="dashboard-goal-card"
              >
                {data.goalSpecialty ? (
                  <View style={styles.heroProgressWrap}>
                    <View style={styles.heroScoreRow}>
                      <Text variant="caption" style={styles.heroMutedText}>
                        Средний балл аттестата к ориентиру
                      </Text>
                      <Text variant="caption" style={styles.heroWhiteText} tabular>
                        {`${studentGpa.toFixed(2)} / ${targetGpaCutoff.toFixed(2)}`}
                      </Text>
                    </View>
                    <View style={styles.heroProgressTrack}>
                      <View
                        style={[
                          styles.heroProgressFill,
                          { width: `${Math.min(100, Math.max(6, readinessPercent))}%` },
                        ]}
                      />
                    </View>
                  </View>
                ) : null}

                <View style={[styles.heroActionsRow, { marginTop: theme.spacing[12] }]}>
                  <Pressable
                    testID="dashboard-calc-cta"
                    accessibilityRole="button"
                    accessibilityLabel="Рассчитать шансы по аттестату"
                    onPress={() =>
                      nav.navigate('CatalogTab', {
                        screen: 'AdmissionCalculator',
                        params: data.goalSpecialty
                          ? { specialtyId: data.goalSpecialty.id }
                          : undefined,
                      })
                    }
                    style={({ pressed }) => [
                      styles.heroPrimaryPill,
                      {
                        backgroundColor: isDark ? 'rgba(15, 23, 42, 0.86)' : '#FFFFFF',
                        borderWidth: isDark ? 1 : 0,
                        borderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : 'transparent',
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}
                  >
                    <Calculator
                      size={15}
                      color={isDark ? '#FFFFFF' : '#005AAA'}
                      strokeWidth={1.9}
                    />
                    <Text variant="label" style={{ color: isDark ? '#FFFFFF' : '#005AAA' }}>
                      Калькулятор аттестата
                    </Text>
                  </Pressable>

                  <Pressable
                    testID="dashboard-hero-roadmap-cta"
                    accessibilityRole="button"
                    accessibilityLabel="Маршрут"
                    onPress={() => nav.navigate('RoadmapTab', { screen: 'Roadmap' })}
                    style={({ pressed }) => [
                      styles.heroSecondaryPill,
                      { opacity: pressed ? 0.82 : 1 },
                    ]}
                  >
                    <Map size={15} color="#FFFFFF" strokeWidth={1.8} />
                    <Text variant="label" style={styles.heroWhiteText}>
                      Маршрут
                    </Text>
                  </Pressable>
                </View>
              </HeroBanner>
            </AnimatedStaggerItem>

            <AnimatedStaggerItem index={1} style={{ gap: theme.spacing[12] }}>
              <Text variant="label" color="textPrimary">
                Быстрые сервисы
              </Text>
              <QuickActionGrid columns={4} items={quickServices} testID="dashboard-quick-grid" />
            </AnimatedStaggerItem>

            <AnimatedStaggerItem index={2} style={{ gap: theme.spacing[12] }}>
              <Text variant="label" color="textPrimary">
                Полезное
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginHorizontal: -theme.spacing[20] }}
                contentContainerStyle={{
                  paddingHorizontal: theme.spacing[20],
                  gap: theme.spacing[12],
                }}
                testID="dashboard-stories-strip"
              >
                {storyCards.map((story) => {
                  const StoryIcon = story.Icon;
                  return (
                    <Pressable
                      key={story.key}
                      testID={story.testID}
                      onPress={story.onPress}
                      accessibilityRole="button"
                      accessibilityLabel={story.title}
                      style={({ pressed }) => [
                        styles.storyCard,
                        {
                          backgroundColor: theme.colors.surface,
                          borderColor: theme.colors.border,
                          transform: [{ scale: pressed && !reduceMotion ? 0.97 : 1 }],
                        },
                        !isDark ? theme.shadows.sm : null,
                      ]}
                    >
                      <View style={styles.storyTopRow}>
                        {story.useBrandLogo ? (
                          <BrandLogo size={26} variant="plain" />
                        ) : StoryIcon ? (
                          <StoryIcon size={20} color={story.accentColor} strokeWidth={1.7} />
                        ) : null}
                        <View
                          style={[styles.storyAccentBar, { backgroundColor: story.accentColor }]}
                        />
                      </View>
                      <View style={{ gap: theme.spacing[4] }}>
                        <Text variant="label" color="textPrimary" numberOfLines={2}>
                          {story.title}
                        </Text>
                        <Text variant="micro" color="textSecondary" numberOfLines={2}>
                          {story.subtitle}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </AnimatedStaggerItem>

            <AnimatedStaggerItem index={3}>
              <Card padding={16} testID="dashboard-next-step">
                <View style={[styles.nextRow, { gap: theme.spacing[16] }]}>
                  <ProgressRing
                    testID="dashboard-roadmap-ring"
                    value={data.roadmap.completionPercent}
                    size={72}
                    label="Прогресс маршрута"
                  />
                  <View style={styles.flex}>
                    <Text variant="caption" color="textSecondary">
                      Следующий шаг
                    </Text>
                    <Text variant="label" numberOfLines={3} style={{ marginTop: theme.spacing[4] }}>
                      {nextStep ? nextStep.title : 'Все этапы маршрута выполнены'}
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.nextActions,
                    { gap: theme.spacing[8], marginTop: theme.spacing[16] },
                  ]}
                >
                  {nextStep ? (
                    <Button
                      testID="dashboard-next-step-cta"
                      label="Перейти к шагу"
                      size="sm"
                      onPress={() => openRoadmapTarget(nav, nextStep.targetRoute)}
                    />
                  ) : null}
                  <Button
                    testID="dashboard-roadmap-cta"
                    label="Весь маршрут"
                    variant="ghost"
                    size="sm"
                    onPress={() => nav.navigate('RoadmapTab', { screen: 'Roadmap' })}
                  />
                </View>
              </Card>
            </AnimatedStaggerItem>

            <AnimatedStaggerItem index={4} style={{ gap: theme.spacing[20] }}>
              <View style={[styles.statsRow, { gap: theme.spacing[12] }]}>
                <StatTile
                  testID="dashboard-stat-xp"
                  label="Опыт"
                  value={data.profile.xp}
                  delta={`Уровень ${data.profile.level}`}
                  style={styles.flex}
                />
                <StatTile
                  testID="dashboard-stat-achievements"
                  label="Достижения"
                  value={`${unlocked}/${data.achievements.length}`}
                  delta={unreadCount > 0 ? `Новых уведомлений: ${unreadCount}` : 'Все просмотрены'}
                  deltaTone={unreadCount > 0 ? 'warning' : 'neutral'}
                  style={styles.flex}
                />
              </View>

              <View>
                <Text
                  variant="label"
                  color="textPrimary"
                  style={{ marginBottom: theme.spacing[8] }}
                >
                  Сроки приёма в Колледж ГУАП 2026
                </Text>
                <Card padding={0}>
                  {ADMISSION_DEADLINES.map((deadline, index) => (
                    <ListItem
                      key={deadline.id}
                      testID={`dashboard-deadline-${deadline.id}`}
                      title={deadline.title}
                      subtitle={deadline.hint}
                      trailing={<Badge label={deadline.dateLabel} tone="warning" showDot />}
                      bordered={index < ADMISSION_DEADLINES.length - 1}
                      onPress={() => openRoadmapTarget(nav, deadline.route)}
                      accessibilityLabel={`${deadline.title}, ${deadline.dateLabel}`}
                    />
                  ))}
                </Card>
              </View>
            </AnimatedStaggerItem>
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
  brandProfileSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroProgressWrap: {
    gap: 6,
  },
  heroScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroWhiteText: {
    color: '#FFFFFF',
  },
  heroMutedText: {
    color: 'rgba(255, 255, 255, 0.84)',
  },
  heroProgressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
  },
  heroProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  heroActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  heroPrimaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  heroSecondaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  storyCard: {
    width: 152,
    minHeight: 124,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'space-between',
    gap: 12,
  },
  storyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storyAccentBar: {
    width: 20,
    height: 3,
    borderRadius: 999,
  },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nextActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statsRow: {
    flexDirection: 'row',
  },
});
