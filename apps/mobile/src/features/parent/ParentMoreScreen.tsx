import React, { useCallback, useContext, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import {
  Bell,
  FileText,
  LogOut,
  Repeat,
  Settings,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import {
  AnimatedScreen,
  AppHeader,
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  Divider,
  ListItem,
  ModalDialog,
  Screen,
  Text,
} from '@/components/ui';
import { ROLE_LABELS, pluralizeRu, ru } from '@/localization';
import { repositories } from '@/services/api';
import { useAppStore, useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import {
  DEMO_ROLE_OPTIONS,
  OfflineBanner,
  ScreenError,
  ScreenSkeleton,
  useAsyncResource,
  useParentNavigation,
  useSafeToast,
  type DemoRoleOption,
} from './support';

interface ParentMoreSummary {
  childrenCount: number;
  unreadCount: number;
  pendingConsentsCount: number;
}

function RowIcon({ Icon }: { Icon: LucideIcon }): React.ReactElement {
  const { theme } = useTheme();
  return <Icon size={18} color={theme.colors.textSecondary} strokeWidth={1.5} />;
}

export function ParentMoreScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useParentNavigation();
  const rawNav = useContext(NavigationContext);
  const { showToast } = useSafeToast();

  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const switchDemoRole = useAuthStore((state) => state.switchDemoRole);
  const storeUnread = useAppStore((state) => state.unreadNotificationsCount);
  const hasSyncedUnread = useAppStore(
    (state) => (state as { hasSyncedUnreadCount?: boolean }).hasSyncedUnreadCount ?? false,
  );
  const setUnreadCount = useAppStore((state) => state.setUnreadCount);

  const [roleSheetOpen, setRoleSheetOpen] = useState(false);
  const [switchingKey, setSwitchingKey] = useState<string | null>(null);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadSummary = useCallback(async (): Promise<ParentMoreSummary> => {
    const [children, notificationsPage, consents] = await Promise.all([
      repositories.parent.listChildren(),
      repositories.notifications.listNotifications({ page: 1, pageSize: 50 }),
      repositories.parent.listConsents(),
    ]);

    return {
      childrenCount: children.length,
      unreadCount: notificationsPage.items.filter((n) => n.status !== 'READ').length,
      pendingConsentsCount: consents.filter((c) => c.status === 'PENDING').length,
    };
  }, []);

  const summaryResource = useAsyncResource<ParentMoreSummary>(loadSummary);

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
          setUnreadCount(page.items.filter((n) => n.status !== 'READ').length);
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

  const unreadCount = hasSyncedUnread
    ? storeUnread
    : (summaryResource.data?.unreadCount ?? storeUnread);
  const childrenCount = summaryResource.data?.childrenCount ?? 0;
  const pendingConsents = summaryResource.data?.pendingConsentsCount ?? 0;

  const handleSwitchRole = useCallback(
    (option: DemoRoleOption) => {
      setSwitchingKey(option.key);
      switchDemoRole(option.role, option.subRole)
        .then(() => {
          setRoleSheetOpen(false);
          showToast({ message: `Активна роль: ${option.title}`, tone: 'info' });
        })
        .catch(() => {
          showToast({ message: 'Не удалось переключить демо-роль', tone: 'error' });
        })
        .finally(() => setSwitchingKey(null));
    },
    [showToast, switchDemoRole],
  );

  return (
    <Screen edges={['top', 'left', 'right']} testID="parent-more-screen">
      <AppHeader title="Ещё" subtitle="Кабинет родителя · Колледж ГУАП" showLogo />
      <OfflineBanner />

      {summaryResource.status === 'loading' ? (
        <ScreenSkeleton testID="parent-more-loading" />
      ) : null}

      {summaryResource.status === 'error' ? (
        <ScreenError
          testID="parent-more-error"
          message={summaryResource.errorMessage}
          onRetry={summaryResource.reload}
        />
      ) : null}

      {summaryResource.status === 'ready' ? (
        <AnimatedScreen style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: theme.spacing[20],
              paddingBottom: 112,
              gap: theme.spacing[24],
            }}
          >
            <Card padding={16} testID="parent-more-profile-card">
              <View style={[styles.profileRow, { gap: theme.spacing[12] }]}>
                <Avatar uri={user?.avatarUrl} size="md" />
                <View style={styles.flex}>
                  <Text variant="title" numberOfLines={1}>
                    {user?.fullName ?? 'Елена Соколова'}
                  </Text>
                  <Text variant="caption" color="textSecondary" numberOfLines={1}>
                    {user?.email ?? 'elena.sokolova@guap.ru'}
                  </Text>
                  <Text
                    variant="caption"
                    color="textSecondary"
                    tabular
                    style={{ marginTop: theme.spacing[2] }}
                  >
                    {`Привязано профилей: ${pluralizeRu(childrenCount, 'ученик', 'ученика', 'учеников')}`}
                  </Text>
                </View>
                <Badge label={user ? ROLE_LABELS[user.role] : ROLE_LABELS.PARENT} tone="brand" />
              </View>
            </Card>

            <View>
              <Text
                variant="label"
                color="textSecondary"
                style={{ marginBottom: theme.spacing[8] }}
              >
                Сопровождение поступления в ГУАП
              </Text>
              <Card padding={0}>
                <ListItem
                  testID="parent-more-reports"
                  title="Сводные отчёты и рекомендации"
                  subtitle="Средний балл аттестата, специальности СПО и план поддержки"
                  leading={<RowIcon Icon={FileText} />}
                  showChevron
                  onPress={() => nav.navigate('ParentProgressTab', { screen: 'Reports' })}
                />
                <ListItem
                  testID="parent-more-children"
                  title="Профили детей и привязка по коду"
                  subtitle="Переключение между детьми и ввод кода GUAP26"
                  leading={<RowIcon Icon={Users} />}
                  showChevron
                  onPress={() => nav.navigate('ParentHomeTab', { screen: 'Dashboard' })}
                />
                <ListItem
                  testID="parent-more-consents"
                  title="Согласия родителей"
                  subtitle="Подписание и отзыв согласий родителя"
                  leading={<RowIcon Icon={ShieldCheck} />}
                  trailing={
                    pendingConsents > 0 ? (
                      <Badge label={String(pendingConsents)} tone="warning" />
                    ) : undefined
                  }
                  bordered={false}
                  showChevron
                  onPress={() => nav.navigate('ParentConsentsTab', { screen: 'Consents' })}
                />
              </Card>
            </View>

            <View>
              <Text
                variant="label"
                color="textSecondary"
                style={{ marginBottom: theme.spacing[8] }}
              >
                Параметры аккаунта
              </Text>
              <Card padding={0}>
                <ListItem
                  testID="parent-more-notifications"
                  title="Уведомления"
                  subtitle="События приёмной кампании, результаты проб и запросы согласий"
                  leading={<RowIcon Icon={Bell} />}
                  trailing={
                    unreadCount > 0 ? (
                      <Badge label={String(unreadCount)} tone="raspberry" />
                    ) : undefined
                  }
                  showChevron
                  onPress={() => nav.navigate('ParentMoreTab', { screen: 'Notifications' })}
                />
                <ListItem
                  testID="parent-more-settings"
                  title="Настройки"
                  subtitle="Тема оформления, каналы уведомлений и выход из аккаунта"
                  leading={<RowIcon Icon={Settings} />}
                  bordered={false}
                  showChevron
                  onPress={() => nav.navigate('ParentMoreTab', { screen: 'Settings' })}
                />
              </Card>
            </View>

            <Card variant="subtle" padding={16} testID="parent-role-switcher-card">
              <Text variant="label">{ru.auth.demoRoleSwitchTitle}</Text>
              <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
                Переключитесь на роль ученика, сотрудника организации или администратора платформы
              </Text>
              <Button
                testID="parent-role-switcher-open"
                label="Переключить демо-роль"
                variant="secondary"
                size="sm"
                leftIcon={<Repeat size={16} color={theme.colors.textPrimary} strokeWidth={1.5} />}
                style={{ marginTop: theme.spacing[12], alignSelf: 'flex-start' }}
                onPress={() => setRoleSheetOpen(true)}
              />
            </Card>

            <Divider />

            <Button
              testID="parent-more-logout-button"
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
        testID="parent-more-logout-dialog"
        visible={logoutVisible}
        onClose={() => setLogoutVisible(false)}
        title="Выйти из аккаунта"
        description="Сессия на этом устройстве будет завершена. Вы сможете снова войти в любой момент"
        secondaryAction={{
          label: 'Отмена',
          onPress: () => setLogoutVisible(false),
          testID: 'parent-more-logout-cancel',
        }}
        primaryAction={{
          label: 'Выйти',
          variant: 'danger',
          loading: loggingOut,
          onPress: handleConfirmLogout,
          testID: 'parent-more-logout-confirm',
        }}
      />

      <BottomSheet
        visible={roleSheetOpen}
        onClose={() => setRoleSheetOpen(false)}
        title="Демо-роли платформы"
        subtitle="Мгновенный переход между ролями для проверки сценариев"
        testID="parent-role-switcher-sheet"
      >
        <ScrollView style={styles.roleScroll} showsVerticalScrollIndicator={false}>
          <Card padding={0}>
            {DEMO_ROLE_OPTIONS.map((option, index) => {
              const isCurrent =
                user?.role === option.role &&
                (!option.subRole || user?.activeOrgSubRole === option.subRole);
              return (
                <ListItem
                  key={option.key}
                  testID={`parent-demo-role-${option.key}`}
                  title={option.title}
                  subtitle={option.subtitle}
                  selected={isCurrent}
                  disabled={switchingKey !== null}
                  bordered={index < DEMO_ROLE_OPTIONS.length - 1}
                  trailing={isCurrent ? <Badge label="Текущая" tone="brand" /> : undefined}
                  onPress={() => handleSwitchRole(option)}
                />
              );
            })}
          </Card>
        </ScrollView>
      </BottomSheet>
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
  roleScroll: {
    maxHeight: 400,
  },
});
