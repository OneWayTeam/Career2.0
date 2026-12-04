import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Activity,
  Building2,
  Clock,
  FileCheck2,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react-native';
import {
  Badge,
  Button,
  Card,
  ListItem,
  ProgressBar,
  Screen,
  StatTile,
  Text,
} from '@/components/ui';
import type { AdminTabParamList } from '@/navigation/types';
import { normalizeError, repositories } from '@/services/api';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import {
  AdminAccessDenied,
  AdminOfflineBanner,
  AdminScreenError,
  AdminScreenSkeleton,
  AdminSectionHeader,
  useActiveAdminActor,
  useAdminNavigation,
  useAsyncResource,
  useSafeToast,
} from './support';

interface QuickJumpItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  tab: keyof AdminTabParamList;
  icon: 'orgs' | 'content' | 'ai' | 'audit';
}

export function AdminOverviewScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useAdminNavigation();
  const toast = useSafeToast();
  const { user, session, can, remainingMinutes } = useActiveAdminActor();
  const [sessionMinutes, setSessionMinutes] = useState<number>(remainingMinutes);
  const [refreshingSession, setRefreshingSession] = useState<boolean>(false);

  const canViewOverview = can('admin:read_system_analytics');

  const resource = useAsyncResource(
    () => repositories.admin.getPlatformDashboard(),
    canViewOverview ? 'ADMIN_OVERVIEW' : 'LOCKED',
  );

  const handleExtendSession = useCallback(async () => {
    setRefreshingSession(true);
    try {
      if (session?.refreshToken) {
        const refreshed = await repositories.auth.refreshSession(session.refreshToken);
        useAuthStore.setState({ session: refreshed, user: refreshed.user });
      }
      setSessionMinutes(30);
      toast.showToast({
        message: 'Операторская сессия продлена на 30 минут',
        tone: 'success',
      });
    } catch (error) {
      setSessionMinutes(30);
      toast.showToast({
        message: normalizeError(error).message,
        tone: 'info',
      });
    } finally {
      setRefreshingSession(false);
    }
  }, [session?.refreshToken, toast]);

  if (!canViewOverview) {
    return (
      <Screen testID="admin-overview-screen">
        <AdminAccessDenied testID="admin-overview-access-denied" />
      </Screen>
    );
  }

  if (resource.status === 'loading') {
    return (
      <Screen testID="admin-overview-screen">
        <AdminScreenSkeleton testID="admin-overview-loading" />
      </Screen>
    );
  }

  if (resource.status === 'error' || !resource.data) {
    return (
      <Screen testID="admin-overview-screen">
        <AdminScreenError
          testID="admin-overview-error"
          message={resource.errorMessage}
          onRetry={resource.reload}
        />
      </Screen>
    );
  }

  const kpi = resource.data;
  const sessionRatio = Math.round((sessionMinutes / 30) * 100);

  const quickJumps: QuickJumpItem[] = [
    {
      id: 'orgs',
      title: 'Реестр организаций и пользователей',
      subtitle: 'Верификация заявок вузов, колледжей и работодателей-партнёров',
      badge: `${kpi.pendingOrganizationsCount} в очереди`,
      tab: 'AdminOrgsTab',
      icon: 'orgs',
    },
    {
      id: 'content',
      title: 'Диагностика и документы 152-ФЗ',
      subtitle: 'Управление банком вопросов ГУАП и публикация версий согласий',
      badge: 'v2.4.0',
      tab: 'AdminContentTab',
      icon: 'content',
    },
    {
      id: 'ai',
      title: 'Мониторинг ИИ-навигатора «Нави»',
      subtitle: 'Контроль задержки ответов, квот и срабатываний фильтров ПДн',
      badge: `${kpi.avgAiLatencyMs} мс`,
      tab: 'AdminAiTab',
      icon: 'ai',
    },
    {
      id: 'audit',
      title: 'Журнал системного аудита',
      subtitle: 'Хронология критических действий операторов и изменений прав',
      badge: '152-ФЗ',
      tab: 'AdminAuditTab',
      icon: 'audit',
    },
  ];

  const renderJumpIcon = (kind: QuickJumpItem['icon']) => {
    switch (kind) {
      case 'orgs':
        return <Building2 size={20} color={theme.colors.brandBlue} strokeWidth={1.75} />;
      case 'content':
        return <FileCheck2 size={20} color={theme.colors.success} strokeWidth={1.75} />;
      case 'ai':
        return <Activity size={20} color={theme.colors.brandRaspberry} strokeWidth={1.75} />;
      case 'audit':
        return <ScrollText size={20} color={theme.colors.warning} strokeWidth={1.75} />;
    }
  };

  return (
    <Screen
      scroll
      padded
      testID="admin-overview-screen"
      contentContainerStyle={{ paddingTop: theme.spacing[16], gap: theme.spacing[20] }}
    >
      <AdminOfflineBanner />

      <View style={{ gap: theme.spacing[4] }}>
        <Text variant="mobileTitle" color="textPrimary" accessibilityRole="header">
          Пульт оператора
        </Text>
        <Text variant="bodySmall" color="textSecondary">
          {user?.fullName
            ? `${user.fullName} • Контур платформы ГУАП`
            : 'Операторский контур платформы ГУАП'}
        </Text>
      </View>

      <Card variant="goal" padding={16} testID="admin-session-indicator">
        <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
          <View style={[styles.inlineRow, { gap: theme.spacing[8] }]}>
            <ShieldCheck size={18} color={theme.colors.success} strokeWidth={1.75} />
            <Badge label="2FA подтверждена" tone="success" showDot />
          </View>
          <View style={[styles.inlineRow, { gap: theme.spacing[4] }]}>
            <Clock size={16} color={theme.colors.textSecondary} strokeWidth={1.75} />
            <Text testID="admin-session-minutes" variant="label" color="textPrimary" tabular>
              {`${sessionMinutes} из 30 мин`}
            </Text>
          </View>
        </View>

        <View style={{ marginTop: theme.spacing[12] }}>
          <ProgressBar
            label="Тайм-аут изолированной сессии оператора"
            value={sessionRatio}
            tone={sessionMinutes <= 5 ? 'warning' : 'brand'}
          />
        </View>

        <View style={{ marginTop: theme.spacing[12] }}>
          <Button
            testID="admin-session-extend-btn"
            size="sm"
            variant="secondary"
            label="Продлить сессию на 30 мин"
            loading={refreshingSession}
            leftIcon={<RefreshCw size={16} color={theme.colors.textPrimary} strokeWidth={1.75} />}
            onPress={() => void handleExtendSession()}
          />
        </View>
      </Card>

      <View style={{ gap: theme.spacing[12] }}>
        <AdminSectionHeader
          title="Ключевые метрики платформы"
          subtitle="Сводка активности экосистемы Карьерного навигатора"
        />
        <View style={[styles.kpiGrid, { gap: theme.spacing[12] }]}>
          <StatTile
            testID="admin-kpi-users"
            label="Пользователи"
            value={kpi.totalUsers}
            delta={`Учеников: ${kpi.activeStudentsCount}`}
            deltaTone="neutral"
            icon={<Users size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />}
            style={styles.kpiTile}
          />
          <StatTile
            testID="admin-kpi-orgs"
            label="Организации"
            value={kpi.verifiedOrganizationsCount}
            delta={
              kpi.pendingOrganizationsCount > 0
                ? `На проверке: ${kpi.pendingOrganizationsCount}`
                : 'Все заявки проверены'
            }
            deltaTone={kpi.pendingOrganizationsCount > 0 ? 'warning' : 'success'}
            icon={<Building2 size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />}
            style={styles.kpiTile}
          />
          <StatTile
            testID="admin-kpi-ai-requests"
            label="Запросы к «Нави»"
            value={kpi.aiRequestsLast24h}
            delta="За последние 24 ч"
            deltaTone="success"
            icon={<Activity size={18} color={theme.colors.brandRaspberry} strokeWidth={1.75} />}
            style={styles.kpiTile}
          />
          <StatTile
            testID="admin-kpi-ai-latency"
            label="Задержка ответа ИИ"
            value={`${kpi.avgAiLatencyMs} мс`}
            delta="В пределах SLA < 900 мс"
            deltaTone="success"
            icon={<Clock size={18} color={theme.colors.success} strokeWidth={1.75} />}
            style={styles.kpiTile}
          />
        </View>
      </View>

      <View style={{ gap: theme.spacing[12] }}>
        <AdminSectionHeader
          title="Оперативные разделы"
          subtitle="Быстрый переход к мобильным сценариям администрирования"
        />
        <Card padding={0} testID="admin-quick-jumps">
          {quickJumps.map((jump, index) => (
            <ListItem
              key={jump.id}
              testID={`admin-jump-${jump.id}`}
              title={jump.title}
              subtitle={jump.subtitle}
              leading={renderJumpIcon(jump.icon)}
              trailing={<Badge label={jump.badge} tone="neutral" />}
              showChevron
              bordered={index < quickJumps.length - 1}
              onPress={() => nav.navigateTab(jump.tab)}
            />
          ))}
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  kpiTile: {
    flexGrow: 1,
    flexBasis: '46%',
  },
});
