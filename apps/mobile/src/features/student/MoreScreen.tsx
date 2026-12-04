import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Calculator,
  Compass,
  Cpu,
  GraduationCap,
  KeyRound,
  Layers,
  Map,
  Settings,
  SlidersHorizontal,
  TrendingUp,
  UserCircle,
} from 'lucide-react-native';
import {
  AppHeader,
  Avatar,
  Badge,
  Card,
  EmptyState,
  NaviAvatarArt,
  QuickActionGrid,
  Screen,
  SearchInput,
  Text,
  type QuickActionItem,
} from '@/components/ui';
import { ROLE_LABELS } from '@/localization';
import { repositories } from '@/services/api';
import { useAppStore, useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { ScreenError, ScreenSkeleton, useAsyncResource, useStudentNavigation } from './support';

interface MoreSummary {
  unreadCount: number;
  achievementsUnlocked: number;
}

interface ServiceCategorySection {
  key: string;
  title: string;
  items: QuickActionItem[];
}

export function MoreScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useStudentNavigation();
  const user = useAuthStore((state) => state.user);
  const storeUnread = useAppStore((state) => state.unreadNotificationsCount);
  const [searchQuery, setSearchQuery] = useState('');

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

  const categories = useMemo<ServiceCategorySection[]>(
    () => [
      {
        key: 'learning',
        title: 'Траектория и обучение',
        items: [
          {
            key: 'roadmap',
            label: 'Маршрут ГУАП',
            subtitle: 'Этапы подготовки и цели',
            icon: Map,
            tone: 'cobalt',
            testID: 'more-link-roadmap',
            onPress: () => nav.navigate('RoadmapTab', { screen: 'Roadmap' }),
          },
          {
            key: 'diagnostics',
            label: 'Диагностика',
            subtitle: 'Оценка склонностей ГУАП',
            icon: Compass,
            tone: 'emerald',
            testID: 'more-link-diagnostics',
            onPress: () => nav.navigate('TrialsTab', { screen: 'Diagnostics' }),
          },
          {
            key: 'trials',
            label: 'Профпробы',
            subtitle: 'Инженерные кейсы кафедр',
            icon: Cpu,
            tone: 'amber',
            testID: 'more-link-trials',
            onPress: () => nav.navigate('TrialsTab', { screen: 'Trials' }),
          },
          {
            key: 'courses',
            label: 'Курсы ГУАП',
            subtitle: 'Модули и практикумы',
            icon: BookOpen,
            tone: 'indigo',
            testID: 'more-link-courses',
            onPress: () => nav.navigate('TrialsTab', { screen: 'Courses' }),
          },
          {
            key: 'skills',
            label: 'Профиль навыков',
            subtitle: 'Hard и Soft компетенции',
            icon: Layers,
            tone: 'emerald',
            testID: 'more-link-skills',
            onPress: () => nav.navigate('TrialsTab', { screen: 'Skills' }),
          },
          {
            key: 'navi',
            label: 'Нави · ИИ',
            subtitle: 'Персональный консультант',
            icon: <NaviAvatarArt size={26} />,
            tone: 'cobalt',
            testID: 'more-link-assistant',
            onPress: () => nav.navigate('AssistantTab', { screen: 'AiAssistant' }),
          },
        ],
      },
      {
        key: 'career',
        title: 'Поступление и карьера',
        items: [
          {
            key: 'specialties',
            label: 'Специальности ГУАП',
            subtitle: 'Институты и бюджетные места',
            icon: GraduationCap,
            tone: 'cobalt',
            testID: 'more-link-specialties',
            onPress: () => nav.navigate('CatalogTab', { screen: 'Specialties' }),
          },
          {
            key: 'calculator',
            label: 'Калькулятор ЕГЭ',
            subtitle: 'Шансы на бюджет и контракт',
            icon: Calculator,
            tone: 'indigo',
            testID: 'more-link-calculator',
            onPress: () => nav.navigate('CatalogTab', { screen: 'AdmissionCalculator' }),
          },
          {
            key: 'matching',
            label: 'Подбор по интересам',
            subtitle: 'Рейтинг направлений ГУАП',
            icon: SlidersHorizontal,
            tone: 'emerald',
            testID: 'more-link-matching',
            onPress: () => nav.navigate('CatalogTab', { screen: 'SpecialtyMatching' }),
          },
          {
            key: 'admission-analytics',
            label: 'Аналитика приёма',
            subtitle: 'Динамика проходных баллов',
            icon: TrendingUp,
            tone: 'amber',
            testID: 'more-link-admission-analytics',
            onPress: () => nav.navigate('CatalogTab', { screen: 'AdmissionAnalytics' }),
          },
          {
            key: 'vacancies',
            label: 'Стажировки и вакансии',
            subtitle: 'Индустриальные партнёры',
            icon: Briefcase,
            tone: 'raspberry',
            testID: 'more-link-vacancies',
            onPress: () => nav.navigate('MoreTab', { screen: 'Vacancies' }),
          },
          {
            key: 'analytics',
            label: 'Карьерная аналитика',
            subtitle: 'Зарплаты и спрос в СПб',
            icon: BarChart3,
            tone: 'cobalt',
            testID: 'more-link-analytics',
            onPress: () => nav.navigate('MoreTab', { screen: 'CareerAnalytics' }),
          },
        ],
      },
      {
        key: 'personal',
        title: 'Личное и настройки',
        items: [
          {
            key: 'profile',
            label: 'Профиль и код',
            subtitle: 'Данные, код GUAP26 и роли',
            icon: UserCircle,
            tone: 'cobalt',
            badgeText: 'GUAP26',
            testID: 'more-link-profile',
            onPress: () => nav.navigate('MoreTab', { screen: 'Profile' }),
          },
          {
            key: 'achievements',
            label: 'Достижения',
            subtitle: 'Награды и сертификаты',
            icon: Award,
            tone: 'amber',
            badgeText: unlockedCount > 0 ? String(unlockedCount) : undefined,
            testID: 'more-link-achievements',
            onPress: () => nav.navigate('MoreTab', { screen: 'Achievements' }),
          },
          {
            key: 'notifications',
            label: 'Уведомления',
            subtitle: 'Проверка работ и приём',
            icon: Bell,
            tone: 'raspberry',
            badgeText: unread > 0 ? String(unread) : undefined,
            testID: 'more-link-notifications',
            onPress: () => nav.navigate('MoreTab', { screen: 'Notifications' }),
          },
          {
            key: 'settings',
            label: 'Настройки',
            subtitle: 'Тема оформления и выход',
            icon: Settings,
            tone: 'indigo',
            testID: 'more-link-settings',
            onPress: () => nav.navigate('MoreTab', { screen: 'Settings' }),
          },
        ],
      },
    ],
    [nav, unlockedCount, unread],
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return categories;
    }
    return categories
      .map((section) => ({
        ...section,
        items: section.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            (item.subtitle?.toLowerCase().includes(q) ?? false) ||
            section.title.toLowerCase().includes(q),
        ),
      }))
      .filter((section) => section.items.length > 0);
  }, [categories, searchQuery]);

  return (
    <Screen edges={['top', 'left', 'right']} testID="more-screen">
      <AppHeader title="Все сервисы" subtitle="Каталог возможностей навигатора ГУАП" />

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
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing[20],
            paddingTop: theme.spacing[8],
            paddingBottom: theme.spacing[40],
            gap: theme.spacing[20],
          }}
        >
          <SearchInput
            testID="more-services-search"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Поиск сервисов и разделов"
          />

          <Card
            variant="goal"
            padding={16}
            testID="more-profile-card"
            onPress={() => nav.navigate('MoreTab', { screen: 'Profile' })}
            accessibilityLabel="Открыть профиль"
          >
            <View style={[styles.profileRow, { gap: theme.spacing[12] }]}>
              <View
                style={[
                  styles.avatarAccentRing,
                  {
                    backgroundColor: theme.colors.categoryCobaltBg,
                    borderColor: theme.colors.categoryCobalt,
                  },
                ]}
              >
                <Avatar uri={user?.avatarUrl} size="md" />
              </View>
              <View style={styles.flex}>
                <Text variant="title" numberOfLines={1}>
                  {user?.fullName ?? 'Артём Соколов'}
                </Text>
                <Text variant="caption" color="textSecondary" numberOfLines={1}>
                  {user?.email ?? 'artem.sokolov@guap.ru'}
                </Text>
                <View style={[styles.profilePillsRow, { marginTop: theme.spacing[8] }]}>
                  <Badge label={user ? ROLE_LABELS[user.role] : ROLE_LABELS.STUDENT} tone="brand" />
                  <View
                    style={[
                      styles.codePill,
                      {
                        backgroundColor: theme.colors.categoryEmeraldBg,
                      },
                    ]}
                  >
                    <KeyRound size={12} color={theme.colors.categoryEmerald} strokeWidth={1.8} />
                    <Text variant="micro" style={{ color: theme.colors.categoryEmerald }} tabular>
                      Код GUAP26
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </Card>

          {filteredCategories.length === 0 ? (
            <EmptyState
              testID="more-services-empty"
              title="Разделы не найдены"
              description="Попробуйте другой запрос — например, «калькулятор», «профпробы» или «навыки»"
              actionLabel="Сбросить поиск"
              onAction={() => setSearchQuery('')}
            />
          ) : (
            filteredCategories.map((section) => (
              <View key={section.key} style={{ gap: theme.spacing[12] }}>
                <Text variant="label" color="textPrimary">
                  {section.title}
                </Text>
                <QuickActionGrid
                  columns={2}
                  items={section.items}
                  testID={`more-grid-${section.key}`}
                />
              </View>
            ))
          )}
        </ScrollView>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    minWidth: 0,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarAccentRing: {
    padding: 3,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  profilePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
});
