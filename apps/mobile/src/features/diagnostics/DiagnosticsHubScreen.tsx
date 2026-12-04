import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ClipboardList, Clock, Layers, UserRound } from 'lucide-react-native';
import type { Diagnostic, DiagnosticAttempt, DiagnosticResult } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  HERO_IMAGES,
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
    <Screen testID="diagnostics-hub-screen">
      <AppHeader title="Обучение" subtitle="Адаптивная профориентация Колледжа ГУАП" showLogo />

      <HubSwitcher
        items={DIAGNOSTICS_HUB_ITEMS}
        activeKey="Diagnostics"
        onSelect={handleHubSelect}
        testID="diagnostics-hub-switcher"
      />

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
            <AnimatedScreen>
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  padding: theme.spacing[20],
                  gap: theme.spacing[20],
                  paddingBottom: 112,
                }}
              >
                <AnimatedStaggerItem index={0}>
                  <HeroBanner
                    tone="emerald"
                    backgroundImage={HERO_IMAGES.diagnostics}
                    eyebrow="Профориентация Колледжа ГУАП"
                    badge={`v${diagnostic.version}`}
                    title="Карта инженерных склонностей"
                    subtitle="Адаптивный подбор вопросов и персональный рейтинг специальностей СПО"
                    testID="diagnostics-hero-banner"
                  />
                </AnimatedStaggerItem>

                <AnimatedStaggerItem index={1}>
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
                            7–16 адаптивных вопросов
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
                            {`Отвечено на ${answered} вопр. · адаптивный режим`}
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
                </AnimatedStaggerItem>

                <AnimatedStaggerItem index={2}>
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
                </AnimatedStaggerItem>

                <AnimatedStaggerItem index={3}>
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
                </AnimatedStaggerItem>
              </ScrollView>
            </AnimatedScreen>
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
