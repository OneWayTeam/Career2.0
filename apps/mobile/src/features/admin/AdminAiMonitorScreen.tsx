import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Activity, CheckCircle2, Clock, ShieldAlert } from 'lucide-react-native';
import {
  Badge,
  BarChart,
  Button,
  Card,
  EmptyState,
  FilterChips,
  Screen,
  SegmentedTabs,
  StatTile,
  Text,
  type BarChartDatum,
  type FilterChipOption,
  type SegmentedTabOption,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  AdminAccessDenied,
  AdminOfflineBanner,
  AdminScreenError,
  AdminScreenSkeleton,
  AdminSectionHeader,
  useActiveAdminActor,
  useAsyncResource,
  useSafeToast,
} from './support';

type ChartMetricMode = 'requests' | 'latency';
type FlagFilterMode = 'OPEN' | 'RESOLVED';

interface SafetyFlagItem {
  id: string;
  code: string;
  title: string;
  detail: string;
  severity: 'warning' | 'info';
  createdAtLabel: string;
  resolved: boolean;
}

const INITIAL_SAFETY_FLAGS: readonly SafetyFlagItem[] = [
  {
    id: 'flag_pii_1',
    code: 'PII_REDACTED',
    title: 'Автоматическое маскирование номера телефона в запросе ученика',
    detail: 'Диалог thread_1 • Персональные данные скрыты до отправки в языковую модель',
    severity: 'warning',
    createdAtLabel: '15.02.2026 09:12',
    resolved: false,
  },
  {
    id: 'flag_scope_2',
    code: 'OFF_TOPIC_GUARD',
    title: 'Отклонён запрос на готовое решение контрольной работы вне профпробы',
    detail: 'Ассистент «Нави» переключил ответ в режим подсказки алгоритма',
    severity: 'info',
    createdAtLabel: '15.02.2026 14:40',
    resolved: false,
  },
  {
    id: 'flag_quota_3',
    code: 'LATENCY_SPIKE',
    title: 'Кратковременное повышение времени ответа до 840 мс',
    detail: 'Пул воркеров рекомендаций масштабирован автоматически',
    severity: 'info',
    createdAtLabel: '14.02.2026 19:05',
    resolved: true,
  },
];

const DAILY_REQUESTS_DATA: readonly BarChartDatum[] = [
  { label: 'Пн', value: 118, tone: 'primary' },
  { label: 'Вт', value: 134, tone: 'primary' },
  { label: 'Ср', value: 129, tone: 'primary' },
  { label: 'Чт', value: 152, tone: 'accent' },
  { label: 'Пт', value: 164, tone: 'accent' },
  { label: 'Сб', value: 141, tone: 'secondary' },
  { label: 'Вс', value: 144, tone: 'positive' },
];

const DAILY_LATENCY_DATA: readonly BarChartDatum[] = [
  { label: 'Пн', value: 590, target: 800, tone: 'positive' },
  { label: 'Вт', value: 620, target: 800, tone: 'positive' },
  { label: 'Ср', value: 605, target: 800, tone: 'positive' },
  { label: 'Чт', value: 660, target: 800, tone: 'primary' },
  { label: 'Пт', value: 695, target: 800, tone: 'caution' },
  { label: 'Сб', value: 580, target: 800, tone: 'positive' },
  { label: 'Вс', value: 610, target: 800, tone: 'positive' },
];

const CHART_TABS: readonly SegmentedTabOption<ChartMetricMode>[] = [
  { value: 'requests', label: 'Запросы по дням' },
  { value: 'latency', label: 'Задержка (мс)' },
];

