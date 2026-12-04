import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Award, Compass, GraduationCap, RefreshCw, Sparkles } from 'lucide-react-native';
import type { Diagnostic, DiagnosticResult, SpecialtyMatch } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  BarChart,
  Button,
  Card,
  EmptyState,
  RadarChart,
  Screen,
  Text,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  AsyncBoundary,
  SectionHeading,
  formatDateRu,
  useAsyncResource,
  useErrorToast,
} from './shared';
import {
  openSpecialtyFromDiagnostics,
  useResolvedDiagnosticsNav,
  type DiagnosticResultsScreenProps,
} from './types';

interface ResultsData {
  diagnostic: Diagnostic;
  result: DiagnosticResult | null;
  specialtyMatches: SpecialtyMatch[];
}

async function loadResults(): Promise<ResultsData> {
  const [{ diagnostic }, result, specialtiesPage] = await Promise.all([
    repositories.diagnostics.getActiveDiagnostic(),
    repositories.diagnostics.getLatestResult(),
    repositories.career.listSpecialties({ page: 1, pageSize: 20 }),
  ]);
  return {
    diagnostic,
    result,
    specialtyMatches: specialtiesPage.items,
  };
}

function shortenAxisLabel(name: string): string {
  const firstWord = name.split(' ')[0] ?? name;
  return firstWord.length > 12 ? `${firstWord.slice(0, 11)}.` : firstWord;
}

export function DiagnosticResultsScreen({
  navigation: navigationProp,
  route,
}: DiagnosticResultsScreenProps = {}): React.ReactElement {
  const navigation = useResolvedDiagnosticsNav(navigationProp);
  const { theme } = useTheme();
  const showError = useErrorToast();
  const resultId = route?.params?.resultId;
  const resource = useAsyncResource(loadResults, [resultId]);
  const [retaking, setRetaking] = useState(false);

  const handleRetake = useCallback(
    async (diagnosticId: string) => {
      setRetaking(true);
      try {
        const attempt = await repositories.diagnostics.startAttempt(diagnosticId);
        navigation.navigate('DiagnosticRunner', {
          diagnosticId,
          attemptId: attempt.id,
        });
      } catch (error: unknown) {
        showError(error);
      } finally {
        setRetaking(false);
      }
    },
    [navigation, showError],
  );

  return (
    <Screen testID="diagnostic-results-screen" scroll>
      <AppHeader
        title="Результаты диагностики"
        subtitle="Инженерно-цифровой профиль ГУАП"
        onBack={() => navigation.goBack()}
      />
      <AsyncBoundary resource={resource} skeletonRows={4} testID="diagnostic-results">
        {({ diagnostic, result, specialtyMatches }) => {
          if (!result) {
            return (
              <View style={{ padding: theme.spacing[20] }}>
                <EmptyState
                  testID="diagnostic-results-empty"
                  title="Результаты пока не сформированы"
                  description="Ответьте на вопросы диагностики, чтобы увидеть радар компетенций и подходящие направления ГУАП"
                  actionLabel="Начать диагностику"
                  onAction={() => void handleRetake(diagnostic.id)}
                />
              </View>
            );
          }

          return (
            <ResultsBody
              diagnostic={diagnostic}
              result={result}
              specialtyMatches={specialtyMatches}
              retaking={retaking}
              onRetake={() => void handleRetake(diagnostic.id)}
              onOpenSpecialty={(specialtyId) =>
                openSpecialtyFromDiagnostics(navigation, specialtyId)
              }
              onOpenSkills={() => navigation.navigate('Skills')}
            />
          );
        }}
      </AsyncBoundary>
    </Screen>
  );
}

interface ResultsBodyProps {
  diagnostic: Diagnostic;
  result: DiagnosticResult;
  specialtyMatches: SpecialtyMatch[];
  retaking: boolean;
  onRetake: () => void;
  onOpenSpecialty: (specialtyId: string) => void;
  onOpenSkills: () => void;
}

