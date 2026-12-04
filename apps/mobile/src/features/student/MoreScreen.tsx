import React, { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Award,
  BarChart3,
  Bell,
  Briefcase,
  Calculator,
  Compass,
  GraduationCap,
  Layers,
  Settings,
  UserCircle,
} from 'lucide-react-native';
import { AppHeader, Avatar, Badge, Card, ListItem, Screen, Text } from '@/components/ui';
import { ROLE_LABELS } from '@/localization';
import { repositories } from '@/services/api';
import { useAppStore, useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { ScreenError, ScreenSkeleton, useAsyncResource, useStudentNavigation } from './support';

interface MoreSummary {
  unreadCount: number;
  achievementsUnlocked: number;
}

export function MoreScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useStudentNavigation();
  const user = useAuthStore((state) => state.user);
  const storeUnread = useAppStore((state) => state.unreadNotificationsCount);

  const loader = useCallback(async (): Promise<MoreSummary> => {
    const [notificationsPage, achievements] = await Promise.all([
      repositories.notifications.listNotifications({ page: 1, pageSize: 50 }),
      repositories.student.getAchievements(),
    ]);
    return {
      unreadCount: notificationsPage.items.filter((item) => item.status !== 'READ').length,
      achievementsUnlocked: achievements.filter((item) => item.progressPercent >= 100).length,
    };
  }, []);

  const summaryResource = useAsyncResource<MoreSummary>(loader);
  const unread = summaryResource.data?.unreadCount ?? storeUnread;
  const unlockedCount = summaryResource.data?.achievementsUnlocked ?? 0;

  const iconProps = { size: 20, color: theme.colors.textSecondary, strokeWidth: 1.75 };

  return (
    <Screen edges={['top', 'left', 'right']} testID="more-screen">
      <AppHeader title="Ещё" subtitle="Разделы навигатора ГУАП" />

      {summaryResource.status === 'loading' ? <ScreenSkeleton testID="more-loading" /> : null}
      {summaryResource.status === 'error' ? (
        <ScreenError
          testID="more-error"
          message={summaryResource.errorMessage}
          onRetry={summaryResource.reload}
        />
      ) : null}

      {summaryResource.status === 'ready' ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            padding: theme.spacing[20],
            paddingBottom: theme.spacing[40],
            gap: theme.spacing[24],
          }}
        >
          <Card
            padding={16}
            testID="more-profile-card"
            onPress={() => nav.navigate('MoreTab', { screen: 'Profile' })}
            accessibilityLabel="Открыть профиль"
          >
            <View style={[styles.profileRow, { gap: theme.spacing[12] }]}>
              <Avatar uri={user?.avatarUrl} size="md" />
              <View style={styles.flex}>
                <Text variant="title" numberOfLines={1}>
                  {user?.fullName ?? 'Артём Соколов'}
                </Text>
                <Text variant="caption" color="textSecondary" numberOfLines={1}>
                  {user?.email ?? 'artem.sokolov@guap.ru'}
                </Text>
              </View>
              <Badge label={user ? ROLE_LABELS[user.role] : ROLE_LABELS.STUDENT} tone="brand" />
            </View>
          </Card>

          <View style={{ gap: theme.spacing[8] }}>
            <Text variant="label" color="textSecondary">
              Личный кабинет
            </Text>
            <View
              style={[
                styles.groupBox,
                { borderRadius: theme.radii.lg, borderColor: theme.colors.border },
              ]}
            >
              <ListItem
                testID="more-link-profile"
                title="Профиль и код для родителя"
                subtitle="Личные данные, код GUAP26 и демо-роли"
                leading={<UserCircle {...iconProps} />}
                showChevron
                onPress={() => nav.navigate('MoreTab', { screen: 'Profile' })}
              />
              <ListItem
                testID="more-link-achievements"
                title="Достижения и сертификаты"
                subtitle="Награды маршрута и завершённых профпроб"
                leading={<Award {...iconProps} />}
                trailing={
                  unlockedCount > 0 ? <Badge label={String(unlockedCount)} tone="success" /> : null
                }
                showChevron
                onPress={() => nav.navigate('MoreTab', { screen: 'Achievements' })}
              />
              <ListItem
                testID="more-link-notifications"
                title="Уведомления"
                subtitle="Проверка работ, поступление и новости"
                leading={<Bell {...iconProps} />}
                trailing={unread > 0 ? <Badge label={String(unread)} tone="raspberry" /> : null}
                showChevron
                onPress={() => nav.navigate('MoreTab', { screen: 'Notifications' })}
              />
              <ListItem
                testID="more-link-settings"
                title="Настройки"
                subtitle="Тема оформления, уведомления и выход"
                leading={<Settings {...iconProps} />}
                bordered={false}
                showChevron
                onPress={() => nav.navigate('MoreTab', { screen: 'Settings' })}
              />
            </View>
          </View>

          <View style={{ gap: theme.spacing[8] }}>
            <Text variant="label" color="textSecondary">
              Диагностика и компетенции
            </Text>
            <View
              style={[
                styles.groupBox,
                { borderRadius: theme.radii.lg, borderColor: theme.colors.border },
              ]}
            >
              <ListItem
                testID="more-link-diagnostics"
                title="Профориентационная диагностика"
                subtitle="Оценка склонностей к инженерным и ИТ-направлениям"
                leading={<Compass {...iconProps} />}
                showChevron
                onPress={() => nav.navigate('RoadmapTab', { screen: 'Diagnostics' })}
              />
              <ListItem
                testID="more-link-skills"
                title="Профиль навыков"
                subtitle="Предметные и гибкие компетенции"
                leading={<Layers {...iconProps} />}
                bordered={false}
                showChevron
                onPress={() => nav.navigate('RoadmapTab', { screen: 'Skills' })}
              />
            </View>
          </View>

          <View style={{ gap: theme.spacing[8] }}>
            <Text variant="label" color="textSecondary">
              Поступление и карьера ГУАП
            </Text>
            <View
              style={[
                styles.groupBox,
                { borderRadius: theme.radii.lg, borderColor: theme.colors.border },
              ]}
            >
              <ListItem
                testID="more-link-specialties"
                title="Специальности ГУАП"
                subtitle="Институты, бюджетные места и предметы ЕГЭ"
                leading={<GraduationCap {...iconProps} />}
                showChevron
                onPress={() => nav.navigate('CatalogTab', { screen: 'Specialties' })}
              />
              <ListItem
                testID="more-link-calculator"
                title="Калькулятор поступления"
                subtitle="Оценка шансов по баллам ЕГЭ и индивидуальным достижениям"
                leading={<Calculator {...iconProps} />}
                showChevron
                onPress={() => nav.navigate('CatalogTab', { screen: 'AdmissionCalculator' })}
              />
              <ListItem
                testID="more-link-vacancies"
                title="Стажировки и вакансии"
                subtitle="Предложения индустриальных партнёров ГУАП"
                leading={<Briefcase {...iconProps} />}
                showChevron
                onPress={() => nav.navigate('MoreTab', { screen: 'Vacancies' })}
              />
              <ListItem
                testID="more-link-analytics"
                title="Карьерная аналитика"
                subtitle="Востребованные треки и зарплатные ориентиры"
                leading={<BarChart3 {...iconProps} />}
                bordered={false}
                showChevron
                onPress={() => nav.navigate('MoreTab', { screen: 'CareerAnalytics' })}
              />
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
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  groupBox: {
    borderWidth: 1,
    overflow: 'hidden',
  },
});
