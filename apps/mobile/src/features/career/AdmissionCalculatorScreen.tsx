import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BookmarkCheck, CheckCircle2, Minus, Plus, TrendingUp } from 'lucide-react-native';
import { calculateCollegeAdmissionChance, calculateCollegeGpa } from '@career-nav/domain';
import type { AdmissionChanceBand, Specialty } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  HubSwitcher,
  Input,
  ListItem,
  OfflineState,
  ProgressBar,
  Screen,
  SegmentedTabs,
  Select,
  Skeleton,
  Switch,
  Text,
  type BadgeTone,
  type SegmentedTabOption,
  type SelectOption,
} from '@/components/ui';
import type { StudentCatalogScreenProps } from '@/navigation';
import { normalizeError, repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import {
  formatRubles,
  formatSignedGpaDelta,
  getSpecialtyAvailabilityBadge,
  getSpecialtyEnrichment,
  resolveCollegeBudgetGpa,
  resolveCollegePaidGpa,
  resolveSpecialtyPaidSeats,
} from './careerData';
import { useCareerStore } from './careerStore';
import {
  CAREER_HUB_ITEMS,
  navigateCareerHub,
  useSafeNavigation,
  useSafeRouteParams,
  useSafeToast,
} from './navigationHelpers';

export type AdmissionCalculatorScreenProps = Partial<
  StudentCatalogScreenProps<'AdmissionCalculator'>
> & {
  specialtyId?: string;
};

type BaseGradeKey = '9' | '11';

const BASE_GRADE_OPTIONS: readonly SegmentedTabOption<BaseGradeKey>[] = [
  { value: '9', label: 'После 9 класса' },
  { value: '11', label: 'После 11 класса' },
];

const GPA_PRESETS: readonly string[] = ['4.20', '4.50', '4.65', '4.85', '5.00'];

function parseCertificateGpa(raw: string): { numeric: number; error?: string } {
  const normalized = raw.trim().replace(',', '.');
  if (normalized === '') {
    return { numeric: 3.0, error: 'Введите средний балл аттестата от 3.00 до 5.00' };
  }
  if (!/^\d+(\.\d{0,2})?$/.test(normalized)) {
    return { numeric: 3.0, error: 'Формат балла: от 3.00 до 5.00 (до сотых)' };
  }
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 3.0 || parsed > 5.0) {
    return {
      numeric: Math.min(5.0, Math.max(3.0, Number.isFinite(parsed) ? parsed : 3.0)),
      error: 'Средний балл аттестата должен быть в диапазоне 3.00–5.00',
    };
  }
  return { numeric: Math.round(parsed * 100) / 100 };
}

function resolveContractChance(paidGap: number): {
  band: AdmissionChanceBand;
  probabilityPercent: number;
} {
  if (paidGap >= 0.1) {
    return { band: 'HIGH', probabilityPercent: 92 };
  }
  if (paidGap >= 0) {
    return { band: 'HIGH', probabilityPercent: 82 };
  }
  if (paidGap >= -0.15) {
    return { band: 'BORDERLINE', probabilityPercent: 56 };
  }
  return { band: 'BELOW', probabilityPercent: 24 };
}

function getBandPresentation(band: AdmissionChanceBand): {
  label: 'Высокий' | 'Средний' | 'Риск';
  tone: BadgeTone;
  progressTone: 'success' | 'warning' | 'error';
} {
  switch (band) {
    case 'HIGH':
      return { label: 'Высокий', tone: 'success', progressTone: 'success' };
    case 'BORDERLINE':
      return { label: 'Средний', tone: 'warning', progressTone: 'warning' };
    case 'BELOW':
      return { label: 'Риск', tone: 'error', progressTone: 'error' };
  }
}

interface GradeStepperRowProps {
  gradeLabel: string;
  subtitle: string;
  count: number;
  onChange: (next: number) => void;
  testIDPrefix: string;
}