function ResultsBody({
  result,
  specialtyMatches,
  retaking,
  onRetake,
  onOpenSpecialty,
  onOpenSkills,
}: ResultsBodyProps): React.ReactElement {
  const { theme } = useTheme();

  const radarAxes = useMemo(
    () =>
      result.skillProfile.hardSkills.slice(0, 6).map((skill) => ({
        label: shortenAxisLabel(skill.name),
        value: skill.score,
        target: 80,
      })),
    [result.skillProfile.hardSkills],
  );

  const barData = useMemo(
    () =>
      [...result.skillProfile.hardSkills]
        .sort((a, b) => b.score - a.score)
        .map((skill, idx) => ({
          label: skill.name,
          value: skill.score,
          tone: idx === 0 ? ('positive' as const) : ('primary' as const),
        })),
    [result.skillProfile.hardSkills],
  );

  const matchedSpecialties = useMemo(() => {
    const recommendedSet = new Set(result.recommendedSpecialtyIds);
    const prioritized = specialtyMatches.filter((item) => recommendedSet.has(item.specialty.id));
    return prioritized.length > 0 ? prioritized : specialtyMatches.slice(0, 3);
  }, [result.recommendedSpecialtyIds, specialtyMatches]);

  return (
    <View style={{ padding: theme.spacing[20], gap: theme.spacing[24] }}>
      <Card variant="goal" padding={20} testID="results-summary-card">
        <View style={{ gap: theme.spacing[12] }}>
          <View style={[styles.rowBetween, { gap: theme.spacing[8] }]}>
            <Badge tone="success" showDot label="Профиль рассчитан" />
            <Text variant="caption" color="textSecondary" tabular>
              {formatDateRu(result.calculatedAt)}
            </Text>
          </View>
          <Text variant="title" color="textPrimary">
            {result.summary}
          </Text>
          <View style={[styles.strengthsWrap, { gap: theme.spacing[8] }]}>
            {result.skillProfile.dominantTracks.map((track) => (
              <Badge
                key={track}
                tone="brand"
                label={track}
                icon={<Award size={14} color={theme.colors.brandBlue} strokeWidth={1.75} />}
              />
            ))}
          </View>
        </View>
      </Card>

      <View>
        <SectionHeading title="Карта компетенций" caption="Шкала 0–100" />
        <Card padding={16}>
          <RadarChart
            testID="results-radar-chart"
            axes={radarAxes}
            maxValue={100}
            size={248}
            accessibilityLabel="Радар компетенций"
          />
        </Card>
      </View>

      <View>
        <SectionHeading title="Баллы по направлениям" caption="Топ навыков" />
        <Card padding={16}>
          <BarChart
            testID="results-bar-chart"
            data={barData}
            maxValue={100}
            unit="%"
            accessibilityLabel="Распределение баллов по инженерным навыкам"
          />
        </Card>
      </View>

      <View>
        <SectionHeading
          title="Подходящие специальности ГУАП"
          caption={`${matchedSpecialties.length} направления`}
        />
        <View style={{ gap: theme.spacing[12] }}>
          {matchedSpecialties.map(({ specialty, matchPercent, matchingSkills }) => (
            <Card key={specialty.id} padding={16} testID={`matched-specialty-${specialty.id}`}>
              <View style={{ gap: theme.spacing[12] }}>
                <View style={[styles.rowBetween, { gap: theme.spacing[8] }]}>
                  <Badge tone="brand" label={specialty.code} />
                  <Badge
                    tone={matchPercent >= 75 ? 'success' : 'info'}
                    label={`Совпадение ${matchPercent}%`}
                  />
                </View>

                <View style={{ gap: theme.spacing[4] }}>
                  <Text variant="title" color="textPrimary">
                    {specialty.title}
                  </Text>
                  <Text variant="caption" color="textSecondary">
                    {specialty.instituteName}
                  </Text>
                </View>

                <View style={[styles.metricsRow, { gap: theme.spacing[16] }]}>
                  <View style={[styles.metricItem, { gap: theme.spacing[4] }]}>
                    <GraduationCap
                      size={16}
                      color={theme.colors.textSecondary}
                      strokeWidth={1.75}
                    />
                    <Text variant="caption" color="textSecondary" tabular>
                      Проходной: {specialty.cutoffScoreLastYear}
                    </Text>
                  </View>
                  <View style={[styles.metricItem, { gap: theme.spacing[4] }]}>
                    <Compass size={16} color={theme.colors.textSecondary} strokeWidth={1.75} />
                    <Text variant="caption" color="textSecondary" tabular>
                      Бюджетных мест: {specialty.budgetPlaces}
                    </Text>
                  </View>
                </View>

                {matchingSkills.length > 0 ? (
                  <Text variant="caption" color="textSecondary" numberOfLines={2}>
                    Ключевые совпадения: {matchingSkills.join(', ')}
                  </Text>
                ) : null}

                <Button
                  testID={`open-specialty-${specialty.id}`}
                  label="Подробнее о специальности"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  onPress={() => onOpenSpecialty(specialty.id)}
                />
              </View>
            </Card>
          ))}
        </View>
      </View>

      <View style={{ gap: theme.spacing[12] }}>
        <Button
          testID="results-open-skills"
          label="Открыть профиль навыков"
          fullWidth
          leftIcon={<Sparkles size={18} color={theme.colors.textInverse} strokeWidth={1.75} />}
          onPress={onOpenSkills}
        />
        <Button
          testID="results-retake"
          label="Пройти диагностику заново"
          variant="secondary"
          fullWidth
          loading={retaking}
          leftIcon={<RefreshCw size={18} color={theme.colors.textPrimary} strokeWidth={1.75} />}
          onPress={onRetake}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  strengthsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
