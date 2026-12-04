import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Bookmark, Calculator, Compass, TrendingUp } from 'lucide-react-native';
import type { SpecialtyMatch } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Badge,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  FilterChips,
  HERO_IMAGES,
  HeroBanner,
  HubSwitcher,
  OfflineState,
  Screen,
  SearchInput,
  Skeleton,
  Text,
  type BadgeTone,
  type FilterChipOption,
} from '@/components/ui';
import type { StudentCatalogScreenProps } from '@/navigation';
import { normalizeError, repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import {
  formatRubles,
  getSpecialtyAvailabilityBadge,
  getSpecialtyEnrichment,
  resolveCollegeBudgetGpa,
  resolveCollegePaidGpa,
  resolveSpecialtyPaidSeats,
} from './careerData';
import { useCareerStore } from './careerStore';
import { CAREER_HUB_ITEMS, navigateCareerHub, useSafeNavigation } from './navigationHelpers';

export type SpecialtiesListScreenProps = Partial<StudentCatalogScreenProps<'Specialties'>>;

type MatchFilterKey = 'all' | 'high_match' | 'accessible_cutoff' | 'favorites';
type FacultyFilterKey =
  | 'all'
  | 'Колледж ГУАП'
  | 'Институт № 1'
  | 'Институт № 2'
  | 'Институт № 3'
  | 'Институт № 4'
  | 'Институт № 5';

const MATCH_FILTER_OPTIONS: readonly FilterChipOption<MatchFilterKey>[] = [
  { value: 'all', label: 'Все направления' },
  { value: 'high_match', label: 'Совпадение 75%+' },
  { value: 'accessible_cutoff', label: 'Аттестат до 4.50' },
  { value: 'favorites', label: 'Избранные' },
];

const FACULTY_FILTER_OPTIONS: readonly FilterChipOption<FacultyFilterKey>[] = [
  { value: 'all', label: 'Все подразделения' },
  { value: 'Колледж ГУАП', label: 'Колледж ГУАП (СПО)' },
  { value: 'Институт № 1', label: 'Институт № 1' },
  { value: 'Институт № 2', label: 'Институт № 2' },
  { value: 'Институт № 3', label: 'Институт № 3' },
  { value: 'Институт № 4', label: 'Институт № 4' },
  { value: 'Институт № 5', label: 'Институт № 5' },
];

function resolveMatchBadgeTone(matchPercent: number): BadgeTone {
  if (matchPercent >= 75) {
    return 'success';
  }
  if (matchPercent >= 60) {
    return 'brand';
  }
  return 'neutral';
}

export function SpecialtiesListScreen({
  navigation: propNavigation,
}: SpecialtiesListScreenProps): React.ReactElement {
  const { theme, isDark } = useTheme();
  const nav = useSafeNavigation(propNavigation);
  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);
  const favoriteSpecialtyIds = useCareerStore((state) => state.favoriteSpecialtyIds);

  const [items, setItems] = useState<SpecialtyMatch[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [matchFilter, setMatchFilter] = useState<MatchFilterKey>('all');
  const [facultyFilter, setFacultyFilter] = useState<FacultyFilterKey>('all');

  const loadSpecialties = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await repositories.career.listSpecialties({
        page: 1,
        pageSize: 50,
      });
      setItems(response.items);
    } catch (err) {
      const normalized = normalizeError(err);
      setErrorMessage(normalized.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSpecialties();
  }, [loadSpecialties]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return items.filter((item) => {
      const enrichment = getSpecialtyEnrichment(item.specialty);

      if (normalizedQuery) {
        const matchesText =
          item.specialty.code.toLowerCase().includes(normalizedQuery) ||
          item.specialty.title.toLowerCase().includes(normalizedQuery) ||
          item.specialty.instituteName.toLowerCase().includes(normalizedQuery) ||
          item.specialty.keySkills.some((s) => s.toLowerCase().includes(normalizedQuery));
        if (!matchesText) {
          return false;
        }
      }

      if (facultyFilter !== 'all' && enrichment.instituteShort !== facultyFilter) {
        return false;
      }

      if (matchFilter === 'high_match' && item.matchPercent < 75) {
        return false;
      }
      if (matchFilter === 'accessible_cutoff') {
        const effectiveGpa =
          item.specialty.budgetPlaces > 0
            ? resolveCollegeBudgetGpa(item.specialty)
            : resolveCollegePaidGpa(item.specialty);
        if (effectiveGpa > 4.5) {
          return false;
        }
      }
      if (matchFilter === 'favorites' && !favoriteSpecialtyIds.includes(item.specialty.id)) {
        return false;
      }

      return true;
    });
  }, [facultyFilter, favoriteSpecialtyIds, items, matchFilter, searchQuery]);

  const totalBudgetSeats = useMemo(
    () => items.reduce((sum, entry) => sum + entry.specialty.budgetPlaces, 0),
    [items],
  );

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setMatchFilter('all');
    setFacultyFilter('all');
  }, []);

  const handleMatchFilterToggle = useCallback((next: MatchFilterKey) => {
    setMatchFilter((prev) => (prev === next && next !== 'all' ? 'all' : next));
  }, []);

  const handleFacultyFilterToggle = useCallback((next: FacultyFilterKey) => {
    setFacultyFilter((prev) => (prev === next && next !== 'all' ? 'all' : next));
  }, []);

  const hubHeader = (
    <>
      <AppHeader title="Карьера" subtitle="Колледж ГУАП (СПО) и направления" showLogo />
      <HubSwitcher
        items={CAREER_HUB_ITEMS}
        activeKey="Specialties"
        onSelect={(key) => navigateCareerHub(nav, key, 'Specialties')}
        testID="specialties-hub-switcher"
      />
    </>
  );

  if (isOfflineDemo && items.length === 0) {
    return (
      <Screen testID="specialties-screen">
        {hubHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState testID="specialties-offline" onRetry={loadSpecialties} />
        </View>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen testID="specialties-screen">
        {hubHeader}
        <View
          testID="specialties-loading"
          style={{ padding: theme.spacing[20], gap: theme.spacing[16] }}
        >
          <Skeleton height={48} radius="md" />
          <Skeleton height={36} radius="md" />
          <Skeleton height={132} radius="lg" />
          <Skeleton height={132} radius="lg" />
          <Skeleton height={132} radius="lg" />
        </View>
      </Screen>
    );
  }

  if (errorMessage) {
    return (
      <Screen testID="specialties-screen">
        {hubHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <ErrorState
            testID="specialties-error"
            description={errorMessage}
            onRetry={loadSpecialties}
          />
        </View>
      </Screen>
    );
  }

  const listHeader = (
    <View style={{ gap: theme.spacing[16], marginBottom: theme.spacing[16] }}>
      <AnimatedStaggerItem index={0}>
        <HeroBanner
          tone="cobalt"
          backgroundImage={HERO_IMAGES.college}
          eyebrow="Приёмная кампания Колледжа ГУАП 2026"
          badge={`${totalBudgetSeats} бюдж. мест`}
          title="Специальности СПО и траектории"
          subtitle="Сопоставление по вашему профилю навыков и среднему баллу аттестата (3.00–5.00)"
          testID="specialties-summary-banner"
        >
          <View style={[styles.bannerButtons, { gap: theme.spacing[8] }]}>
            <Pressable
              onPress={() => nav.navigate('AdmissionCalculator')}
              accessibilityRole="button"
              accessibilityLabel="Калькулятор аттестата"
              testID="specialties-cta-calculator"
              style={({ pressed }) => [
                styles.heroWhitePill,
                {
                  backgroundColor: isDark ? 'rgba(15, 23, 42, 0.84)' : '#FFFFFF',
                  borderWidth: isDark ? 1 : 0,
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : 'transparent',
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              <Calculator size={15} color={isDark ? '#FFFFFF' : '#005AAA'} strokeWidth={1.8} />
              <Text variant="label" style={{ color: isDark ? '#FFFFFF' : '#005AAA' }}>
                Калькулятор аттестата
              </Text>
            </Pressable>

            <Pressable
              onPress={() => nav.navigate('AdmissionAnalytics')}
              accessibilityRole="button"
              accessibilityLabel="Аналитика приёма"
              testID="specialties-cta-analytics"
              style={({ pressed }) => [styles.heroGlassPill, { opacity: pressed ? 0.82 : 1 }]}
            >
              <TrendingUp size={15} color="#FFFFFF" strokeWidth={1.8} />
              <Text variant="label" style={styles.heroWhiteText}>
                Аналитика приёма
              </Text>
            </Pressable>
          </View>
        </HeroBanner>
      </AnimatedStaggerItem>

      <AnimatedStaggerItem index={1} style={{ gap: theme.spacing[16] }}>
        <SearchInput
          testID="specialties-search-input"
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Поиск по коду, названию или институту"
        />

        <View style={{ gap: theme.spacing[8] }}>
          <FilterChips
            testID="specialties-match-filters"
            options={MATCH_FILTER_OPTIONS}
            selected={[matchFilter]}
            onToggle={handleMatchFilterToggle}
          />
          <FilterChips
            testID="specialties-faculty-filters"
            options={FACULTY_FILTER_OPTIONS}
            selected={[facultyFilter]}
            onToggle={handleFacultyFilterToggle}
          />
        </View>

        <View style={styles.countRow}>
          <Text variant="caption" color="textSecondary" tabular>
            Найдено направлений: {filteredItems.length} из {items.length}
          </Text>
        </View>
      </AnimatedStaggerItem>
    </View>
  );

  return (
    <Screen testID="specialties-screen">
      {hubHeader}

      <AnimatedScreen>
        <FlatList
          testID="specialties-list"
          data={filteredItems}
          keyExtractor={(item) => item.specialty.id}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing[20],
            paddingTop: theme.spacing[16],
            paddingBottom: 112,
          }}
          ListHeaderComponent={listHeader}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing[12] }} />}
          ListEmptyComponent={
            <EmptyState
              testID="specialties-empty-state"
              title="Направления не найдены"
              description="Попробуйте изменить поисковый запрос или сбросить выбранные фильтры институтов"
              actionLabel="Сбросить фильтры"
              onAction={handleResetFilters}
              icon={<Compass size={20} color={theme.colors.textSecondary} strokeWidth={1.5} />}
            />
          }
          renderItem={({ item, index }) => {
            const { specialty, matchPercent } = item;
            const isFavorite = favoriteSpecialtyIds.includes(specialty.id);
            const paidSeats = resolveSpecialtyPaidSeats(specialty);
            const hasBudget = specialty.budgetPlaces > 0;
            const hasPaid = paidSeats > 0;
            const availabilityBadge = getSpecialtyAvailabilityBadge(
              specialty.budgetPlaces,
              paidSeats,
            );

            return (
              <AnimatedStaggerItem index={index + 2}>
                <Card
                  variant="surface"
                  padding={16}
                  onPress={() => nav.navigate('SpecialtyDetail', { specialtyId: specialty.id })}
                  accessibilityLabel={`${specialty.code} ${specialty.title}, совпадение ${matchPercent}%`}
                  testID={`specialty-card-${specialty.id}`}
                >
                  <View style={[styles.cardTopRow, { gap: theme.spacing[8] }]}>
                    <View style={[styles.badgesRow, { gap: theme.spacing[8] }]}>
                      <Badge label={specialty.code} tone="neutral" />
                      <Badge
                        label={`Совпадение ${matchPercent}%`}
                        tone={resolveMatchBadgeTone(matchPercent)}
                        showDot
                        testID={`specialty-match-badge-${specialty.id}`}
                      />
                      {availabilityBadge ? (
                        <Badge
                          label={availabilityBadge.label}
                          tone={availabilityBadge.tone}
                          testID={`specialty-availability-badge-${specialty.id}`}
                        />
                      ) : null}
                    </View>

                    {isFavorite ? (
                      <Bookmark size={18} color={theme.colors.brandBlue} strokeWidth={1.5} />
                    ) : null}
                  </View>

                  <Text
                    variant="title"
                    color="textPrimary"
                    style={{ marginTop: theme.spacing[12] }}
                  >
                    {specialty.title}
                  </Text>

                  <Text
                    variant="bodySmall"
                    color="textSecondary"
                    style={{ marginTop: theme.spacing[4] }}
                  >
                    {specialty.instituteName}
                  </Text>

                  <Divider spacing={12} />

                  <View style={[styles.metricsRow, { gap: theme.spacing[12] }]}>
                    <View style={styles.metricCell}>
                      <Text variant="caption" color="textSecondary">
                        Бюджет (аттестат)
                      </Text>
                      <Text
                        variant="action"
                        color={hasBudget ? 'textPrimary' : 'textSecondary'}
                        tabular
                        style={{ marginTop: theme.spacing[2] }}
                        testID={`specialty-cutoff-${specialty.id}`}
                      >
                        {hasBudget
                          ? `${resolveCollegeBudgetGpa(specialty).toFixed(2)} · ${specialty.budgetPlaces} м.`
                          : 'Нет мест'}
                      </Text>
                    </View>

                    <View style={styles.metricCell}>
                      <Text variant="caption" color="textSecondary">
                        Контракт (аттестат)
                      </Text>
                      <Text
                        variant="action"
                        color={hasPaid ? 'textPrimary' : 'textSecondary'}
                        tabular
                        style={{ marginTop: theme.spacing[2] }}
                        testID={`specialty-budget-${specialty.id}`}
                      >
                        {hasPaid
                          ? `${resolveCollegePaidGpa(specialty).toFixed(2)} · ${paidSeats} м.`
                          : 'Нет мест'}
                      </Text>
                    </View>

                    <View style={styles.metricCellRight}>
                      <Text variant="caption" color="textSecondary">
                        Старт Junior
                      </Text>
                      <Text
                        variant="action"
                        color="brandBlue"
                        tabular
                        style={{ marginTop: theme.spacing[2] }}
                      >
                        {formatRubles(specialty.averageJuniorSalaryRub)}
                      </Text>
                    </View>
                  </View>
                </Card>
              </AnimatedStaggerItem>
            );
          }}
        />
      </AnimatedScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bannerButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  heroWhitePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  heroGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  heroWhiteText: {
    color: '#FFFFFF',
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    flex: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  metricCell: {
    flex: 1,
  },
  metricCellRight: {
    alignItems: 'flex-end',
  },
});
