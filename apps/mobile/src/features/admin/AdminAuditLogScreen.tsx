import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { ScrollText } from 'lucide-react-native';
import type { AuditLogEntry, AuditSeverity, AuditTargetType } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  FilterChips,
  Screen,
  SearchInput,
  Text,
  type BadgeTone,
  type FilterChipOption,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  AdminAccessDenied,
  AdminOfflineBanner,
  AdminScreenError,
  AdminScreenSkeleton,
  formatShortDateTime,
  useActiveAdminActor,
  useAsyncResource,
} from './support';

type SeverityFilter = 'ALL' | AuditSeverity;
type ActionCategoryFilter = 'ALL' | 'ORG' | 'LEGAL' | 'AI' | 'USER';

const ACTION_TITLES: Record<string, string> = {
  ORGANIZATION_VERIFIED: 'Верификация организации подтверждена',
  ORGANIZATION_VERIFICATION_REJECTED: 'Заявка организации отклонена',
  LEGAL_VERSION_PUBLISHED: 'Опубликована версия документа 152-ФЗ',
  CONSENT_SIGNED: 'Подписано согласие на обработку ПДн',
  ENROLLMENT_CONFIRMED: 'Подтверждён статус поступления абитуриента',
  AI_GUARDRAIL_TRIGGERED: 'Срабатывание фильтра безопасности ИИ «Нави»',
  DIAGNOSTIC_QUESTION_UPSERTED: 'Обновлён вопрос банка диагностики',
};

function resolveSeverityBadge(severity: AuditSeverity): { label: string; tone: BadgeTone } {
  switch (severity) {
    case 'INFO':
      return { label: 'Инфо', tone: 'info' };
    case 'WARNING':
      return { label: 'Внимание', tone: 'warning' };
    case 'CRITICAL':
      return { label: 'Критично', tone: 'error' };
  }
}

function matchesActionCategory(
  targetType: AuditTargetType,
  category: ActionCategoryFilter,
): boolean {
  if (category === 'ALL') {
    return true;
  }
  switch (category) {
    case 'ORG':
      return targetType === 'ORGANIZATION';
    case 'LEGAL':
      return targetType === 'LEGAL_DOCUMENT' || targetType === 'CONSENT';
    case 'AI':
      return targetType === 'AI_REQUEST' || targetType === 'DIAGNOSTIC_QUESTION';
    case 'USER':
      return targetType === 'USER';
  }
}

