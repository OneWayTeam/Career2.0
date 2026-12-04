import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Award, BookOpen, Clock } from 'lucide-react-native';
import type { EducationStage, ProfessionalTrial } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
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
  getTrialStatusMeta,
  useAsyncResource,
} from './shared';
import {
  EDUCATION_HUB_ITEMS,
  useResolvedEducationNav,
  type CoursesCatalogScreenProps,
  type EducationHubKey,
} from './types';

type LevelFilter = 'ALL' | EducationStage;
type CategoryFilter =
  | 'ALL'
  | 'Системное проектирование'
  | 'Электроника и навигация'
  | 'Информационная безопасность'
  | 'Анализ данных и ИИ';

const LEVEL_OPTIONS: ReadonlyArray<{ value: LevelFilter; label: string }> = [
  { value: 'ALL', label: 'Все уровни' },
  { value: 'SCHOOL', label: '8–11 класс' },
  { value: 'SPO', label: 'СПО' },
  { value: 'VO', label: 'Бакалавриат' },
];

const CATEGORY_OPTIONS: ReadonlyArray<{ value: CategoryFilter; label: string }> = [
  { value: 'ALL', label: 'Все кафедры' },
  { value: 'Системное проектирование', label: 'Архитектура систем' },
  { value: 'Электроника и навигация', label: 'Аэрокосмос и БПЛА' },
  { value: 'Информационная безопасность', label: 'Кибербезопасность' },
  { value: 'Анализ данных и ИИ', label: 'ИИ и данные' },
];

async function loadCoursesCatalog(): Promise<ProfessionalTrial[]> {
  const response = await repositories.education.listTrials({
    page: 1,
    pageSize: 50,
  });
  return response.items;
}

