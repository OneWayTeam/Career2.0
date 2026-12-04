import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BookmarkCheck, CheckCircle2, TrendingUp } from 'lucide-react-native';
import { calculateAdmissionChance } from '@career-nav/domain';
import type { AdmissionChanceBand, Specialty } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Checkbox,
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
  Text,
  type BadgeTone,
  type SegmentedTabOption,
  type SelectOption,
} from '@/components/ui';
import type { StudentCatalogScreenProps } from '@/navigation';
import { normalizeError, repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import { formatRubles, getSpecialtyEnrichment } from './careerData';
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

type ElectiveSubject = 'Информатика' | 'Физика';

const ELECTIVE_OPTIONS: readonly SegmentedTabOption<ElectiveSubject>[] = [
  { value: 'Информатика', label: 'Информатика' },
  { value: 'Физика', label: 'Физика' },
];

function parseExamScore(raw: string): { numeric: number; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { numeric: 0 };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { numeric: 0, error: 'Введите целое число от 0 до 100' };
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (parsed < 0 || parsed > 100) {
    return {
      numeric: Math.min(100, Math.max(0, parsed)),
      error: 'Балл ЕГЭ по предмету не может превышать 100',
    };
  }
  return { numeric: parsed };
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

export function AdmissionCalculatorScreen({
  navigation: propNavigation,
  route: propRoute,
  specialtyId: propSpecialtyId,
}: AdmissionCalculatorScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const nav = useSafeNavigation(propNavigation);
  const routeParams = useSafeRouteParams<{ specialtyId?: string }>(propRoute);
  const { showToast } = useSafeToast();

  const initialSpecialtyId = propSpecialtyId ?? routeParams.specialtyId ?? 'spec_09_03_04';

  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);
  const saveCalculationToStore = useCareerStore((state) => state.saveCalculation);
  const savedCalculations = useCareerStore((state) => state.savedCalculations);

  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<string>(initialSpecialtyId);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [mathInput, setMathInput] = useState<string>('84');
  const [russianInput, setRussianInput] = useState<string>('86');
  const [electiveSubject, setElectiveSubject] = useState<ElectiveSubject>('Информатика');
  const [electiveInput, setElectiveInput] = useState<string>('86');

  const [hasGoldMedal, setHasGoldMedal] = useState<boolean>(false);
  const [hasGto, setHasGto] = useState<boolean>(false);
  const [hasOlympiad, setHasOlympiad] = useState<boolean>(false);

  const loadSpecialties = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await repositories.career.listSpecialties({ page: 1, pageSize: 50 });
      const loaded = response.items.map((item) => item.specialty);
      setSpecialties(loaded);
      if (loaded.length > 0 && !loaded.some((s) => s.id === selectedSpecialtyId)) {
        const first = loaded[0];
        if (first) {
          setSelectedSpecialtyId(first.id);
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

  const selectedSpecialty = useMemo(
    () => specialties.find((s) => s.id === selectedSpecialtyId) ?? specialties[0] ?? null,
    [selectedSpecialtyId, specialties],
  );

  const specialtyOptions = useMemo<SelectOption[]>(
    () =>
      specialties.map((s) => ({
        value: s.id,
        label: `${s.code} — ${s.title}`,
        description: `Проходной ${s.cutoffScoreLastYear} б. • ${s.budgetPlaces} бюдж. мест`,
      })),
    [specialties],
  );

  const mathParsed = useMemo(() => parseExamScore(mathInput), [mathInput]);
  const russianParsed = useMemo(() => parseExamScore(russianInput), [russianInput]);
  const electiveParsed = useMemo(() => parseExamScore(electiveInput), [electiveInput]);

  const rawAchievementsPoints = (hasGoldMedal ? 10 : 0) + (hasGto ? 2 : 0) + (hasOlympiad ? 10 : 0);
  const cappedExtraPoints = Math.min(10, rawAchievementsPoints);

  const egeScores = useMemo(
    () => [
      { subject: 'Математика (профиль)', score: mathParsed.numeric },
      { subject: 'Русский язык', score: russianParsed.numeric },
      { subject: electiveSubject, score: electiveParsed.numeric },
    ],
    [electiveParsed.numeric, electiveSubject, mathParsed.numeric, russianParsed.numeric],
  );

  const liveCalculation = useMemo(() => {
    if (!selectedSpecialty) {
      return null;
    }
    return calculateAdmissionChance(egeScores, cappedExtraPoints, selectedSpecialty);
  }, [cappedExtraPoints, egeScores, selectedSpecialty]);

  const handleSaveCalculation = useCallback(async () => {
    if (!selectedSpecialty || !liveCalculation) {
      return;
    }
    if (mathParsed.error || russianParsed.error || electiveParsed.error) {
      showToast({
        message: 'Проверьте корректность баллов ЕГЭ (от 0 до 100)',
        tone: 'error',
      });
      return;
    }

    setIsSaving(true);
    try {
      const persisted = await repositories.career.calculateAdmission({
        specialtyId: selectedSpecialty.id,
        egeScores,
        extraPoints: cappedExtraPoints,
      });

      const enrichment = getSpecialtyEnrichment(selectedSpecialty);
      saveCalculationToStore({
        specialtyId: selectedSpecialty.id,
        specialtyCode: selectedSpecialty.code,
        specialtyTitle: selectedSpecialty.title,
        studentScore: persisted.studentScore,
        cutoffScore: persisted.cutoffScore,
        contractCutoffScore: enrichment.contractCutoffScore,
        delta: persisted.delta,
        band: persisted.band,
        savedAt: persisted.calculatedAt,
      });

      showToast({
        message: `Расчёт сохранён (${persisted.studentScore} б. на ${selectedSpecialty.code})`,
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
    cappedExtraPoints,
    egeScores,
    electiveParsed.error,
    liveCalculation,
    mathParsed.error,
    russianParsed.error,
    saveCalculationToStore,
    selectedSpecialty,
    showToast,
  ]);

  if (isOfflineDemo && specialties.length === 0) {
    return (
      <Screen testID="admission-calculator-screen">
        <AppHeader
          title="Калькулятор поступления"
          onBack={nav.canGoBack() ? nav.goBack : undefined}
        />
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState testID="admission-calculator-offline" onRetry={loadSpecialties} />
        </View>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen testID="admission-calculator-screen">
        <AppHeader
          title="Калькулятор поступления"
          subtitle="Шансы на бюджет и контракт ГУАП"
          onBack={nav.canGoBack() ? nav.goBack : undefined}
        />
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
        <AppHeader
          title="Калькулятор поступления"
          onBack={nav.canGoBack() ? nav.goBack : undefined}
        />
        <View style={{ padding: theme.spacing[20] }}>
          <ErrorState
            testID="admission-calculator-error"
            description={errorMessage ?? 'Не удалось загрузить справочник направлений'}
            onRetry={loadSpecialties}
          />
        </View>
      </Screen>
    );
  }

  const enrichment = getSpecialtyEnrichment(selectedSpecialty);
  const bandUi = getBandPresentation(liveCalculation.band);
  const contractDelta = liveCalculation.studentScore - enrichment.contractCutoffScore;
  const passesContract = contractDelta >= 0;
  const scoreProgressPercent = Math.round(
    Math.min(100, (liveCalculation.studentScore / Math.max(1, liveCalculation.cutoffScore)) * 100),
  );

  return (
    <Screen scroll padded keyboardAvoiding testID="admission-calculator-screen">
      <AppHeader
        title="Калькулятор поступления"
        subtitle="Шансы на бюджет и контракт ГУАП"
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
          activeKey="AdmissionCalculator"
          onSelect={(key) => navigateCareerHub(nav, key, 'AdmissionCalculator')}
          contentContainerStyle={{ paddingHorizontal: theme.spacing[20] }}
          testID="calculator-hub-switcher"
        />
      </View>

      <View style={{ paddingTop: theme.spacing[20], gap: theme.spacing[24] }}>
        <Select
          testID="calculator-specialty-select"
          label="Целевое направление ГУАП"
          title="Выберите специальность"
          options={specialtyOptions}
          value={selectedSpecialty.id}
          onChange={setSelectedSpecialtyId}
        />

        <Card variant="surface" padding={16}>
          <Text variant="title" color="textPrimary">
            Баллы ЕГЭ по предметам
          </Text>
          <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
            Укажите результаты экзаменов или пробников от 0 до 100 баллов
          </Text>

          <View style={{ marginTop: theme.spacing[16], gap: theme.spacing[16] }}>
            <Input
              testID="ege-input-math"
              label="Математика (профиль)"
              placeholder="0–100"
              keyboardType="number-pad"
              maxLength={3}
              value={mathInput}
              onChangeText={setMathInput}
              error={mathParsed.error}
            />

            <Input
              testID="ege-input-russian"
              label="Русский язык"
              placeholder="0–100"
              keyboardType="number-pad"
              maxLength={3}
              value={russianInput}
              onChangeText={setRussianInput}
              error={russianParsed.error}
            />

            <View style={{ gap: theme.spacing[8] }}>
              <Text variant="label" color="textPrimary">
                Предмет по выбору (Информатика / Физика)
              </Text>
              <SegmentedTabs
                testID="ege-elective-tabs"
                options={ELECTIVE_OPTIONS}
                value={electiveSubject}
                onChange={setElectiveSubject}
              />
              <Input
                testID="ege-input-elective"
                label={`Балл ЕГЭ (${electiveSubject})`}
                placeholder="0–100"
                keyboardType="number-pad"
                maxLength={3}
                value={electiveInput}
                onChangeText={setElectiveInput}
                error={electiveParsed.error}
              />
            </View>
          </View>
        </Card>

        <Card variant="surface" padding={16}>
          <View style={[styles.sectionRow, { gap: theme.spacing[8] }]}>
            <Text variant="title" color="textPrimary" style={styles.flexText}>
              Индивидуальные достижения
            </Text>
            <Badge
              label={`+${cappedExtraPoints} из 10 б.`}
              tone={cappedExtraPoints > 0 ? 'brand' : 'neutral'}
              testID="calculator-extra-badge"
            />
          </View>
          <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
            По правилам приёма ГУАП суммарно начисляется не более 10 дополнительных баллов
          </Text>

          <View style={{ marginTop: theme.spacing[12] }}>
            <Checkbox
              testID="ach-checkbox-medal"
              checked={hasGoldMedal}
              onChange={setHasGoldMedal}
              label="Золотая медаль (+10 баллов)"
              description="Аттестат или диплом СПО с отличием"
            />
            <Checkbox
              testID="ach-checkbox-gto"
              checked={hasGto}
              onChange={setHasGto}
              label="Знак отличия ГТО (+2 балла)"
              description="Золотой, серебряный или бронзовый знак ГТО"
            />
            <Checkbox
              testID="ach-checkbox-olympiad"
              checked={hasOlympiad}
              onChange={setHasOlympiad}
              label="Профильная олимпиада (+10 баллов)"
              description="Победитель или призёр перечневой олимпиады ГУАП"
            />
          </View>
        </Card>

        <Card variant="goal" padding={20} testID="calculator-result-card">
          <View style={[styles.resultHeaderRow, { gap: theme.spacing[12] }]}>
            <View style={styles.flexText}>
              <Text variant="caption" color="textSecondary">
                Ваш суммарный конкурсный балл
              </Text>
              <Text
                variant="metric"
                color="textPrimary"
                tabular
                style={{ marginTop: theme.spacing[4] }}
                testID="calculator-total-score"
              >
                {liveCalculation.studentScore}
              </Text>
            </View>

            <View style={styles.chanceCol}>
              <Text
                variant="caption"
                color="textSecondary"
                style={{ marginBottom: theme.spacing[4] }}
              >
                Шанс на бюджет
              </Text>
              <Badge
                label={bandUi.label}
                tone={bandUi.tone}
                showDot
                testID="calculator-band-badge"
              />
            </View>
          </View>

          <ProgressBar
            value={scoreProgressPercent}
            tone={bandUi.progressTone}
            label={`Соотношение с проходным баллом ${selectedSpecialty.code} (${liveCalculation.cutoffScore} б.)`}
            showValue
            style={{ marginTop: theme.spacing[16] }}
          />

          <Divider spacing={16} />

          <View style={{ gap: theme.spacing[12] }} testID="calculator-budget-breakdown">
            <Text variant="label" color="textPrimary">
              Сравнение: бюджет и контракт ГУАП
            </Text>

            <View style={[styles.breakdownRow, { gap: theme.spacing[12] }]}>
              <Card variant="surface" padding={12} style={styles.breakdownCard}>
                <Text variant="caption" color="textSecondary">
                  Бюджет ({selectedSpecialty.budgetPlaces} мест)
                </Text>
                <Text
                  variant="title"
                  color="textPrimary"
                  tabular
                  style={{ marginTop: theme.spacing[4] }}
                >
                  {liveCalculation.cutoffScore} б.
                </Text>
                <Text
                  variant="caption"
                  color={
                    liveCalculation.delta >= 10
                      ? 'success'
                      : liveCalculation.delta >= 0
                        ? 'warning'
                        : 'error'
                  }
                  tabular
                  style={{ marginTop: theme.spacing[4] }}
                  testID="calculator-budget-delta"
                >
                  {liveCalculation.delta >= 0
                    ? `Запас +${liveCalculation.delta} б.`
                    : `Дефицит ${liveCalculation.delta} б.`}
                </Text>
              </Card>

              <Card variant="surface" padding={12} style={styles.breakdownCard}>
                <Text variant="caption" color="textSecondary">
                  Контракт ({enrichment.contractPlaces} мест)
                </Text>
                <Text
                  variant="title"
                  color="textPrimary"
                  tabular
                  style={{ marginTop: theme.spacing[4] }}
                >
                  {enrichment.contractCutoffScore} б.
                </Text>
                <Text
                  variant="caption"
                  color={passesContract ? 'success' : 'error'}
                  tabular
                  style={{ marginTop: theme.spacing[4] }}
                  testID="calculator-contract-status"
                >
                  {passesContract
                    ? `Достаточно (+${contractDelta} б.)`
                    : `Не хватает ${Math.abs(contractDelta)} б.`}
                </Text>
              </Card>
            </View>

            <Text variant="caption" color="textSecondary" tabular>
              Стоимость контрактного обучения: {formatRubles(enrichment.tuitionPerYearRub)} в год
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
            style={[styles.actionsWrap, { marginTop: theme.spacing[20], gap: theme.spacing[12] }]}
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
              label="Динамика баллов 2023–2026"
              leftIcon={<TrendingUp size={18} color={theme.colors.textPrimary} strokeWidth={1.5} />}
              onPress={() =>
                nav.navigate('AdmissionAnalytics', { specialtyId: selectedSpecialty.id })
              }
              testID="calculator-open-analytics-btn"
            />
          </View>
        </Card>

        {savedCalculations.length > 0 ? (
          <View testID="saved-calculations-section">
            <Text variant="label" color="textSecondary" style={{ marginBottom: theme.spacing[8] }}>
              Сохранённые расчёты ({savedCalculations.length})
            </Text>
            <Card padding={0}>
              {savedCalculations.map((item, idx) => {
                const savedBand = getBandPresentation(item.band);
                return (
                  <ListItem
                    key={item.specialtyId}
                    title={`${item.specialtyCode} · ${item.specialtyTitle}`}
                    subtitle={`${item.studentScore} б. при проходном ${item.cutoffScore} б.`}
                    trailing={<Badge label={savedBand.label} tone={savedBand.tone} />}
                    bordered={idx < savedCalculations.length - 1}
                  />
                );
              })}
            </Card>
          </View>
        ) : null}
      </View>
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
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
