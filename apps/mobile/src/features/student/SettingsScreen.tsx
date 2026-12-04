import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Eye, LogOut, Monitor, Moon, Sun } from 'lucide-react-native';
import type { NotificationChannelPreferences } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  ModalDialog,
  Screen,
  SegmentedTabs,
  Skeleton,
  Switch,
  Text,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useAuthStore } from '@/store';
import { useTheme, type ThemeMode } from '@/theme';
import { useAsyncResource, useSafeToast, useStudentNavigation } from './support';

const THEME_TAB_OPTIONS = [
  { value: 'system', label: 'Системная' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
] as const;

const PREVIEW_OPTIONS: ReadonlyArray<{
  mode: ThemeMode;
  shortLabel: string;
}> = [
  { mode: 'system', shortLabel: 'Авто' },
  { mode: 'light', shortLabel: 'Дневная' },
  { mode: 'dark', shortLabel: 'Ночная' },
];

export function SettingsScreen(): React.ReactElement {
  const { theme, mode, resolvedScheme, reduceMotion, setMode } = useTheme();
  const nav = useStudentNavigation();
  const { showToast } = useSafeToast();
  const logout = useAuthStore((state) => state.logout);

  const prefsLoader = useCallback(() => repositories.notifications.getChannelPreferences(), []);
  const prefsResource = useAsyncResource<NotificationChannelPreferences>(prefsLoader);
  const { setData } = prefsResource;

  const [logoutVisible, setLogoutVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleToggleChannel = useCallback(
    (key: keyof NotificationChannelPreferences, value: boolean) => {
      const current = prefsResource.data;
      if (!current) {
        return;
      }
      const next: NotificationChannelPreferences = {
        ...current,
        [key]: value,
      };
      setData(next);
      repositories.notifications
        .updateChannelPreferences(next)
        .then((saved) => setData(saved))
        .catch(() => {
          setData(current);
          showToast({ message: 'Не удалось сохранить настройки уведомлений', tone: 'error' });
        });
    },
    [prefsResource.data, setData, showToast],
  );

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

  const prefs = prefsResource.data;

  return (
    <Screen edges={['top', 'left', 'right']} testID="settings-screen">
      <AppHeader title="Настройки" onBack={nav.canGoBack() ? nav.goBack : undefined} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          padding: theme.spacing[20],
          paddingBottom: theme.spacing[40],
          gap: theme.spacing[24],
        }}
      >
        <View style={{ gap: theme.spacing[12] }}>
          <View style={{ gap: theme.spacing[4] }}>
            <Text variant="title">Тема оформления</Text>
            <Text variant="bodySmall" color="textSecondary">
              Выбор сохраняется на устройстве и применяется сразу
            </Text>
          </View>

          <SegmentedTabs
            testID="theme-tabs"
            options={THEME_TAB_OPTIONS}
            value={mode}
            onChange={setMode}
          />

          <Card variant="surface" padding={16} testID="theme-preview-card">
            <View style={[styles.previewHeader, { gap: theme.spacing[8] }]}>
              <Text variant="label" style={styles.flex}>
                Предпросмотр палитры
              </Text>
              <Badge
                testID="theme-active-badge"
                label={resolvedScheme === 'dark' ? 'Активна тёмная' : 'Активна светлая'}
                tone="brand"
              />
            </View>
            <View
              style={[styles.previewRow, { gap: theme.spacing[8], marginTop: theme.spacing[12] }]}
            >
              {PREVIEW_OPTIONS.map((item) => {
                const selected = mode === item.mode;
                const iconColor = selected ? theme.colors.primary : theme.colors.textSecondary;
                return (
                  <Pressable
                    key={item.mode}
                    testID={`theme-option-${item.mode}`}
                    onPress={() => setMode(item.mode)}
                    accessibilityRole="radio"
                    accessibilityLabel={`Режим: ${item.shortLabel}`}
                    accessibilityState={{ selected }}
                    style={[
                      styles.previewChip,
                      {
                        minHeight: theme.touchTargets.minSize,
                        borderRadius: theme.radii.md,
                        borderWidth: selected ? 1.5 : 1,
                        borderColor: selected ? theme.colors.primary : theme.colors.border,
                        backgroundColor: selected
                          ? theme.colors.primarySubtle
                          : theme.colors.surfaceSubtle,
                        paddingHorizontal: theme.spacing[12],
                        gap: theme.spacing[8],
                      },
                    ]}
                  >
                    {item.mode === 'system' ? (
                      <Monitor size={16} color={iconColor} strokeWidth={1.75} />
                    ) : item.mode === 'light' ? (
                      <Sun size={16} color={iconColor} strokeWidth={1.75} />
                    ) : (
                      <Moon size={16} color={iconColor} strokeWidth={1.75} />
                    )}
                    <Text variant="caption" color={selected ? 'primary' : 'textPrimary'}>
                      {item.shortLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        </View>

        <View style={{ gap: theme.spacing[12] }}>
          <Text variant="title">Уведомления</Text>
          {prefsResource.status === 'loading' ? (
            <Card padding={16} testID="settings-prefs-loading">
              <View style={{ gap: theme.spacing[12] }}>
                <Skeleton height={36} radius="md" />
                <Skeleton height={36} radius="md" />
                <Skeleton height={36} radius="md" />
              </View>
            </Card>
          ) : null}
          {prefsResource.status === 'error' ? (
            <ErrorState
              testID="settings-prefs-error"
              title="Не удалось загрузить каналы уведомлений"
              description={prefsResource.errorMessage ?? undefined}
              onRetry={prefsResource.reload}
            />
          ) : null}
          {prefsResource.status === 'ready' && prefs ? (
            <Card padding={16}>
              <Switch
                testID="notif-switch-push"
                label="Push-уведомления"
                description="Оперативные оповещения на телефоне"
                value={prefs.pushEnabled}
                onValueChange={(next) => handleToggleChannel('pushEnabled', next)}
              />
              <Divider style={{ marginVertical: theme.spacing[8] }} />
              <Switch
                testID="notif-switch-email"
                label="Письма на электронную почту"
                description="Сводки прогресса и сертификаты профпроб"
                value={prefs.emailEnabled}
                onValueChange={(next) => handleToggleChannel('emailEnabled', next)}
              />
              <Divider style={{ marginVertical: theme.spacing[8] }} />
              <Switch
                testID="notif-switch-learning"
                label="Профпробы и проверка заданий"
                description="Ответы преподавателей ГУАП и новые уроки"
                value={prefs.learning}
                onValueChange={(next) => handleToggleChannel('learning', next)}
              />
              <Divider style={{ marginVertical: theme.spacing[8] }} />
              <Switch
                testID="notif-switch-admission"
                label="Приёмная кампания ГУАП"
                description="Сроки подачи документов и обновление проходных баллов"
                value={prefs.admission}
                onValueChange={(next) => handleToggleChannel('admission', next)}
              />
            </Card>
          ) : null}
        </View>

        <View style={{ gap: theme.spacing[12] }}>
          <Text variant="title">Доступность</Text>
          <Card padding={16} testID="reduce-motion-card">
            <View style={[styles.accessibilityRow, { gap: theme.spacing[12] }]}>
              <Eye size={20} color={theme.colors.textSecondary} strokeWidth={1.75} />
              <View style={styles.flex}>
                <Text variant="label">Уменьшение движения</Text>
                <Text
                  variant="caption"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[2] }}
                >
                  Определяется системными настройками устройства
                </Text>
              </View>
              <Badge
                testID="reduce-motion-badge"
                label={reduceMotion ? 'Включено' : 'Стандартно'}
                tone={reduceMotion ? 'info' : 'neutral'}
              />
            </View>
          </Card>
        </View>

        <Divider />

        <Button
          testID="logout-button"
          label="Выйти из аккаунта"
          variant="danger"
          fullWidth
          leftIcon={<LogOut size={18} color={theme.colors.textInverse} strokeWidth={1.75} />}
          onPress={() => setLogoutVisible(true)}
        />
      </ScrollView>

      <ModalDialog
        testID="logout-dialog"
        visible={logoutVisible}
        onClose={() => setLogoutVisible(false)}
        title="Выйти из аккаунта"
        description="Сессия на этом устройстве будет завершена. Вы сможете снова войти в любой момент"
        secondaryAction={{
          label: 'Отмена',
          onPress: () => setLogoutVisible(false),
          testID: 'logout-cancel',
        }}
        primaryAction={{
          label: 'Выйти',
          variant: 'danger',
          loading: loggingOut,
          onPress: handleConfirmLogout,
          testID: 'logout-confirm',
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewRow: {
    flexDirection: 'row',
  },
  previewChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accessibilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
