import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Calculator } from 'lucide-react-native';
import type { EnrollmentRequest, Specialty, StudentProfile } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  BarChart,
  Button,
  Card,
  Divider,
  ErrorState,
  HubSwitcher,
  OfflineState,
  ProgressBar,
  Screen,
  SegmentedTabs,
  Select,
  Skeleton,
  StatTile,
  Text,
  type BarChartDatum,
  type SelectOption,
} from '@/components/ui';
import type { StudentCatalogScreenProps } from '@/navigation';
import { normalizeError, repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import { getSpecialtyEnrichment } from './careerData';
import { useCareerStore } from './careerStore';
import {
  CAREER_HUB_ITEMS,
  navigateCareerHub,
  useSafeNavigation,
  useSafeRouteParams,
} from './navigationHelpers';

export type AdmissionAnalyticsScreenProps = Partial<
  StudentCatalogScreenProps<'AdmissionAnalytics'>
> & {
  specialtyId?: string;
};

export function AdmissionAnalyticsScreen({
  navigation: propNavigation,
  route: propRoute,
  specialtyId: propSpecialtyId,
}: AdmissionAnalyticsScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const nav = useSafeNavigation(propNavigation);
  const routeParams = useSafeRouteParams<{ specialtyId?: string }>(propRoute);

  const initialSpecialtyId = propSpecialtyId ?? routeParams.specialtyId ?? 'spec_09_03_04';
  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);
  const savedCalculations = useCareerStore((state) => state.savedCalculations);

  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<string>(initialSpecialtyId);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [enrollment, setEnrollment] = useState<EnrollmentRequest | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [specsRes, studentProfile, enrollmentStatus] = await Promise.all([
        repositories.career.listSpecialties({ page: 1, pageSize: 50 }),
        repositories.student.getProfile(),
        repositories.career.getEnrollmentStatus(),
      ]);
      const loadedSpecs = specsRes.items.map((item) => item.specialty);
      setSpecialties(loadedSpecs);
      setProfile(studentProfile);
      setEnrollment(enrollmentStatus);

      if (loadedSpecs.length > 0 && !loadedSpecs.some((s) => s.id === selectedSpecialtyId)) {
        const fallbackSpec = loadedSpecs[0];
        if (fallbackSpec) {
          setSelectedSpecialtyId(fallbackSpec.id);
        }
      }
    } catch (err) {
      setErrorMessage(normalizeError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [selectedSpecialtyId]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const selectedSpecialty = useMemo(
    () => specialties.find((s) => s.id === selectedSpecialtyId) ?? specialties[0] ?? null,
    [selectedSpecialtyId, specialties],
  );

  const specialtyOptions = useMemo<SelectOption[]>(
    () =>
      specialties.map((s) => ({
        value: s.id,
        label: `${s.code} — ${s.title}`,
        description: `Проходной ${s.cutoffScoreLastYear} б. • ${s.budgetPlaces} мест`,
      })),
    [specialties],
  );

  if (isOfflineDemo && specialties.length === 0) {
    return (
      <Screen testID="admission-analytics-screen">
        <AppHeader
          title="Аналитика поступления"
          onBack={nav.canGoBack() ? nav.goBack : undefined}
        />
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState testID="admission-analytics-offline" onRetry={loadAnalytics} />
        </View>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen testID="admission-analytics-screen">
        <AppHeader
          title="Аналитика поступления"
          subtitle="Динамика баллов и конкурс ГУАП"
          onBack={nav.canGoBack() ? nav.goBack : undefined}
        />
        <View
          testID="admission-analytics-loading"
          style={{ padding: theme.spacing[20], gap: theme.spacing[16] }}
        >
          <Skeleton height={52} radius="md" />
          <Skeleton height={140} radius="lg" />
          <Skeleton height={220} radius="lg" />
        </View>
      </Screen>
    );
  }

  if (errorMessage || !selectedSpecialty) {
    return (
      <Screen testID="admission-analytics-screen">
        <AppHeader
          title="Аналитика поступления"
          onBack={nav.canGoBack() ? nav.goBack : undefined}
        />
        <View style={{ padding: theme.spacing[20] }}>
          <ErrorState
            testID="admission-analytics-error"
            description={errorMessage ?? 'Данные аналитики приёма недоступны'}
            onRetry={loadAnalytics}
          />
        </View>
      </Screen>
    );
  }

  const enrichment = getSpecialtyEnrichment(selectedSpecialty);
  const savedForTarget = savedCalculations.find((c) => c.specialtyId === selectedSpecialty.id);
  const currentStudentScore = savedForTarget?.studentScore ?? profile?.gpaOrExamScore ?? 250;
  const targetCutoff = selectedSpecialty.cutoffScoreLastYear;
  const scoreGap = currentStudentScore - targetCutoff;
  const gapProgress = Math.round(
    Math.min(100, (currentStudentScore / Math.max(1, targetCutoff)) * 100),
  );

  const firstYearScore = enrichment.cutoffHistory[0]?.score ?? targetCutoff;
  const multiYearDelta = targetCutoff - firstYearScore;

  const chartData: BarChartDatum[] = enrichment.cutoffHistory.map((point, idx, arr) => ({
    label: point.year,
    value: point.score,
    target: currentStudentScore,
    tone: idx === arr.length - 1 ? 'primary' : 'secondary',
  }));

  return (
    <Screen scroll padded testID="admission-analytics-screen">
      <AppHeader
        title="Аналитика поступления"
        subtitle="Динамика баллов и конкурс ГУАП"
        onBack={nav.canGoBack() ? nav.goBack : undefined}
        style={{ marginHorizontal: -theme.spacing[20] }}
      />

      <View
        style={{
          marginHorizontal: -theme.spacing[20],
          paddingVertical: theme.spacing[8],
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.colors.border,
        }}
      >
        <HubSwitcher
          items={CAREER_HUB_ITEMS}
          activeKey="Analytics"
          onSelect={(key) => navigateCareerHub(nav, key, 'Analytics')}
          contentContainerStyle={{ paddingHorizontal: theme.spacing[20] }}
          testID="admission-analytics-hub-switcher"
        />
      </View>

      <View style={{ paddingTop: theme.spacing[20], gap: theme.spacing[24] }}>
        <SegmentedTabs
          testID="analytics-mode-tabs"
          options={[
            { value: 'admission', label: 'Приём и баллы' },
            { value: 'career', label: 'Рынок труда СПб' },
          ]}
          value="admission"
          onChange={(next) => {
            if (next === 'career') {
              nav.navigate('CareerAnalytics');
            }
          }}
        />
        <Select
          testID="analytics-specialty-select"
          label="Целевое направление подготовки"
          title="Выберите направление ГУАП"
          options={specialtyOptions}
          value={selectedSpecialty.id}
          onChange={setSelectedSpecialtyId}
        />

        <Card variant="goal" padding={20} testID="admission-gap-card">
          <View style={[styles.topRow, { gap: theme.spacing[12] }]}>
            <View style={styles.flexText}>
              <Text variant="caption" color="textSecondary">
                Разрыв до целевого направления {selectedSpecialty.code}
              </Text>
              <Text variant="title" color="textPrimary" style={{ marginTop: theme.spacing[4] }}>
                {selectedSpecialty.title}
              </Text>
            </View>
            <Badge
              label={
                scoreGap >= 0 ? `Запас +${scoreGap} б.` : `Не хватает ${Math.abs(scoreGap)} б.`
              }
              tone={scoreGap >= 10 ? 'success' : scoreGap >= 0 ? 'brand' : 'warning'}
              showDot
              testID="admission-gap-badge"
            />
          </View>

          <View
            style={[
              styles.scoreSummaryRow,
              { marginTop: theme.spacing[16], gap: theme.spacing[16] },
            ]}
          >
            <View>
              <Text variant="caption" color="textSecondary">
                Ваш ориентир
              </Text>
              <Text variant="metric" color="textPrimary" tabular>
                {currentStudentScore}
              </Text>
            </View>
            <Divider orientation="vertical" />
            <View>
              <Text variant="caption" color="textSecondary">
                Проходной на бюджет
              </Text>
              <Text variant="metric" color="brandBlue" tabular>
                {targetCutoff}
              </Text>
            </View>
          </View>

          <ProgressBar
            value={gapProgress}
            tone={scoreGap >= 0 ? 'success' : 'warning'}
            label="Покрытие проходного ориентира"
            showValue
            style={{ marginTop: theme.spacing[16] }}
          />

          {enrollment ? (
            <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[12] }}>
              Статус заявки в ГУАП:{' '}
              {enrollment.status === 'CONFIRMED'
                ? `Подтверждена (${enrollment.specialtyCode}, ${enrollment.examScore} б.)`
                : 'На проверке приёмной комиссии'}
            </Text>
          ) : null}

          <View style={{ marginTop: theme.spacing[16], alignItems: 'flex-start' }}>
            <Button
              size="sm"
              variant="primary"
              label="Уточнить расчёт в калькуляторе"
              leftIcon={<Calculator size={16} color={theme.colors.textInverse} strokeWidth={1.5} />}
              onPress={() =>
                nav.navigate('AdmissionCalculator', { specialtyId: selectedSpecialty.id })
              }
              testID="analytics-open-calculator-btn"
            />
          </View>
        </Card>

        <View style={{ gap: theme.spacing[12] }}>
          <Text variant="title" color="textPrimary">
            Конкурс на бюджетное место
          </Text>

          <View style={[styles.tilesRow, { gap: theme.spacing[12] }]}>
            <StatTile
              label="Конкурс на место"
              value={`${enrichment.competitionPerSeat}`}
              delta="чел. / бюдж. место"
              deltaTone="warning"
              style={styles.tileHalf}
              testID="analytics-competition-tile"
            />
            <StatTile
              label="Бюджетных мест"
              value={selectedSpecialty.budgetPlaces}
              delta={`Контракт: ${enrichment.contractPlaces} мест`}
              deltaTone="success"
              style={styles.tileHalf}
              testID="analytics-seats-tile"
            />
          </View>
        </View>

        <Card variant="surface" padding={16}>
          <View style={styles.flexText}>
            <Text variant="title" color="textPrimary">
              Динамика проходного балла (2023–2026)
            </Text>
            <Text
              variant="caption"
              color="textSecondary"
              tabular
              style={{ marginTop: theme.spacing[4] }}
            >
              Изменение за 4 года: {multiYearDelta >= 0 ? `+${multiYearDelta}` : multiYearDelta} б.
              · Горизонтальная метка — ваш балл ({currentStudentScore})
            </Text>
          </View>

          <View style={{ marginTop: theme.spacing[16] }}>
            <BarChart
              testID="admission-dynamics-chart"
              orientation="vertical"
              maxValue={310}
              height={196}
              data={chartData}
              accessibilityLabel={`Динамика проходных баллов ${selectedSpecialty.code} за 2023–2026 годы`}
            />
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  flexText: {
    flex: 1,
  },
  scoreSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tilesRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tileHalf: {
    flex: 1,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
});
