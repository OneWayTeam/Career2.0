import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { BookOpen, ClipboardCheck, GraduationCap, UserCog, Users } from 'lucide-react-native';
import type { OrgSubRole, Permission } from '@career-nav/shared-types';
import {
  Badge,
  Card,
  FilterChips,
  HeroBanner,
  ListItem,
  QuickActionGrid,
  Screen,
  StatTile,
  Text,
  TrialsArt,
  type FilterChipOption,
  type QuickActionItem,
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

  const quickModules: QuickActionItem[] = [];
  if (can('org:review_submissions')) {
    quickModules.push({
      key: 'reviews',
      label: 'Проверка',
      subtitle: 'Работы и рубрики',
      icon: ClipboardCheck,
      tone: 'amber',
      badgeText: metrics.pendingReviewsCount > 0 ? String(metrics.pendingReviewsCount) : undefined,
      testID: 'org-quick-reviews',
      onPress: () => nav.navigateWorkspace('Reviews'),
    });
  }
  if (can('org:read_courses')) {
    quickModules.push({
      key: 'courses',
      label: 'Курсы',
      subtitle: can('org:manage_courses') ? 'Редактор и публикация' : 'Каталог программ',
      icon: BookOpen,
      tone: 'indigo',
      badgeText: String(metrics.publishedCoursesCount),
      testID: 'org-quick-courses',
      onPress: () => nav.navigateWorkspace('Courses'),
    });
  }
  if (can('org:read_groups')) {
    quickModules.push({
      key: 'groups',
      label: 'Группы',
      subtitle: 'Классы и ученики',
      icon: Users,
      tone: 'emerald',
      badgeText: String(metrics.activeStudentsCount),
      testID: 'org-quick-groups',
      onPress: () => nav.navigateWorkspace('Groups'),
    });
  }
  if (can('org:read_admissions')) {
    quickModules.push({
      key: 'admissions',
      label: 'Поступление',
      subtitle: 'Заявки и квоты 2026',
      icon: GraduationCap,
      tone: 'raspberry',
      badgeText:
        metrics.pendingEnrollmentsCount > 0 ? String(metrics.pendingEnrollmentsCount) : undefined,
      testID: 'org-quick-admissions',
      onPress: () => nav.navigateWorkspace('Admissions'),
    });
  }
  if (can('org:manage_staff')) {
    quickModules.push({
      key: 'staff',
      label: 'Сотрудники',
      subtitle: 'Штат и инвайты',
      icon: UserCog,
      tone: 'cobalt',
      badgeText: String(metrics.activeStaffCount),
      testID: 'org-quick-staff',
      onPress: () => nav.navigateWorkspace('Staff'),
    });
  }

  const statTiles: Array<{
    id: string;
    label: string;
    value: number | string;
    delta: string;
    deltaTone: 'neutral' | 'success' | 'warning';
  }> = [];

  if (can('org:manage_staff')) {
    statTiles.push({
      id: 'staff',
      label: 'Сотрудники в штате',
      value: metrics.activeStaffCount,
      delta: '5 подролей ГУАП',
      deltaTone: 'neutral',
    });
  }

  if (can('org:read_courses')) {
    statTiles.push({
      id: 'courses',
      label: 'Активные профпробы',
      value: metrics.publishedCoursesCount,
      delta: can('org:publish_courses') ? 'Доступна публикация' : 'Обзор каталога',
      deltaTone: 'success',
    });
  }

  if (can('org:manage_courses')) {
    statTiles.push({
      id: 'authoring',
      label: 'Конструктор модулей',
      value: metrics.publishedCoursesCount + 1,
      delta: '1 черновик в работе',
      deltaTone: 'neutral',
    });
  }

  if (can('org:review_submissions')) {
    statTiles.push({
      id: 'reviews',
      label: 'Работы на проверке',
      value: metrics.pendingReviewsCount,
      delta: metrics.pendingReviewsCount > 0 ? 'Требуется оценка' : 'Очередь разобрана',
      deltaTone: metrics.pendingReviewsCount > 0 ? 'warning' : 'success',
    });
  }

  if (can('org:message_students')) {
    statTiles.push({
      id: 'messages',
      label: 'Диалоги по работам',
      value: 2,
      delta: 'Ответ в течение 24 ч',
      deltaTone: 'neutral',
    });
  }

  if (can('org:read_groups')) {
    statTiles.push({
      id: 'groups',
      label: 'Ученики в группах',
      value: metrics.activeStudentsCount,
      delta: can('org:manage_groups') ? '3 инженерных класса' : 'Сводка по потокам',
      deltaTone: 'success',
    });
  }

  if (can('org:view_group_students')) {
    statTiles.push({
      id: 'group-progress',
      label: 'Средний прогресс',
      value: '61%',
      delta: '+6% за месяц',
      deltaTone: 'success',
    });
  }

  if (can('org:read_admissions')) {
    statTiles.push({
      id: 'admissions',
      label: 'Заявки абитуриентов',
      value: metrics.pendingEnrollmentsCount,
      delta: can('org:manage_admissions') ? 'Ожидают решения' : 'Приём 2026',
      deltaTone: metrics.pendingEnrollmentsCount > 0 ? 'warning' : 'neutral',
    });
  }

  if (can('org:manage_cutoffs')) {
    statTiles.push({
      id: 'cutoffs',
      label: 'Направления ГУАП',
      value: 6,
      delta: 'Бюджетные квоты 2026',
      deltaTone: 'neutral',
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
    const iconProps = { size: 18, color: theme.colors.textSecondary, strokeWidth: 1.5 };
    const iconNode =
      kind === 'staff' ? (
        <UserCog {...iconProps} />
      ) : kind === 'courses' ? (
        <BookOpen {...iconProps} />
      ) : kind === 'reviews' ? (
        <ClipboardCheck {...iconProps} />
      ) : kind === 'groups' ? (
        <Users {...iconProps} />
      ) : (
        <GraduationCap {...iconProps} />
      );
    return (
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: theme.radii.md,
          backgroundColor: theme.colors.surfaceSubtle,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {iconNode}
      </View>
    );
  };

  return (
    <Screen
      scroll
      padded
      testID="org-dashboard-screen"
      contentContainerStyle={{ paddingTop: theme.spacing[16], gap: theme.spacing[20] }}
    >
      <OrgOfflineBanner />

      <HeroBanner
        tone="indigo"
        eyebrow={`${org.city} · ИНН ${org.inn}`}
        badge={org.verificationStatus === 'APPROVED' ? 'Верифицирована' : 'На проверке'}
        title={org.shortName}
        subtitle={subRoleMeta.summary}
        artwork={<TrialsArt width={96} height={82} />}
        testID="org-dashboard-header-card"
      >
        <View style={styles.heroRoleRow}>
          <View style={styles.heroBadgeSurface}>
            <Badge
              testID="org-active-subrole-badge"
              label={subRoleMeta.label}
              tone={subRoleMeta.tone}
              showDot
            />
          </View>
        </View>
      </HeroBanner>

      <View style={{ gap: theme.spacing[8] }}>
        <Text variant="label" color="textPrimary">
          Быстрое переключение подроли (демо RBAC)
        </Text>
        <FilterChips
          testID="org-subrole-switcher"
          options={subRoleChipOptions}
          selected={subRole ? [subRole] : ['ORG_ADMIN']}
          onToggle={handleSubRoleSwitch}
        />
      </View>

      {quickModules.length > 0 ? (
        <View style={{ gap: theme.spacing[12] }}>
          <OrgSectionHeader
            title="Разделы организации"
            subtitle="Быстрый переход в рабочие модули подроли"
          />
          <QuickActionGrid columns={2} items={quickModules} testID="org-quick-grid" />
        </View>
      ) : null}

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
  heroRoleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  heroBadgeSurface: {
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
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