export function CoursesCatalogScreen({
  navigation: navigationProp,
}: CoursesCatalogScreenProps = {}): React.ReactElement {
  const navigation = useResolvedEducationNav(navigationProp);
  const { theme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');

  const resource = useAsyncResource(loadCoursesCatalog, []);
  const { reload } = resource;

  useEffect(() => navigation.addListener?.('focus', reload), [navigation, reload]);

  const handleHubSelect = (key: EducationHubKey): void => {
    if (key !== 'Courses') {
      navigation.navigate(key);
    }
  };

  return (
    <Screen testID="courses-catalog-screen">
      <AppHeader
        title="Каталог курсов ГУАП"
        subtitle="Образовательные модули и практикумы"
        onBack={navigation.canGoBack?.() ? () => navigation.goBack() : undefined}
      />

      <View
        style={{
          paddingVertical: theme.spacing[8],
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.colors.border,
        }}
      >
        <HubSwitcher
          items={EDUCATION_HUB_ITEMS}
          activeKey="Courses"
          onSelect={handleHubSelect}
          contentContainerStyle={{ paddingHorizontal: theme.spacing[20] }}
          testID="courses-hub-switcher"
        />
      </View>

      <AsyncBoundary resource={resource} skeletonRows={4} testID="courses-catalog">
        {(courses) => (
          <CoursesCatalogBody
            courses={courses}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            levelFilter={levelFilter}
            onLevelChange={setLevelFilter}
            categoryFilter={categoryFilter}
            onCategoryChange={setCategoryFilter}
            onOpenCourse={(courseId) => navigation.navigate('CourseDetail', { courseId })}
            horizontalPadding={theme.spacing[20]}
          />
        )}
      </AsyncBoundary>
    </Screen>
  );
}

interface CoursesCatalogBodyProps {
  courses: ProfessionalTrial[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  levelFilter: LevelFilter;
  onLevelChange: (level: LevelFilter) => void;
  categoryFilter: CategoryFilter;
  onCategoryChange: (category: CategoryFilter) => void;
  onOpenCourse: (courseId: string) => void;
  horizontalPadding: number;
}

function CoursesCatalogBody({
  courses,
  searchQuery,
  onSearchChange,
  levelFilter,
  onLevelChange,
  categoryFilter,
  onCategoryChange,
  onOpenCourse,
  horizontalPadding,
}: CoursesCatalogBodyProps): React.ReactElement {
  const { theme } = useTheme();

  const enrolledSummary = useMemo(() => {
    const enrolled = courses.filter(
      (course) => course.studentStatus === 'IN_PROGRESS' || course.studentStatus === 'COMPLETED',
    );
    if (enrolled.length === 0) {
      return { count: 0, averageProgress: 0 };
    }
    const sum = enrolled.reduce((acc, item) => acc + item.progressPercent, 0);
    return {
      count: enrolled.length,
      averageProgress: Math.round(sum / enrolled.length),
    };
  }, [courses]);

  const filteredCourses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return courses.filter((course) => {
      if (levelFilter !== 'ALL' && course.level !== levelFilter) {
        return false;
      }
      if (
        categoryFilter !== 'ALL' &&
        !course.skillTags.some((tag) => tag.toLowerCase() === categoryFilter.toLowerCase())
      ) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        course.title.toLowerCase().includes(query) ||
        course.shortDescription.toLowerCase().includes(query) ||
        course.organizationName.toLowerCase().includes(query) ||
        course.skillTags.some((tag) => tag.toLowerCase().includes(query))
      );
    });
  }, [courses, searchQuery, levelFilter, categoryFilter]);

  const resetFilters = (): void => {
    onSearchChange('');
    onLevelChange('ALL');
    onCategoryChange('ALL');
  };

  return (
    <FlatList
      testID="courses-flatlist"
      data={filteredCourses}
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
            eyebrow="Образовательная экосистема"
            badge={
              enrolledSummary.count > 0
                ? `Активно: ${enrolledSummary.count}`
                : `${courses.length} курсов`
            }
            title="Модули и практикумы ГУАП"
            subtitle="Инженерная подготовка для школьников, студентов СПО и абитуриентов"
            artwork={<TrialsArt width={102} height={86} />}
            testID="courses-hero-banner"
          />

          {enrolledSummary.count > 0 ? (
            <Card variant="subtle" padding={16} testID="enrolled-summary-card">
              <View style={{ gap: theme.spacing[8] }}>
                <View style={styles.rowBetween}>
                  <Text variant="label" color="textPrimary">
                    Моё обучение в ГУАП
                  </Text>
                  <Text variant="caption" color="textSecondary" tabular>
                    Активных курсов: {enrolledSummary.count}
                  </Text>
                </View>
                <ProgressBar
                  testID="courses-overall-progress"
                  label="Средний прогресс по выбранным курсам"
                  value={enrolledSummary.averageProgress}
                  showValue
                />
              </View>
            </Card>
          ) : null}

          <SearchInput
            testID="courses-search-input"
            value={searchQuery}
            onChangeText={onSearchChange}
            placeholder="Поиск курса по названию или навыку"
          />

          <FilterChips
            testID="courses-level-chips"
            options={LEVEL_OPTIONS}
            selected={[levelFilter]}
            onToggle={(val) => onLevelChange(val === levelFilter ? 'ALL' : val)}
          />

          <FilterChips
            testID="courses-category-chips"
            options={CATEGORY_OPTIONS}
            selected={[categoryFilter]}
            onToggle={(val) => onCategoryChange(val === categoryFilter ? 'ALL' : val)}
          />
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          testID="courses-empty-state"
          title="Курсы по запросу не найдены"
          description="Измените параметры поиска или сбросьте фильтры уровня и направления"
          actionLabel="Сбросить фильтры"
          onAction={resetFilters}
        />
      }
      renderItem={({ item }) => {
        const statusMeta = getTrialStatusMeta(item.studentStatus);
        const isEnrolled =
          item.studentStatus === 'IN_PROGRESS' || item.studentStatus === 'COMPLETED';

        return (
          <Card
            testID={`course-card-${item.id}`}
            padding={16}
            onPress={() => onOpenCourse(item.id)}
            accessibilityLabel={item.title}
          >
            <View style={{ gap: theme.spacing[12] }}>
              <View style={[styles.rowBetween, { gap: theme.spacing[8] }]}>
                <Badge tone="brand" label={getEducationStageLabel(item.level)} />
                <Badge tone={statusMeta.tone} showDot label={statusMeta.label} />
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
                  <BookOpen size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
                  <Text variant="caption" color="textSecondary" tabular>
                    {item.lessonsCount} модулей
                  </Text>
                </View>
                <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                  <Clock size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
                  <Text variant="caption" color="textSecondary" tabular>
                    {item.durationHours} ч
                  </Text>
                </View>
                {item.hasCertificate ? (
                  <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                    <Award size={16} color={theme.colors.brandBlue} strokeWidth={1.5} />
                    <Text variant="caption" color="brandBlue">
                      Сертификат ГУАП
                    </Text>
                  </View>
                ) : null}
              </View>

              {isEnrolled ? (
                <ProgressBar
                  testID={`course-progress-${item.id}`}
                  label="Освоено материала"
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
  rowBetween: {
    flexDirection: 'row',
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
