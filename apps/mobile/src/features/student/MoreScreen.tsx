import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import {
  Award,
  BarChart3,
  Bell,
  Briefcase,
  Calculator,
  Compass,
  Cpu,
  GraduationCap,
  Layers,
  LogOut,
  Map,
  Settings,
  SlidersHorizontal,
  TrendingUp,
  UserCircle,
} from 'lucide-react-native';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Avatar,
  Badge,
  BrandLogo,
  Button,
  Card,
  Divider,
  EmptyState,
  ModalDialog,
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
import {
  ScreenError,
  ScreenSkeleton,
  useAsyncResource,
  useSafeToast,
  useStudentNavigation,
} from './support';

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
  const rawNav = useContext(NavigationContext);
  const { showToast } = useSafeToast();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const storeUnread = useAppStore((state) => state.unreadNotificationsCount);
  const hasSyncedUnread = useAppStore(
    (state) => (state as { hasSyncedUnreadCount?: boolean }).hasSyncedUnreadCount ?? false,
  );
  const setUnreadCount = useAppStore((state) => state.setUnreadCount);
  const [searchQuery, setSearchQuery] = useState('');
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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

  useEffect(() => {
    if (!summaryResource.data) {
      return;
    }
    const synced =
      (useAppStore.getState() as { hasSyncedUnreadCount?: boolean }).hasSyncedUnreadCount ?? false;
    if (!synced) {
      setUnreadCount(summaryResource.data.unreadCount);
    }
  }, [summaryResource.data, setUnreadCount]);

  useEffect(() => {
    if (!rawNav || typeof rawNav.addListener !== 'function') {
      return undefined;
    }
    return rawNav.addListener('focus', () => {
      void repositories.notifications
        .listNotifications({ page: 1, pageSize: 50 })
        .then((page) => {
          setUnreadCount(page.items.filter((item) => item.status !== 'READ').length);
        })
        .catch(() => undefined);
    });
  }, [rawNav, setUnreadCount]);

  const handleConfirmLogout = useCallback(() => {
    setLoggingOut(true);
    logout()
      .then(() => {
        setLogoutVisible(false);
        showToast({ message: 'Вы вышли из аккаунта', tone: 'info' });
      })
      .catch(() => {
        showToast({ message: 'Не удалось завершить сессию', tone: 'error' });
      })
      .finally(() => setLoggingOut(false));
  }, [logout, showToast]);

  const unread = hasSyncedUnread ? storeUnread : (summaryResource.data?.unreadCount ?? storeUnread);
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
            subtitle: 'Адаптивный тест склонностей',
            icon: Compass,
            tone: 'emerald',
            testID: 'more-link-diagnostics',
            onPress: () => nav.navigate('TrialsTab', { screen: 'Diagnostics' }),
          },
          {
            key: 'trials',
            label: 'Профпробы',
            subtitle: 'Онлайн-профпробы и кейсы кафедр',
            icon: Cpu,
            tone: 'amber',
            testID: 'more-link-trials',
            onPress: () => nav.navigate('TrialsTab', { screen: 'Trials' }),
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
            label: 'Нави · Консультант',
            subtitle: 'Персональный разбор СПО',
            icon: <BrandLogo size={22} variant="plain" />,
            tone: 'cobalt',
            testID: 'more-link-assistant',
            onPress: () => nav.navigate('AssistantTab', { screen: 'AiAssistant' }),
          },
        ],
      },
      {
        key: 'career',
        title: 'Поступление в колледж и карьера',
        items: [
          {
            key: 'specialties',
            label: 'Специальности ГУАП',
            subtitle: 'Колледж СПО и бюджетные места',
            icon: GraduationCap,
            tone: 'cobalt',
            testID: 'more-link-specialties',
            onPress: () => nav.navigate('CatalogTab', { screen: 'Specialties' }),
          },
          {
            key: 'calculator',
            label: 'Калькулятор аттестата',
            subtitle: 'Шансы на бюджет и контракт СПО',
            icon: Calculator,
            tone: 'indigo',
            testID: 'more-link-calculator',
            onPress: () => nav.navigate('CatalogTab', { screen: 'AdmissionCalculator' }),
          },
          {
            key: 'matching',
            label: 'Подбор по интересам',
            subtitle: 'Рейтинг специальностей ГУАП',
            icon: SlidersHorizontal,
            tone: 'emerald',
            testID: 'more-link-matching',
            onPress: () => nav.navigate('CatalogTab', { screen: 'SpecialtyMatching' }),
          },
          {
            key: 'admission-analytics',
            label: 'Аналитика приёма',
            subtitle: 'Динамика баллов аттестата',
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
      <AppHeader title="Все сервисы" subtitle="Каталог возможностей Колледжа ГУАП" showLogo />

      {summaryResource.status === 'loading' ? <ScreenSkeleton testID="more-loading" /> : null}
      {summaryResource.status === 'error' ? (
        <ScreenError
          testID="more-error"
          message={summaryResource.errorMessage}
          onRetry={summaryResource.reload}
        />
      ) : null}

      {summaryResource.status === 'ready' ? (
        <AnimatedScreen style={styles.flexContainer}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing[20],
              paddingTop: theme.spacing[12],
              paddingBottom: 112,
              gap: theme.spacing[20],
            }}
          >
            <SearchInput
              testID="more-services-search"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Поиск сервисов и разделов"
            />

            <AnimatedStaggerItem index={0}>
              <Card
                variant="goal"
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
                    <View style={[styles.profilePillsRow, { marginTop: theme.spacing[8] }]}>
                      <Badge
                        label={user ? ROLE_LABELS[user.role] : ROLE_LABELS.STUDENT}
                        tone="brand"
                      />
                      <Badge label="Код GUAP26" tone="success" showDot />
                    </View>
                  </View>
                </View>
              </Card>
            </AnimatedStaggerItem>

            {filteredCategories.length === 0 ? (
              <EmptyState
                testID="more-services-empty"
                title="Разделы не найдены"
                description="Попробуйте другой запрос — например, «аттестат», «профпробы» или «навыки»"
                actionLabel="Сбросить поиск"
                onAction={() => setSearchQuery('')}
              />
            ) : (
              filteredCategories.map((section, idx) => (
                <AnimatedStaggerItem
                  key={section.key}
                  index={idx + 1}
                  style={{ gap: theme.spacing[12] }}
                >
                  <Text variant="label" color="textPrimary">
                    {section.title}
                  </Text>
                  <QuickActionGrid
                    columns={2}
                    items={section.items}
                    testID={`more-grid-${section.key}`}
                  />
                </AnimatedStaggerItem>
              ))
            )}

            <Divider />

            <Button
              testID="more-logout-button"
              label="Выйти из аккаунта"
              variant="danger"
              fullWidth
              leftIcon={<LogOut size={18} color={theme.colors.textInverse} strokeWidth={1.5} />}
              onPress={() => setLogoutVisible(true)}
            />
          </ScrollView>
        </AnimatedScreen>
      ) : null}

      <ModalDialog
        testID="more-logout-dialog"
        visible={logoutVisible}
        onClose={() => setLogoutVisible(false)}
        title="Выйти из аккаунта"
        description="Сессия на этом устройстве будет завершена. Вы сможете снова войти в любой момент"
        secondaryAction={{
          label: 'Отмена',
          onPress: () => setLogoutVisible(false),
          testID: 'more-logout-cancel',
        }}
        primaryAction={{
          label: 'Выйти',
          variant: 'danger',
          loading: loggingOut,
          onPress: handleConfirmLogout,
          testID: 'more-logout-confirm',
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flexContainer: {
    flex: 1,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  profilePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
});
