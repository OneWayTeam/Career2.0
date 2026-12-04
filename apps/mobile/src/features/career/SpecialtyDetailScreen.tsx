import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  GraduationCap,
  TrendingUp,
} from 'lucide-react-native';
import type { Specialty, SpecialtyMatch } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  IconButton,
  ListItem,
  OfflineState,
  Screen,
  Skeleton,
  StatTile,
  Text,
} from '@/components/ui';
import type { StudentCatalogScreenProps } from '@/navigation';
import { normalizeError, repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import { formatRubles, getSpecialtyEnrichment } from './careerData';
import { useCareerStore } from './careerStore';
import { useSafeNavigation, useSafeRouteParams, useSafeToast } from './navigationHelpers';

export type SpecialtyDetailScreenProps = Partial<StudentCatalogScreenProps<'SpecialtyDetail'>> & {
  specialtyId?: string;
};

const DEFAULT_SPECIALTY_ID = 'spec_09_03_04';

export function SpecialtyDetailScreen({
  navigation: propNavigation,
  route: propRoute,
  specialtyId: propSpecialtyId,
}: SpecialtyDetailScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const nav = useSafeNavigation(propNavigation);
  const routeParams = useSafeRouteParams<{ specialtyId?: string }>(propRoute);
  const { showToast } = useSafeToast();

  const targetSpecialtyId = propSpecialtyId ?? routeParams.specialtyId ?? DEFAULT_SPECIALTY_ID;

  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);
  const favoriteSpecialtyIds = useCareerStore((state) => state.favoriteSpecialtyIds);
  const toggleFavoriteSpecialty = useCareerStore((state) => state.toggleFavoriteSpecialty);
  const isFavorite = favoriteSpecialtyIds.includes(targetSpecialtyId);

  const [specialty, setSpecialty] = useState<Specialty | null>(null);
  const [matchInfo, setMatchInfo] = useState<SpecialtyMatch | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [detail, matchesResult] = await Promise.all([
        repositories.career.getSpecialtyDetail(targetSpecialtyId),
        repositories.career.listSpecialties({ page: 1, pageSize: 50 }),
      ]);
      setSpecialty(detail);
      const foundMatch = matchesResult.items.find((m) => m.specialty.id === detail.id) ?? null;
      setMatchInfo(foundMatch);
    } catch (err) {
      setErrorMessage(normalizeError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [targetSpecialtyId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleToggleFavorite = useCallback(() => {
    if (!specialty) {
      return;
    }
    const added = toggleFavoriteSpecialty(specialty.id);
    showToast({
      message: added
        ? `Направление ${specialty.code} добавлено в избранное`
        : `Направление ${specialty.code} удалено из избранного`,
      tone: added ? 'success' : 'info',
    });
  }, [showToast, specialty, toggleFavoriteSpecialty]);

  if (isOfflineDemo && !specialty) {
    return (
      <Screen testID="specialty-detail-screen">
        <AppHeader title="Направление ГУАП" onBack={nav.canGoBack() ? nav.goBack : undefined} />
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState testID="specialty-detail-offline" onRetry={loadDetail} />
        </View>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen testID="specialty-detail-screen">
        <AppHeader title="Направление ГУАП" onBack={nav.canGoBack() ? nav.goBack : undefined} />
        <View
          testID="specialty-detail-loading"
          style={{ padding: theme.spacing[20], gap: theme.spacing[16] }}
        >
          <Skeleton height={160} radius="lg" />
          <Skeleton height={96} radius="lg" />
          <Skeleton height={180} radius="lg" />
        </View>
      </Screen>
    );
  }

  if (errorMessage || !specialty) {
    return (
      <Screen testID="specialty-detail-screen">
        <AppHeader title="Направление ГУАП" onBack={nav.canGoBack() ? nav.goBack : undefined} />
        <View style={{ padding: theme.spacing[20] }}>
          <ErrorState
            testID="specialty-detail-error"
            description={errorMessage ?? 'Направление подготовки не найдено'}
            onRetry={loadDetail}
          />
        </View>
      </Screen>
    );
  }

  const enrichment = getSpecialtyEnrichment(specialty);
  const levelLabel =
    specialty.level === 'VO_BACHELOR'
      ? 'Бакалавриат'
      : specialty.level === 'VO_SPECIALIST'
        ? 'Специалитет'
        : 'СПО';

  return (
    <Screen scroll padded testID="specialty-detail-screen">
      <AppHeader
        title={`Код ${specialty.code}`}
        subtitle={enrichment.instituteShort}
        onBack={nav.canGoBack() ? nav.goBack : undefined}
        style={{ marginHorizontal: -theme.spacing[20] }}
        rightAction={
          <IconButton
            icon={
              <Bookmark
                size={20}
                color={isFavorite ? theme.colors.primary : theme.colors.textPrimary}
                strokeWidth={1.75}
              />
            }
            selected={isFavorite}
            accessibilityLabel={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
            onPress={handleToggleFavorite}
            testID="specialty-header-favorite-btn"
          />
        }
      />

      <View style={{ paddingTop: theme.spacing[20], gap: theme.spacing[24] }}>
        <Card variant="goal" padding={20}>
          <View style={[styles.badgeRow, { gap: theme.spacing[8] }]}>
            <Badge label={specialty.code} tone="brand" />
            <Badge label={`${levelLabel} • ${specialty.durationYears} года`} tone="neutral" />
            {matchInfo ? (
              <Badge
                label={`Совпадение ${matchInfo.matchPercent}%`}
                tone={matchInfo.matchPercent >= 75 ? 'success' : 'info'}
                showDot
              />
            ) : null}
          </View>

          <Text variant="section" color="textPrimary" style={{ marginTop: theme.spacing[12] }}>
            {specialty.title}
          </Text>

          <View
            style={[styles.instituteRow, { marginTop: theme.spacing[8], gap: theme.spacing[8] }]}
          >
            <Building2 size={18} color={theme.colors.textSecondary} strokeWidth={1.75} />
            <Text variant="bodySmall" color="textSecondary" style={styles.flexText}>
              {specialty.instituteName}
            </Text>
          </View>

          <Text variant="body" color="textPrimary" style={{ marginTop: theme.spacing[12] }}>
            {enrichment.description}
          </Text>

          <View style={[styles.ctaRow, { marginTop: theme.spacing[20], gap: theme.spacing[12] }]}>
            <Button
              variant="primary"
              label="Рассчитать шансы"
              leftIcon={
                <Calculator size={18} color={theme.colors.textInverse} strokeWidth={1.75} />
              }
              onPress={() => nav.navigate('AdmissionCalculator', { specialtyId: specialty.id })}
              style={styles.primaryCta}
              testID="specialty-calculate-btn"
            />
            <Button
              variant={isFavorite ? 'primary' : 'secondary'}
              label={isFavorite ? 'В избранном' : 'В избранное'}
              leftIcon={
                <Bookmark
                  size={18}
                  color={isFavorite ? theme.colors.textInverse : theme.colors.textPrimary}
                  strokeWidth={1.75}
                />
              }
              onPress={handleToggleFavorite}
              testID="specialty-favorite-btn"
            />
          </View>
        </Card>

        <View style={{ gap: theme.spacing[12] }}>
          <Text variant="title" color="textPrimary">
            Проходные баллы и места
          </Text>

          <View style={[styles.statsGrid, { gap: theme.spacing[12] }]}>
            <StatTile
              label="Бюджет (ориентир)"
              value={`${specialty.cutoffScoreLastYear} б.`}
              delta={`${specialty.budgetPlaces} бюджетных мест`}
              deltaTone="success"
              style={styles.statHalf}
              testID="specialty-budget-tile"
            />
            <StatTile
              label="Контракт (ориентир)"
              value={`${enrichment.contractCutoffScore} б.`}
              delta={`${enrichment.contractPlaces} мест • ${formatRubles(enrichment.tuitionPerYearRub)}/год`}
              deltaTone="neutral"
              style={styles.statHalf}
              testID="specialty-contract-tile"
            />
          </View>

          <Button
            variant="ghost"
            size="sm"
            label="Посмотреть динамику проходных баллов 2023–2026"
            leftIcon={<TrendingUp size={16} color={theme.colors.textLink} strokeWidth={1.75} />}
            onPress={() => nav.navigate('AdmissionAnalytics', { specialtyId: specialty.id })}
            testID="specialty-open-analytics-btn"
          />
        </View>

        <View style={{ gap: theme.spacing[12] }}>
          <Text variant="title" color="textPrimary">
            Вступительные испытания ЕГЭ
          </Text>

          <Card variant="surface" padding={0} style={styles.overflowHidden}>
            {specialty.requiredExams.map((exam, idx) => (
              <ListItem
                key={exam}
                title={exam}
                subtitle={idx === 1 ? 'Предмет по выбору абитуриента' : 'Обязательный экзамен'}
                leading={<BookOpen size={20} color={theme.colors.brandBlue} strokeWidth={1.75} />}
                bordered={idx < specialty.requiredExams.length - 1}
              />
            ))}
          </Card>
        </View>

        <View style={{ gap: theme.spacing[12] }}>
          <Text variant="title" color="textPrimary">
            Ключевые компетенции программы
          </Text>

          <Card variant="subtle" padding={16}>
            <View style={[styles.badgeRow, { gap: theme.spacing[8] }]}>
              {specialty.keySkills.map((skill) => {
                const isMatched = matchInfo?.matchingSkills.includes(skill) ?? false;
                return (
                  <Badge
                    key={skill}
                    label={skill}
                    tone={isMatched ? 'success' : 'neutral'}
                    showDot={isMatched}
                  />
                );
              })}
            </View>
            {matchInfo && matchInfo.gapSkills.length > 0 ? (
              <Text
                variant="caption"
                color="textSecondary"
                style={{ marginTop: theme.spacing[12] }}
              >
                Рекомендуется усилить на профпробах: {matchInfo.gapSkills.join(', ')}
              </Text>
            ) : null}
          </Card>
        </View>

        <View style={{ gap: theme.spacing[12] }}>
          <View style={styles.sectionHeaderRow}>
            <Text variant="title" color="textPrimary">
              Карьерные перспективы выпускников
            </Text>
            <Text variant="label" color="brandBlue" tabular>
              от {formatRubles(specialty.averageJuniorSalaryRub)}
            </Text>
          </View>

          <Card variant="surface" padding={16}>
            {enrichment.careerProspects.map((prospect, index) => (
              <View key={prospect.role}>
                {index > 0 ? <Divider spacing={12} /> : null}
                <View style={[styles.prospectHeader, { gap: theme.spacing[8] }]}>
                  <Briefcase size={18} color={theme.colors.brandBlue} strokeWidth={1.75} />
                  <Text variant="label" color="textPrimary" style={styles.flexText}>
                    {prospect.role}
                  </Text>
                </View>
                <Text
                  variant="action"
                  color="success"
                  tabular
                  style={{ marginTop: theme.spacing[4], marginLeft: theme.spacing[24] }}
                >
                  {prospect.salaryRangeRub}
                </Text>
                <View
                  style={[
                    styles.instituteRow,
                    {
                      marginTop: theme.spacing[4],
                      marginLeft: theme.spacing[24],
                      gap: theme.spacing[4],
                    },
                  ]}
                >
                  <GraduationCap size={14} color={theme.colors.textSecondary} strokeWidth={1.75} />
                  <Text variant="caption" color="textSecondary" style={styles.flexText}>
                    Партнёры: {prospect.employers}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  instituteRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flexText: {
    flex: 1,
  },
  ctaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  primaryCta: {
    flex: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  statHalf: {
    flex: 1,
  },
  overflowHidden: {
    overflow: 'hidden',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  prospectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
