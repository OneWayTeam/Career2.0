import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { BookOpen, GraduationCap, Info, Users } from 'lucide-react-native';
import type { AppNotification, NotificationCategory } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Button,
  Card,
  EmptyState,
  FilterChips,
  Screen,
  Text,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import {
  ScreenError,
  ScreenSkeleton,
  formatShortDate,
  useAsyncResource,
  useSafeToast,
  useStudentNavigation,
} from './support';

export type NotificationFilter = 'all' | 'unread';

export function filterNotifications(
  items: readonly AppNotification[],
  filter: NotificationFilter,
): AppNotification[] {
  if (filter === 'unread') {
    return items.filter((item) => item.status !== 'READ');
  }
  return [...items];
}

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  LEARNING: 'Обучение',
  ADMISSION: 'Поступление',
  PARENT_CONSENT: 'Родители',
  SYSTEM: 'Система',
};

function CategoryIcon({ category }: { category: NotificationCategory }): React.ReactElement {
  const { theme } = useTheme();
  const props = { size: 18, color: theme.colors.textSecondary, strokeWidth: 1.5 };
  return (
    <View style={styles.iconColumn}>
      {category === 'LEARNING' ? (
        <BookOpen {...props} />
      ) : category === 'ADMISSION' ? (
        <GraduationCap {...props} />
      ) : category === 'PARENT_CONSENT' ? (
        <Users {...props} />
      ) : (
        <Info {...props} />
      )}
    </View>
  );
}

const NotificationRow = React.memo(function NotificationRow({
  item,
  bordered,
  onPress,
}: {
  item: AppNotification;
  bordered: boolean;
  onPress: (item: AppNotification) => void;
}): React.ReactElement {
  const { theme } = useTheme();
  const unread = item.status !== 'READ';

  return (
    <Pressable
      testID={`notification-${item.id}`}
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'Непрочитано. ' : ''}${item.title}`}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: theme.touchTargets.buttonMinHeight,
          gap: theme.spacing[12],
          paddingVertical: theme.spacing[16],
          paddingHorizontal: theme.spacing[16],
          borderBottomWidth: bordered ? StyleSheet.hairlineWidth : 0,
          borderBottomColor: theme.colors.border,
          backgroundColor: pressed
            ? theme.colors.secondaryPressed
            : unread
              ? theme.colors.primarySubtle
              : 'transparent',
        },
      ]}
    >
      <CategoryIcon category={item.category} />
      <View style={styles.flex}>
        <View style={[styles.titleRow, { gap: theme.spacing[8] }]}>
          <Text variant="label" style={styles.flex}>
            {item.title}
          </Text>
          {unread ? (
            <View
              testID={`notification-dot-${item.id}`}
              style={[styles.dot, { backgroundColor: theme.colors.accent }]}
            />
          ) : null}
        </View>
        <Text variant="bodySmall" color="textSecondary" style={{ marginTop: theme.spacing[2] }}>
          {item.body}
        </Text>
        <Text
          variant="caption"
          color="textSecondary"
          tabular
          style={{ marginTop: theme.spacing[4] }}
        >
          {`${CATEGORY_LABELS[item.category]} · ${formatShortDate(item.createdAt)}`}
        </Text>
      </View>
    </Pressable>
  );
});

export function NotificationsScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useStudentNavigation();
  const rawNav = useContext(NavigationContext);
  const { showToast } = useSafeToast();
  const setUnreadCount = useAppStore((state) => state.setUnreadCount);
  const loader = useCallback(async () => {
    const page = await repositories.notifications.listNotifications({ page: 1, pageSize: 100 });
    return page.items;
  }, []);
  const resource = useAsyncResource<AppNotification[]>(loader);
  const { reload, setData } = resource;
  const [filter, setFilter] = useState<NotificationFilter>('all');

  useEffect(() => {
    if (resource.status === 'ready' && resource.data) {
      setUnreadCount(resource.data.filter((item) => item.status !== 'READ').length);
    }
  }, [resource.data, resource.status, setUnreadCount]);

  useEffect(() => {
    if (!rawNav || typeof rawNav.addListener !== 'function') {
      return undefined;
    }
    return rawNav.addListener('focus', () => {
      reload();
    });
  }, [rawNav, reload]);

  const items = useMemo(() => resource.data ?? [], [resource.data]);
  const unreadCount = items.filter((item) => item.status !== 'READ').length;
  const visible = useMemo(() => filterNotifications(items, filter), [items, filter]);

  const commit = useCallback(
    (next: AppNotification[]) => {
      setData(next);
      setUnreadCount(next.filter((item) => item.status !== 'READ').length);
    },
    [setData, setUnreadCount],
  );

  const handlePress = useCallback(
    (item: AppNotification) => {
      if (item.status === 'READ') {
        return;
      }
      repositories.notifications
        .markAsRead(item.id)
        .then((updated) =>
          commit(items.map((current) => (current.id === updated.id ? updated : current))),
        )
        .catch(() => showToast({ message: 'Не удалось отметить уведомление', tone: 'error' }));
    },
    [commit, items, showToast],
  );

  const handleReadAll = useCallback(() => {
    repositories.notifications
      .markAllAsRead()
      .then(() => {
        commit(items.map((current) => ({ ...current, status: 'READ' as const })));
        showToast({ message: 'Все уведомления прочитаны', tone: 'success' });
      })
      .catch(() => showToast({ message: 'Не удалось обновить уведомления', tone: 'error' }));
  }, [commit, items, showToast]);

  const options = useMemo(
    () =>
      [
        { value: 'all', label: 'Все', count: items.length },
        { value: 'unread', label: 'Непрочитанные', count: unreadCount },
      ] as const,
    [items.length, unreadCount],
  );

  return (
    <Screen edges={['top', 'left', 'right']} testID="notifications-screen">
      <AppHeader
        title="Уведомления"
        subtitle={unreadCount > 0 ? `Непрочитанных: ${unreadCount}` : 'Все прочитано'}
        onBack={nav.canGoBack() ? nav.goBack : undefined}
      />
      {resource.status === 'loading' ? <ScreenSkeleton testID="notifications-loading" /> : null}
      {resource.status === 'error' ? (
        <ScreenError
          testID="notifications-error"
          message={resource.errorMessage}
          onRetry={resource.reload}
        />
      ) : null}
      {resource.status === 'ready' ? (
        <AnimatedScreen style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: theme.spacing[20],
              paddingBottom: 112,
              gap: theme.spacing[16],
            }}
          >
            <View style={[styles.toolbar, { gap: theme.spacing[12] }]}>
              <FilterChips
                testID="notifications-filter"
                options={options}
                selected={[filter]}
                onToggle={(value) => setFilter(value)}
                style={styles.flex}
              />
              <Button
                testID="notifications-read-all"
                label="Прочитать все"
                variant="ghost"
                size="sm"
                disabled={unreadCount === 0}
                onPress={handleReadAll}
              />
            </View>

            {visible.length === 0 ? (
              <EmptyState
                testID="notifications-empty"
                title={filter === 'unread' ? 'Непрочитанных нет' : 'Уведомлений пока нет'}
                description="Новые сообщения о проверках, поступлении и обучении появятся здесь"
                actionLabel={filter === 'unread' ? 'Показать все' : undefined}
                onAction={filter === 'unread' ? () => setFilter('all') : undefined}
              />
            ) : (
              <Card padding={0}>
                {visible.map((item, index) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    bordered={index < visible.length - 1}
                    onPress={handlePress}
                  />
                ))}
              </Card>
            )}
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
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconColumn: {
    width: 24,
    paddingTop: 2,
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
