import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Check, Download, SlidersHorizontal, X } from 'lucide-react-native';
import type { EnrollmentRequest, Specialty } from '@career-nav/shared-types';
import {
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

interface AdmissionsBundle {
  specialties: Specialty[];
  enrollmentRequests: EnrollmentRequest[];
}

export function OrgAdmissionsScreen(): React.ReactElement {
  const { theme } = useTheme();
  const toast = useSafeToast();
  const { subRole, can } = useActiveOrgActor();

  const canReadAdmissions = can('org:read_admissions');
  const canManageAdmissions = can('org:manage_admissions');
  const canManageCutoffs = can('org:manage_cutoffs');

  const [editingSpecialty, setEditingSpecialty] = useState<Specialty | null>(null);
  const [cutoffInput, setCutoffInput] = useState<string>('');
  const [cutoffError, setCutoffError] = useState<string | null>(null);
  const [savingCutoff, setSavingCutoff] = useState<boolean>(false);
  const [decidingRequestId, setDecidingRequestId] = useState<string | null>(null);

  const admissionsResource = useAsyncResource<AdmissionsBundle>(async () => {
    const [specResult, reqResult] = await Promise.all([
      repositories.career.listSpecialties({
        page: 1,
        pageSize: 20,
        organizationId: DEMO_IDS.ORG_GUAP,
      }),
      repositories.organization.listEnrollmentRequests({ page: 1, pageSize: 20 }),
    ]);

    return {
      specialties: specResult.items.map((entry) => entry.specialty),
      enrollmentRequests: reqResult.items,
    };
  }, subRole ?? 'ADMISSIONS_CAREER');

  const funnelData = useMemo<BarChartDatum[]>(() => {
    const requests = admissionsResource.data?.enrollmentRequests ?? [];
    const confirmedCount = requests.filter((r) => r.status === 'CONFIRMED').length + 46;
    const appliedCount = requests.length + 118;
    return [
      { label: 'Просмотр программ ГУАП', value: 640, tone: 'secondary' },
      { label: 'Прошли диагностику', value: 410, tone: 'primary' },
      { label: 'Завершили профпробу', value: 235, tone: 'accent' },
      { label: 'Подали заявку', value: appliedCount, tone: 'caution' },
      { label: 'Подтверждено поступление', value: confirmedCount, tone: 'positive' },
    ];
  }, [admissionsResource.data?.enrollmentRequests]);

  const totalBudgetSeats = useMemo(() => {
    const specs = admissionsResource.data?.specialties ?? [];
    return specs.reduce((sum, item) => sum + item.budgetPlaces, 0);
  }, [admissionsResource.data?.specialties]);

  const handleOpenCutoffSheet = useCallback((spec: Specialty) => {
    setEditingSpecialty(spec);
    setCutoffInput(String(spec.cutoffScoreLastYear));
    setCutoffError(null);
  }, []);

  const handleSaveCutoff = useCallback(async () => {
    if (!editingSpecialty || !canManageCutoffs) {
      return;
    }
    const parsedScore = Number(cutoffInput);
    if (!Number.isFinite(parsedScore) || parsedScore < 90 || parsedScore > 310) {
      setCutoffError('Введите корректный проходной балл от 90 до 310');
      return;
    }

    setSavingCutoff(true);
    setCutoffError(null);
    try {
      const updated = await repositories.organization.updateSpecialtyCutoff(
        editingSpecialty.id,
        parsedScore,
      );
      if (admissionsResource.data) {
        admissionsResource.setData({
          ...admissionsResource.data,
          specialties: admissionsResource.data.specialties.map((item) =>
            item.id === updated.id ? updated : item,
          ),
        });
      }
      setEditingSpecialty(null);
      toast.showToast({
        message: `Проходной балл ${updated.code} обновлён: ${updated.cutoffScoreLastYear}`,
        tone: 'success',
      });
    } catch (error) {
      const normalized = normalizeError(error);
      setCutoffError(normalized.message);
    } finally {
      setSavingCutoff(false);
    }
  }, [admissionsResource, canManageCutoffs, cutoffInput, editingSpecialty, toast]);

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
            ? 'Документы абитуриента проверены приёмной комиссией ГУАП'
            : 'Требуется повторная загрузка подтверждающей справки',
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

  const handleExportReport = useCallback(() => {
    const specsCount = admissionsResource.data?.specialties.length ?? 0;
    toast.showToast({
      message: `Сводка приёмной кампании сформирована (${specsCount} направлений, ${totalBudgetSeats} мест)`,
      tone: 'info',
    });
  }, [admissionsResource.data?.specialties.length, toast, totalBudgetSeats]);

  if (!canReadAdmissions) {
    return (
      <Screen testID="org-admissions-screen">
        <OrgAccessDenied
          testID="org-admissions-access-denied"
          description="Управление проходными баллами и воронкой поступления доступно специалисту приёмной комиссии и администратору организации."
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
      <FlatList
        data={specialties}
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
                  Приёмная кампания ГУАП
                </Text>
                <Text
                  variant="caption"
                  color="textSecondary"
                  tabular
                  style={{ marginTop: theme.spacing[4] }}
                >
                  {`Бюджетных мест в наборе 2026: ${totalBudgetSeats}`}
                </Text>
              </View>
              <OrgSubRoleHeaderBadge />
            </View>

            <Button
              testID="org-admissions-export-btn"
              variant="secondary"
              label="Экспортировать сводку набора"
              leftIcon={<Download size={18} color={theme.colors.textPrimary} strokeWidth={1.75} />}
              onPress={handleExportReport}
            />

            <Card padding={16} testID="org-admissions-funnel-card">
              <OrgSectionHeader
                title="Воронка поступления"
                subtitle="Конверсия от знакомства с направлением до подтверждения"
              />
              <View style={{ marginTop: theme.spacing[12] }}>
                <BarChart
                  testID="org-admissions-funnel-chart"
                  data={funnelData}
                  orientation="horizontal"
                  accessibilityLabel="Воронка приёмной кампании ГУАП"
                />
              </View>
            </Card>

            <View style={{ gap: theme.spacing[8] }}>
              <OrgSectionHeader
                title="Заявки на верификацию статуса"
                subtitle={
                  canManageAdmissions
                    ? 'Подтвердите поступление для открытия стажировок'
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
                    {`${req.specialtyCode} ${req.specialtyTitle} • Сумма баллов: ${req.examScore}`}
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
                          <X size={16} color={theme.colors.textPrimary} strokeWidth={1.75} />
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
                          <Check size={16} color={theme.colors.textInverse} strokeWidth={1.75} />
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
              title="Проходные баллы и бюджетные места"
              subtitle="Контрольные цифры приёма по институтам ГУАП"
            />
          </View>
        }
        renderItem={({ item }) => (
          <Card testID={`org-specialty-cutoff-${item.id}`} padding={16}>
            <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
              <Badge label={item.code} tone="brand" />
              <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.flex}>
                {item.instituteName}
              </Text>
            </View>

            <Text variant="title" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
              {item.title}
            </Text>

            <View
              style={[styles.metricsRow, { marginTop: theme.spacing[12], gap: theme.spacing[20] }]}
            >
              <View>
                <Text variant="caption" color="textSecondary">
                  Проходной балл
                </Text>
                <Text
                  testID={`org-cutoff-value-${item.id}`}
                  variant="title"
                  color="brandBlue"
                  tabular
                >
                  {item.cutoffScoreLastYear}
                </Text>
              </View>
              <View>
                <Text variant="caption" color="textSecondary">
                  Бюджетных мест
                </Text>
                <Text variant="title" color="textPrimary" tabular>
                  {item.budgetPlaces}
                </Text>
              </View>
            </View>

            {canManageCutoffs ? (
              <View style={{ marginTop: theme.spacing[12] }}>
                <Button
                  testID={`org-cutoff-edit-${item.id}`}
                  size="sm"
                  variant="secondary"
                  label="Обновить проходной балл"
                  leftIcon={
                    <SlidersHorizontal
                      size={16}
                      color={theme.colors.textPrimary}
                      strokeWidth={1.75}
                    />
                  }
                  onPress={() => handleOpenCutoffSheet(item)}
                />
              </View>
            ) : null}
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState
            title="Направления подготовки не загружены"
            description="Повторите обновление справочника приёмной комиссии"
            actionLabel="Обновить"
            onAction={admissionsResource.reload}
          />
        }
      />

      <BottomSheet
        testID="org-cutoff-sheet"
        visible={Boolean(editingSpecialty)}
        onClose={() => setEditingSpecialty(null)}
        title="Обновить проходной балл"
        subtitle={
          editingSpecialty ? `${editingSpecialty.code} • ${editingSpecialty.title}` : undefined
        }
        footer={
          <Button
            testID="org-cutoff-save-btn"
            label="Сохранить проходной балл"
            fullWidth
            loading={savingCutoff}
            onPress={() => void handleSaveCutoff()}
          />
        }
      >
        <View style={{ gap: theme.spacing[12] }}>
          <Input
            testID="org-cutoff-input"
            label="Ориентир проходного балла (ЕГЭ + ИД)"
            keyboardType="numeric"
            value={cutoffInput}
            onChangeText={(val) => {
              setCutoffInput(val.replace(/[^0-9]/g, ''));
              if (cutoffError) {
                setCutoffError(null);
              }
            }}
            error={cutoffError ?? undefined}
            helper="Допустимый диапазон по регламенту: от 90 до 310 баллов"
          />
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
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
});
