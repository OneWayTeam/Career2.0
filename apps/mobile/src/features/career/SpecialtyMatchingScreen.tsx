import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Calculator, RotateCcw } from 'lucide-react-native';
import { calculateSpecialtyMatches } from '@career-nav/domain';
import type { Specialty } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  FilterChips,
  HubSwitcher,
  OfflineState,
  ProgressBar,
  Screen,
  SegmentedTabs,
  Skeleton,
  Text,
  type FilterChipOption,
  type SegmentedTabOption,
} from '@/components/ui';
import type { StudentCatalogScreenProps } from '@/navigation';
import { normalizeError, repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import {
  buildSkillProfileFromWeights,
  getSpecialtyAvailabilityBadge,
  INTEREST_DOMAINS,
  resolveCollegeBudgetGpa,
  resolveCollegePaidGpa,
  resolveSpecialtyPaidSeats,
  type InterestWeightLevel,
} from './careerData';
import { CAREER_HUB_ITEMS, navigateCareerHub, useSafeNavigation } from './navigationHelpers';

export type SpecialtyMatchingScreenProps = Partial<StudentCatalogScreenProps<'SpecialtyCompare'>>;

const WEIGHT_TAB_OPTIONS: readonly SegmentedTabOption<InterestWeightLevel>[] = [
  { value: 'low', label: 'Базовый' },
  { value: 'medium', label: 'Уверенный' },
  { value: 'high', label: 'Приоритет' },
];

function createDefaultWeights(): Record<string, InterestWeightLevel> {
  return {
    'Алгоритмы и программирование': 'high',
    'Системное проектирование': 'high',
    'Анализ данных и ИИ': 'medium',
    'Информационная безопасность': 'medium',
    'Электроника и навигация': 'low',
    'Телекоммуникации и сети': 'low',
    'Аналитическое мышление': 'high',
    'Командная работа': 'medium',
  };
}

export function SpecialtyMatchingScreen({
  navigation: propNavigation,
}: SpecialtyMatchingScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const nav = useSafeNavigation(propNavigation);
  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);

  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [weights, setWeights] = useState<Record<string, InterestWeightLevel>>(createDefaultWeights);
  const [focusedDomain, setFocusedDomain] = useState<string>('Алгоритмы и программирование');

  const loadSpecialties = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await repositories.career.listSpecialties({ page: 1, pageSize: 50 });
      setSpecialties(result.items.map((item) => item.specialty));
    } catch (err) {
      setErrorMessage(normalizeError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSpecialties();
  }, [loadSpecialties]);

  const chipOptions = useMemo<FilterChipOption[]>(
    () =>
      INTEREST_DOMAINS.map((domain) => ({
        value: domain.skillName,
        label: domain.shortLabel,
      })),
    [],
  );

  const highPrioritySkills = useMemo(
    () => INTEREST_DOMAINS.filter((d) => weights[d.skillName] === 'high').map((d) => d.skillName),
    [weights],
  );

  const handleTogglePriorityChip = useCallback((skillName: string) => {
    setFocusedDomain(skillName);
    setWeights((prev) => {
      const current = prev[skillName] ?? 'medium';
      const next: InterestWeightLevel = current === 'high' ? 'low' : 'high';
      return {
        ...prev,
        [skillName]: next,
      };
    });
  }, []);

  const handleWeightChange = useCallback(
    (level: InterestWeightLevel) => {
      setWeights((prev) => ({
        ...prev,
        [focusedDomain]: level,
      }));
    },
    [focusedDomain],
  );

  const handleReset = useCallback(() => {
    setWeights(createDefaultWeights());
    setFocusedDomain('Алгоритмы и программирование');
  }, []);

  const rankedMatches = useMemo(() => {
    const profile = buildSkillProfileFromWeights(weights);
    return calculateSpecialtyMatches(profile, specialties);
  }, [specialties, weights]);

  const hubHeader = (
    <>
      <AppHeader title="Карьера" subtitle="Подбор специальностей по интересам" showLogo />
      <HubSwitcher
        items={CAREER_HUB_ITEMS}
        activeKey="SpecialtyMatching"
        onSelect={(key) => navigateCareerHub(nav, key, 'SpecialtyMatching')}
        testID="matching-hub-switcher"
      />
    </>
  );

  if (isOfflineDemo && specialties.length === 0) {
    return (
      <Screen testID="specialty-matching-screen">
        {hubHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState testID="specialty-matching-offline" onRetry={loadSpecialties} />
        </View>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen testID="specialty-matching-screen">
        {hubHeader}
        <View
          testID="specialty-matching-loading"
          style={{ padding: theme.spacing[20], gap: theme.spacing[16] }}
        >
          <Skeleton height={160} radius="lg" />
          <Skeleton height={120} radius="lg" />
          <Skeleton height={120} radius="lg" />
        </View>
      </Screen>
    );
  }

  if (errorMessage) {
    return (
      <Screen testID="specialty-matching-screen">
        {hubHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <ErrorState
            testID="specialty-matching-error"
            description={errorMessage}
            onRetry={loadSpecialties}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen testID="specialty-matching-screen">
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
          <AnimatedStaggerItem index={0}>
            <Card variant="goal" padding={16}>
              <Text variant="title" color="textPrimary">
                Приоритеты инженерных областей
              </Text>

              <Text
                variant="bodySmall"
                color="textSecondary"
                style={{ marginTop: theme.spacing[8] }}
              >
                Отметьте ключевые интересы и настройте их вес — рейтинг направлений ГУАП
                пересчитается мгновенно
              </Text>

              <View style={{ marginTop: theme.spacing[16] }}>
                <FilterChips
                  testID="matching-interest-chips"
                  scrollable={false}
                  options={chipOptions}
                  selected={highPrioritySkills}
                  onToggle={handleTogglePriorityChip}
                />
              </View>

              <Divider spacing={16} />

              <View style={{ gap: theme.spacing[8] }}>
                <Text variant="label" color="textPrimary">
                  Вес компетенции «{focusedDomain}»
                </Text>
                <SegmentedTabs
                  testID="matching-weight-tabs"
                  options={WEIGHT_TAB_OPTIONS}
                  value={weights[focusedDomain] ?? 'medium'}
                  onChange={handleWeightChange}
                />
              </View>

              <View style={{ marginTop: theme.spacing[12], alignItems: 'flex-start' }}>
                <Button
                  size="sm"
                  variant="ghost"
                  label="Сбросить веса по умолчанию"
                  leftIcon={<RotateCcw size={16} color={theme.colors.textLink} strokeWidth={1.5} />}
                  onPress={handleReset}
                  testID="matching-reset-btn"
                />
              </View>
            </Card>
          </AnimatedStaggerItem>

          <View style={{ gap: theme.spacing[12] }}>
            <AnimatedStaggerItem index={1}>
              <Text variant="title" color="textPrimary">
                Рейтинг направлений ГУАП
              </Text>
            </AnimatedStaggerItem>

            {rankedMatches.map((match, index) => {
              const { specialty, matchPercent, matchingSkills, gapSkills } = match;
              const rankNumber = index + 1;
              const paidSeats = resolveSpecialtyPaidSeats(specialty);
              const hasBudget = specialty.budgetPlaces > 0;
              const hasPaid = paidSeats > 0;
              const availabilityBadge = getSpecialtyAvailabilityBadge(
                specialty.budgetPlaces,
                paidSeats,
              );

              return (
                <AnimatedStaggerItem key={specialty.id} index={index + 2}>
                  <Card
                    variant={index === 0 ? 'goal' : 'surface'}
                    padding={16}
                    onPress={() => nav.navigate('SpecialtyDetail', { specialtyId: specialty.id })}
                    testID={`matching-rank-card-${specialty.id}`}
                  >
                    <View style={[styles.cardTopRow, { gap: theme.spacing[8] }]}>
                      <View style={[styles.badgesWrap, { gap: theme.spacing[8] }]}>
                        <Badge label={`#${rankNumber}`} tone={index === 0 ? 'brand' : 'neutral'} />
                        <Badge label={specialty.code} tone="neutral" />
                        {availabilityBadge ? (
                          <Badge label={availabilityBadge.label} tone={availabilityBadge.tone} />
                        ) : null}
                      </View>
                      <Badge
                        label={`${matchPercent}%`}
                        tone={
                          matchPercent >= 75 ? 'success' : matchPercent >= 55 ? 'brand' : 'warning'
                        }
                        showDot
                        testID={`matching-percent-${specialty.id}`}
                      />
                    </View>

                    <Text
                      variant="title"
                      color="textPrimary"
                      style={{ marginTop: theme.spacing[8] }}
                    >
                      {specialty.title}
                    </Text>
                    <Text
                      variant="caption"
                      color="textSecondary"
                      style={{ marginTop: theme.spacing[4] }}
                      tabular
                    >
                      {hasBudget
                        ? `${specialty.instituteName} • Бюджет ${resolveCollegeBudgetGpa(specialty).toFixed(2)}`
                        : hasPaid
                          ? `${specialty.instituteName} • Только контракт · ${resolveCollegePaidGpa(specialty).toFixed(2)}`
                          : `${specialty.instituteName} • Набор закрыт`}
                    </Text>

                    <ProgressBar
                      value={matchPercent}
                      tone={matchPercent >= 75 ? 'success' : 'brand'}
                      style={{ marginTop: theme.spacing[12] }}
                    />

                    <View style={{ marginTop: theme.spacing[12], gap: theme.spacing[4] }}>
                      <Text variant="caption" color="textPrimary">
                        Опора на интересы:{' '}
                        {matchingSkills.length > 0
                          ? matchingSkills.join(', ')
                          : 'базовые инженерные дисциплины'}
                      </Text>
                      {gapSkills.length > 0 ? (
                        <Text variant="caption" color="textSecondary">
                          Дополнительно освоите на курсе: {gapSkills.join(', ')}
                        </Text>
                      ) : null}
                    </View>

                    <View style={{ marginTop: theme.spacing[12], alignItems: 'flex-start' }}>
                      <Button
                        size="sm"
                        variant="secondary"
                        label="Проверить балл аттестата"
                        leftIcon={
                          <Calculator
                            size={16}
                            color={theme.colors.textPrimary}
                            strokeWidth={1.5}
                          />
                        }
                        onPress={() =>
                          nav.navigate('AdmissionCalculator', { specialtyId: specialty.id })
                        }
                        testID={`matching-calc-btn-${specialty.id}`}
                      />
                    </View>
                  </Card>
                </AnimatedStaggerItem>
              );
            })}
          </View>
        </ScrollView>
      </AnimatedScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flexText: {
    flex: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    flex: 1,
  },
});
