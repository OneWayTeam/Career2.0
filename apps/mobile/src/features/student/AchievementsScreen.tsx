import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Award, BadgeCheck, FileCheck2 } from 'lucide-react-native';
import type { Achievement, AchievementType } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  Card,
  EmptyState,
  FilterChips,
  ProgressBar,
  Screen,
  Text,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  ScreenError,
  ScreenSkeleton,
  formatShortDate,
  useAsyncResource,
  useStudentNavigation,
} from './support';

export type AchievementFilter = 'all' | 'unlocked' | 'progress';

export function filterAchievements(
  items: readonly Achievement[],
  filter: AchievementFilter,
): Achievement[] {
  if (filter === 'unlocked') {
    return items.filter((item) => item.progressPercent >= 100);
  }
  if (filter === 'progress') {
    return items.filter((item) => item.progressPercent < 100);
  }
  return [...items];
}

const TYPE_LABELS: Record<AchievementType, string> = {
  CERTIFICATE: 'Сертификат',
  ROADMAP_BADGE: 'Маршрут',
  DIAGNOSTIC_MILESTONE: 'Диагностика',
};

function AchievementIcon({
  type,
  unlocked,
}: {
  type: AchievementType;
  unlocked: boolean;
}): React.ReactElement {
  const { theme } = useTheme();
  const props = {
    size: 18,
    color: unlocked ? theme.colors.success : theme.colors.textSecondary,
    strokeWidth: 1.5,
  };
  switch (type) {
    case 'CERTIFICATE':
      return <FileCheck2 {...props} />;
    case 'ROADMAP_BADGE':
      return <BadgeCheck {...props} />;
    case 'DIAGNOSTIC_MILESTONE':
      return <Award {...props} />;
  }
}

const AchievementRow = React.memo(function AchievementRow({
  item,
  bordered,
}: {
  item: Achievement;
  bordered: boolean;
}): React.ReactElement {
  const { theme } = useTheme();
  const unlocked = item.progressPercent >= 100;

  return (
    <View
      testID={`achievement-${item.id}`}
      style={[
        styles.row,
        {
          gap: theme.spacing[12],
          paddingHorizontal: theme.spacing[16],
          paddingVertical: theme.spacing[16],
          borderBottomWidth: bordered ? StyleSheet.hairlineWidth : 0,
          borderBottomColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.iconColumn}>
        <AchievementIcon type={item.type} unlocked={unlocked} />
      </View>
      <View style={styles.flex}>
        <Text variant="label">{item.title}</Text>
        <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[2] }}>
          {item.subtitle}
        </Text>
        {unlocked ? (
          <View style={[styles.metaRow, { gap: theme.spacing[8], marginTop: theme.spacing[8] }]}>
            <Badge label="Получено" tone="success" />
            <Text variant="caption" color="textSecondary" tabular>
              {item.earnedAt ? formatShortDate(item.earnedAt) : ''}
            </Text>
            <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.flex}>
              {`${TYPE_LABELS[item.type]} · ${item.issuedBy}`}
            </Text>
          </View>
        ) : (
          <ProgressBar
            testID={`achievement-progress-${item.id}`}
            value={item.progressPercent}
            showValue
            label={TYPE_LABELS[item.type]}
            style={{ marginTop: theme.spacing[8] }}
          />
        )}
      </View>
    </View>
  );
});

export function AchievementsScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useStudentNavigation();
  const loader = useCallback(() => repositories.student.getAchievements(), []);
  const resource = useAsyncResource<Achievement[]>(loader);
  const [filter, setFilter] = useState<AchievementFilter>('all');

  const items = useMemo(() => resource.data ?? [], [resource.data]);
  const visible = useMemo(() => filterAchievements(items, filter), [items, filter]);
  const unlockedCount = items.filter((item) => item.progressPercent >= 100).length;

  const options = useMemo(
    () =>
      [
        { value: 'all', label: 'Все', count: items.length },
        { value: 'unlocked', label: 'Получено', count: unlockedCount },
        { value: 'progress', label: 'В процессе', count: items.length - unlockedCount },
      ] as const,
    [items.length, unlockedCount],
  );

  return (
    <Screen edges={['top', 'left', 'right']} testID="achievements-screen">
      <AppHeader
        title="Достижения"
        subtitle={`Получено ${unlockedCount} из ${items.length}`}
        onBack={nav.canGoBack() ? nav.goBack : undefined}
      />
      {resource.status === 'loading' ? <ScreenSkeleton testID="achievements-loading" /> : null}
      {resource.status === 'error' ? (
        <ScreenError
          testID="achievements-error"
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
            <FilterChips
              testID="achievements-filter"
              options={options}
              selected={[filter]}
              onToggle={(value) => setFilter(value)}
            />
            {visible.length === 0 ? (
              <EmptyState
                testID="achievements-empty"
                title="Достижений в этой категории нет"
                description="Завершайте этапы маршрута и профессиональные пробы, чтобы получать награды"
                actionLabel="Показать все"
                onAction={() => setFilter('all')}
              />
            ) : (
              <Card padding={0}>
                {visible.map((item, index) => (
                  <AchievementRow key={item.id} item={item} bordered={index < visible.length - 1} />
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