function GradeStepperRow({
  gradeLabel,
  subtitle,
  count,
  onChange,
  testIDPrefix,
}: GradeStepperRowProps): React.ReactElement {
  const { theme } = useTheme();

  return (
    <View style={[styles.stepperRow, { gap: theme.spacing[12] }]}>
      <View style={styles.flexText}>
        <Text variant="label" color="textPrimary">
          {gradeLabel}
        </Text>
        <Text variant="caption" color="textSecondary">
          {subtitle}
        </Text>
      </View>

      <View style={[styles.stepperControls, { gap: theme.spacing[8] }]}>
        <Pressable
          testID={`${testIDPrefix}-dec`}
          accessibilityRole="button"
          accessibilityLabel={`Уменьшить количество оценок ${gradeLabel}`}
          disabled={count <= 0}
          onPress={() => onChange(Math.max(0, count - 1))}
          style={({ pressed }) => [
            styles.stepperBtn,
            {
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              opacity: count <= 0 ? 0.4 : pressed ? 0.75 : 1,
            },
          ]}
        >
          <Minus size={16} color={theme.colors.textPrimary} strokeWidth={1.7} />
        </Pressable>

        <View
          style={[
            styles.stepperCountBox,
            {
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
            },
          ]}
        >
          <Text
            testID={`${testIDPrefix}-value`}
            variant="action"
            color="textPrimary"
            tabular
            align="center"
          >
            {count}
          </Text>
        </View>

        <Pressable
          testID={`${testIDPrefix}-inc`}
          accessibilityRole="button"
          accessibilityLabel={`Увеличить количество оценок ${gradeLabel}`}
          onPress={() => onChange(Math.min(30, count + 1))}
          style={({ pressed }) => [
            styles.stepperBtn,
            {
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Plus size={16} color={theme.colors.textPrimary} strokeWidth={1.7} />
        </Pressable>
      </View>
    </View>
  );
}

export function AdmissionCalculatorScreen({
  navigation: propNavigation,
  route: propRoute,
  specialtyId: propSpecialtyId,
}: AdmissionCalculatorScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const nav = useSafeNavigation(propNavigation);
  const routeParams = useSafeRouteParams<{ specialtyId?: string }>(propRoute);
  const { showToast } = useSafeToast();

  const initialSpecialtyId = propSpecialtyId ?? routeParams.specialtyId ?? 'spec_09_02_07';

  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);
  const saveCalculationToStore = useCareerStore((state) => state.saveCalculation);
  const savedCalculations = useCareerStore((state) => state.savedCalculations);

  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<string>(initialSpecialtyId);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [baseGradeKey, setBaseGradeKey] = useState<BaseGradeKey>('9');
  const [gpaInput, setGpaInput] = useState<string>('4.65');
  const [fivesCount, setFivesCount] = useState<number>(11);
  const [foursCount, setFoursCount] = useState<number>(6);
  const [threesCount, setThreesCount] = useState<number>(0);
  const [hasHonorsCertificate, setHasHonorsCertificate] = useState<boolean>(false);

  const loadSpecialties = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await repositories.career.listSpecialties({ page: 1, pageSize: 50 });
      const loaded = response.items.map((item) => item.specialty);
      setSpecialties(loaded);
      if (loaded.length > 0 && !loaded.some((s) => s.id === selectedSpecialtyId)) {
        const preferredSpo = loaded.find((s) => s.level === 'SPO') ?? loaded[0];
        if (preferredSpo) {
          setSelectedSpecialtyId(preferredSpo.id);
        }
      }
    } catch (err) {
      setErrorMessage(normalizeError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [selectedSpecialtyId]);

  useEffect(() => {
    void loadSpecialties();
  }, [loadSpecialties]);

  const collegeSpecialties = useMemo(() => {
    const spoOnly = specialties.filter((s) => s.level === 'SPO');
    return spoOnly.length > 0 ? spoOnly : specialties;
  }, [specialties]);

  const selectableSpecialties = useMemo(() => {
    if (collegeSpecialties.some((s) => s.id === selectedSpecialtyId)) {
      return collegeSpecialties;
    }
    const extra = specialties.find((s) => s.id === selectedSpecialtyId);
    return extra ? [extra, ...collegeSpecialties] : collegeSpecialties;
  }, [collegeSpecialties, selectedSpecialtyId, specialties]);

  const selectedSpecialty = useMemo(
    () =>
      specialties.find((s) => s.id === selectedSpecialtyId) ??
      collegeSpecialties[0] ??
      specialties[0] ??
      null,
    [collegeSpecialties, selectedSpecialtyId, specialties],
  );

  const specialtyOptions = useMemo<SelectOption[]>(
    () =>
      selectableSpecialties.map((s) => {
        const sPaidSeats = resolveSpecialtyPaidSeats(s);
        const budgetPart =
          s.budgetPlaces > 0
            ? `Бюджет ${resolveCollegeBudgetGpa(s).toFixed(2)} (${s.budgetPlaces} м.)`
            : 'Бюджет: нет мест';
        const paidPart =
          sPaidSeats > 0
            ? `Контракт ${resolveCollegePaidGpa(s).toFixed(2)} (${sPaidSeats} м.)`
            : 'Контракт: нет мест';
        return {
          value: s.id,
          label: `${s.code} — ${s.title}`,
          description: `${budgetPart} • ${paidPart}`,
        };
      }),
    [selectableSpecialties],
  );

  const applyGradesCalculation = useCallback((next5: number, next4: number, next3: number) => {
    setFivesCount(next5);
    setFoursCount(next4);
    setThreesCount(next3);
    const computed = calculateCollegeGpa(next5, next4, next3);
    setGpaInput(computed.toFixed(2));
  }, []);

  const gpaParsed = useMemo(() => parseCertificateGpa(gpaInput), [gpaInput]);
  const baseGrade: 9 | 11 = baseGradeKey === '11' ? 11 : 9;
  const totalSubjectsCount = fivesCount + foursCount + threesCount;
  const quickGradesGpa = useMemo(
    () => calculateCollegeGpa(fivesCount, foursCount, threesCount),
    [fivesCount, foursCount, threesCount],
  );

  const liveCalculation = useMemo(() => {
    if (!selectedSpecialty) {
      return null;
    }
    return calculateCollegeAdmissionChance({
      certificateGpa: gpaParsed.numeric,
      baseGrade,
      cutoffBudgetGpa: resolveCollegeBudgetGpa(selectedSpecialty),
      cutoffPaidGpa: resolveCollegePaidGpa(selectedSpecialty),
      hasHonorsCertificate,
    });
  }, [baseGrade, gpaParsed.numeric, hasHonorsCertificate, selectedSpecialty]);

  const allCollegeComparisons = useMemo(
    () =>
      collegeSpecialties.map((spec) => {
        const calc = calculateCollegeAdmissionChance({
          certificateGpa: gpaParsed.numeric,
          baseGrade,
          cutoffBudgetGpa: resolveCollegeBudgetGpa(spec),
          cutoffPaidGpa: resolveCollegePaidGpa(spec),
          hasHonorsCertificate,
        });
        return { specialty: spec, calc };
      }),
    [baseGrade, collegeSpecialties, gpaParsed.numeric, hasHonorsCertificate],
  );

  const handleSaveCalculation = useCallback(async () => {
    if (!selectedSpecialty || !liveCalculation) {
      return;
    }
    if (gpaParsed.error) {
      showToast({
        message: 'Проверьте корректность среднего балла аттестата (3.00–5.00)',
        tone: 'error',
      });
      return;
    }

    setIsSaving(true);
    try {
      await repositories.career
        .calculateAdmission({
          specialtyId: selectedSpecialty.id,
          egeScores: [{ subject: 'Средний балл аттестата', score: Math.round(gpaParsed.numeric) }],
          extraPoints: hasHonorsCertificate ? 5 : 0,
        })
        .catch(() => undefined);

      saveCalculationToStore({
        specialtyId: selectedSpecialty.id,
        specialtyCode: selectedSpecialty.code,
        specialtyTitle: selectedSpecialty.title,
        studentScore: liveCalculation.certificateGpa,
        cutoffScore: liveCalculation.cutoffBudgetGpa,
        contractCutoffScore: liveCalculation.cutoffPaidGpa,
        delta: liveCalculation.budgetGap,
        band: liveCalculation.band,
        savedAt: new Date().toISOString(),
      });

      showToast({
        message: `Расчёт сохранён (аттестат ${liveCalculation.certificateGpa.toFixed(2)} на ${selectedSpecialty.code})`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        message: normalizeError(err).message,
        tone: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    gpaParsed.error,
    gpaParsed.numeric,
    hasHonorsCertificate,
    liveCalculation,
    saveCalculationToStore,
    selectedSpecialty,
    showToast,
  ]);

  const hubHeader = (
    <>
      <AppHeader
        title="Карьера"
        subtitle="Калькулятор аттестата · бюджет и контракт СПО"
        showLogo
      />
      <HubSwitcher
        items={CAREER_HUB_ITEMS}
        activeKey="AdmissionCalculator"
        onSelect={(key) => navigateCareerHub(nav, key, 'AdmissionCalculator')}
        testID="calculator-hub-switcher"
      />
    </>
  );

  if (isOfflineDemo && specialties.length === 0) {
    return (
      <Screen testID="admission-calculator-screen">
        {hubHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState testID="admission-calculator-offline" onRetry={loadSpecialties} />
        </View>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen testID="admission-calculator-screen">
        {hubHeader}
        <View
          testID="admission-calculator-loading"
          style={{ padding: theme.spacing[20], gap: theme.spacing[16] }}
        >
          <Skeleton height={56} radius="md" />
          <Skeleton height={220} radius="lg" />
          <Skeleton height={180} radius="lg" />
        </View>
      </Screen>
    );
  }

  if (errorMessage || !selectedSpecialty || !liveCalculation) {
    return (
      <Screen testID="admission-calculator-screen">
        {hubHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <ErrorState
            testID="admission-calculator-error"
            description={errorMessage ?? 'Не удалось загрузить специальности Колледжа ГУАП'}
            onRetry={loadSpecialties}
          />
        </View>
      </Screen>
    );
  }

  const enrichment = getSpecialtyEnrichment(selectedSpecialty);
  const selectedPaidSeats = resolveSpecialtyPaidSeats(selectedSpecialty);
  const hasBudgetSeats = selectedSpecialty.budgetPlaces > 0;
  const hasPaidSeats = selectedPaidSeats > 0;
  const availabilityBadge = getSpecialtyAvailabilityBadge(
    selectedSpecialty.budgetPlaces,
    selectedPaidSeats,
  );
  const contractChance = resolveContractChance(liveCalculation.paidGap);
  const activeBand = hasBudgetSeats ? liveCalculation.band : contractChance.band;
  const activeProbability = hasBudgetSeats
    ? liveCalculation.budgetProbabilityPercent
    : hasPaidSeats
      ? contractChance.probabilityPercent
      : 0;
  const bandUi = getBandPresentation(activeBand);
  const passesContract = liveCalculation.paidGap >= 0;
  const explanationText = hasBudgetSeats
    ? liveCalculation.explanation
    : hasPaidSeats
      ? `Бюджетных мест нет — поступление только по контракту. ${
          passesContract
            ? `Ваш средний балл аттестата выше проходного на контракт на ${formatSignedGpaDelta(liveCalculation.paidGap)}.`
            : `До проходного балла на контракт не хватает ${Math.abs(liveCalculation.paidGap).toFixed(2)}.`
        }`
      : 'Набор на выбранную специальность временно закрыт.';

  return (
    <Screen keyboardAvoiding testID="admission-calculator-screen">
      {hubHeader}

      <AnimatedScreen>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing[20],
            paddingTop: theme.spacing[20],
            gap: theme.spacing[20],
            paddingBottom: 112,
          }}
        >
          <AnimatedStaggerItem index={0}>
            <Select
              testID="calculator-specialty-select"
              label="Целевая специальность Колледжа ГУАП"
              title="Выберите специальность СПО"
              options={specialtyOptions}
              value={selectedSpecialty.id}
              onChange={setSelectedSpecialtyId}
            />
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={1}>
            <Card variant="surface" padding={16}>
              <Text variant="title" color="textPrimary">
                База поступления и средний балл аттестата
              </Text>
              <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
                Приём в Колледж ГУАП проводится по конкурсу средних баллов аттестата (от 3.00 до
                5.00)
              </Text>

              <View style={{ marginTop: theme.spacing[16], gap: theme.spacing[16] }}>
                <SegmentedTabs
                  testID="gpa-base-grade-tabs"
                  options={BASE_GRADE_OPTIONS}
                  value={baseGradeKey}
                  onChange={setBaseGradeKey}
                />

                <Input
                  testID="gpa-input"
                  label="Средний балл аттестата (3.00–5.00)"
                  placeholder="4.65"
                  keyboardType="decimal-pad"
                  maxLength={4}
                  value={gpaInput}
                  onChangeText={setGpaInput}
                  error={gpaParsed.error}
                />

                <View style={[styles.presetsRow, { gap: theme.spacing[8] }]}>
                  {GPA_PRESETS.map((preset) => {
                    const isSelected = gpaParsed.numeric.toFixed(2) === preset;
                    return (
                      <Pressable
                        key={preset}
                        testID={`gpa-preset-${preset}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Балл аттестата ${preset}`}
                        onPress={() => setGpaInput(preset)}
                        style={[
                          styles.presetChip,
                          {
                            borderColor: isSelected ? theme.colors.primary : theme.colors.border,
                            backgroundColor: theme.colors.surface,
                          },
                        ]}
                      >
                        <Text
                          variant="caption"
                          color={isSelected ? 'primary' : 'textSecondary'}
                          tabular
                        >
                          {preset}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Divider spacing={4} />

                <Switch
                  testID="honors-certificate-switch"
                  value={hasHonorsCertificate}
                  onValueChange={setHasHonorsCertificate}
                  label="Аттестат с отличием"
                  description="Приоритетное зачисление при равном среднем балле аттестата"
                />
              </View>
            </Card>
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={2}>
            <Card variant="surface" padding={16} testID="gpa-grades-calculator">
              <View style={[styles.sectionRow, { gap: theme.spacing[8] }]}>
                <Text variant="title" color="textPrimary" style={styles.flexText}>
                  Быстрый расчёт по оценкам аттестата
                </Text>
                <Badge
                  label={`${quickGradesGpa.toFixed(2)} (${totalSubjectsCount} предм.)`}
                  tone="brand"
                  testID="gpa-grades-summary-badge"
                />
              </View>
              <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
                Укажите количество итоговых оценок «5», «4» и «3» — средний балл пересчитается точно
                до сотых
              </Text>

              <View style={{ marginTop: theme.spacing[16], gap: theme.spacing[12] }}>
                <GradeStepperRow
                  gradeLabel="Оценок «5» (отлично)"
                  subtitle="Повышают конкурсный балл"
                  count={fivesCount}
                  onChange={(next) => applyGradesCalculation(next, foursCount, threesCount)}
                  testIDPrefix="grade-5"
                />
                <Divider spacing={4} />
                <GradeStepperRow
                  gradeLabel="Оценок «4» (хорошо)"
                  subtitle="Базовые четвёрки в аттестате"
                  count={foursCount}
                  onChange={(next) => applyGradesCalculation(fivesCount, next, threesCount)}
                  testIDPrefix="grade-4"
                />
                <Divider spacing={4} />
                <GradeStepperRow
                  gradeLabel="Оценок «3» (удовл.)"
                  subtitle="Снижают средний балл аттестата"
                  count={threesCount}
                  onChange={(next) => applyGradesCalculation(fivesCount, foursCount, next)}
                  testIDPrefix="grade-3"
                />
              </View>
            </Card>
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={3}>
            <Card variant="goal" padding={20} testID="calculator-result-card">
              <View style={[styles.resultHeaderRow, { gap: theme.spacing[12] }]}>
                <View style={styles.flexText}>
                  <Text variant="caption" color="textSecondary">
                    Ваш средний балл аттестата
                  </Text>
                  <Text
                    variant="metric"
                    color="textPrimary"
                    tabular
                    style={{ marginTop: theme.spacing[4] }}
                    testID="calculator-total-score"
                  >
                    {liveCalculation.certificateGpa.toFixed(2)}
                  </Text>
                </View>

                <View style={styles.chanceCol}>
                  <Text
                    variant="caption"
                    color="textSecondary"
                    style={{ marginBottom: theme.spacing[4] }}
                  >
                    {hasBudgetSeats ? 'Шанс на бюджет' : 'Шанс на контракт'}
                  </Text>
                  <Badge
                    label={bandUi.label}
                    tone={bandUi.tone}
                    showDot
                    testID="calculator-band-badge"
                  />
                </View>
              </View>

              {availabilityBadge ? (
                <View style={{ marginTop: theme.spacing[8], alignItems: 'flex-start' }}>
                  <Badge
                    label={availabilityBadge.label}
                    tone={availabilityBadge.tone}
                    testID="calculator-availability-badge"
                  />
                </View>
              ) : null}

              <ProgressBar
                value={activeProbability}
                tone={bandUi.progressTone}
                label={
                  hasBudgetSeats
                    ? `Вероятность прохождения на бюджет ${selectedSpecialty.code}`
                    : `Вероятность поступления на контракт ${selectedSpecialty.code}`
                }
                showValue
                style={{ marginTop: theme.spacing[16] }}
              />

              <Text
                variant="bodySmall"
                color="textSecondary"
                style={{ marginTop: theme.spacing[12] }}
                testID="calculator-explanation"
              >
                {explanationText}
              </Text>

              <Divider spacing={16} />

              <View style={{ gap: theme.spacing[12] }} testID="calculator-budget-breakdown">
                <Text variant="label" color="textPrimary">
                  Проходные баллы аттестата: бюджет и контракт
                </Text>

                <View style={[styles.breakdownRow, { gap: theme.spacing[12] }]}>
                  <Card variant="surface" padding={12} style={styles.breakdownCard}>
                    <Text variant="caption" color="textSecondary">
                      {hasBudgetSeats
                        ? `Бюджет (${selectedSpecialty.budgetPlaces} мест)`
                        : 'Бюджет: нет мест'}
                    </Text>
                    <Text
                      variant="title"
                      color={hasBudgetSeats ? 'textPrimary' : 'textSecondary'}
                      tabular
                      style={{ marginTop: theme.spacing[4] }}
                    >
                      {hasBudgetSeats ? liveCalculation.cutoffBudgetGpa.toFixed(2) : 'Нет мест'}
                    </Text>
                    <Text
                      variant="caption"
                      color={
                        !hasBudgetSeats
                          ? 'textSecondary'
                          : liveCalculation.budgetGap >= 0.05
                            ? 'success'
                            : liveCalculation.budgetGap >= -0.15
                              ? 'warning'
                              : 'error'
                      }
                      tabular
                      style={{ marginTop: theme.spacing[4] }}
                      testID="calculator-budget-delta"
                    >
                      {!hasBudgetSeats
                        ? 'Только контракт'
                        : liveCalculation.budgetGap >= 0
                          ? `Запас ${formatSignedGpaDelta(liveCalculation.budgetGap)}`
                          : `Дефицит ${formatSignedGpaDelta(liveCalculation.budgetGap)}`}
                    </Text>
                  </Card>

                  <Card variant="surface" padding={12} style={styles.breakdownCard}>
                    <Text variant="caption" color="textSecondary">
                      {hasPaidSeats ? `Контракт (${selectedPaidSeats} мест)` : 'Контракт: нет мест'}
                    </Text>
                    <Text
                      variant="title"
                      color={hasPaidSeats ? 'textPrimary' : 'textSecondary'}
                      tabular
                      style={{ marginTop: theme.spacing[4] }}
                    >
                      {hasPaidSeats ? liveCalculation.cutoffPaidGpa.toFixed(2) : 'Нет мест'}
                    </Text>
                    <Text
                      variant="caption"
                      color={!hasPaidSeats ? 'textSecondary' : passesContract ? 'success' : 'error'}
                      tabular
                      style={{ marginTop: theme.spacing[4] }}
                      testID="calculator-contract-status"
                    >
                      {!hasPaidSeats
                        ? 'Только бюджет'
                        : passesContract
                          ? `Запас ${formatSignedGpaDelta(liveCalculation.paidGap)}`
                          : `Дефицит ${formatSignedGpaDelta(liveCalculation.paidGap)}`}
                    </Text>
                  </Card>
                </View>

                <Text variant="caption" color="textSecondary" tabular>
                  {hasPaidSeats
                    ? `Стоимость договорного обучения СПО: ${formatRubles(enrichment.tuitionPerYearRub)} в год`
                    : 'Обучение по этой специальности проводится только на бюджетной основе'}
                </Text>
              </View>

              <Divider spacing={16} />

              <View style={{ gap: theme.spacing[8] }}>
                <Text variant="label" color="textPrimary">
                  Рекомендации навигатора
                </Text>
                {liveCalculation.recommendations.map((rec) => (
                  <View key={rec} style={[styles.recItem, { gap: theme.spacing[8] }]}>
                    <CheckCircle2
                      size={16}
                      color={theme.colors.brandBlue}
                      strokeWidth={1.5}
                      style={{ marginTop: theme.spacing[2] }}
                    />
                    <Text variant="bodySmall" color="textSecondary" style={styles.flexText}>
                      {rec}
                    </Text>
                  </View>
                ))}
              </View>

              <View
                style={[
                  styles.actionsWrap,
                  { marginTop: theme.spacing[20], gap: theme.spacing[12] },
                ]}
              >
                <Button
                  variant="primary"
                  fullWidth
                  loading={isSaving}
                  label="Сохранить расчёт"
                  leftIcon={
                    <BookmarkCheck size={18} color={theme.colors.textInverse} strokeWidth={1.5} />
                  }
                  onPress={() => {
                    void handleSaveCalculation();
                  }}
                  testID="save-calculation-btn"
                />
                <Button
                  variant="secondary"
                  fullWidth
                  label="Динамика баллов аттестата 2023–2026"
                  leftIcon={
                    <TrendingUp size={18} color={theme.colors.textPrimary} strokeWidth={1.5} />
                  }
                  onPress={() =>
                    nav.navigate('AdmissionAnalytics', { specialtyId: selectedSpecialty.id })
                  }
                  testID="calculator-open-analytics-btn"
                />
              </View>
            </Card>
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={4}>
            <View testID="calculator-all-specialties-comparison" style={{ gap: theme.spacing[8] }}>
              <Text variant="title" color="textPrimary">
                Сравнение со всеми специальностями Колледжа ГУАП
              </Text>
              <Text variant="caption" color="textSecondary">
                Нажмите на любую специальность, чтобы выбрать её основной
              </Text>

              <Card padding={0} style={{ marginTop: theme.spacing[4] }}>
                {allCollegeComparisons.map(({ specialty, calc }, idx) => {
                  const rowPaidSeats = resolveSpecialtyPaidSeats(specialty);
                  const rowHasBudget = specialty.budgetPlaces > 0;
                  const rowHasPaid = rowPaidSeats > 0;
                  const rowBand = getBandPresentation(
                    rowHasBudget ? calc.band : resolveContractChance(calc.paidGap).band,
                  );
                  const budgetText = rowHasBudget
                    ? `Бюджет ${calc.cutoffBudgetGpa.toFixed(2)} (${formatSignedGpaDelta(calc.budgetGap)})`
                    : 'Бюджет: нет мест';
                  const paidText = rowHasPaid
                    ? `Контракт ${calc.cutoffPaidGpa.toFixed(2)}`
                    : 'Контракт: нет мест';
                  return (
                    <ListItem
                      key={specialty.id}
                      testID={`college-compare-row-${specialty.id}`}
                      selected={specialty.id === selectedSpecialty.id}
                      title={`${specialty.code} · ${specialty.title}`}
                      subtitle={`${budgetText} · ${paidText}`}
                      trailing={<Badge label={rowBand.label} tone={rowBand.tone} showDot />}
                      bordered={idx < allCollegeComparisons.length - 1}
                      onPress={() => setSelectedSpecialtyId(specialty.id)}
                    />
                  );
                })}
              </Card>
            </View>
          </AnimatedStaggerItem>

          {savedCalculations.length > 0 ? (
            <AnimatedStaggerItem index={5}>
              <View testID="saved-calculations-section">
                <Text
                  variant="label"
                  color="textSecondary"
                  style={{ marginBottom: theme.spacing[8] }}
                >
                  Сохранённые расчёты ({savedCalculations.length})
                </Text>
                <Card padding={0}>
                  {savedCalculations.map((item, idx) => {
                    const savedBand = getBandPresentation(item.band);
                    const formattedStudent =
                      item.studentScore <= 5
                        ? item.studentScore.toFixed(2)
                        : `${item.studentScore}`;
                    const formattedCutoff =
                      item.cutoffScore <= 5 ? item.cutoffScore.toFixed(2) : `${item.cutoffScore}`;
                    return (
                      <ListItem
                        key={item.specialtyId}
                        title={`${item.specialtyCode} · ${item.specialtyTitle}`}
                        subtitle={`Аттестат ${formattedStudent} при проходном ${formattedCutoff} (${formatSignedGpaDelta(item.delta)})`}
                        trailing={<Badge label={savedBand.label} tone={savedBand.tone} showDot />}
                        bordered={idx < savedCalculations.length - 1}
                      />
                    );
                  })}
                </Card>
              </View>
            </AnimatedStaggerItem>
          ) : null}
        </ScrollView>
      </AnimatedScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flexText: {
    flex: 1,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepperBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperCountBox: {
    minWidth: 44,
    height: 38,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  chanceCol: {
    alignItems: 'flex-end',
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  breakdownCard: {
    flex: 1,
  },
  recItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  actionsWrap: {
    width: '100%',
  },
});
