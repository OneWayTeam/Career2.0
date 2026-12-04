import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Bell, FileText, Repeat, Settings, ShieldCheck, Users } from 'lucide-react-native';
import {
  AppHeader,
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  ListItem,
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

export function ParentMoreScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useParentNavigation();
  const { showToast } = useSafeToast();

  const user = useAuthStore((state) => state.user);
  const switchDemoRole = useAuthStore((state) => state.switchDemoRole);
  const storeUnread = useAppStore((state) => state.unreadNotificationsCount);

  const [roleSheetOpen, setRoleSheetOpen] = useState(false);
  const [switchingKey, setSwitchingKey] = useState<string | null>(null);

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
  const unreadCount = summaryResource.data?.unreadCount ?? storeUnread;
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

  const iconProps = { size: 20, color: theme.colors.textSecondary, strokeWidth: 1.75 };

  return (
    <Screen edges={['top', 'left', 'right']} testID="parent-more-screen">
      <AppHeader title="Ещё" subtitle="Кабинет родителя • Навигатор ГУАП" />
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
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            padding: theme.spacing[20],
            paddingBottom: theme.spacing[40],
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

          <View style={{ gap: theme.spacing[8] }}>
            <Text variant="label" color="textSecondary">
              Сопровождение поступления в ГУАП
            </Text>
            <View
              style={[
                styles.groupBox,
                { borderRadius: theme.radii.lg, borderColor: theme.colors.border },
              ]}
            >
              <ListItem
                testID="parent-more-reports"
                title="Сводные отчёты и рекомендации"
                subtitle="Готовность к проходным баллам, экзамены и план поддержки"
                leading={<FileText {...iconProps} />}
                showChevron
                onPress={() => nav.navigate('ParentProgressTab', { screen: 'Reports' })}
              />
              <ListItem
                testID="parent-more-children"
                title="Профили детей и привязка по коду"
                subtitle="Переключение между детьми и ввод кода GUAP26"
                leading={<Users {...iconProps} />}
                showChevron
                onPress={() => nav.navigate('ParentHomeTab', { screen: 'Dashboard' })}
              />
              <ListItem
                testID="parent-more-consents"
                title="Согласия 152-ФЗ"
                subtitle="Подписание и отзыв согласий законного представителя"
                leading={<ShieldCheck {...iconProps} />}
                trailing={
                  pendingConsents > 0 ? (
                    <Badge label={String(pendingConsents)} tone="warning" />
                  ) : undefined
                }
                bordered={false}
                showChevron
                onPress={() => nav.navigate('ParentConsentsTab', { screen: 'Consents' })}
              />
            </View>
          </View>

          <View style={{ gap: theme.spacing[8] }}>
            <Text variant="label" color="textSecondary">
              Параметры аккаунта
            </Text>
            <View
              style={[
                styles.groupBox,
                { borderRadius: theme.radii.lg, borderColor: theme.colors.border },
              ]}
            >
              <ListItem
                testID="parent-more-notifications"
                title="Уведомления"
                subtitle="События приёмной кампании, результаты проб и запросы согласий"
                leading={<Bell {...iconProps} />}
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
                leading={<Settings {...iconProps} />}
                bordered={false}
                showChevron
                onPress={() => nav.navigate('ParentMoreTab', { screen: 'Settings' })}
              />
            </View>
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
              leftIcon={<Repeat size={16} color={theme.colors.textPrimary} strokeWidth={1.75} />}
              style={{ marginTop: theme.spacing[12], alignSelf: 'flex-start' }}
              onPress={() => setRoleSheetOpen(true)}
            />
          </Card>
        </ScrollView>
      ) : null}

      <BottomSheet
        visible={roleSheetOpen}
        onClose={() => setRoleSheetOpen(false)}
        title="Демо-роли платформы"
        subtitle="Мгновенный переход между ролями для проверки сценариев"
        testID="parent-role-switcher-sheet"
      >
        <ScrollView style={styles.roleScroll} showsVerticalScrollIndicator={false}>
          <View
            style={[
              styles.groupBox,
              { borderRadius: theme.radii.md, borderColor: theme.colors.border },
            ]}
          >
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
          </View>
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
  groupBox: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  roleScroll: {
    maxHeight: 400,
  },
});
