import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Award, BookOpen, Clock, Users } from 'lucide-react-native';
import type { ProfessionalTrial } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  EmptyState,
  FilterChips,
  HeroBanner,
  HubSwitcher,
  ProgressBar,
  Screen,
  SearchInput,
  Text,
  TrialsArt,
} from '@/components/ui';
import { repositories } from '@/services/api';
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
        title="Обучение"
        subtitle="Инженерные кейсы кафедр и партнёров ГУАП"
        rightAction={
          <Button
            testID="trials-open-courses"
            label="Курсы"
            variant="secondary"
            size="sm"
            onPress={() => navigation.navigate('Courses')}
          />
        }
      />

      <View
        style={{
          paddingBottom: theme.spacing[8],
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.colors.border,
        }}
      >
        <HubSwitcher
          items={EDUCATION_HUB_ITEMS}
          activeKey="Trials"
          onSelect={handleHubSelect}
          contentContainerStyle={{ paddingHorizontal: theme.spacing[20] }}
          testID="trials-hub-switcher"
        />
      </View>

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
    <FlatList
      testID="trials-flatlist"
      data={filteredTrials}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: horizontalPadding,
        paddingTop: theme.spacing[16],
        paddingBottom: theme.spacing[40],
        gap: theme.spacing[16],
      }}
      ListHeaderComponent={
        <View style={{ gap: theme.spacing[12], marginBottom: theme.spacing[4] }}>
          <HeroBanner
            tone="indigo"
            eyebrow="Лаборатории и R&D-центры"
            badge={`${trials.length} программ`}
            title="Профессиональные пробы ГУАП"
            subtitle="Практические задачи реальных кафедр с верифицированным сертификатом"
            artwork={<TrialsArt width={102} height={86} />}
            testID="trials-hero-banner"
          />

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
      renderItem={({ item }) => {
        const statusMeta = getTrialStatusMeta(item.studentStatus);
        const enrolledCount = getEnrollmentCount(item.id);
        const isStarted =
          item.studentStatus === 'IN_PROGRESS' || item.studentStatus === 'COMPLETED';

        return (
          <Card
            testID={`trial-card-${item.id}`}
            padding={16}
            onPress={() => onOpenTrial(item.id)}
            accessibilityLabel={item.title}
          >
            <View style={{ gap: theme.spacing[12] }}>
              <View style={[styles.badgeRow, { gap: theme.spacing[8] }]}>
                <Badge
                  testID={`trial-status-${item.id}`}
                  tone={statusMeta.tone}
                  showDot
                  label={statusMeta.label}
                />
                <Badge tone="neutral" label={getEducationStageLabel(item.level)} />
              </View>

              <View style={{ gap: theme.spacing[4] }}>
                <Text variant="caption" color="textSecondary">
                  {item.organizationName}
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
        );
      }}
    />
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
