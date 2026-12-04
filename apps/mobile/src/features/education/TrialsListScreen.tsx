import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Award, BookOpen, CheckCircle2, Clock, Users } from 'lucide-react-native';
import type { ProfessionalTrial } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Badge,
  Card,
  EmptyState,
  FilterChips,
  HERO_IMAGES,
  HeroBanner,
  HubSwitcher,
  ProgressBar,
  Screen,
  SearchInput,
  Text,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { getCourseFormatMeta } from '@/services/mock/organizationRepo';
import { useTheme } from '@/theme';
import {
  AsyncBoundary,
  getEducationStageLabel,
  getEnrollmentCount,
  getTrialStatusMeta,
  useAsyncResource,
} from './shared';
import {
  EDUCATION_HUB_ITEMS,
  useResolvedEducationNav,
  useResolvedRouteParams,
  type EducationHubKey,
  type TrialsListScreenProps,
} from './types';

type TrialCategoryFilter =
  | 'ALL'
  | 'Алгоритмы и программирование'
  | 'Электроника и навигация'
  | 'Информационная безопасность'
  | 'Анализ данных и ИИ';

const CATEGORY_OPTIONS: ReadonlyArray<{ value: TrialCategoryFilter; label: string }> = [
  { value: 'ALL', label: 'Все направления' },
  { value: 'Алгоритмы и программирование', label: 'Разработка ПО' },
  { value: 'Электроника и навигация', label: 'Навигация и БПЛА' },
  { value: 'Информационная безопасность', label: 'Кибербезопасность' },
  { value: 'Анализ данных и ИИ', label: 'Анализ данных' },
];

async function loadAllTrials(onlyRecommended?: boolean): Promise<ProfessionalTrial[]> {
  const result = await repositories.education.listTrials({
    page: 1,
    pageSize: 50,
    onlyRecommended,
  });
  return result.items;
}

export function TrialsListScreen({
  navigation: navigationProp,
  route,
}: TrialsListScreenProps = {}): React.ReactElement {
  const navigation = useResolvedEducationNav(navigationProp);
  const params = useResolvedRouteParams(route?.params);
  const { theme } = useTheme();

  const initialCategory: TrialCategoryFilter =
    params.skillTag && CATEGORY_OPTIONS.some((opt) => opt.value === params.skillTag)
      ? (params.skillTag as TrialCategoryFilter)
      : 'ALL';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<TrialCategoryFilter>(initialCategory);

  const resource = useAsyncResource(
    () => loadAllTrials(params.onlyRecommended),
    [params.onlyRecommended],
  );
  const { reload } = resource;

  useEffect(() => navigation.addListener?.('focus', reload), [navigation, reload]);

  const handleHubSelect = (key: EducationHubKey): void => {
    if (key !== 'Trials') {
      navigation.navigate(key);
    }
  };

  return (
    <Screen testID="trials-list-screen">
      <AppHeader
        title="Профпробы"
        subtitle="Практические профпробы Колледжа ГУАП для школьников 8–11 классов"
        showLogo
      />

      <HubSwitcher
        items={EDUCATION_HUB_ITEMS}
        activeKey="Trials"
        onSelect={handleHubSelect}
        testID="trials-hub-switcher"
      />

      <AsyncBoundary resource={resource} skeletonRows={4} testID="trials-list">
        {(trials) => (
          <TrialsCatalogBody
            trials={trials}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onOpenTrial={(trialId) => navigation.navigate('TrialDetail', { trialId })}
            horizontalPadding={theme.spacing[20]}
          />
        )}
      </AsyncBoundary>
    </Screen>
  );
}

interface TrialsCatalogBodyProps {
  trials: ProfessionalTrial[];
  searchQuery: string;
  onSearchChange: (text: string) => void;
  selectedCategory: TrialCategoryFilter;
  onSelectCategory: (cat: TrialCategoryFilter) => void;
  onOpenTrial: (trialId: string) => void;
  horizontalPadding: number;
}

