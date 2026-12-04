import React, { useCallback, useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Bell, CalendarClock, Trophy, Zap } from 'lucide-react-native';
import { getNextActiveRoadmapStep } from '@career-nav/domain';
import type {
  Achievement,
  AppNotification,
  CareerRoadmap,
  Specialty,
  StudentProfile,
} from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  IconButton,
  ListItem,
  ProgressRing,
  Screen,
  StatTile,
  Text,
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
  const { theme } = useTheme();
  const nav = useStudentNavigation();
  const user = useAuthStore((state) => state.user);
  const resource = useAsyncResource<DashboardData>(loadDashboard);
  const data = resource.data;

  const nextStep = useMemo(
    () => (data ? getNextActiveRoadmapStep(data.roadmap.steps) : null),
    [data],
  );

  const openNotifications = useCallback(
    () => nav.navigate('MoreTab', { screen: 'Notifications' }),
    [nav],
  );

  const unreadCount = data?.notifications.filter((n) => n.status !== 'READ').length ?? 0;
  const unlocked = data?.achievements.filter((a) => a.progressPercent >= 100).length ?? 0;

  return (
    <Screen edges={['top', 'left', 'right']} testID="student-dashboard-screen">
      <AppHeader
        title="Главная"
        subtitle={user?.fullName}
        rightAction={
          <IconButton
            testID="dashboard-notifications"
            accessibilityLabel={
              unreadCount > 0 ? `Уведомления, непрочитанных: ${unreadCount}` : 'Уведомления'
            }
            icon={<Bell size={22} color={theme.colors.textPrimary} strokeWidth={1.75} />}
            badgeDot={unreadCount > 0}
            onPress={openNotifications}
          />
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
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            padding: theme.spacing[20],
            paddingBottom: theme.spacing[40],
            gap: theme.spacing[24],
          }}
        >
          <Card variant="goal" padding={20} testID="dashboard-goal-card">
            <View style={[styles.goalTop, { gap: theme.spacing[16] }]}>
              <View style={styles.flex}>
                <Text variant="caption" color="textSecondary">
                  Целевая специальность
                </Text>
                <Text variant="section" style={{ marginTop: theme.spacing[4] }}>
                  {data.goalSpecialty
                    ? `${data.goalSpecialty.code} ${data.goalSpecialty.title}`
                    : data.roadmap.currentGoalTitle}
                </Text>
                {data.goalSpecialty ? (
                  <Text
                    variant="bodySmall"
                    color="textSecondary"
                    style={{ marginTop: theme.spacing[4] }}
                  >
                    {data.goalSpecialty.instituteName}
                  </Text>
                ) : null}
              </View>
              {data.goalSpecialty ? (
                <View style={styles.readiness}>
                  <Text variant="metric" tabular testID="dashboard-readiness">
                    {`${calculateReadiness(
                      data.profile.gpaOrExamScore,
                      data.goalSpecialty.cutoffScoreLastYear,
                    )}%`}
                  </Text>
                  <Text variant="caption" color="textSecondary">
                    готовность
                  </Text>
                </View>
              ) : null}
            </View>
            {data.goalSpecialty ? (
              <Text
                variant="bodySmall"
                color="textSecondary"
                tabular
                style={{ marginTop: theme.spacing[12] }}
              >
                {`Ваши баллы ${data.profile.gpaOrExamScore}, проходной прошлого года ${data.goalSpecialty.cutoffScoreLastYear}`}
              </Text>
            ) : null}
            <Button
              testID="dashboard-calc-cta"
              label="Рассчитать шансы"
              variant="secondary"
              size="sm"
              style={{ marginTop: theme.spacing[16], alignSelf: 'flex-start' }}
              onPress={() =>
                nav.navigate('CatalogTab', {
                  screen: 'AdmissionCalculator',
                  params: data.goalSpecialty ? { specialtyId: data.goalSpecialty.id } : undefined,
                })
              }
            />
          </Card>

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
                <Text variant="label" numberOfLines={3}>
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
              icon={<Zap size={16} color={theme.colors.textSecondary} strokeWidth={1.75} />}
              style={styles.flex}
            />
            <StatTile
              testID="dashboard-stat-achievements"
              label="Достижения"
              value={`${unlocked}/${data.achievements.length}`}
              delta={unreadCount > 0 ? `Новых уведомлений: ${unreadCount}` : 'Новых нет'}
              deltaTone={unreadCount > 0 ? 'warning' : 'neutral'}
              icon={<Trophy size={16} color={theme.colors.textSecondary} strokeWidth={1.75} />}
              style={styles.flex}
            />
          </View>

          <View>
            <View style={[styles.sectionHead, { marginBottom: theme.spacing[8] }]}>
              <CalendarClock size={18} color={theme.colors.textSecondary} strokeWidth={1.75} />
              <Text variant="title" style={{ marginLeft: theme.spacing[8] }}>
                Ближайшие сроки
              </Text>
            </View>
            <View
              style={{
                borderRadius: theme.radii.lg,
                borderWidth: 1,
                borderColor: theme.colors.border,
                overflow: 'hidden',
              }}
            >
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
            </View>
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
  goalTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  readiness: {
    alignItems: 'flex-end',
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
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
