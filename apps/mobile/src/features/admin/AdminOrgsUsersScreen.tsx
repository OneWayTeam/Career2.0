import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Building2, Check, ShieldAlert, X } from 'lucide-react-native';
import type {
  Organization,
  OrganizationVerificationStatus,
  User,
  UserRole,
} from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  FilterChips,
  Input,
  Screen,
  SearchInput,
  SegmentedTabs,
  Text,
  type BadgeTone,
  type FilterChipOption,
  type SegmentedTabOption,
} from '@/components/ui';
import { IS_MOCK_MODE, isForceMockMode, normalizeError, repositories } from '@/services/api';
import { getMockDb } from '@/services/mock';
import { useTheme } from '@/theme';
import {
  AdminAccessDenied,
  AdminOfflineBanner,
  AdminScreenError,
  AdminScreenSkeleton,
  useActiveAdminActor,
  useAsyncResource,
  useSafeToast,
} from './support';

type OrgsUsersTab = 'orgs' | 'users';
type OrgStatusFilter = 'ALL' | OrganizationVerificationStatus;
type UserRoleFilter = 'ALL' | UserRole;

const TAB_OPTIONS: readonly SegmentedTabOption<OrgsUsersTab>[] = [
  { value: 'orgs', label: 'Организации' },
  { value: 'users', label: 'Пользователи' },
];

function resolveOrgStatusMeta(status: OrganizationVerificationStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'APPROVED':
      return { label: 'Верифицирована', tone: 'success' };
    case 'PENDING':
      return { label: 'На проверке', tone: 'warning' };
    case 'REJECTED':
      return { label: 'Отклонена', tone: 'error' };
    case 'SUSPENDED':
      return { label: 'Приостановлена', tone: 'neutral' };
  }
}

function resolveUserRoleLabel(role: UserRole): { label: string; tone: BadgeTone } {
  switch (role) {
    case 'STUDENT':
      return { label: 'Ученик', tone: 'brand' };
    case 'PARENT':
      return { label: 'Родитель', tone: 'info' };
    case 'ORGANIZATION':
      return { label: 'Организация', tone: 'success' };
    case 'PLATFORM_ADMIN':
      return { label: 'Оператор', tone: 'raspberry' };
    case 'GUEST':
      return { label: 'Гость', tone: 'neutral' };
  }
}

