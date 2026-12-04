import React, { useCallback, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Calculator,
  Compass,
  Cpu,
  Layers,
  Map,
  Moon,
  SlidersHorizontal,
  Sun,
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
  Avatar,
  Badge,
  Button,
  Card,
  HeroBanner,
  IconButton,
  ListItem,
  NaviAvatarArt,
  ProgressRing,
  QuickActionGrid,
  Screen,
  StatTile,
  Text,
  TrajectoryArt,
  type QuickActionItem,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useAuthStore } from '@/store';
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
  route: 'AdmissionCalculator' | 'Specialties' | 'Vacancies';
}

interface StoryCardConfig {
  key: string;
  title: string;
  subtitle: string;
  accentBg: string;
  accentFg: string;
  iconNode: React.ReactNode;
  onPress: () => void;
  testID: string;
}

/** Reference dates of the GUAP 2026 bachelor admission campaign. */
export const ADMISSION_DEADLINES: readonly AdmissionDeadline[] = [
  {
    id: 'docs',
    title: 'Приём документов на бюджет',
    dateLabel: '25.07.2026',
    hint: 'Проверьте сумму баллов в калькуляторе',
    route: 'AdmissionCalculator',
  },
  {
    id: 'consent',
    title: 'Заявление о согласии на зачисление',
    dateLabel: '03.08.2026',
    hint: 'Сравните приоритетные направления',
    route: 'Specialties',
  },
  {
    id: 'internship',
    title: 'Набор на летние стажировки партнёров',
    dateLabel: '15.08.2026',
    hint: 'Витрина доступна после подтверждения статуса',
    route: 'Vacancies',
  },
];

