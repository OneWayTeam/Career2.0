import React, { useCallback, useContext, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import {
  Activity,
  Building2,
  Clock,
  FileCheck2,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldCheck,
} from 'lucide-react-native';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Badge,
  Card,
  HERO_IMAGES,
  HeroBanner,
  IconButton,
  ListItem,
  QuickActionGrid,
  Screen,
  StatTile,
  Text,
  type QuickActionItem,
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
  const { theme, isDark } = useTheme();
  const nav = useAdminNavigation();
  const rawNav = useContext(NavigationContext);
  const toast = useSafeToast();
  const { user, session, can, remainingMinutes } = useActiveAdminActor();
  const [sessionMinutes, setSessionMinutes] = useState<number>(remainingMinutes);
  const [refreshingSession, setRefreshingSession] = useState<boolean>(false);

  const openSettings = useCallback(() => {
    if (rawNav) {
      (rawNav as { navigate: (screen: string) => void }).navigate('Settings');
    } else {
      nav.navigateTab('AdminOverviewTab', { screen: 'Settings' });
    }
  }, [nav, rawNav]);

  const canViewOverview = can('admin:read_system_analytics');

  const resource = useAsyncResource(
    () => repositories.admin.getPlatformDashboard(),
    canViewOverview ? 'ADMIN_OVERVIEW' : 'LOCKED',
  );

  const handleExtendSession = useCallback(async () => {
    setRefreshingSession(true);
    try {
      if (repositories.auth.extendOperatorSession) {
        const extended = await repositories.auth.extendOperatorSession();
        useAuthStore.setState({ session: extended, user: extended.user });
      } else if (session?.refreshToken) {
        const refreshed = await repositories.auth.refreshSession(session.refreshToken);
        useAuthStore.setState({ session: refreshed, user: refreshed.user });
      }
      setSessionMinutes(30);
      toast.showToast({
        message: 'Операторская сессия продлена на 30 минут',
        tone: 'success',
      });
    } catch (error) {
      toast.showToast({
        message: normalizeError(error).message,
        tone: 'error',
      });
    } finally {
      setRefreshingSession(false);
    }
  }, [session?.refreshToken, toast]);

  const pendingOrgsCount = resource.data?.pendingOrganizationsCount ?? 0;

  const quickGridItems = useMemo<QuickActionItem[]>(
    () => [
      {
        key: 'orgs',
        label: 'Организации',
        icon: Building2,
        tone: 'cobalt',
        badgeText: pendingOrgsCount > 0 ? String(pendingOrgsCount) : undefined,
        testID: 'admin-quick-orgs',
        onPress: () => nav.navigateTab('AdminOrgsTab'),
      },
      {
        key: 'content',
        label: 'Контент',
        icon: FileCheck2,
        tone: 'emerald',
        testID: 'admin-quick-content',
        onPress: () => nav.navigateTab('AdminContentTab'),
      },
      {
        key: 'ai',
        label: 'AI Монитор',
        icon: Activity,
        tone: 'indigo',
        testID: 'admin-quick-ai',
        onPress: () => nav.navigateTab('AdminAiTab'),
      },
      {
        key: 'audit',
        label: 'Аудит',
        icon: ScrollText,
        tone: 'raspberry',
        testID: 'admin-quick-audit',
        onPress: () => nav.navigateTab('AdminAuditTab'),
      },
    ],
    [nav, pendingOrgsCount],
  );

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
      subtitle: 'Верификация колледжей, партнёрских площадок ГУАП и работодателей',
      badge: `${kpi.pendingOrganizationsCount} в очереди`,
      tab: 'AdminOrgsTab',
      icon: 'orgs',
    },
    {
      id: 'content',
      title: 'Диагностика и документы',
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
      badge: 'Аудит',
      tab: 'AdminAuditTab',
      icon: 'audit',
    },
  ];

  const renderJumpIcon = (kind: QuickJumpItem['icon']) => {
    const iconProps = { size: 18, color: theme.colors.textSecondary, strokeWidth: 1.5 };
    return kind === 'orgs' ? (
      <Building2 {...iconProps} />
    ) : kind === 'content' ? (
      <FileCheck2 {...iconProps} />
    ) : kind === 'ai' ? (
      <Activity {...iconProps} />
    ) : (
      <ScrollText {...iconProps} />
    );
  };

  return (
    <Screen
      scroll
      padded
      testID="admin-overview-screen"
      contentContainerStyle={{ paddingBottom: 112, gap: theme.spacing[20] }}
    >
      <AppHeader
        title="Пульт оператора"
        subtitle="Платформа Карьерный навигатор ГУАП"
        showLogo
        rightAction={
          <IconButton
            testID="admin-overview-settings"
            accessibilityLabel="Настройки аккаунта"
            icon={<Settings size={18} color={theme.colors.textPrimary} strokeWidth={1.6} />}
            onPress={openSettings}
          />
        }
        style={{ marginHorizontal: -theme.spacing[20] }}
      />
      <AdminOfflineBanner />

      <AnimatedScreen style={{ gap: theme.spacing[20] }}>
        <AnimatedStaggerItem index={0}>
          <HeroBanner
            tone="navy"
            backgroundImage={HERO_IMAGES.college}
            eyebrow={
              user?.fullName
                ? `${user.fullName} · Контур платформы ГУАП`
                : 'Операторский контур платформы ГУАП'
            }
            badge="Оператор"
            title="Пульт оператора"
            subtitle="Изолированная сессия администрирования экосистемы ГУАП"
            testID="admin-session-indicator"
          >
            <View style={styles.sessionCard}>
              <View style={styles.headerRow}>
                <View style={styles.twoFaPill}>
                  <ShieldCheck size={14} color="#4CC38A" strokeWidth={2} />
                  <Text variant="micro" style={styles.heroWhiteText}>
                    2FA подтверждена
                  </Text>
                </View>

                <View style={styles.inlineRow}>
                  <Clock size={14} color="rgba(255,255,255,0.82)" strokeWidth={1.7} />
                  <Text
                    testID="admin-session-minutes"
                    variant="label"
                    style={styles.heroWhiteText}
                    tabular
                  >
                    {`${sessionMinutes} из 30 мин`}
                  </Text>
                </View>
              </View>

              <View style={styles.sessionTrack}>
                <View
                  style={[
                    styles.sessionFill,
                    {
                      width: `${Math.min(100, Math.max(6, sessionRatio))}%`,
                      backgroundColor: isDark ? 'rgba(96, 165, 250, 0.92)' : '#FFFFFF',
                    },
                  ]}
                />
              </View>

              <Pressable
                testID="admin-session-extend-btn"
                disabled={refreshingSession}
                onPress={() => void handleExtendSession()}
                accessibilityRole="button"
                accessibilityLabel="Продлить сессию на 30 мин"
                style={({ pressed }) => [
                  styles.extendPill,
                  {
                    backgroundColor: isDark ? 'rgba(15, 23, 42, 0.86)' : '#FFFFFF',
                    borderWidth: isDark ? 1 : 0,
                    borderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : 'transparent',
                    opacity: pressed || refreshingSession ? 0.84 : 1,
                  },
                ]}
              >
                <RefreshCw size={15} color={isDark ? '#FFFFFF' : '#102347'} strokeWidth={1.9} />
                <Text variant="label" style={{ color: isDark ? '#FFFFFF' : '#102347' }}>
                  {refreshingSession ? 'Продление…' : 'Продлить сессию на 30 мин'}
                </Text>
              </Pressable>
            </View>
          </HeroBanner>
        </AnimatedStaggerItem>

        <View style={{ gap: theme.spacing[12] }}>
          <Text variant="label" color="textPrimary">
            Быстрые разделы оператора
          </Text>
          <QuickActionGrid columns={4} items={quickGridItems} testID="admin-quick-grid" />
        </View>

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
              style={styles.kpiTile}
            />
            <StatTile
              testID="admin-kpi-ai-requests"
              label="Запросы к «Нави»"
              value={kpi.aiRequestsLast24h}
              delta="За последние 24 ч"
              deltaTone="success"
              style={styles.kpiTile}
            />
            <StatTile
              testID="admin-kpi-ai-latency"
              label="Задержка ответа ИИ"
              value={`${kpi.avgAiLatencyMs} мс`}
              delta="В пределах SLA < 900 мс"
              deltaTone="success"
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

        <Card padding={0} testID="admin-account-settings-card">
          <ListItem
            testID="admin-account-settings-row"
            title="Настройки аккаунта и выход"
            subtitle="Тема оформления, каналы уведомлений и завершение сессии оператора"
            leading={<Settings size={18} color={theme.colors.textSecondary} strokeWidth={1.6} />}
            bordered={false}
            showChevron
            onPress={openSettings}
          />
        </Card>
      </AnimatedScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sessionCard: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  twoFaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(76, 195, 138, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(76, 195, 138, 0.42)',
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroWhiteText: {
    color: '#FFFFFF',
  },
  sessionTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
  },
  sessionFill: {
    height: '100%',
    borderRadius: 999,
  },
  extendPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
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
