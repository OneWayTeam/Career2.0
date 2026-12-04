import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Bookmark,
  Building2,
  CheckCircle2,
  Clock,
  GraduationCap,
  MapPin,
  Send,
  UserCheck,
} from 'lucide-react-native';
import type { Vacancy } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  IconButton,
  OfflineState,
  Screen,
  Skeleton,
  StatePanel,
  Text,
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
import { useSafeNavigation, useSafeRouteParams, useSafeToast } from './navigationHelpers';

export type VacancyDetailScreenProps = Partial<StudentMoreScreenProps<'VacancyDetail'>> & {
  vacancyId?: string;
};

const DEFAULT_VACANCY_ID = 'vac_1';

export function VacancyDetailScreen({
  navigation: propNavigation,
  route: propRoute,
  vacancyId: propVacancyId,
}: VacancyDetailScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const nav = useSafeNavigation(propNavigation);
  const routeParams = useSafeRouteParams<{ vacancyId?: string }>(propRoute);
  const { showToast } = useSafeToast();

  const targetVacancyId = propVacancyId ?? routeParams.vacancyId ?? DEFAULT_VACANCY_ID;

  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);
  const appliedRecord = useCareerStore((state) => state.appliedVacancies[targetVacancyId]);
  const applyToVacancy = useCareerStore((state) => state.applyToVacancy);

  const [vacancy, setVacancy] = useState<Vacancy | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadVacancy = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsLocked(false);
    try {
      const response = await repositories.career.listVacancies({ page: 1, pageSize: 50 });
      const found = response.items.find((item) => item.id === targetVacancyId) ?? null;
      if (!found) {
        setErrorMessage('Позиция стажировки не найдена');
      }
      setVacancy(found);
    } catch (err) {
      const normalized = normalizeError(err);
      if (normalized.code === 'FORBIDDEN') {
        setIsLocked(true);
        setErrorMessage(normalized.message);
      } else {
        setErrorMessage(normalized.message);
      }
    } finally {
      setIsLoading(false);
    }
  }, [targetVacancyId]);

  useEffect(() => {
    void loadVacancy();
  }, [loadVacancy]);

  const handleToggleSave = useCallback(async () => {
    if (!vacancy) {
      return;
    }
    try {
      const updated = await repositories.career.toggleSaveVacancy(vacancy.id);
      setVacancy(updated);
      showToast({
        message: updated.isSaved
          ? 'Стажировка добавлена в сохранённые'
          : 'Стажировка убрана из сохранённых',
        tone: 'info',
      });
    } catch (err) {
      showToast({
        message: normalizeError(err).message,
        tone: 'error',
      });
    }
  }, [showToast, vacancy]);

  const handleApply = useCallback(() => {
    if (!vacancy) {
      return;
    }
    applyToVacancy({
      vacancyId: vacancy.id,
      vacancyTitle: vacancy.title,
      employerName: vacancy.employerName,
    });
    showToast({
      message: `Отклик на стажировку в ${vacancy.employerName} записан`,
      tone: 'success',
    });
  }, [applyToVacancy, showToast, vacancy]);

  if (isOfflineDemo && !vacancy) {
    return (
      <Screen testID="vacancy-detail-screen">
        <AppHeader title="Описание позиции" onBack={nav.canGoBack() ? nav.goBack : undefined} />
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState testID="vacancy-detail-offline" onRetry={loadVacancy} />
        </View>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen testID="vacancy-detail-screen">
        <AppHeader title="Описание позиции" onBack={nav.canGoBack() ? nav.goBack : undefined} />
        <View
          testID="vacancy-detail-loading"
          style={{ padding: theme.spacing[20], gap: theme.spacing[16] }}
        >
          <Skeleton height={180} radius="lg" />
          <Skeleton height={140} radius="lg" />
          <Skeleton height={140} radius="lg" />
        </View>
      </Screen>
    );
  }

  if (isLocked) {
    return (
      <Screen testID="vacancy-detail-screen">
        <AppHeader title="Описание позиции" onBack={nav.canGoBack() ? nav.goBack : undefined} />
        <View style={{ padding: theme.spacing[20] }}>
          <StatePanel
            testID="vacancy-detail-locked"
            variant="locked"
            title="Доступ ограничен правилами витрины"
            description={errorMessage ?? undefined}
            actionLabel="Проверить статус поступления"
            onAction={() => nav.navigate('AdmissionAnalytics')}
          />
        </View>
      </Screen>
    );
  }

  if (errorMessage || !vacancy) {
    return (
      <Screen testID="vacancy-detail-screen">
        <AppHeader title="Описание позиции" onBack={nav.canGoBack() ? nav.goBack : undefined} />
        <View style={{ padding: theme.spacing[20] }}>
          <ErrorState
            testID="vacancy-detail-error"
            description={errorMessage ?? 'Вакансия не найдена'}
            onRetry={loadVacancy}
          />
        </View>
      </Screen>
    );
  }

  const enrichment = getVacancyEnrichment(vacancy);
  const isApplied = Boolean(appliedRecord);

  return (
    <Screen scroll padded testID="vacancy-detail-screen">
      <AppHeader
        title="Описание позиции"
        subtitle={vacancy.employerName}
        onBack={nav.canGoBack() ? nav.goBack : undefined}
        style={{ marginHorizontal: -theme.spacing[20] }}
        rightAction={
          <IconButton
            icon={
              <Bookmark
                size={18}
                color={vacancy.isSaved ? theme.colors.primary : theme.colors.textPrimary}
                strokeWidth={1.5}
              />
            }
            selected={vacancy.isSaved}
            accessibilityLabel={vacancy.isSaved ? 'Удалить из сохранённых' : 'Сохранить вакансию'}
            onPress={() => {
              void handleToggleSave();
            }}
            testID="vacancy-detail-save-btn"
          />
        }
      />

      <AnimatedScreen
        style={{ paddingTop: theme.spacing[20], gap: theme.spacing[24], paddingBottom: 112 }}
      >
        <Card variant="goal" padding={20}>
          <View style={[styles.badgeRow, { gap: theme.spacing[8] }]}>
            <Badge
              label={enrichment.accessRuleLabel}
              tone={enrichment.accessRuleTone}
              showDot
              testID="vacancy-detail-access-badge"
            />
            <Badge label={getFormatLabel(vacancy.format)} tone="neutral" />
            <Badge label={getEmploymentTypeLabel(vacancy.employmentType)} tone="neutral" />
          </View>

          <Text variant="section" color="textPrimary" style={{ marginTop: theme.spacing[12] }}>
            {vacancy.title}
          </Text>

          <Text
            variant="title"
            color="brandBlue"
            tabular
            style={{ marginTop: theme.spacing[8] }}
            testID="vacancy-detail-salary"
          >
            {formatSalaryRange(vacancy.salaryFromRub, vacancy.salaryToRub)}
          </Text>

          <View style={{ marginTop: theme.spacing[16], gap: theme.spacing[8] }}>
            <View style={[styles.infoRow, { gap: theme.spacing[8] }]}>
              <Building2 size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
              <Text variant="bodySmall" color="textPrimary" style={styles.flexText}>
                {vacancy.employerName}
              </Text>
            </View>
            <View style={[styles.infoRow, { gap: theme.spacing[8] }]}>
              <MapPin size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
              <Text variant="bodySmall" color="textSecondary" style={styles.flexText}>
                {vacancy.city}
              </Text>
            </View>
            <View style={[styles.infoRow, { gap: theme.spacing[8] }]}>
              <Clock size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
              <Text variant="bodySmall" color="textSecondary" style={styles.flexText}>
                {enrichment.scheduleLabel}
              </Text>
            </View>
            <View style={[styles.infoRow, { gap: theme.spacing[8] }]}>
              <UserCheck size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
              <Text variant="bodySmall" color="textSecondary" style={styles.flexText}>
                {enrichment.mentorSupport}
              </Text>
            </View>
          </View>

          <View style={{ marginTop: theme.spacing[20] }}>
            <Button
              variant={isApplied ? 'secondary' : 'primary'}
              fullWidth
              disabled={isApplied}
              label={isApplied ? 'Отклик отправлен работодателю' : 'Откликнуться на позицию'}
              leftIcon={
                isApplied ? (
                  <CheckCircle2 size={18} color={theme.colors.textDisabled} strokeWidth={1.5} />
                ) : (
                  <Send size={18} color={theme.colors.textInverse} strokeWidth={1.5} />
                )
              }
              onPress={handleApply}
              testID="vacancy-detail-apply-btn"
            />
          </View>
        </Card>

        <Card variant="surface" padding={16}>
          <Text variant="title" color="textPrimary">
            О стажировке и задачах
          </Text>
          <Text variant="body" color="textSecondary" style={{ marginTop: theme.spacing[8] }}>
            {enrichment.description}
          </Text>

          <Divider spacing={16} />

          <Text variant="label" color="textPrimary">
            Чем предстоит заниматься
          </Text>
          <View style={{ marginTop: theme.spacing[8], gap: theme.spacing[8] }}>
            {enrichment.responsibilities.map((item) => (
              <View key={item} style={[styles.bulletRow, { gap: theme.spacing[8] }]}>
                <CheckCircle2
                  size={16}
                  color={theme.colors.brandBlue}
                  strokeWidth={1.5}
                  style={{ marginTop: theme.spacing[2] }}
                />
                <Text variant="bodySmall" color="textPrimary" style={styles.flexText}>
                  {item}
                </Text>
              </View>
            ))}
          </View>

          <Divider spacing={16} />

          <Text variant="label" color="textPrimary">
            Условия для студентов и школьников ГУАП
          </Text>
          <View style={{ marginTop: theme.spacing[8], gap: theme.spacing[8] }}>
            {enrichment.conditions.map((cond) => (
              <View key={cond} style={[styles.bulletRow, { gap: theme.spacing[8] }]}>
                <CheckCircle2
                  size={16}
                  color={theme.colors.success}
                  strokeWidth={1.5}
                  style={{ marginTop: theme.spacing[2] }}
                />
                <Text variant="bodySmall" color="textSecondary" style={styles.flexText}>
                  {cond}
                </Text>
              </View>
            ))}
          </View>
        </Card>

        <Card variant="subtle" padding={16}>
          <Text variant="label" color="textPrimary">
            Требуемые компетенции
          </Text>
          <View style={[styles.badgeRow, { marginTop: theme.spacing[8], gap: theme.spacing[8] }]}>
            {vacancy.requiredSkills.map((skill) => (
              <Badge key={skill} label={skill} tone="brand" />
            ))}
          </View>

          <View style={[styles.infoRow, { marginTop: theme.spacing[16], gap: theme.spacing[8] }]}>
            <GraduationCap size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
            <Text variant="caption" color="textSecondary" style={styles.flexText} tabular>
              Рекомендовано для направлений ФГОС: {vacancy.specialtyCodes.join(', ')}
            </Text>
          </View>
        </Card>
      </AnimatedScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  flexText: {
    flex: 1,
  },
});
