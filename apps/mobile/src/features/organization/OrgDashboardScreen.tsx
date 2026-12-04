import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  BookOpen,
  Building2,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react-native';
import type { OrgSubRole, Permission } from '@career-nav/shared-types';
import {
  Badge,
  Card,
  FilterChips,
  ListItem,
  Screen,
  StatTile,
  Text,
  type FilterChipOption,
} from '@/components/ui';
import type { OrgWorkspaceStackParamList } from '@/navigation/types';
import { repositories } from '@/services/api';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import {
  ORG_SUBROLE_META,
  ORG_SUBROLE_ORDER,
  OrgOfflineBanner,
  OrgScreenError,
  OrgScreenSkeleton,
  OrgSectionHeader,
  useActiveOrgActor,
  useAsyncResource,
  useOrgNavigation,
  useSafeToast,
} from './support';

interface PriorityActionItem {
  id: string;
  permission: Permission;
  title: string;
  subtitle: string;
  badgeLabel: string;
  targetScreen: keyof OrgWorkspaceStackParamList;
  icon: 'staff' | 'courses' | 'reviews' | 'groups' | 'admissions' | 'cutoffs';
}

export function OrgDashboardScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useOrgNavigation();
  const toast = useSafeToast();
  const switchDemoRole = useAuthStore((state) => state.switchDemoRole);
  const { subRole, subRoleMeta, can } = useActiveOrgActor();

  const resource = useAsyncResource(
    () => repositories.organization.getDashboard(),
    subRole ?? 'ORG_ADMIN',
  );

  const subRoleChipOptions = useMemo<FilterChipOption<OrgSubRole>[]>(
    () =>
      ORG_SUBROLE_ORDER.map((roleKey) => ({
        value: roleKey,
        label: ORG_SUBROLE_META[roleKey].shortLabel,
      })),
    [],
  );

  const handleSubRoleSwitch = useCallback(
    (nextSubRole: OrgSubRole) => {
      void switchDemoRole('ORGANIZATION', nextSubRole).then(() => {
        toast.showToast({
          message: `Подроль переключена: ${ORG_SUBROLE_META[nextSubRole].label}`,
          tone: 'info',
        });
      });
    },
    [switchDemoRole, toast],
  );

  if (resource.status === 'loading') {
    return (
      <Screen testID="org-dashboard-screen">
        <OrgScreenSkeleton testID="org-dashboard-loading" />
      </Screen>
    );
  }

  if (resource.status === 'error' || !resource.data) {
    return (
      <Screen testID="org-dashboard-screen">
        <OrgScreenError
          testID="org-dashboard-error"
          message={resource.errorMessage}
          onRetry={resource.reload}
        />
      </Screen>
    );
  }

  const metrics = resource.data;
  const org = metrics.organization;

  const statTiles: Array<{
    id: string;
    label: string;
    value: number | string;
    delta: string;
    deltaTone: 'neutral' | 'success' | 'warning';
    icon: React.ReactNode;
  }> = [];

  if (can('org:manage_staff')) {
    statTiles.push({
      id: 'staff',
      label: 'Сотрудники в штате',
      value: metrics.activeStaffCount,
      delta: '5 подролей ГУАП',
      deltaTone: 'neutral',
      icon: <UserCog size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />,
    });
  }

  if (can('org:read_courses')) {
    statTiles.push({
      id: 'courses',
      label: 'Активные профпробы',
      value: metrics.publishedCoursesCount,
      delta: can('org:publish_courses') ? 'Доступна публикация' : 'Обзор каталога',
      deltaTone: 'success',
      icon: <BookOpen size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />,
    });
  }

  if (can('org:manage_courses')) {
    statTiles.push({
      id: 'authoring',
      label: 'Конструктор модулей',
      value: metrics.publishedCoursesCount + 1,
      delta: '1 черновик в работе',
      deltaTone: 'neutral',
      icon: <BookOpen size={18} color={theme.colors.info} strokeWidth={1.75} />,
    });
  }

  if (can('org:review_submissions')) {
    statTiles.push({
      id: 'reviews',
      label: 'Работы на проверке',
      value: metrics.pendingReviewsCount,
      delta: metrics.pendingReviewsCount > 0 ? 'Требуется оценка' : 'Очередь разобрана',
      deltaTone: metrics.pendingReviewsCount > 0 ? 'warning' : 'success',
      icon: <ClipboardCheck size={18} color={theme.colors.warning} strokeWidth={1.75} />,
    });
  }

  if (can('org:message_students')) {
    statTiles.push({
      id: 'messages',
      label: 'Диалоги по работам',
      value: 2,
      delta: 'Ответ в течение 24 ч',
      deltaTone: 'neutral',
      icon: <Users size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />,
    });
  }

  if (can('org:read_groups')) {
    statTiles.push({
      id: 'groups',
      label: 'Ученики в группах',
      value: metrics.activeStudentsCount,
      delta: can('org:manage_groups') ? '3 инженерных класса' : 'Сводка по потокам',
      deltaTone: 'success',
      icon: <Users size={18} color={theme.colors.success} strokeWidth={1.75} />,
    });
  }

  if (can('org:view_group_students')) {
    statTiles.push({
      id: 'group-progress',
      label: 'Средний прогресс',
      value: '61%',
      delta: '+6% за месяц',
      deltaTone: 'success',
      icon: <GraduationCap size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />,
    });
  }

  if (can('org:read_admissions')) {
    statTiles.push({
      id: 'admissions',
      label: 'Заявки абитуриентов',
      value: metrics.pendingEnrollmentsCount,
      delta: can('org:manage_admissions') ? 'Ожидают решения' : 'Приём 2026',
      deltaTone: metrics.pendingEnrollmentsCount > 0 ? 'warning' : 'neutral',
      icon: <GraduationCap size={18} color={theme.colors.brandRaspberry} strokeWidth={1.75} />,
    });
  }

  if (can('org:manage_cutoffs')) {
    statTiles.push({
      id: 'cutoffs',
      label: 'Направления ГУАП',
      value: 6,
      delta: 'Бюджетные квоты 2026',
      deltaTone: 'neutral',
      icon: <ShieldCheck size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />,
    });
  }

  const allPriorityActions: PriorityActionItem[] = [
    {
      id: 'act-staff',
      permission: 'org:manage_staff',
      title: 'Управление сотрудниками и подролями',
      subtitle: 'Назначение зон ответственности и выпуск ссылок-приглашений',
      badgeLabel: `${metrics.activeStaffCount} активных`,
      targetScreen: 'Staff',
      icon: 'staff',
    },
    {
      id: 'act-courses-manage',
      permission: 'org:manage_courses',
      title: 'Редактор и публикация профпроб',
      subtitle: 'Обновление программ, практических заданий и статуса публикации',
      badgeLabel: `${metrics.publishedCoursesCount} в каталоге`,
      targetScreen: 'Courses',
      icon: 'courses',
    },
    {
      id: 'act-courses-read',
      permission: 'org:manage_settings',
      title: 'Каталог образовательных программ организации',
      subtitle: 'Контроль опубликованных профпроб и учебных материалов ГУАП',
      badgeLabel: `${metrics.publishedCoursesCount} курсов`,
      targetScreen: 'Courses',
      icon: 'courses',
    },
    {
      id: 'act-reviews',
      permission: 'org:review_submissions',
      title: 'Очередь практических работ на проверку',
      subtitle: 'Оценка решений по критериям рубрики и обратная связь студентам',
      badgeLabel: `${metrics.pendingReviewsCount} в очереди`,
      targetScreen: 'Reviews',
      icon: 'reviews',
    },
    {
      id: 'act-groups',
      permission: 'org:read_groups',
      title: can('org:manage_groups')
        ? 'Сопровождение учебных групп и кураторские заметки'
        : 'Сводка по учебным группам организации',
      subtitle: 'Мониторинг вовлечённости профильных классов и колледжей-партнёров',
      badgeLabel: `${metrics.activeStudentsCount} учеников`,
      targetScreen: 'Groups',
      icon: 'groups',
    },
    {
      id: 'act-admissions',
      permission: 'org:read_admissions',
      title: can('org:manage_admissions')
        ? 'Верификация заявок на поступление и проходные баллы'
        : 'Обзор приёмной кампании ГУАП',
      subtitle: 'Воронка абитуриентов, целевые баллы ЕГЭ и бюджетные места',
      badgeLabel: `${metrics.pendingEnrollmentsCount} новых`,
      targetScreen: 'Admissions',
      icon: 'admissions',
    },
  ];

  const permittedActions = allPriorityActions.filter((item) => can(item.permission));

  const renderActionIcon = (kind: PriorityActionItem['icon']) => {
    switch (kind) {
      case 'staff':
        return <UserCog size={20} color={theme.colors.brandBlue} strokeWidth={1.75} />;
      case 'courses':
        return <BookOpen size={20} color={theme.colors.brandBlue} strokeWidth={1.75} />;
      case 'reviews':
        return <ClipboardCheck size={20} color={theme.colors.warning} strokeWidth={1.75} />;
      case 'groups':
        return <Users size={20} color={theme.colors.success} strokeWidth={1.75} />;
      case 'admissions':
      case 'cutoffs':
        return <GraduationCap size={20} color={theme.colors.brandRaspberry} strokeWidth={1.75} />;
    }
  };

  return (
    <Screen
      scroll
      padded
      testID="org-dashboard-screen"
      contentContainerStyle={{ paddingTop: theme.spacing[16], gap: theme.spacing[20] }}
    >
      <OrgOfflineBanner />

      <Card variant="goal" padding={20} testID="org-dashboard-header-card">
        <View style={[styles.topRow, { gap: theme.spacing[8] }]}>
          <Badge
            testID="org-active-subrole-badge"
            label={subRoleMeta.label}
            tone={subRoleMeta.tone}
            showDot
          />
          <Badge
            label={org.verificationStatus === 'APPROVED' ? 'Верифицирована' : 'На проверке'}
            tone={org.verificationStatus === 'APPROVED' ? 'success' : 'warning'}
          />
        </View>

        <View
          style={[styles.orgTitleRow, { marginTop: theme.spacing[12], gap: theme.spacing[12] }]}
        >
          <View
            style={[
              styles.orgIconBox,
              {
                backgroundColor: theme.colors.surface,
                borderRadius: theme.radii.md,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Building2 size={22} color={theme.colors.brandBlue} strokeWidth={1.75} />
          </View>
          <View style={styles.flex}>
            <Text variant="section" color="textPrimary">
              {org.shortName}
            </Text>
            <Text variant="caption" color="textSecondary" tabular>
              {`${org.city} • ИНН ${org.inn}`}
            </Text>
          </View>
        </View>

        <Text variant="bodySmall" color="textSecondary" style={{ marginTop: theme.spacing[12] }}>
          {subRoleMeta.summary}
        </Text>
      </Card>

      <View style={{ gap: theme.spacing[8] }}>
        <Text variant="label" color="textSecondary">
          Быстрое переключение подроли (демо RBAC)
        </Text>
        <FilterChips
          testID="org-subrole-switcher"
          options={subRoleChipOptions}
          selected={subRole ? [subRole] : ['ORG_ADMIN']}
          onToggle={handleSubRoleSwitch}
        />
      </View>

      <View style={{ gap: theme.spacing[12] }}>
        <OrgSectionHeader
          title="Показатели зоны ответственности"
          subtitle="Доступные метрики определяются правами активной подроли"
        />
        <View style={[styles.tilesGrid, { gap: theme.spacing[12] }]}>
          {statTiles.map((tile) => (
            <StatTile
              key={tile.id}
              testID={`org-stat-${tile.id}`}
              label={tile.label}
              value={tile.value}
              delta={tile.delta}
              deltaTone={tile.deltaTone}
              icon={tile.icon}
              style={styles.tileItem}
            />
          ))}
        </View>
      </View>

      <View style={{ gap: theme.spacing[12] }}>
        <OrgSectionHeader
          title="Приоритетные действия"
          subtitle="Рабочая очередь сотрудника организации"
        />
        <Card padding={0} variant="surface" testID="org-priority-queue">
          {permittedActions.map((action, index) => (
            <ListItem
              key={action.id}
              testID={`org-priority-${action.id}`}
              title={action.title}
              subtitle={action.subtitle}
              leading={renderActionIcon(action.icon)}
              trailing={<Badge label={action.badgeLabel} tone="neutral" />}
              showChevron
              bordered={index < permittedActions.length - 1}
              onPress={() => nav.navigateWorkspace(action.targetScreen)}
            />
          ))}
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  orgTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  orgIconBox: {
    width: 44,
    height: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tileItem: {
    flexGrow: 1,
    flexBasis: '46%',
  },
});