export function calculateReadiness(score: number, cutoff: number): number {
  if (cutoff <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((score / cutoff) * 100)));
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
  const user = useAuthStore((state) => state.user);
  const resource = useAsyncResource<DashboardData>(loadDashboard);
  const data = resource.data;

  const nextStep = useMemo(
    () => (data ? getNextActiveRoadmapStep(data.roadmap.steps) : null),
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

  const unreadCount = data?.notifications.filter((n) => n.status !== 'READ').length ?? 0;
  const unlocked = data?.achievements.filter((a) => a.progressPercent >= 100).length ?? 0;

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
        key: 'courses',
        label: 'Курсы',
        icon: BookOpen,
        tone: 'indigo',
        testID: 'dashboard-quick-courses',
        onPress: () => nav.navigate('TrialsTab', { screen: 'Courses' }),
      },
      {
        key: 'trials',
        label: 'Профпробы',
        icon: Cpu,
        tone: 'amber',
        testID: 'dashboard-quick-trials',
        onPress: () => nav.navigate('TrialsTab', { screen: 'Trials' }),
      },
      {
        key: 'vacancies',
        label: 'Вакансии',
        icon: Briefcase,
        tone: 'raspberry',
        testID: 'dashboard-quick-vacancies',
        onPress: () => nav.navigate('CatalogTab', { screen: 'Vacancies' }),
      },
    ],
    [nav],
  );

  const storyCards = useMemo<StoryCardConfig[]>(
    () => [
      {
        key: 'navi',
        title: 'ИИ-навигатор Нави',
        subtitle: 'Персональный разбор ЕГЭ',
        accentBg: theme.colors.heroNavyStart,
        accentFg: '#FFFFFF',
        iconNode: <NaviAvatarArt size={36} />,
        testID: 'dashboard-story-navi',
        onPress: () => nav.navigate('AssistantTab', { screen: 'AiAssistant' }),
      },
      {
        key: 'matching',
        title: 'Подбор вуза',
        subtitle: 'Рейтинг по интересам',
        accentBg: theme.colors.categoryCobaltBg,
        accentFg: theme.colors.categoryCobalt,
        iconNode: (
          <SlidersHorizontal size={20} color={theme.colors.categoryCobalt} strokeWidth={1.8} />
        ),
        testID: 'dashboard-story-matching',
        onPress: () => nav.navigate('CatalogTab', { screen: 'SpecialtyMatching' }),
      },
      {
        key: 'skills',
        title: 'Профиль навыков',
        subtitle: 'Hard & Soft компетенции',
        accentBg: theme.colors.categoryEmeraldBg,
        accentFg: theme.colors.categoryEmerald,
        iconNode: <Layers size={20} color={theme.colors.categoryEmerald} strokeWidth={1.8} />,
        testID: 'dashboard-story-skills',
        onPress: () => nav.navigate('TrialsTab', { screen: 'Skills' }),
      },
      {
        key: 'achievements',
        title: 'Достижения',
        subtitle: unlocked > 0 ? `Открыто наград: ${unlocked}` : 'Сертификаты ГУАП',
        accentBg: theme.colors.categoryAmberBg,
        accentFg: theme.colors.categoryAmber,
        iconNode: <Award size={20} color={theme.colors.categoryAmber} strokeWidth={1.8} />,
        testID: 'dashboard-story-achievements',
        onPress: () => nav.navigate('MoreTab', { screen: 'Achievements' }),
      },
    ],
    [nav, theme.colors, unlocked],
  );

  const firstName = user?.fullName?.split(' ')[0] ?? 'Артём';

  return (
    <Screen edges={['top', 'left', 'right']} testID="student-dashboard-screen">
      <View
        style={[
          styles.topBar,
          {
            paddingHorizontal: theme.spacing[20],
            paddingVertical: theme.spacing[12],
            gap: theme.spacing[12],
          },
        ]}
      >
        <Pressable
          testID="dashboard-profile-button"
          onPress={openProfile}
          accessibilityRole="button"
          accessibilityLabel={`Профиль: ${user?.fullName ?? firstName}`}
          style={({ pressed }) => [
            styles.profileGreeting,
            { gap: theme.spacing[12], opacity: pressed ? 0.78 : 1 },
          ]}
        >
          <Avatar uri={user?.avatarUrl} size="md" />
          <View style={styles.flex}>
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              Карьерный навигатор ГУАП
            </Text>
            <Text variant="title" color="textPrimary" numberOfLines={1}>
              {firstName} ›
            </Text>
          </View>
        </Pressable>

        <View style={[styles.topActions, { gap: theme.spacing[4] }]}>
          <IconButton
            testID="dashboard-theme-toggle"
            accessibilityLabel={isDark ? 'Включить светлую тему' : 'Включить тёмную тему'}
            icon={
              isDark ? (
                <Sun size={19} color={theme.colors.categoryAmber} strokeWidth={1.7} />
              ) : (
                <Moon size={19} color={theme.colors.textPrimary} strokeWidth={1.7} />
              )
            }
            onPress={toggleTheme}
          />
          <IconButton
            testID="dashboard-notifications"
            accessibilityLabel={
              unreadCount > 0 ? `Уведомления, непрочитанных: ${unreadCount}` : 'Уведомления'
            }
            icon={<Bell size={19} color={theme.colors.textPrimary} strokeWidth={1.7} />}
            badgeDot={unreadCount > 0}
            onPress={openNotifications}
          />
        </View>
      </View>

      {resource.status === 'loading' ? <ScreenSkeleton testID="dashboard-loading" /> : null}
      {resource.status === 'error' ? (
        <ScreenError
          testID="dashboard-error"
          message={resource.errorMessage}
          onRetry={resource.reload}
        />
      ) : null}

      {resource.status === 'ready' && data ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing[20],
            paddingTop: theme.spacing[8],
            paddingBottom: theme.spacing[40],
            gap: theme.spacing[20],
          }}
        >
          <HeroBanner
            tone="cobalt"
            eyebrow="Целевая траектория"
            badge={data.goalSpecialty ? data.goalSpecialty.code : 'ГУАП 2026'}
            title={data.goalSpecialty ? data.goalSpecialty.title : data.roadmap.currentGoalTitle}
            subtitle={data.goalSpecialty ? data.goalSpecialty.instituteName : undefined}
            metricValue={data.goalSpecialty ? `${readinessPercent}%` : undefined}
            metricLabel={data.goalSpecialty ? 'готовность' : undefined}
            metricTestID="dashboard-readiness"
            artwork={<TrajectoryArt width={104} height={90} />}
            testID="dashboard-goal-card"
          >
            {data.goalSpecialty ? (
              <View style={styles.heroProgressWrap}>
                <View style={styles.heroScoreRow}>
                  <Text variant="caption" style={styles.heroMutedText}>
                    Баллы к проходному ориентиру
                  </Text>
                  <Text variant="caption" style={styles.heroWhiteText} tabular>
                    {`${data.profile.gpaOrExamScore} / ${data.goalSpecialty.cutoffScoreLastYear}`}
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
                accessibilityLabel="Рассчитать шансы"
                onPress={() =>
                  nav.navigate('CatalogTab', {
                    screen: 'AdmissionCalculator',
                    params: data.goalSpecialty ? { specialtyId: data.goalSpecialty.id } : undefined,
                  })
                }
                style={({ pressed }) => [styles.heroPrimaryPill, { opacity: pressed ? 0.88 : 1 }]}
              >
                <Calculator size={15} color="#005AAA" strokeWidth={1.9} />
                <Text variant="label" style={styles.heroPrimaryPillText}>
                  Рассчитать шансы
                </Text>
              </Pressable>

              <Pressable
                testID="dashboard-hero-roadmap-cta"
                accessibilityRole="button"
                accessibilityLabel="Маршрут"
                onPress={() => nav.navigate('RoadmapTab', { screen: 'Roadmap' })}
                style={({ pressed }) => [styles.heroSecondaryPill, { opacity: pressed ? 0.82 : 1 }]}
              >
                <Map size={15} color="#FFFFFF" strokeWidth={1.8} />
                <Text variant="label" style={styles.heroWhiteText}>
                  Маршрут
                </Text>
              </Pressable>
            </View>
          </HeroBanner>

          <View style={{ gap: theme.spacing[12] }}>
            <Text variant="label" color="textPrimary">
              Быстрые сервисы
            </Text>
            <QuickActionGrid columns={4} items={quickServices} testID="dashboard-quick-grid" />
          </View>

          <View style={{ gap: theme.spacing[12] }}>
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
                const isNavi = story.key === 'navi';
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
                        backgroundColor: isNavi ? story.accentBg : theme.colors.surface,
                        borderColor: isNavi ? 'rgba(255,255,255,0.16)' : theme.colors.border,
                        transform: [{ scale: pressed && !reduceMotion ? 0.97 : 1 }],
                      },
                      !isDark && !isNavi ? theme.shadows.sm : null,
                    ]}
                  >
                    <View
                      style={[
                        styles.storyIconBadge,
                        {
                          backgroundColor: isNavi ? 'rgba(255,255,255,0.12)' : story.accentBg,
                        },
                      ]}
                    >
                      {story.iconNode}
                    </View>
                    <Text
                      variant="label"
                      style={isNavi ? styles.heroWhiteText : undefined}
                      color={isNavi ? undefined : 'textPrimary'}
                      numberOfLines={2}
                    >
                      {story.title}
                    </Text>
                    <Text
                      variant="micro"
                      style={isNavi ? styles.heroMutedText : undefined}
                      color={isNavi ? undefined : 'textSecondary'}
                      numberOfLines={2}
                    >
                      {story.subtitle}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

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
              style={[styles.nextActions, { gap: theme.spacing[8], marginTop: theme.spacing[16] }]}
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
            <Text variant="label" color="textPrimary" style={{ marginBottom: theme.spacing[8] }}>
              Ближайшие сроки приёма 2026
            </Text>
            <Card padding={0}>
              {ADMISSION_DEADLINES.map((deadline, index) => (
                <ListItem
                  key={deadline.id}
                  testID={`dashboard-deadline-${deadline.id}`}
                  title={deadline.title}
                  subtitle={deadline.hint}
                  trailing={<Badge label={deadline.dateLabel} tone="warning" />}
                  bordered={index < ADMISSION_DEADLINES.length - 1}
                  onPress={() => openRoadmapTarget(nav, deadline.route)}
                  accessibilityLabel={`${deadline.title}, ${deadline.dateLabel}`}
                />
              ))}
            </Card>
          </View>
        </ScrollView>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileGreeting: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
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
    color: 'rgba(255, 255, 255, 0.82)',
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
    backgroundColor: '#FFFFFF',
  },
  heroPrimaryPillText: {
    color: '#005AAA',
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
    width: 148,
    minHeight: 132,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'space-between',
    gap: 8,
  },
  storyIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