function TrialsCatalogBody({
  trials,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  onOpenTrial,
  horizontalPadding,
}: TrialsCatalogBodyProps): React.ReactElement {
  const { theme } = useTheme();

  const filteredTrials = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return trials.filter((trial) => {
      const matchesCategory =
        selectedCategory === 'ALL' ||
        trial.skillTags.some((tag) => tag.toLowerCase() === selectedCategory.toLowerCase());
      if (!matchesCategory) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return (
        trial.title.toLowerCase().includes(normalizedQuery) ||
        trial.shortDescription.toLowerCase().includes(normalizedQuery) ||
        trial.organizationName.toLowerCase().includes(normalizedQuery) ||
        trial.skillTags.some((tag) => tag.toLowerCase().includes(normalizedQuery))
      );
    });
  }, [trials, searchQuery, selectedCategory]);

  const resetFilters = (): void => {
    onSearchChange('');
    onSelectCategory('ALL');
  };

  return (
    <AnimatedScreen style={{ flex: 1 }}>
      <FlatList
        testID="trials-flatlist"
        data={filteredTrials}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: horizontalPadding,
          paddingTop: theme.spacing[16],
          paddingBottom: 112,
          gap: theme.spacing[16],
        }}
        ListHeaderComponent={
          <View style={{ gap: theme.spacing[12], marginBottom: theme.spacing[4] }}>
            <AnimatedStaggerItem index={0}>
              <HeroBanner
                tone="indigo"
                backgroundImage={HERO_IMAGES.trials}
                eyebrow="Колледж ГУАП · 8–11 классы"
                badge={`${trials.length} программ`}
                title="Профпробы"
                subtitle="Онлайн и очные профпробы Колледжа ГУАП для школьников 8–11 классов"
                testID="trials-hero-banner"
              />
            </AnimatedStaggerItem>

            <AnimatedStaggerItem index={1} style={{ gap: theme.spacing[12] }}>
              <SearchInput
                testID="trials-search-input"
                value={searchQuery}
                onChangeText={onSearchChange}
                placeholder="Поиск профпробы или лаборатории"
              />
              <FilterChips
                testID="trials-category-chips"
                options={CATEGORY_OPTIONS}
                selected={[selectedCategory]}
                onToggle={(value) => onSelectCategory(value === selectedCategory ? 'ALL' : value)}
              />
              <View style={styles.countRow}>
                <Text variant="caption" color="textSecondary" tabular>
                  Найдено программ: {filteredTrials.length}
                </Text>
              </View>
            </AnimatedStaggerItem>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            testID="trials-empty-state"
            title="Профпробы не найдены"
            description="Попробуйте изменить поисковый запрос или выбрать другое инженерное направление"
            actionLabel="Сбросить фильтры"
            onAction={resetFilters}
          />
        }
        renderItem={({ item, index }) => {
          const statusMeta = getTrialStatusMeta(item.studentStatus);
          const formatMeta = getCourseFormatMeta(item.id);
          const enrolledCount = getEnrollmentCount(item.id);
          const isStarted =
            item.studentStatus === 'IN_PROGRESS' || item.studentStatus === 'COMPLETED';

          return (
            <AnimatedStaggerItem index={index + 2}>
              <Card
                testID={`trial-card-${item.id}`}
                padding={16}
                onPress={() => onOpenTrial(item.id)}
                accessibilityLabel={item.title}
              >
                <View style={{ gap: theme.spacing[12] }}>
                  <View style={[styles.badgeRow, { gap: theme.spacing[8] }]}>
                    <View style={[styles.badgeGroup, { gap: theme.spacing[8] }]}>
                      <Badge
                        testID={`trial-status-${item.id}`}
                        tone={statusMeta.tone}
                        showDot
                        label={statusMeta.label}
                      />
                      <Badge
                        testID={`trial-format-${item.id}`}
                        tone={formatMeta.isOnline ? 'info' : 'warning'}
                        label={formatMeta.badgeLabel}
                      />
                    </View>
                    <Badge tone="neutral" label={getEducationStageLabel(item.level)} />
                  </View>

                  <View style={{ gap: theme.spacing[4] }}>
                    <Text variant="caption" color="textSecondary">
                      {formatMeta.isOnline
                        ? item.organizationName
                        : `${item.organizationName} · Кампус ГУАП`}
                    </Text>
                    <Text variant="title" color="textPrimary">
                      {item.title}
                    </Text>
                    <Text variant="bodySmall" color="textSecondary" numberOfLines={2}>
                      {item.shortDescription}
                    </Text>
                  </View>

                  <View style={[styles.metaRow, { gap: theme.spacing[16] }]}>
                    <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                      <Users size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
                      <Text
                        testID={`trial-enrolled-${item.id}`}
                        variant="caption"
                        color="textSecondary"
                        tabular
                      >
                        {enrolledCount} участников
                      </Text>
                    </View>
                    <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                      <Clock size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
                      <Text variant="caption" color="textSecondary" tabular>
                        {item.durationHours} ч
                      </Text>
                    </View>
                    <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                      <BookOpen size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
                      <Text variant="caption" color="textSecondary" tabular>
                        {item.lessonsCount} урока
                      </Text>
                    </View>
                    <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                      <CheckCircle2
                        size={16}
                        color={theme.colors.categoryEmerald}
                        strokeWidth={1.5}
                      />
                      <Text variant="caption" color="textSecondary">
                        Практика с проверкой
                      </Text>
                    </View>
                    {item.hasCertificate ? (
                      <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                        <Award size={16} color={theme.colors.brandBlue} strokeWidth={1.5} />
                        <Text variant="caption" color="brandBlue">
                          Сертификат
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {isStarted ? (
                    <ProgressBar
                      testID={`trial-progress-${item.id}`}
                      label="Прогресс прохождения"
                      value={item.progressPercent}
                      showValue
                      height={6}
                    />
                  ) : null}
                </View>
              </Card>
            </AnimatedStaggerItem>
          );
        }}
      />
    </AnimatedScreen>
  );
}

const styles = StyleSheet.create({
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