export function AdminAuditLogScreen(): React.ReactElement {
  const { theme } = useTheme();
  const { can } = useActiveAdminActor();

  const canReadAudit = can('admin:read_audit_logs');

  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<ActionCategoryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);

  const auditResource = useAsyncResource(
    () => repositories.admin.listAuditLogs({ page: 1, pageSize: 50 }),
    canReadAudit ? 'ADMIN_AUDIT' : 'LOCKED',
  );

  const entries = useMemo<AuditLogEntry[]>(() => {
    const raw = auditResource.data?.items ?? [];
    return [...raw].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [auditResource.data]);

  const severityOptions = useMemo<FilterChipOption<SeverityFilter>[]>(
    () => [
      { value: 'ALL', label: 'Все уровни', count: entries.length },
      {
        value: 'INFO',
        label: 'Инфо',
        count: entries.filter((e) => e.severity === 'INFO').length,
      },
      {
        value: 'WARNING',
        label: 'Внимание',
        count: entries.filter((e) => e.severity === 'WARNING').length,
      },
      {
        value: 'CRITICAL',
        label: 'Критично',
        count: entries.filter((e) => e.severity === 'CRITICAL').length,
      },
    ],
    [entries],
  );

  const categoryOptions = useMemo<FilterChipOption<ActionCategoryFilter>[]>(
    () => [
      { value: 'ALL', label: 'Все разделы' },
      { value: 'ORG', label: 'Организации' },
      { value: 'LEGAL', label: '152-ФЗ и согласия' },
      { value: 'AI', label: 'ИИ и диагностика' },
      { value: 'USER', label: 'Пользователи' },
    ],
    [],
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (severityFilter !== 'ALL' && entry.severity !== severityFilter) {
        return false;
      }
      if (!matchesActionCategory(entry.targetType, categoryFilter)) {
        return false;
      }
      if (!q) {
        return true;
      }
      const humanTitle = (ACTION_TITLES[entry.action] ?? entry.action).toLowerCase();
      const metadataStr = Object.entries(entry.metadata)
        .map(([k, v]) => `${k}:${String(v)}`)
        .join(' ')
        .toLowerCase();

      return (
        humanTitle.includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.targetId.toLowerCase().includes(q) ||
        entry.actorUserId.toLowerCase().includes(q) ||
        metadataStr.includes(q)
      );
    });
  }, [categoryFilter, entries, searchQuery, severityFilter]);

  if (!canReadAudit) {
    return (
      <Screen testID="admin-audit-screen">
        <AdminAccessDenied testID="admin-audit-access-denied" />
      </Screen>
    );
  }

  if (auditResource.status === 'loading') {
    return (
      <Screen testID="admin-audit-screen">
        <AdminScreenSkeleton testID="admin-audit-loading" />
      </Screen>
    );
  }

  if (auditResource.status === 'error') {
    return (
      <Screen testID="admin-audit-screen">
        <AdminScreenError
          testID="admin-audit-error"
          message={auditResource.errorMessage}
          onRetry={auditResource.reload}
        />
      </Screen>
    );
  }

  return (
    <Screen testID="admin-audit-screen">
      <AppHeader
        title="Журнал аудита"
        subtitle={`Хронология операций • записей: ${filteredEntries.length}`}
      />
      <AnimatedScreen style={{ flex: 1 }}>
        <FlatList
          data={filteredEntries}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing[20],
            paddingTop: theme.spacing[16],
            paddingBottom: 112,
            gap: theme.spacing[12],
          }}
          ListHeaderComponent={
            <View style={{ gap: theme.spacing[12], marginBottom: theme.spacing[4] }}>
              <AdminOfflineBanner />

              <SearchInput
                testID="admin-audit-search"
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Поиск по коду события, объекту или параметру"
              />

              <FilterChips
                testID="admin-audit-severity-filter"
                options={severityOptions}
                selected={[severityFilter]}
                onToggle={(val) => setSeverityFilter(val)}
              />

              <FilterChips
                testID="admin-audit-category-filter"
                options={categoryOptions}
                selected={[categoryFilter]}
                onToggle={(val) => setCategoryFilter(val)}
              />
            </View>
          }
          renderItem={({ item }) => {
            const sevMeta = resolveSeverityBadge(item.severity);
            const humanTitle = ACTION_TITLES[item.action] ?? item.action;

            return (
              <Card
                testID={`admin-audit-entry-${item.id}`}
                padding={16}
                onPress={() => setSelectedEntry(item)}
                accessibilityLabel={`${humanTitle}, ${sevMeta.label}`}
              >
                <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                  <Badge label={sevMeta.label} tone={sevMeta.tone} showDot />
                  <Text variant="caption" color="textSecondary" tabular>
                    {formatShortDateTime(item.createdAt)}
                  </Text>
                </View>

                <Text variant="label" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
                  {humanTitle}
                </Text>

                <View
                  style={[styles.metaRow, { marginTop: theme.spacing[8], gap: theme.spacing[8] }]}
                >
                  <ScrollText size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
                  <Text
                    variant="caption"
                    color="textSecondary"
                    numberOfLines={1}
                    style={styles.flex}
                  >
                    {`${item.action} · ${item.targetType}:${item.targetId}`}
                  </Text>
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              testID="admin-audit-empty"
              title="Записи аудита не найдены"
              description="По выбранному уровню критичности и поисковой строке событий нет"
              actionLabel="Сбросить все фильтры"
              onAction={() => {
                setSeverityFilter('ALL');
                setCategoryFilter('ALL');
                setSearchQuery('');
              }}
            />
          }
        />
      </AnimatedScreen>

      <BottomSheet
        testID="admin-audit-detail-sheet"
        visible={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title="Инспектор события аудита"
        subtitle={selectedEntry?.action}
        footer={
          <Button
            label="Закрыть"
            variant="secondary"
            fullWidth
            onPress={() => setSelectedEntry(null)}
          />
        }
      >
        {selectedEntry ? (
          <View style={{ gap: theme.spacing[12] }}>
            <Card variant="subtle" padding={12}>
              <Text variant="caption" color="textSecondary">
                Инициатор и время
              </Text>
              <Text
                variant="label"
                color="textPrimary"
                tabular
                style={{ marginTop: theme.spacing[4] }}
              >
                {`${selectedEntry.actorRole} (${selectedEntry.actorUserId})`}
              </Text>
              <Text
                variant="caption"
                color="textSecondary"
                tabular
                style={{ marginTop: theme.spacing[2] }}
              >
                {formatShortDateTime(selectedEntry.createdAt)}
              </Text>
            </Card>

            <Card variant="subtle" padding={12}>
              <Text variant="caption" color="textSecondary">
                Параметры события
              </Text>
              <View style={{ marginTop: theme.spacing[8], gap: theme.spacing[4] }}>
                {Object.entries(selectedEntry.metadata).map(([key, val]) => (
                  <Text key={key} variant="bodySmall" color="textPrimary" tabular>
                    {`${key}: ${String(val)}`}
                  </Text>
                ))}
              </View>
            </Card>
          </View>
        ) : null}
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
});