export function AdminAiMonitorScreen(): React.ReactElement {
  const { theme } = useTheme();
  const toast = useSafeToast();
  const { can } = useActiveAdminActor();

  const canReadAiLogs = can('admin:read_ai_logs');

  const [chartMode, setChartMode] = useState<ChartMetricMode>('requests');
  const [flagFilter, setFlagFilter] = useState<FlagFilterMode>('OPEN');
  const [flags, setFlags] = useState<SafetyFlagItem[]>(() => [...INITIAL_SAFETY_FLAGS]);

  const metricsResource = useAsyncResource(
    () => repositories.admin.getPlatformDashboard(),
    canReadAiLogs ? 'ADMIN_AI' : 'LOCKED',
  );

  const openFlagsCount = useMemo(() => flags.filter((f) => !f.resolved).length, [flags]);

  const flagFilterOptions = useMemo<FilterChipOption<FlagFilterMode>[]>(
    () => [
      { value: 'OPEN', label: 'Требуют разбора', count: openFlagsCount },
      {
        value: 'RESOLVED',
        label: 'Разобраны',
        count: flags.filter((f) => f.resolved).length,
      },
    ],
    [flags, openFlagsCount],
  );

  const visibleFlags = useMemo(
    () => flags.filter((item) => (flagFilter === 'OPEN' ? !item.resolved : item.resolved)),
    [flagFilter, flags],
  );

  const handleResolveFlag = useCallback(
    (flagId: string) => {
      setFlags((prev) =>
        prev.map((item) => (item.id === flagId ? { ...item, resolved: true } : item)),
      );
      toast.showToast({
        message: 'Флаг безопасности отмечен как разобранный оператором',
        tone: 'success',
      });
    },
    [toast],
  );

  if (!canReadAiLogs) {
    return (
      <Screen testID="admin-ai-monitor-screen">
        <AdminAccessDenied testID="admin-ai-access-denied" />
      </Screen>
    );
  }

  if (metricsResource.status === 'loading') {
    return (
      <Screen testID="admin-ai-monitor-screen">
        <AdminScreenSkeleton testID="admin-ai-loading" />
      </Screen>
    );
  }

  if (metricsResource.status === 'error' || !metricsResource.data) {
    return (
      <Screen testID="admin-ai-monitor-screen">
        <AdminScreenError
          testID="admin-ai-error"
          message={metricsResource.errorMessage}
          onRetry={metricsResource.reload}
        />
      </Screen>
    );
  }

  const metrics = metricsResource.data;

  return (
    <Screen
      scroll
      padded
      testID="admin-ai-monitor-screen"
      contentContainerStyle={{ paddingTop: theme.spacing[16], gap: theme.spacing[20] }}
    >
      <AdminOfflineBanner />

      <View style={{ gap: theme.spacing[4] }}>
        <Text variant="section" color="textPrimary" accessibilityRole="header">
          Мониторинг ИИ «Нави»
        </Text>
        <Text variant="caption" color="textSecondary">
          Стабильность ответов, суточная нагрузка и срабатывания контура защиты ПДн
        </Text>
      </View>

      <View style={[styles.tilesGrid, { gap: theme.spacing[12] }]}>
        <StatTile
          testID="admin-ai-stat-requests"
          label="Запросы за 24 ч"
          value={metrics.aiRequestsLast24h}
          delta="+11% к среднему"
          deltaTone="success"
          icon={<Activity size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />}
          style={styles.tile}
        />
        <StatTile
          testID="admin-ai-stat-latency"
          label="Средняя задержка"
          value={`${metrics.avgAiLatencyMs} мс`}
          delta="Целевой порог 800 мс"
          deltaTone="success"
          icon={<Clock size={18} color={theme.colors.success} strokeWidth={1.75} />}
          style={styles.tile}
        />
        <StatTile
          testID="admin-ai-stat-flags"
          label="Активные флаги"
          value={openFlagsCount}
          delta={openFlagsCount > 0 ? 'Ожидают проверки' : 'Инцидентов нет'}
          deltaTone={openFlagsCount > 0 ? 'warning' : 'success'}
          icon={<ShieldAlert size={18} color={theme.colors.warning} strokeWidth={1.75} />}
          style={styles.tile}
        />
        <StatTile
          testID="admin-ai-stat-uptime"
          label="Доступность контура"
          value="99.8%"
          delta="Обезличивание включено"
          deltaTone="neutral"
          icon={<CheckCircle2 size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />}
          style={styles.tile}
        />
      </View>

      <Card padding={16} testID="admin-ai-chart-card">
        <AdminSectionHeader
          title="Динамика за 7 дней"
          subtitle={
            chartMode === 'requests'
              ? 'Количество обращений студентов к ИИ-навигатору'
              : 'Среднее время генерации ответа по дням недели'
          }
        />
        <View style={{ marginTop: theme.spacing[12] }}>
          <SegmentedTabs
            testID="admin-ai-chart-tabs"
            options={CHART_TABS}
            value={chartMode}
            onChange={(next) => setChartMode(next)}
          />
        </View>
        <View style={{ marginTop: theme.spacing[16] }}>
          <BarChart
            testID="admin-ai-chart"
            data={chartMode === 'requests' ? DAILY_REQUESTS_DATA : DAILY_LATENCY_DATA}
            orientation="vertical"
            unit={chartMode === 'latency' ? ' мс' : ''}
            accessibilityLabel="График показателей ИИ-навигатора Нави"
          />
        </View>
      </Card>

      <View style={{ gap: theme.spacing[12] }}>
        <AdminSectionHeader
          title="События безопасности и Guardrails"
          subtitle="Журнал фильтрации персональных данных и ограничений тематики"
        />

        <FilterChips
          testID="admin-ai-flags-filter"
          options={flagFilterOptions}
          selected={[flagFilter]}
          onToggle={(mode) => setFlagFilter(mode)}
        />

        {visibleFlags.length === 0 ? (
          <EmptyState
            testID="admin-ai-flags-empty"
            title="В этой категории нет событий"
            description="Все активные срабатывания фильтров безопасности разобраны"
            actionLabel="Показать разобранные"
            onAction={() => setFlagFilter('RESOLVED')}
          />
        ) : (
          visibleFlags.map((flag) => (
            <Card key={flag.id} testID={`admin-ai-flag-${flag.id}`} padding={16}>
              <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                <Badge
                  label={flag.code}
                  tone={
                    flag.resolved ? 'success' : flag.severity === 'warning' ? 'warning' : 'info'
                  }
                  showDot
                />
                <Text variant="caption" color="textSecondary" tabular>
                  {flag.createdAtLabel}
                </Text>
              </View>

              <Text variant="label" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
                {flag.title}
              </Text>

              <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
                {flag.detail}
              </Text>

              {!flag.resolved ? (
                <View style={{ marginTop: theme.spacing[12] }}>
                  <Button
                    testID={`admin-ai-resolve-${flag.id}`}
                    size="sm"
                    variant="secondary"
                    label="Отметить разобранным"
                    leftIcon={
                      <CheckCircle2 size={16} color={theme.colors.textPrimary} strokeWidth={1.75} />
                    }
                    onPress={() => handleResolveFlag(flag.id)}
                  />
                </View>
              ) : null}
            </Card>
          ))
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tile: {
    flexGrow: 1,
    flexBasis: '46%',
  },
});
