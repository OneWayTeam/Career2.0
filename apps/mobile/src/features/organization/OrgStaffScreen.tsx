import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Link2, Shield, UserCog } from 'lucide-react-native';
import type { OrgMember, OrgSubRole } from '@career-nav/shared-types';
import {
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Screen,
  SearchInput,
  Text,
} from '@/components/ui';
import { normalizeError, repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  ORG_SUBROLE_META,
  ORG_SUBROLE_ORDER,
  OrgAccessDenied,
  OrgOfflineBanner,
  OrgScreenError,
  OrgScreenSkeleton,
  OrgSubRoleHeaderBadge,
  formatShortDate,
  useActiveOrgActor,
  useAsyncResource,
  useSafeToast,
} from './support';

export function OrgStaffScreen(): React.ReactElement {
  const { theme } = useTheme();
  const toast = useSafeToast();
  const { subRole, can } = useActiveOrgActor();

  const canManageStaff = can('org:manage_staff');
  const canManageInvites = can('org:manage_invites');

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingMember, setEditingMember] = useState<OrgMember | null>(null);
  const [draftSubRoles, setDraftSubRoles] = useState<OrgSubRole[]>([]);
  const [savingMember, setSavingMember] = useState<boolean>(false);
  const [inviteInfo, setInviteInfo] = useState<{ inviteUrl: string; expiresAt: string } | null>(
    null,
  );
  const [generatingInvite, setGeneratingInvite] = useState<boolean>(false);

  const staffResource = useAsyncResource(
    () => repositories.organization.listStaff({ page: 1, pageSize: 50 }),
    canManageStaff ? (subRole ?? 'ORG_ADMIN') : 'LOCKED',
  );

  const members = useMemo<OrgMember[]>(() => staffResource.data?.items ?? [], [staffResource.data]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return members;
    }
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.subRoles.some((r) => ORG_SUBROLE_META[r].label.toLowerCase().includes(q)),
    );
  }, [members, searchQuery]);

  const handleOpenRoleEditor = useCallback((member: OrgMember) => {
    setEditingMember(member);
    setDraftSubRoles([...member.subRoles]);
  }, []);

  const handleToggleDraftRole = useCallback((roleKey: OrgSubRole) => {
    setDraftSubRoles((prev) =>
      prev.includes(roleKey) ? prev.filter((item) => item !== roleKey) : [...prev, roleKey],
    );
  }, []);

  const handleSaveMemberRoles = useCallback(async () => {
    if (!editingMember || !canManageStaff) {
      return;
    }
    setSavingMember(true);
    try {
      const updated = await repositories.organization.updateStaffRoles(
        editingMember.id,
        draftSubRoles,
      );
      if (staffResource.data) {
        staffResource.setData({
          ...staffResource.data,
          items: staffResource.data.items.map((item) => (item.id === updated.id ? updated : item)),
        });
      }
      setEditingMember(null);
      toast.showToast({
        message: `Подроли сотрудника ${updated.fullName} обновлены`,
        tone: 'success',
      });
    } catch (error) {
      toast.showToast({
        message: normalizeError(error).message,
        tone: 'error',
      });
    } finally {
      setSavingMember(false);
    }
  }, [canManageStaff, draftSubRoles, editingMember, staffResource, toast]);

  const handleCreateInvite = useCallback(async () => {
    if (!canManageInvites) {
      return;
    }
    setGeneratingInvite(true);
    try {
      const result = await repositories.organization.createInviteLink(['TEACHER_REVIEWER']);
      setInviteInfo(result);
      toast.showToast({
        message: 'Ссылка-приглашение сотрудника создана',
        tone: 'success',
      });
    } catch (error) {
      toast.showToast({
        message: normalizeError(error).message,
        tone: 'error',
      });
    } finally {
      setGeneratingInvite(false);
    }
  }, [canManageInvites, toast]);

  if (!canManageStaff) {
    return (
      <Screen testID="org-staff-screen">
        <OrgAccessDenied
          testID="org-staff-access-denied"
          title="Управление штатом недоступно"
          description="Назначение подролей сотрудников и выпуск инвайт-ссылок разрешены строго подроли «Администратор организации»."
          requiredSubRole="ORG_ADMIN"
        />
      </Screen>
    );
  }

  if (staffResource.status === 'loading') {
    return (
      <Screen testID="org-staff-screen">
        <OrgScreenSkeleton testID="org-staff-loading" />
      </Screen>
    );
  }

  if (staffResource.status === 'error') {
    return (
      <Screen testID="org-staff-screen">
        <OrgScreenError
          testID="org-staff-error"
          message={staffResource.errorMessage}
          onRetry={staffResource.reload}
        />
      </Screen>
    );
  }

  return (
    <Screen testID="org-staff-screen">
      <FlatList
        data={filteredMembers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing[20],
          paddingTop: theme.spacing[16],
          paddingBottom: theme.spacing[40],
          gap: theme.spacing[12],
        }}
        ListHeaderComponent={
          <View style={{ gap: theme.spacing[16], marginBottom: theme.spacing[4] }}>
            <OrgOfflineBanner />

            <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
              <View style={styles.flex}>
                <Text variant="section" color="textPrimary" accessibilityRole="header">
                  Сотрудники и подроли
                </Text>
                <Text
                  variant="caption"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[4] }}
                >
                  Разграничение прав RBAC по принципу наименьших привилегий
                </Text>
              </View>
              <OrgSubRoleHeaderBadge />
            </View>

            <Card variant="subtle" padding={16} testID="org-staff-controls">
              <View style={[styles.headerRow, { gap: theme.spacing[12] }]}>
                <Shield size={20} color={theme.colors.brandBlue} strokeWidth={1.75} />
                <View style={styles.flex}>
                  <Text variant="label" color="textPrimary">
                    Приглашение нового сотрудника ГУАП
                  </Text>
                  <Text
                    variant="caption"
                    color="textSecondary"
                    style={{ marginTop: theme.spacing[2] }}
                  >
                    Одноразовая ссылка действует 7 дней для выбранной подроли
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: theme.spacing[12] }}>
                <Button
                  testID="org-staff-invite-btn"
                  size="sm"
                  variant="primary"
                  label="Сгенерировать инвайт-ссылку"
                  loading={generatingInvite}
                  leftIcon={<Link2 size={16} color={theme.colors.textInverse} strokeWidth={1.75} />}
                  onPress={() => void handleCreateInvite()}
                />
              </View>

              {inviteInfo ? (
                <View
                  testID="org-staff-invite-result"
                  style={[
                    styles.inviteBox,
                    {
                      marginTop: theme.spacing[12],
                      padding: theme.spacing[12],
                      borderRadius: theme.radii.md,
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Text variant="caption" color="brandBlue" numberOfLines={1}>
                    {inviteInfo.inviteUrl}
                  </Text>
                  <Text
                    variant="caption"
                    color="textSecondary"
                    tabular
                    style={{ marginTop: theme.spacing[2] }}
                  >
                    {`Действует до ${formatShortDate(inviteInfo.expiresAt)}`}
                  </Text>
                </View>
              ) : null}
            </Card>

            <SearchInput
              testID="org-staff-search"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Поиск сотрудника по имени или почте"
            />
          </View>
        }
        renderItem={({ item }) => (
          <Card testID={`org-staff-member-${item.id}`} padding={16}>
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
              <Badge
                label={item.status === 'ACTIVE' ? 'Активен' : 'Приглашён'}
                tone={item.status === 'ACTIVE' ? 'success' : 'warning'}
              />
            </View>

            <View
              style={[styles.rolesWrap, { marginTop: theme.spacing[12], gap: theme.spacing[8] }]}
            >
              {item.subRoles.map((roleKey) => (
                <Badge
                  key={roleKey}
                  label={ORG_SUBROLE_META[roleKey].shortLabel}
                  tone={ORG_SUBROLE_META[roleKey].tone}
                />
              ))}
            </View>

            <View style={{ marginTop: theme.spacing[12] }}>
              <Button
                testID={`org-staff-edit-${item.id}`}
                size="sm"
                variant="secondary"
                label="Настроить подроли"
                leftIcon={<UserCog size={16} color={theme.colors.textPrimary} strokeWidth={1.75} />}
                onPress={() => handleOpenRoleEditor(item)}
              />
            </View>
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState
            testID="org-staff-empty"
            title="Сотрудники не найдены"
            description="Очистите строку поиска, чтобы отобразить весь штат организации"
            actionLabel="Сбросить поиск"
            onAction={() => setSearchQuery('')}
          />
        }
      />

      <BottomSheet
        testID="org-staff-role-sheet"
        visible={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title={editingMember?.fullName ?? 'Подроли сотрудника'}
        subtitle={editingMember?.email}
        footer={
          <Button
            testID="org-staff-save-roles"
            label="Сохранить права доступа"
            fullWidth
            loading={savingMember}
            disabled={draftSubRoles.length === 0}
            onPress={() => void handleSaveMemberRoles()}
          />
        }
      >
        <View style={{ gap: theme.spacing[8] }}>
          {ORG_SUBROLE_ORDER.map((roleKey) => {
            const meta = ORG_SUBROLE_META[roleKey];
            const checked = draftSubRoles.includes(roleKey);
            return (
              <Checkbox
                key={roleKey}
                testID={`org-staff-role-toggle-${roleKey}`}
                checked={checked}
                onChange={() => handleToggleDraftRole(roleKey)}
                label={meta.label}
                description={meta.summary}
              />
            );
          })}
        </View>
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
  rolesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  inviteBox: {
    borderWidth: 1,
  },
  flex: {
    flex: 1,
  },
});
