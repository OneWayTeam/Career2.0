import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ClipboardList, Clock, Layers, UserRound } from 'lucide-react-native';
import type { Diagnostic, DiagnosticAttempt, DiagnosticResult } from '@career-nav/shared-types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DiagnosticsArt,
  Divider,
  HeroBanner,
  HubSwitcher,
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
  DIAGNOSTICS_HUB_ITEMS,
  useResolvedDiagnosticsNav,
  type DiagnosticsHubKey,
  type DiagnosticsScreenProps,
} from './types';

interface HubData {
  diagnostic: Diagnostic;
  attempt: DiagnosticAttempt | null;
  result: DiagnosticResult | null;
}

async function loadHub(): Promise<HubData> {
  const [{ diagnostic }, attempt, result] = await Promise.all([
    repositories.diagnostics.getActiveDiagnostic(),
    repositories.diagnostics.getCurrentAttempt(),
    repositories.diagnostics.getLatestResult(),
  ]);
  return { diagnostic, attempt, result };
}

export function DiagnosticsHubScreen({
  navigation: navigationProp,
}: DiagnosticsScreenProps = {}): React.ReactElement {
  const navigation = useResolvedDiagnosticsNav(navigationProp);
  const { theme } = useTheme();
  const resource = useAsyncResource(loadHub, []);
  const showError = useErrorToast();
  const [starting, setStarting] = useState(false);
  const { reload } = resource;

  useEffect(() => navigation.addListener?.('focus', reload), [navigation, reload]);

  const startNew = useCallback(
    async (diagnosticId: string) => {
      setStarting(true);
      try {
        const attempt = await repositories.diagnostics.startAttempt(diagnosticId);
        navigation.navigate('DiagnosticRunner', { diagnosticId, attemptId: attempt.id });
      } catch (error: unknown) {
        showError(error);
      } finally {
        setStarting(false);
      }
    },
    [navigation, showError],
  );

  const handleHubSelect = (key: DiagnosticsHubKey): void => {
    if (key !== 'Diagnostics') {
      navigation.navigate(key);
    }
  };

  return (
    <Screen testID="diagnostics-hub-screen" scroll>
      <AppHeader
        title="Диагностика"
        subtitle="Профориентация ГУАП"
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
          items={DIAGNOSTICS_HUB_ITEMS}
          activeKey="Diagnostics"
          onSelect={handleHubSelect}
          contentContainerStyle={{ paddingHorizontal: theme.spacing[20] }}
          testID="diagnostics-hub-switcher"
        />
      </View>

      <AsyncBoundary resource={resource} skeletonRows={3} testID="diagnostics-hub">
        {({ diagnostic, attempt, result }) => {
          const answered = attempt?.answers.length ?? 0;
          const statusBadge = attempt ? (
            <Badge testID="diagnostic-status" tone="warning" showDot label="В процессе" />
          ) : result ? (
            <Badge testID="diagnostic-status" tone="success" showDot label="Пройдена" />
          ) : (
            <Badge testID="diagnostic-status" tone="neutral" showDot label="Не пройдена" />
          );

          return (
            <View style={{ padding: theme.spacing[20], gap: theme.spacing[20] }}>
              <HeroBanner
                tone="emerald"
                eyebrow="Профориентация ГУАП"
                badge={`v${diagnostic.version}`}
                title="Карта инженерных склонностей"
                subtitle="Анализ сильных компетенций и персональный подбор направлений бакалавриата"
                artwork={<DiagnosticsArt width={102} height={88} />}
                testID="diagnostics-hero-banner"
              />

              <Card variant="goal" padding={20} testID="diagnostic-card">
                <View style={{ gap: theme.spacing[12] }}>
                  {statusBadge}
                  <Text variant="section" color="textPrimary">
                    {diagnostic.title}
                  </Text>
                  <Text variant="bodySmall" color="textSecondary">
                    {diagnostic.description}
                  </Text>
                  <View style={[styles.metaRow, { gap: theme.spacing[16] }]}>
                    <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                      <ClipboardList
                        size={18}
                        color={theme.colors.textSecondary}
                        strokeWidth={1.5}
                      />
                      <Text variant="caption" color="textSecondary" tabular>
                        {diagnostic.questionCount} вопросов
                      </Text>
                    </View>
                    <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                      <Clock size={18} color={theme.colors.textSecondary} strokeWidth={1.5} />
                      <Text variant="caption" color="textSecondary" tabular>
                        около {diagnostic.estimatedMinutes} минут
                      </Text>
                    </View>
                    <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                      <Layers size={18} color={theme.colors.textSecondary} strokeWidth={1.5} />
                      <Text variant="caption" color="textSecondary" tabular>
                        версия {diagnostic.version}
                      </Text>
                    </View>
                  </View>

                  {attempt ? (
                    <View style={{ gap: theme.spacing[8] }}>
                      <Text variant="bodySmall" color="textSecondary" tabular>
                        Отвечено на {answered} из {diagnostic.questionCount}
                      </Text>
                      <Button
                        testID="diagnostic-continue"
                        label="Продолжить"
                        fullWidth
                        onPress={() =>
                          navigation.navigate('DiagnosticRunner', {
                            diagnosticId: diagnostic.id,
                            attemptId: attempt.id,
                          })
                        }
                      />
                    </View>
                  ) : result ? (
                    <View style={{ gap: theme.spacing[8] }}>
                      <Button
                        testID="diagnostic-view-results"
                        label="Посмотреть результаты"
                        fullWidth
                        onPress={() =>
                          navigation.navigate('DiagnosticResults', { resultId: result.id })
                        }
                      />
                      <Button
                        testID="diagnostic-retake"
                        label="Пройти заново"
                        variant="secondary"
                        fullWidth
                        loading={starting}
                        onPress={() => void startNew(diagnostic.id)}
                      />
                    </View>
                  ) : (
                    <Button
                      testID="diagnostic-start"
                      label="Начать диагностику"
                      fullWidth
                      loading={starting}
                      onPress={() => void startNew(diagnostic.id)}
                    />
                  )}
                </View>
              </Card>

              <View>
                <SectionHeading title="Прошлые попытки" />
                {result ? (
                  <Card padding={16} testID="diagnostic-last-result">
                    <View style={{ gap: theme.spacing[8] }}>
                      <Text variant="label" color="textPrimary" tabular>
                        {formatDateRu(result.calculatedAt)}
                      </Text>
                      <Text variant="bodySmall" color="textSecondary">
                        {result.summary}
                      </Text>
                      <Divider />
                      <Text variant="caption" color="textSecondary" tabular>
                        Рекомендовано специальностей: {result.recommendedSpecialtyIds.length}
                      </Text>
                    </View>
                  </Card>
                ) : (
                  <Text variant="bodySmall" color="textSecondary" testID="diagnostic-no-attempts">
                    Завершённых попыток пока нет — результаты появятся после первой диагностики
                  </Text>
                )}
              </View>

              <Button
                testID="diagnostic-open-skills"
                label="Профиль навыков"
                variant="secondary"
                fullWidth
                leftIcon={
                  <UserRound size={18} color={theme.colors.textPrimary} strokeWidth={1.5} />
                }
                onPress={() => navigation.navigate('Skills')}
              />
            </View>
          );
        }}
      </AsyncBoundary>
    </Screen>
  );
}

const styles = StyleSheet.create({
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
