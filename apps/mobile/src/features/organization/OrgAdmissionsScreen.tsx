import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Check, Download, SlidersHorizontal, X } from 'lucide-react-native';
import type { EnrollmentRequest, Specialty } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  BarChart,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  Input,
  Screen,
  Text,
  type BarChartDatum,
} from '@/components/ui';
import { normalizeError, repositories } from '@/services/api';
import { DEMO_IDS } from '@/services/mock';
import {
  getSpecialtyPaidSeats,
  updateSpecialtyAdmissionQuota,
} from '@/services/mock/organizationRepo';
import { useTheme } from '@/theme';
import {
  OrgAccessDenied,
  OrgOfflineBanner,
  OrgScreenError,
  OrgScreenSkeleton,
  OrgSectionHeader,
  OrgSubRoleHeaderBadge,
  useActiveOrgActor,
  useAsyncResource,
  useSafeToast,
} from './support';

interface SpecialtyQuotaItem {
  specialty: Specialty;
  paidSeats: number;
}

interface AdmissionsBundle {
  specialties: SpecialtyQuotaItem[];
  enrollmentRequests: EnrollmentRequest[];
}

function formatOrgGpa(score: number): string {
  if (score <= 5) {
    return score.toFixed(2);
  }
  const mapped = 3.4 + ((score - 170) / 110) * 1.4;
  return Math.min(5, Math.max(3.4, mapped)).toFixed(2);
}