export function AdminOrgsUsersScreen(): React.ReactElement {
  const { theme } = useTheme();
  const toast = useSafeToast();
  const { can } = useActiveAdminActor();

  const canVerifyOrgs = can('admin:verify_organizations');

  const [activeTab, setActiveTab] = useState<OrgsUsersTab>('orgs');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [orgFilter, setOrgFilter] = useState<OrgStatusFilter>('ALL');
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>('ALL');
  const [updatingOrgId, setUpdatingOrgId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Organization | null>(null);
  const [rejectReason, setRejectReason] = useState<string>(
    'Не приложен скан доверенности представителя организации',
  );
  const [rejectError, setRejectError] = useState<string | null>(null);

  const orgsResource = useAsyncResource(
    () => repositories.admin.listOrganizations({ page: 1, pageSize: 50 }),
    canVerifyOrgs ? 'ADMIN_ORGS' : 'LOCKED',
  );

  const organizations = useMemo<Organization[]>(
    () => orgsResource.data?.items ?? [],
    [orgsResource.data],
  );

  const usersResource = useAsyncResource(async () => {
    if (IS_MOCK_MODE || isForceMockMode() || !repositories.admin.listUsers) {
      const db = getMockDb();
      return db.users.map((u) => ({ ...u }));
    }
    const res = await repositories.admin.listUsers({ page: 1, pageSize: 50 });
    return (res.items as unknown as User[]) ?? [];
  }, canVerifyOrgs ? 'ADMIN_USERS' : 'LOCKED');

  const allUsers = useMemo<User[]>(
    () => usersResource.data ?? [],
    [usersResource.data],
  );

  const orgFilterOptions = useMemo<FilterChipOption<OrgStatusFilter>[]>(
    () => [
      { value: 'ALL', label: 'Все', count: organizations.length },
      {
        value: 'PENDING',
        label: 'На проверке',
        count: organizations.filter((o) => o.verificationStatus === 'PENDING').length,
      },
      {
        value: 'APPROVED',
        label: 'Подтверждены',
        count: organizations.filter((o) => o.verificationStatus === 'APPROVED').length,
      },
      {
        value: 'REJECTED',
        label: 'Отклонены',
        count: organizations.filter((o) => o.verificationStatus === 'REJECTED').length,
      },
    ],
    [organizations],
  );

  const roleFilterOptions = useMemo<FilterChipOption<UserRoleFilter>[]>(
    () => [
      { value: 'ALL', label: 'Все роли', count: allUsers.length },
      {
        value: 'STUDENT',
        label: 'Ученики',
        count: allUsers.filter((u) => u.role === 'STUDENT').length,
      },
      {
        value: 'ORGANIZATION',
        label: 'Сотрудники орг.',
        count: allUsers.filter((u) => u.role === 'ORGANIZATION').length,
      },
      {
        value: 'PARENT',
        label: 'Родители',
        count: allUsers.filter((u) => u.role === 'PARENT').length,
      },
      {
        value: 'PLATFORM_ADMIN',
        label: 'Операторы',
        count: allUsers.filter((u) => u.role === 'PLATFORM_ADMIN').length,
      },
    ],
    [allUsers],
  );

  const filteredOrgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return organizations.filter((org) => {
      if (orgFilter !== 'ALL' && org.verificationStatus !== orgFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        org.shortName.toLowerCase().includes(q) ||
        org.fullName.toLowerCase().includes(q) ||
        org.inn.includes(q)
      );
    });
  }, [orgFilter, organizations, searchQuery]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });
  }, [allUsers, roleFilter, searchQuery]);

  const applyOrgDecision = useCallback(
    async (orgId: string, decision: 'APPROVED' | 'REJECTED', reason?: string) => {
      setUpdatingOrgId(orgId);
      try {
        const updated = await repositories.admin.decideOrganizationVerification(
          orgId,
          decision,
          reason,
        );
        if (orgsResource.data) {
          orgsResource.setData({
            ...orgsResource.data,
            items: orgsResource.data.items.map((item) => (item.id === updated.id ? updated : item)),
          });
        }
        setRejectTarget(null);
        toast.showToast({
          message:
            decision === 'APPROVED'
              ? `Организация ${updated.shortName} подтверждена`
              : `Заявка ${updated.shortName} отклонена`,
          tone: decision === 'APPROVED' ? 'success' : 'warning',
        });
      } catch (error) {
        const normalized = normalizeError(error);
        if (decision === 'REJECTED') {
          setRejectError(normalized.message);
        }
        toast.showToast({
          message: normalized.message,
          tone: 'error',
        });
      } finally {
        setUpdatingOrgId(null);
      }
    },
    [orgsResource, toast],
  );

  if (!canVerifyOrgs) {
    return (
      <Screen testID="admin-orgs-users-screen">
        <AdminAccessDenied testID="admin-orgs-access-denied" />
      </Screen>
    );
  }

  if (orgsResource.status === 'loading') {
    return (
      <Screen testID="admin-orgs-users-screen">
        <AdminScreenSkeleton testID="admin-orgs-loading" />
      </Screen>
    );
  }

  if (orgsResource.status === 'error') {
    return (
      <Screen testID="admin-orgs-users-screen">
        <AdminScreenError
          testID="admin-orgs-error"
          message={orgsResource.errorMessage}
          onRetry={orgsResource.reload}
        />
      </Screen>
    );
  }

  const headerElement = (
    <View style={{ gap: theme.spacing[16], marginBottom: theme.spacing[4] }}>
      <AdminOfflineBanner />

      <SegmentedTabs
        testID="admin-orgs-users-tabs"
        options={TAB_OPTIONS}
        value={activeTab}
        onChange={(nextTab) => setActiveTab(nextTab)}
      />

      <SearchInput
        testID="admin-orgs-users-search"
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder={
          activeTab === 'orgs'
            ? 'Поиск по названию или ИНН организации'
            : 'Поиск пользователя по имени или почте'
        }
      />

      {activeTab === 'orgs' ? (
        <FilterChips
          testID="admin-orgs-status-filter"
          options={orgFilterOptions}
          selected={[orgFilter]}
          onToggle={(val) => setOrgFilter(val)}
        />
      ) : (
        <FilterChips
          testID="admin-users-role-filter"
          options={roleFilterOptions}
          selected={[roleFilter]}
          onToggle={(val) => setRoleFilter(val)}
        />
      )}
    </View>
  );

  return (
    <Screen testID="admin-orgs-users-screen">
      <AppHeader
        title="Организации и пользователи"
        subtitle="Верификация контрагентов ГУАП и ролей"
      />
      <AnimatedScreen style={{ flex: 1 }}>
        {activeTab === 'orgs' ? (
          <FlatList
            data={filteredOrgs}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing[20],
              paddingTop: theme.spacing[16],
              paddingBottom: 112,
              gap: theme.spacing[12],
            }}
            ListHeaderComponent={headerElement}
            renderItem={({ item }) => {
              const statusMeta = resolveOrgStatusMeta(item.verificationStatus);
              const isApproved = item.verificationStatus === 'APPROVED';

              return (
                <Card testID={`admin-org-card-${item.id}`} padding={16}>
                  <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                    <View style={[styles.inlineRow, { gap: theme.spacing[8], flex: 1 }]}>
                      <Building2 size={18} color={theme.colors.brandBlue} strokeWidth={1.5} />
                      <Text
                        variant="title"
                        color="textPrimary"
                        numberOfLines={1}
                        style={styles.flex}
                      >
                        {item.shortName}
                      </Text>
                    </View>
                    <Badge
                      testID={`admin-org-status-${item.id}`}
                      label={statusMeta.label}
                      tone={statusMeta.tone}
                      showDot
                    />
                  </View>

                  <Text
                    variant="bodySmall"
                    color="textSecondary"
                    numberOfLines={2}
                    style={{ marginTop: theme.spacing[4] }}
                  >
                    {item.fullName}
                  </Text>

                  <Text
                    variant="caption"
                    color="textSecondary"
                    tabular
                    style={{ marginTop: theme.spacing[8] }}
                  >
                    {`${item.city} • ИНН ${item.inn}`}
                  </Text>

                  {item.rejectionReason ? (
                    <View
                      style={[
                        styles.inlineRow,
                        { marginTop: theme.spacing[8], gap: theme.spacing[4] },
                      ]}
                    >
                      <ShieldAlert size={16} color={theme.colors.error} strokeWidth={1.5} />
                      <Text variant="caption" color="error" style={styles.flex}>
                        {item.rejectionReason}
                      </Text>
                    </View>
                  ) : null}

                  <View
                    style={[
                      styles.actionsRow,
                      { marginTop: theme.spacing[16], gap: theme.spacing[8] },
                    ]}
                  >
                    {!isApproved ? (
                      <Button
                        testID={`admin-org-approve-${item.id}`}
                        size="sm"
                        variant="primary"
                        label="Подтвердить"
                        loading={updatingOrgId === item.id}
                        leftIcon={
                          <Check size={16} color={theme.colors.textInverse} strokeWidth={1.5} />
                        }
                        onPress={() => void applyOrgDecision(item.id, 'APPROVED')}
                        style={styles.flex}
                      />
                    ) : null}
                    <Button
                      testID={`admin-org-reject-${item.id}`}
                      size="sm"
                      variant="secondary"
                      label={isApproved ? 'Отозвать статус' : 'Отклонить'}
                      loading={updatingOrgId === item.id}
                      leftIcon={<X size={16} color={theme.colors.textPrimary} strokeWidth={1.5} />}
                      onPress={() => {
                        setRejectTarget(item);
                        setRejectError(null);
                      }}
                      style={styles.flex}
                    />
                  </View>
                </Card>
              );
            }}
            ListEmptyComponent={
              <EmptyState
                testID="admin-orgs-empty"
                title="Организации не найдены"
                description="Сбросьте фильтр статуса или поисковый запрос"
                actionLabel="Показать все организации"
                onAction={() => {
                  setSearchQuery('');
                  setOrgFilter('ALL');
                }}
              />
            }
          />
        ) : (
          <FlatList
            data={filteredUsers}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing[20],
              paddingTop: theme.spacing[16],
              paddingBottom: 112,
              gap: theme.spacing[12],
            }}
            ListHeaderComponent={headerElement}
            renderItem={({ item }) => {
              const roleMeta = resolveUserRoleLabel(item.role);
              return (
                <Card testID={`admin-user-card-${item.id}`} padding={16}>
                  <View style={[styles.headerRow, { gap: theme.spacing[12] }]}>
                    <Avatar size="sm" accessibilityLabel={item.fullName} />
                    <View style={styles.flex}>
                      <Text variant="label" color="textPrimary">
                        {item.fullName}
                      </Text>
                      <Text variant="caption" color="textSecondary">
                        {item.email}
                      </Text>
                    </View>
                    <Badge label={roleMeta.label} tone={roleMeta.tone} />
                  </View>

                  <View
                    style={[
                      styles.inlineRow,
                      { marginTop: theme.spacing[12], gap: theme.spacing[8] },
                    ]}
                  >
                    <Badge
                      label={item.emailVerified ? 'Почта подтверждена' : 'Ожидает подтверждения'}
                      tone={item.emailVerified ? 'success' : 'warning'}
                    />
                    {item.mfaEnabled ? <Badge label="2FA включена" tone="info" /> : null}
                  </View>
                </Card>
              );
            }}
            ListEmptyComponent={
              <EmptyState
                testID="admin-users-empty"
                title="Пользователи не найдены"
                description="Измените выбранную роль или очистите строку поиска"
                actionLabel="Сбросить фильтры"
                onAction={() => {
                  setSearchQuery('');
                  setRoleFilter('ALL');
                }}
              />
            }
          />
        )}
      </AnimatedScreen>

      <BottomSheet
        testID="admin-org-reject-sheet"
        visible={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Отклонить верификацию"
        subtitle={rejectTarget?.shortName}
        footer={
          <Button
            testID="admin-org-reject-confirm"
            variant="danger"
            label="Подтвердить отклонение"
            fullWidth
            loading={Boolean(rejectTarget && updatingOrgId === rejectTarget.id)}
            onPress={() => {
              if (rejectTarget) {
                void applyOrgDecision(rejectTarget.id, 'REJECTED', rejectReason);
              }
            }}
          />
        }
      >
        <Input
          testID="admin-org-reject-reason"
          label="Причина отклонения для журнала аудита"
          multiline
          value={rejectReason}
          onChangeText={(val) => {
            setRejectReason(val);
            if (rejectError) {
              setRejectError(null);
            }
          }}
          error={rejectError ?? undefined}
          helper="Минимум 5 символов, фиксируется в AuditLog"
        />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inlineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
});
