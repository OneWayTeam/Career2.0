import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Calculator } from 'lucide-react-native';
import type { EnrollmentRequest, Specialty, StudentProfile } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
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
import {
  formatSignedGpaDelta,
  getSpecialtyEnrichment,
  normalizeScoreToGpa,
  resolveCollegeBudgetGpa,
  resolveGpaCutoffHistory,
} from './careerData';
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

  const initialSpecialtyId = propSpecialtyId ?? routeParams.specialtyId ?? 'spec_09_02_07';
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
        description: `Проходной аттестата ${resolveCollegeBudgetGpa(s).toFixed(2)} • ${s.budgetPlaces} мест`,
      })),
    [specialties],
  );

  const hubHeader = (
    <>
      <AppHeader title="Карьера" subtitle="Динамика аттестата и конкурс Колледжа ГУАП" showLogo />
      <HubSwitcher
        items={CAREER_HUB_ITEMS}
        activeKey="Analytics"
        onSelect={(key) => navigateCareerHub(nav, key, 'Analytics')}
        testID="admission-analytics-hub-switcher"
      />
    </>
  );

  if (isOfflineDemo && specialties.length === 0) {
    return (
      <Screen testID="admission-analytics-screen">
        {hubHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState testID="admission-analytics-offline" onRetry={loadAnalytics} />
        </View>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen testID="admission-analytics-screen">
        {hubHeader}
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
        {hubHeader}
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
  const currentStudentGpa = normalizeScoreToGpa(
    savedForTarget?.studentScore ?? profile?.gpaOrExamScore ?? 4.65,
  );
  const targetCutoffGpa = resolveCollegeBudgetGpa(selectedSpecialty);
  const scoreGap = Math.round((currentStudentGpa - targetCutoffGpa) * 100) / 100;
  const gapProgress = Math.round(
    Math.min(100, (currentStudentGpa / Math.max(0.1, targetCutoffGpa)) * 100),
  );

  const gpaHistory = resolveGpaCutoffHistory(selectedSpecialty);
  const firstYearScore = gpaHistory[0]?.score ?? targetCutoffGpa;
  const multiYearDelta = Math.round((targetCutoffGpa - firstYearScore) * 100) / 100;

  const chartData: BarChartDatum[] = gpaHistory.map((point, idx, arr) => ({
    label: point.year,
    value: point.score,
    target: currentStudentGpa,
    tone: idx === arr.length - 1 ? 'primary' : 'secondary',
  }));

  return (
    <Screen testID="admission-analytics-screen">
      {hubHeader}

      <AnimatedScreen>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing[20],
            paddingTop: theme.spacing[20],
            gap: theme.spacing[24],
            paddingBottom: 112,
          }}
        >
          <AnimatedStaggerItem index={0} style={{ gap: theme.spacing[16] }}>
            <SegmentedTabs
              testID="analytics-mode-tabs"
              options={[
                { value: 'admission', label: 'Приём и аттестат' },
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
              label="Целевая специальность ГУАП"
              title="Выберите специальность ГУАП"
              options={specialtyOptions}
              value={selectedSpecialty.id}
              onChange={setSelectedSpecialtyId}
            />
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={1}>
            <Card variant="goal" padding={20} testID="admission-gap-card">
              <View style={[styles.topRow, { gap: theme.spacing[12] }]}>
                <View style={styles.flexText}>
                  <Text variant="caption" color="textSecondary">
                    Сравнение аттестата со специальностью {selectedSpecialty.code}
                  </Text>
                  <Text variant="title" color="textPrimary" style={{ marginTop: theme.spacing[4] }}>
                    {selectedSpecialty.title}
                  </Text>
                </View>
                <Badge
                  label={
                    scoreGap >= 0
                      ? `Запас ${formatSignedGpaDelta(scoreGap)}`
                      : `Дефицит ${formatSignedGpaDelta(scoreGap)}`
                  }
                  tone={scoreGap >= 0.05 ? 'success' : scoreGap >= -0.15 ? 'brand' : 'warning'}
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
                    Ваш аттестат
                  </Text>
                  <Text variant="metric" color="textPrimary" tabular>
                    {currentStudentGpa.toFixed(2)}
                  </Text>
                </View>
                <Divider orientation="vertical" />
                <View>
                  <Text variant="caption" color="textSecondary">
                    Проходной на бюджет
                  </Text>
                  <Text variant="metric" color="brandBlue" tabular>
                    {targetCutoffGpa.toFixed(2)}
                  </Text>
                </View>
              </View>

              <ProgressBar
                value={gapProgress}
                tone={scoreGap >= 0 ? 'success' : 'warning'}
                label="Покрытие проходного балла аттестата"
                showValue
                style={{ marginTop: theme.spacing[16] }}
              />

              {enrollment ? (
                <Text
                  variant="caption"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[12] }}
                >
                  Статус заявки в ГУАП:{' '}
                  {enrollment.status === 'CONFIRMED'
                    ? `Подтверждена (${enrollment.specialtyCode}, аттестат ${normalizeScoreToGpa(enrollment.examScore).toFixed(2)})`
                    : 'На проверке приёмной комиссии'}
                </Text>
              ) : null}

              <View style={{ marginTop: theme.spacing[16], alignItems: 'flex-start' }}>
                <Button
                  size="sm"
                  variant="primary"
                  label="Уточнить расчёт в калькуляторе"
                  leftIcon={
                    <Calculator size={16} color={theme.colors.textInverse} strokeWidth={1.5} />
                  }
                  onPress={() =>
                    nav.navigate('AdmissionCalculator', { specialtyId: selectedSpecialty.id })
                  }
                  testID="analytics-open-calculator-btn"
                />
              </View>
            </Card>
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={2} style={{ gap: theme.spacing[12] }}>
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
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={3}>
            <Card variant="surface" padding={16}>
              <View style={styles.flexText}>
                <Text variant="title" color="textPrimary">
                  Динамика проходного балла аттестата (2023–2026)
                </Text>
                <Text
                  variant="caption"
                  color="textSecondary"
                  tabular
                  style={{ marginTop: theme.spacing[4] }}
                >
                  Изменение за 4 года: {formatSignedGpaDelta(multiYearDelta)} · Ориентир вашего
                  аттестата: {currentStudentGpa.toFixed(2)}
                </Text>
              </View>

              <View style={{ marginTop: theme.spacing[16] }}>
                <BarChart
                  testID="admission-dynamics-chart"
                  orientation="vertical"
                  maxValue={5}
                  height={196}
                  data={chartData}
                  accessibilityLabel={`Динамика проходных баллов аттестата ${selectedSpecialty.code} за 2023–2026 годы`}
                />
              </View>
            </Card>
          </AnimatedStaggerItem>
        </ScrollView>
      </AnimatedScreen>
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