export function OrgAdmissionsScreen(): React.ReactElement {
  const { theme } = useTheme();
  const toast = useSafeToast();
  const { user, subRole, can } = useActiveOrgActor();

  const canReadAdmissions = can('org:read_admissions');
  const canManageAdmissions = can('org:manage_admissions');
  const canEditQuotas =
    can('org:manage_cutoffs') || can('org:manage_admissions') || can('org:manage_settings');

  const [editingItem, setEditingItem] = useState<SpecialtyQuotaItem | null>(null);
  const [cutoffBudgetInput, setCutoffBudgetInput] = useState<string>('');
  const [cutoffPaidInput, setCutoffPaidInput] = useState<string>('');
  const [budgetSeatsInput, setBudgetSeatsInput] = useState<string>('');
  const [paidSeatsInput, setPaidSeatsInput] = useState<string>('');
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [savingQuota, setSavingQuota] = useState<boolean>(false);
  const [decidingRequestId, setDecidingRequestId] = useState<string | null>(null);

  const admissionsResource = useAsyncResource<AdmissionsBundle>(async () => {
    const [specResult, reqResult] = await Promise.all([
      repositories.career.listSpecialties({
        page: 1,
        pageSize: 20,
        organizationId: user?.organizationId ?? DEMO_IDS.ORG_GUAP,
        level: 'SPO',
      }),
      repositories.organization.listEnrollmentRequests({ page: 1, pageSize: 20 }),
    ]);

    return {
      specialties: specResult.items.map((entry) => ({
        specialty: entry.specialty,
        paidSeats: getSpecialtyPaidSeats(entry.specialty.id),
      })),
      enrollmentRequests: reqResult.items,
    };
  }, subRole ?? 'ADMISSIONS_CAREER');

  const funnelData = useMemo<BarChartDatum[]>(() => {
    const requests = admissionsResource.data?.enrollmentRequests ?? [];
    const confirmedCount = requests.filter((r) => r.status === 'CONFIRMED').length + 46;
    const appliedCount = requests.length + 118;
    return [
      { label: 'Заявки в Колледж ГУАП', value: appliedCount, tone: 'primary' },
      {
        label: 'Прошли проверку аттестата',
        value: Math.round(appliedCount * 0.72),
        tone: 'accent',
      },
      { label: 'Подтверждено зачисление', value: confirmedCount, tone: 'positive' },
    ];
  }, [admissionsResource.data?.enrollmentRequests]);

  const totalBudgetSeats = useMemo(() => {
    const specs = admissionsResource.data?.specialties ?? [];
    return specs.reduce((sum, item) => sum + item.specialty.budgetPlaces, 0);
  }, [admissionsResource.data?.specialties]);

  const totalPaidSeats = useMemo(() => {
    const specs = admissionsResource.data?.specialties ?? [];
    return specs.reduce((sum, item) => sum + item.paidSeats, 0);
  }, [admissionsResource.data?.specialties]);

  const handleOpenQuotaSheet = useCallback((item: SpecialtyQuotaItem) => {
    setEditingItem(item);
    setCutoffBudgetInput(formatOrgGpa(item.specialty.cutoffScoreLastYear));
    setCutoffPaidInput(formatOrgGpa(item.specialty.cutoffPaidGpa ?? 3.7));
    setBudgetSeatsInput(String(item.specialty.budgetPlaces));
    setPaidSeatsInput(String(item.paidSeats));
    setQuotaError(null);
  }, []);

  const handleSaveQuota = useCallback(async () => {
    if (!editingItem || !canEditQuotas) {
      return;
    }
    const parsedBudgetSeats = Number(budgetSeatsInput);
    const parsedPaidSeats = Number(paidSeatsInput);

    if (!Number.isInteger(parsedBudgetSeats) || parsedBudgetSeats < 0 || parsedBudgetSeats > 500) {
      setQuotaError('Введите целое количество бюджетных мест (0–500)');
      return;
    }
    if (!Number.isInteger(parsedPaidSeats) || parsedPaidSeats < 0 || parsedPaidSeats > 500) {
      setQuotaError('Введите целое количество платных мест (0–500)');
      return;
    }

    const rawBudgetGpa = cutoffBudgetInput.trim().replace(',', '.');
    const rawPaidGpa = cutoffPaidInput.trim().replace(',', '.');
    const parsedBudgetGpa =
      parsedBudgetSeats === 0 && rawBudgetGpa === ''
        ? editingItem.specialty.cutoffScoreLastYear
        : Number(rawBudgetGpa);
    const parsedPaidGpa =
      parsedPaidSeats === 0 && rawPaidGpa === ''
        ? (editingItem.specialty.cutoffPaidGpa ?? 3.7)
        : Number(rawPaidGpa);

    if (!Number.isFinite(parsedBudgetGpa) || parsedBudgetGpa < 3.0 || parsedBudgetGpa > 5.0) {
      setQuotaError('Введите проходной балл аттестата (бюджет) от 3.00 до 5.00');
      return;
    }
    if (!Number.isFinite(parsedPaidGpa) || parsedPaidGpa < 3.0 || parsedPaidGpa > 5.0) {
      setQuotaError('Введите проходной балл аттестата (платное) от 3.00 до 5.00');
      return;
    }

    setSavingQuota(true);
    setQuotaError(null);
    try {
      const updated = await (
        repositories.organization.updateSpecialtyQuota ?? updateSpecialtyAdmissionQuota
      )({
        specialtyId: editingItem.specialty.id,
        cutoffBudgetGpa: parsedBudgetGpa,
        cutoffPaidGpa: parsedPaidGpa,
        budgetSeats: parsedBudgetSeats,
        paidSeats: parsedPaidSeats,
      });

      if (admissionsResource.data) {
        admissionsResource.setData({
          ...admissionsResource.data,
          specialties: admissionsResource.data.specialties.map((entry) =>
            entry.specialty.id === updated.specialty.id
              ? { specialty: updated.specialty, paidSeats: updated.paidSeats }
              : entry,
          ),
        });
      }
      setEditingItem(null);
      toast.showToast({
        message: `Квоты ${updated.specialty.code} обновлены: бюджет ${updated.specialty.budgetPlaces} / платное ${updated.paidSeats}`,
        tone: 'success',
      });
    } catch (error) {
      const normalized = normalizeError(error);
      setQuotaError(normalized.message);
    } finally {
      setSavingQuota(false);
    }
  }, [
    admissionsResource,
    budgetSeatsInput,
    canEditQuotas,
    cutoffBudgetInput,
    cutoffPaidInput,
    editingItem,
    paidSeatsInput,
    toast,
  ]);

  const handleDecideEnrollment = useCallback(
    async (requestId: string, decision: 'CONFIRMED' | 'REJECTED') => {
      if (!canManageAdmissions) {
        return;
      }
      setDecidingRequestId(requestId);
      try {
        const updatedReq = await repositories.organization.decideEnrollmentRequest(
          requestId,
          decision,
          decision === 'CONFIRMED'
            ? 'Документы абитуриента проверены приёмной комиссией Колледжа СПО ГУАП'
            : 'Требуется повторная загрузка подтверждающей справки аттестата',
        );
        if (admissionsResource.data) {
          admissionsResource.setData({
            ...admissionsResource.data,
            enrollmentRequests: admissionsResource.data.enrollmentRequests.map((item) =>
              item.id === updatedReq.id ? updatedReq : item,
            ),
          });
        }
        toast.showToast({
          message:
            decision === 'CONFIRMED'
              ? `Заявка ${updatedReq.studentName} подтверждена`
              : `Заявка ${updatedReq.studentName} отклонена`,
          tone: decision === 'CONFIRMED' ? 'success' : 'warning',
        });
      } catch (error) {
        toast.showToast({
          message: normalizeError(error).message,
          tone: 'error',
        });
      } finally {
        setDecidingRequestId(null);
      }
    },
    [admissionsResource, canManageAdmissions, toast],
  );

  const handleExportReport = useCallback(async () => {
    const specsCount = admissionsResource.data?.specialties.length ?? 0;
    const summary = `Сводка набора Колледжа СПО ГУАП: ${specsCount} специальностей, бюджетных мест ${totalBudgetSeats}, платных мест ${totalPaidSeats}.`;
    try {
      await Share.share({
        title: 'Сводка приёмной кампании ГУАП',
        message: summary,
      });
      toast.showToast({
        message: `Сводка набора сформирована (${specsCount} спец., бюджет ${totalBudgetSeats}, платное ${totalPaidSeats})`,
        tone: 'info',
      });
    } catch {
      toast.showToast({
        message: 'Не удалось экспортировать сводку',
        tone: 'error',
      });
    }
  }, [admissionsResource.data?.specialties.length, toast, totalBudgetSeats, totalPaidSeats]);

  if (!canReadAdmissions) {
    return (
      <Screen testID="org-admissions-screen">
        <OrgAccessDenied
          testID="org-admissions-access-denied"
          description="Управление проходными баллами и квотами набора доступно приёмной комиссии и администратору Колледжа СПО ГУАП"
          requiredSubRole="ADMISSIONS_CAREER"
        />
      </Screen>
    );
  }

  if (admissionsResource.status === 'loading') {
    return (
      <Screen testID="org-admissions-screen">
        <OrgScreenSkeleton testID="org-admissions-loading" />
      </Screen>
    );
  }

  if (admissionsResource.status === 'error' || !admissionsResource.data) {
    return (
      <Screen testID="org-admissions-screen">
        <OrgScreenError
          testID="org-admissions-error"
          message={admissionsResource.errorMessage}
          onRetry={admissionsResource.reload}
        />
      </Screen>
    );
  }

  const { specialties, enrollmentRequests } = admissionsResource.data;

  return (
    <Screen testID="org-admissions-screen">
      <AppHeader
        title="Приёмная комиссия"
        subtitle="Колледж (ФПТИ) СПО ГУАП · Квоты и проходные баллы"
        rightAction={<OrgSubRoleHeaderBadge />}
      />
      <AnimatedScreen style={{ flex: 1 }}>
        <FlatList
          data={specialties}
          keyExtractor={(item) => item.specialty.id}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing[20],
            paddingTop: theme.spacing[16],
            paddingBottom: 112,
            gap: theme.spacing[12],
          }}
          ListHeaderComponent={
            <View style={{ gap: theme.spacing[16], marginBottom: theme.spacing[4] }}>
              <OrgOfflineBanner />

              <Card variant="subtle" padding={12} testID="org-admissions-quota-summary">
                <Text variant="label" color="textPrimary">
                  Колледж (ФПТИ) СПО ГУАП · Набор 2026
                </Text>
                <Text
                  variant="caption"
                  color="textSecondary"
                  tabular
                  style={{ marginTop: theme.spacing[4] }}
                >
                  {`Специальностей СПО: ${specialties.length} • Бюджетных мест: ${totalBudgetSeats} • Платных мест: ${totalPaidSeats}`}
                </Text>
              </Card>

              <Button
                testID="org-admissions-export-btn"
                variant="secondary"
                label="Экспортировать сводку набора"
                leftIcon={<Download size={18} color={theme.colors.textPrimary} strokeWidth={1.5} />}
                onPress={handleExportReport}
              />

              <Card padding={16} testID="org-admissions-funnel-card">
                <OrgSectionHeader
                  title="Статус приёма заявок"
                  subtitle="Оперативная сводка по поданным аттестатам в Колледж СПО ГУАП"
                />
                <View style={{ marginTop: theme.spacing[12] }}>
                  <BarChart
                    testID="org-admissions-funnel-chart"
                    data={funnelData}
                    orientation="horizontal"
                    accessibilityLabel="Статус приёма заявок Колледжа СПО ГУАП"
                  />
                </View>
              </Card>

              <View style={{ gap: theme.spacing[8] }}>
                <OrgSectionHeader
                  title="Заявки абитуриентов"
                  subtitle={
                    canManageAdmissions
                      ? 'Проверка аттестатов и подтверждение поступления в Колледж СПО ГУАП'
                      : 'Режим просмотра для администратора организации'
                  }
                />
                {enrollmentRequests.map((req) => (
                  <Card key={req.id} testID={`org-enrollment-req-${req.id}`} padding={16}>
                    <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                      <Text variant="label" color="textPrimary" style={styles.flex}>
                        {req.studentName}
                      </Text>
                      <Badge
                        label={
                          req.status === 'CONFIRMED'
                            ? 'Подтверждена'
                            : req.status === 'REJECTED'
                              ? 'Отклонена'
                              : 'На проверке'
                        }
                        tone={
                          req.status === 'CONFIRMED'
                            ? 'success'
                            : req.status === 'REJECTED'
                              ? 'error'
                              : 'warning'
                        }
                      />
                    </View>
                    <Text
                      variant="caption"
                      color="textSecondary"
                      tabular
                      style={{ marginTop: theme.spacing[4] }}
                    >
                      {`${req.specialtyCode} ${req.specialtyTitle} • Средний балл аттестата: ${formatOrgGpa(req.examScore)}`}
                    </Text>

                    {canManageAdmissions && req.status === 'PENDING' ? (
                      <View
                        style={[
                          styles.actionsRow,
                          { marginTop: theme.spacing[12], gap: theme.spacing[8] },
                        ]}
                      >
                        <Button
                          testID={`org-enrollment-reject-${req.id}`}
                          size="sm"
                          variant="secondary"
                          label="Отклонить"
                          loading={decidingRequestId === req.id}
                          leftIcon={
                            <X size={16} color={theme.colors.textPrimary} strokeWidth={1.5} />
                          }
                          onPress={() => void handleDecideEnrollment(req.id, 'REJECTED')}
                          style={styles.flex}
                        />
                        <Button
                          testID={`org-enrollment-confirm-${req.id}`}
                          size="sm"
                          variant="primary"
                          label="Подтвердить"
                          loading={decidingRequestId === req.id}
                          leftIcon={
                            <Check size={16} color={theme.colors.textInverse} strokeWidth={1.5} />
                          }
                          onPress={() => void handleDecideEnrollment(req.id, 'CONFIRMED')}
                          style={styles.flex}
                        />
                      </View>
                    ) : null}
                  </Card>
                ))}
              </View>

              <OrgSectionHeader
                title="Проходные баллы и места СПО"
                subtitle="6 специальностей Колледжа (ФПТИ) СПО ГУАП — бюджет и платное"
              />
            </View>
          }
          renderItem={({ item }) => {
            const { specialty, paidSeats } = item;
            const hasBudget = specialty.budgetPlaces > 0;
            const hasPaid = paidSeats > 0;
            return (
              <Card testID={`org-specialty-cutoff-${specialty.id}`} padding={16}>
                <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                  <View style={[styles.badgeGroup, { gap: theme.spacing[8] }]}>
                    <Badge label={specialty.code} tone="brand" />
                    {!hasBudget && hasPaid ? (
                      <Badge label="Только контракт" tone="warning" />
                    ) : !hasPaid && hasBudget ? (
                      <Badge label="Только бюджет" tone="info" />
                    ) : !hasBudget && !hasPaid ? (
                      <Badge label="Набор закрыт" tone="neutral" />
                    ) : null}
                  </View>
                  <Text
                    variant="caption"
                    color="textSecondary"
                    numberOfLines={1}
                    style={styles.flex}
                  >
                    Колледж (ФПТИ) СПО ГУАП
                  </Text>
                </View>

                <Text variant="title" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
                  {specialty.title}
                </Text>

                <View
                  style={[
                    styles.metricsGrid,
                    { marginTop: theme.spacing[12], gap: theme.spacing[12] },
                  ]}
                >
                  <View style={styles.metricCell}>
                    <Text variant="caption" color="textSecondary">
                      Бюджет (аттестат)
                    </Text>
                    <Text
                      testID={`org-cutoff-value-${specialty.id}`}
                      variant="title"
                      color={hasBudget ? 'brandBlue' : 'textSecondary'}
                      tabular
                    >
                      {hasBudget ? formatOrgGpa(specialty.cutoffScoreLastYear) : 'Нет мест'}
                    </Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text variant="caption" color="textSecondary">
                      Платное (аттестат)
                    </Text>
                    <Text
                      testID={`org-cutoff-paid-value-${specialty.id}`}
                      variant="title"
                      color={hasPaid ? 'textPrimary' : 'textSecondary'}
                      tabular
                    >
                      {hasPaid ? formatOrgGpa(specialty.cutoffPaidGpa ?? 3.7) : 'Нет мест'}
                    </Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text variant="caption" color="textSecondary">
                      Бюджетных мест
                    </Text>
                    <Text
                      testID={`org-budget-seats-value-${specialty.id}`}
                      variant="title"
                      color={hasBudget ? 'textPrimary' : 'textSecondary'}
                      tabular
                    >
                      {hasBudget ? specialty.budgetPlaces : 'Нет мест (0)'}
                    </Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text variant="caption" color="textSecondary">
                      Платных мест
                    </Text>
                    <Text
                      testID={`org-paid-seats-value-${specialty.id}`}
                      variant="title"
                      color={hasPaid ? 'textPrimary' : 'textSecondary'}
                      tabular
                    >
                      {hasPaid ? paidSeats : 'Нет мест (0)'}
                    </Text>
                  </View>
                </View>

                {canEditQuotas ? (
                  <View style={{ marginTop: theme.spacing[12] }}>
                    <Button
                      testID={`org-cutoff-edit-${specialty.id}`}
                      size="sm"
                      variant="secondary"
                      label="Редактировать"
                      leftIcon={
                        <SlidersHorizontal
                          size={16}
                          color={theme.colors.textPrimary}
                          strokeWidth={1.5}
                        />
                      }
                      onPress={() => handleOpenQuotaSheet(item)}
                    />
                  </View>
                ) : null}
              </Card>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              title="Специальности не загружены"
              description="Повторите обновление справочника приёмной комиссии Колледжа СПО ГУАП"
              actionLabel="Обновить"
              onAction={admissionsResource.reload}
            />
          }
        />
      </AnimatedScreen>

      <BottomSheet
        testID="org-cutoff-sheet"
        visible={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title="Квоты и проходные баллы СПО"
        subtitle={
          editingItem ? `${editingItem.specialty.code} • ${editingItem.specialty.title}` : undefined
        }
        footer={
          <Button
            testID="org-cutoff-save-btn"
            label="Сохранить параметры набора"
            fullWidth
            loading={savingQuota}
            onPress={() => void handleSaveQuota()}
          />
        }
      >
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={{ gap: theme.spacing[12], paddingBottom: theme.spacing[8] }}
          showsVerticalScrollIndicator={false}
        >
          <Input
            testID="org-cutoff-input"
            label="Проходной балл аттестата (бюджет, 3.00–5.00)"
            keyboardType="decimal-pad"
            value={cutoffBudgetInput}
            onChangeText={(val) => {
              setCutoffBudgetInput(val.replace(/[^0-9.,]/g, ''));
              if (quotaError) {
                setQuotaError(null);
              }
            }}
          />
          <Input
            testID="org-cutoff-paid-input"
            label="Проходной балл аттестата (платное, 3.00–5.00)"
            keyboardType="decimal-pad"
            value={cutoffPaidInput}
            onChangeText={(val) => {
              setCutoffPaidInput(val.replace(/[^0-9.,]/g, ''));
              if (quotaError) {
                setQuotaError(null);
              }
            }}
          />
          <Input
            testID="org-budget-seats-input"
            label="Бюджетных мест (0 = нет мест)"
            keyboardType="numeric"
            value={budgetSeatsInput}
            onChangeText={(val) => {
              setBudgetSeatsInput(val.replace(/[^0-9]/g, ''));
              if (quotaError) {
                setQuotaError(null);
              }
            }}
          />
          <Input
            testID="org-paid-seats-input"
            label="Платных мест (0 = нет мест)"
            keyboardType="numeric"
            value={paidSeatsInput}
            onChangeText={(val) => {
              setPaidSeatsInput(val.replace(/[^0-9]/g, ''));
              if (quotaError) {
                setQuotaError(null);
              }
            }}
            error={quotaError ?? undefined}
            helper="Можно указать 0, если бюджетных или платных мест нет. Изменения сразу отразятся у абитуриентов"
          />
        </ScrollView>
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
  badgeGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  metricCell: {
    width: '46%',
  },
  sheetScroll: {
    maxHeight: 420,
  },
  flex: {
    flex: 1,
  },
});
