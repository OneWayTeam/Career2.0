import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Bookmark, Briefcase, CheckCircle2, MapPin, Send } from 'lucide-react-native';
import type { Vacancy } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  FilterChips,
  HubSwitcher,
  IconButton,
  OfflineState,
  Screen,
  SearchInput,
  Skeleton,
  StatePanel,
  Text,
  type FilterChipOption,
} from '@/components/ui';
import type { StudentMoreScreenProps } from '@/navigation';
import { normalizeError, repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import {
  formatSalaryRange,
  getEmploymentTypeLabel,
  getFormatLabel,
  getVacancyEnrichment,
} from './careerData';
import { useCareerStore } from './careerStore';
import {
  CAREER_HUB_ITEMS,
  navigateCareerHub,
  useSafeNavigation,
  useSafeRouteParams,
  useSafeToast,
} from './navigationHelpers';

export type VacanciesListScreenProps = Partial<StudentMoreScreenProps<'Vacancies'>>;

type VacancyFilterKey = 'all' | 'INTERNSHIP' | 'HYBRID' | 'REMOTE' | 'OFFICE' | 'saved';

const VACANCY_FILTER_OPTIONS: readonly FilterChipOption<VacancyFilterKey>[] = [
  { value: 'all', label: 'Все позиции' },
  { value: 'INTERNSHIP', label: 'Стажировки' },
  { value: 'HYBRID', label: 'Гибрид' },
  { value: 'REMOTE', label: 'Удалённо' },
  { value: 'OFFICE', label: 'В офисе' },
  { value: 'saved', label: 'Сохранённые' },
];

export function VacanciesListScreen({
  navigation: propNavigation,
  route: propRoute,
}: VacanciesListScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const nav = useSafeNavigation(propNavigation);
  const routeParams = useSafeRouteParams<{ onlySaved?: boolean }>(propRoute);
  const { showToast } = useSafeToast();

  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);
  const appliedVacancies = useCareerStore((state) => state.appliedVacancies);
  const applyToVacancy = useCareerStore((state) => state.applyToVacancy);

  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLockedByEnrollment, setIsLockedByEnrollment] = useState<boolean>(false);
  const [lockedMessage, setLockedMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<VacancyFilterKey>(
    routeParams.onlySaved ? 'saved' : 'all',
  );

  const loadVacancies = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsLockedByEnrollment(false);
    try {
      const response = await repositories.career.listVacancies({
        page: 1,
        pageSize: 50,
      });
      setVacancies(response.items);
    } catch (err) {
      const normalized = normalizeError(err);
      if (normalized.code === 'FORBIDDEN') {
        setIsLockedByEnrollment(true);
        setLockedMessage(normalized.message);
      } else {
        setErrorMessage(normalized.message);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVacancies();
  }, [loadVacancies]);

  const handleToggleSave = useCallback(
    async (vacancyId: string) => {
      try {
        const updated = await repositories.career.toggleSaveVacancy(vacancyId);
        setVacancies((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        showToast({
          message: updated.isSaved ? 'Позиция сохранена в закладки' : 'Позиция удалена из закладок',
          tone: 'info',
        });
      } catch (err) {
        showToast({
          message: normalizeError(err).message,
          tone: 'error',
        });
      }
    },
    [showToast],
  );

  const handleApply = useCallback(
    (vacancy: Vacancy) => {
      applyToVacancy({
        vacancyId: vacancy.id,
        vacancyTitle: vacancy.title,
        employerName: vacancy.employerName,
      });
      showToast({
        message: `Отклик отправлен в ${vacancy.employerName}`,
        tone: 'success',
      });
    },
    [applyToVacancy, showToast],
  );

  const handleFilterToggle = useCallback((next: VacancyFilterKey) => {
    setActiveFilter((prev) => (prev === next && next !== 'all' ? 'all' : next));
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setActiveFilter('all');
  }, []);

  const filteredVacancies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return vacancies.filter((vacancy) => {
      const enrichment = getVacancyEnrichment(vacancy);

      if (q) {
        const matchesSearch =
          vacancy.title.toLowerCase().includes(q) ||
          vacancy.employerName.toLowerCase().includes(q) ||
          enrichment.accessRuleLabel.toLowerCase().includes(q) ||
          vacancy.requiredSkills.some((s) => s.toLowerCase().includes(q));
        if (!matchesSearch) {
          return false;
        }
      }

      if (activeFilter === 'INTERNSHIP' && vacancy.employmentType !== 'INTERNSHIP') {
        return false;
      }
      if (
        (activeFilter === 'HYBRID' || activeFilter === 'REMOTE' || activeFilter === 'OFFICE') &&
        vacancy.format !== activeFilter
      ) {
        return false;
      }
      if (activeFilter === 'saved' && !vacancy.isSaved) {
        return false;
      }

      return true;
    });
  }, [activeFilter, searchQuery, vacancies]);

  if (isOfflineDemo && vacancies.length === 0) {
    return (
      <Screen testID="vacancies-list-screen">
        <AppHeader
          title="Стажировки и вакансии"
          onBack={nav.canGoBack() ? nav.goBack : undefined}
        />
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState testID="vacancies-offline" onRetry={loadVacancies} />
        </View>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen testID="vacancies-list-screen">
        <AppHeader
          title="Стажировки и вакансии"
          subtitle="Партнёрская витрина ГУАП"
          onBack={nav.canGoBack() ? nav.goBack : undefined}
        />
        <View
          testID="vacancies-loading"
          style={{ padding: theme.spacing[20], gap: theme.spacing[16] }}
        >
          <Skeleton height={48} radius="md" />
          <Skeleton height={36} radius="md" />
          <Skeleton height={156} radius="lg" />
          <Skeleton height={156} radius="lg" />
        </View>
      </Screen>
    );
  }

  if (isLockedByEnrollment) {
    return (
      <Screen testID="vacancies-list-screen">
        <AppHeader
          title="Стажировки и вакансии"
          subtitle="Партнёрская витрина ГУАП"
          onBack={nav.canGoBack() ? nav.goBack : undefined}
        />
        <View
          style={{
            paddingVertical: theme.spacing[8],
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: theme.colors.border,
          }}
        >
          <HubSwitcher
            items={CAREER_HUB_ITEMS}
            activeKey="Vacancies"
            onSelect={(key) => navigateCareerHub(nav, key, 'Vacancies')}
            contentContainerStyle={{ paddingHorizontal: theme.spacing[20] }}
            testID="vacancies-hub-switcher"
          />
        </View>
        <View style={{ padding: theme.spacing[20] }}>
          <StatePanel
            testID="vacancies-locked-panel"
            variant="locked"
            title="Витрина откроется после подтверждения поступления"
            description={lockedMessage}
            actionLabel="Перейти к аналитике приёма"
            onAction={() => nav.navigate('AdmissionAnalytics')}
          />
        </View>
      </Screen>
    );
  }

  if (errorMessage) {
    return (
      <Screen testID="vacancies-list-screen">
        <AppHeader
          title="Стажировки и вакансии"
          onBack={nav.canGoBack() ? nav.goBack : undefined}
        />
        <View style={{ padding: theme.spacing[20] }}>
          <ErrorState testID="vacancies-error" description={errorMessage} onRetry={loadVacancies} />
        </View>
      </Screen>
    );
  }

  const listHeader = (
    <View style={{ gap: theme.spacing[16], marginBottom: theme.spacing[16] }}>
      <SearchInput
        testID="vacancies-search-input"
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Должность, компания или навык"
      />

      <FilterChips
        testID="vacancies-format-filters"
        options={VACANCY_FILTER_OPTIONS}
        selected={[activeFilter]}
        onToggle={handleFilterToggle}
      />

      <Text variant="caption" color="textSecondary" tabular>
        Доступно предложений: {filteredVacancies.length}
      </Text>
    </View>
  );

  return (
    <Screen testID="vacancies-list-screen">
      <AppHeader
        title="Стажировки и вакансии"
        subtitle="Партнёрская витрина ГУАП"
        onBack={nav.canGoBack() ? nav.goBack : undefined}
      />

      <View
        style={{
          paddingVertical: theme.spacing[8],
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.colors.border,
        }}
      >
        <HubSwitcher
          items={CAREER_HUB_ITEMS}
          activeKey="Vacancies"
          onSelect={(key) => navigateCareerHub(nav, key, 'Vacancies')}
          contentContainerStyle={{ paddingHorizontal: theme.spacing[20] }}
          testID="vacancies-hub-switcher"
        />
      </View>

      <FlatList
        testID="vacancies-list"
        data={filteredVacancies}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing[20],
          paddingTop: theme.spacing[16],
          paddingBottom: theme.spacing[40],
        }}
        ListHeaderComponent={listHeader}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing[12] }} />}
        ListEmptyComponent={
          <EmptyState
            testID="vacancies-empty-state"
            title="Подходящих вакансий не найдено"
            description="Измените фильтр формата работы или очистите поисковый запрос"
            actionLabel="Сбросить фильтры"
            onAction={handleResetFilters}
            icon={<Briefcase size={20} color={theme.colors.textSecondary} strokeWidth={1.5} />}
          />
        }
        renderItem={({ item }) => {
          const enrichment = getVacancyEnrichment(item);
          const isApplied = Boolean(appliedVacancies[item.id]);

          return (
            <Card
              variant="surface"
              padding={16}
              onPress={() => nav.navigate('VacancyDetail', { vacancyId: item.id })}
              testID={`vacancy-card-${item.id}`}
            >
              <View style={[styles.topRow, { gap: theme.spacing[8] }]}>
                <View style={[styles.badgesWrap, { gap: theme.spacing[8] }]}>
                  <Badge
                    label={enrichment.accessRuleLabel}
                    tone={enrichment.accessRuleTone}
                    showDot
                    testID={`vacancy-access-badge-${item.id}`}
                  />
                  <Badge label={getFormatLabel(item.format)} tone="neutral" />
                  <Badge label={getEmploymentTypeLabel(item.employmentType)} tone="neutral" />
                </View>

                <IconButton
                  icon={
                    <Bookmark
                      size={18}
                      color={item.isSaved ? theme.colors.primary : theme.colors.textSecondary}
                      strokeWidth={1.5}
                    />
                  }
                  selected={item.isSaved}
                  accessibilityLabel={
                    item.isSaved ? 'Удалить вакансию из сохранённых' : 'Сохранить вакансию'
                  }
                  onPress={() => {
                    void handleToggleSave(item.id);
                  }}
                  testID={`vacancy-save-btn-${item.id}`}
                />
              </View>

              <Text variant="title" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
                {item.title}
              </Text>

              <View
                style={[styles.companyRow, { marginTop: theme.spacing[4], gap: theme.spacing[8] }]}
              >
                <MapPin size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
                <Text variant="bodySmall" color="textSecondary" style={styles.flexText}>
                  {item.employerName} · {item.city}
                </Text>
              </View>

              <Text
                variant="action"
                color="brandBlue"
                tabular
                style={{ marginTop: theme.spacing[8] }}
              >
                {formatSalaryRange(item.salaryFromRub, item.salaryToRub)}
              </Text>

              <Divider spacing={12} />

              <View style={[styles.bottomRow, { gap: theme.spacing[12] }]}>
                <Text variant="caption" color="textSecondary" style={styles.flexText}>
                  Направления: {item.specialtyCodes.join(', ')}
                </Text>

                <Button
                  size="sm"
                  variant={isApplied ? 'secondary' : 'primary'}
                  disabled={isApplied}
                  label={isApplied ? 'Отклик отправлен' : 'Откликнуться'}
                  leftIcon={
                    isApplied ? (
                      <CheckCircle2 size={16} color={theme.colors.textDisabled} strokeWidth={1.5} />
                    ) : (
                      <Send size={16} color={theme.colors.textInverse} strokeWidth={1.5} />
                    )
                  }
                  onPress={() => handleApply(item)}
                  testID={`vacancy-apply-btn-${item.id}`}
                />
              </View>
            </Card>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    flex: 1,
  },
  companyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flexText: {
    flex: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
