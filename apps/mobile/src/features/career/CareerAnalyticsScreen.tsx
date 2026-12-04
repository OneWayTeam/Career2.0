import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Briefcase } from 'lucide-react-native';
import type { CareerMarketOverview, Specialty } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Badge,
  BarChart,
  Button,
  Card,
  Divider,
  ErrorState,
  HubSwitcher,
  OfflineState,
  ProgressBar,
  Screen,
  SegmentedTabs,
  Skeleton,
  StatTile,
  Text,
  type BarChartDatum,
} from '@/components/ui';
import type { StudentMoreScreenProps } from '@/navigation';
import { normalizeError, repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import { formatRubles } from './careerData';
import { CAREER_HUB_ITEMS, navigateCareerHub, useSafeNavigation } from './navigationHelpers';

export type CareerAnalyticsScreenProps = Partial<StudentMoreScreenProps<'CareerAnalytics'>>;

interface SkillDemandItem {
  skill: string;
  sharePercent: number;
  vacanciesHint: string;
}

const SKILL_DEMAND_BREAKDOWN: readonly SkillDemandItem[] = [
  {
    skill: 'Алгоритмы, TypeScript и Python',
    sharePercent: 86,
    vacanciesHint: 'Востребовано в 86% стажировок ИТ-партнёров ГУАП',
  },
  {
    skill: 'Системное проектирование и REST API',
    sharePercent: 74,
    vacanciesHint: 'Базовое требование для инженерных центров СПб',
  },
  {
    skill: 'Анализ данных и прикладной ML',
    sharePercent: 68,
    vacanciesHint: 'Быстрорастущий сегмент R&D-лабораторий',
  },
  {
    skill: 'Информационная безопасность (SOC / AppSec)',
    sharePercent: 62,
    vacanciesHint: 'Высокий дефицит кадров в защищённых системах',
  },
  {
    skill: 'Бортовая навигация, телеметрия и IoT',
    sharePercent: 54,
    vacanciesHint: 'Профильная специализация АО «Геоскан» и НПП «Радар ммс»',
  },
];

export function CareerAnalyticsScreen({
  navigation: propNavigation,
}: CareerAnalyticsScreenProps): React.ReactElement {
  const { theme } = useTheme();
  const nav = useSafeNavigation(propNavigation);
  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);

  const [overview, setOverview] = useState<CareerMarketOverview | null>(null);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadMarket = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [marketRes, specsRes] = await Promise.all([
        repositories.career.getCareerMarketOverview(),
        repositories.career.listSpecialties({ page: 1, pageSize: 50 }),
      ]);
      setOverview(marketRes);
      setSpecialties(specsRes.items.map((i) => i.specialty));
    } catch (err) {
      setErrorMessage(normalizeError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMarket();
  }, [loadMarket]);

  const salaryChartData = useMemo<BarChartDatum[]>(() => {
    return specialties.map((spec) => ({
      label: `${spec.code} • ${spec.title.slice(0, 22)}${spec.title.length > 22 ? '…' : ''}`,
      value: Math.round(spec.averageJuniorSalaryRub / 1000),
      target: Math.round((spec.averageJuniorSalaryRub * 1.65) / 1000),
      tone: spec.averageJuniorSalaryRub >= 110000 ? 'positive' : 'primary',
    }));
  }, [specialties]);

  const hubHeader = (
    <>
      <AppHeader title="Карьера" subtitle="Зарплаты выпускников и спрос в СПб" showLogo />
      <HubSwitcher
        items={CAREER_HUB_ITEMS}
        activeKey="Analytics"
        onSelect={(key) => navigateCareerHub(nav, key)}
        testID="career-analytics-hub-switcher"
      />
    </>
  );

  if (isOfflineDemo && !overview) {
    return (
      <Screen testID="career-analytics-screen">
        {hubHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <OfflineState testID="career-analytics-offline" onRetry={loadMarket} />
        </View>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen testID="career-analytics-screen">
        {hubHeader}
        <View
          testID="career-analytics-loading"
          style={{ padding: theme.spacing[20], gap: theme.spacing[16] }}
        >
          <Skeleton height={112} radius="lg" />
          <Skeleton height={240} radius="lg" />
          <Skeleton height={200} radius="lg" />
        </View>
      </Screen>
    );
  }

  if (errorMessage || !overview) {
    return (
      <Screen testID="career-analytics-screen">
        {hubHeader}
        <View style={{ padding: theme.spacing[20] }}>
          <ErrorState
            testID="career-analytics-error"
            description={errorMessage ?? 'Не удалось загрузить обзор рынка труда'}
            onRetry={loadMarket}
          />
        </View>
      </Screen>
    );
  }

  const totalOpenVacancies = overview.topDemandTracks.reduce(
    (sum, track) => sum + track.openVacanciesCount,
    0,
  );
  const avgGrowth =
    overview.topDemandTracks.length > 0
      ? Math.round(
          overview.topDemandTracks.reduce((sum, track) => sum + track.yoyGrowthPercent, 0) /
            overview.topDemandTracks.length,
        )
      : 0;

  return (
    <Screen testID="career-analytics-screen">
      {hubHeader}

      <AnimatedScreen>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing[20],
            paddingTop: theme.spacing[20],
            gap: theme.spacing[24],
            paddingBottom: 112,
          }}
        >
          <AnimatedStaggerItem index={0} style={{ gap: theme.spacing[16] }}>
            <SegmentedTabs
              testID="career-analytics-mode-tabs"
              options={[
                { value: 'admission', label: 'Приём и аттестат' },
                { value: 'career', label: 'Рынок труда СПб' },
              ]}
              value="career"
              onChange={(next) => {
                if (next === 'admission') {
                  nav.navigate('AdmissionAnalytics');
                }
              }}
            />
            <View style={[styles.tilesRow, { gap: theme.spacing[12] }]}>
              <StatTile
                label="Открытых вакансий СПб"
                value={totalOpenVacancies}
                delta="инженерный и ИТ-сектор"
                deltaTone="neutral"
                style={styles.tileHalf}
                testID="market-vacancies-tile"
              />
              <StatTile
                label="Рост спроса за год"
                value={`+${avgGrowth}%`}
                delta="по партнёрским трекам ГУАП"
                deltaTone="success"
                style={styles.tileHalf}
                testID="market-growth-tile"
              />
            </View>
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={1}>
            <Card variant="surface" padding={16}>
              <View style={styles.flexText}>
                <Text variant="title" color="textPrimary">
                  Стартовые зарплаты по направлениям ГУАП
                </Text>
                <Text
                  variant="caption"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[4] }}
                >
                  Полоса — старт Junior, вертикальная засечка — ориентир через 1.5–2 года
                </Text>
              </View>

              <View style={{ marginTop: theme.spacing[16] }}>
                <BarChart
                  testID="career-salary-chart"
                  orientation="horizontal"
                  unit=" тыс. ₽"
                  data={salaryChartData}
                  accessibilityLabel="Зарплатные ориентиры выпускников ГУАП по направлениям"
                />
              </View>
            </Card>
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={2} style={{ gap: theme.spacing[12] }}>
            <Text variant="title" color="textPrimary">
              Индикаторы спроса по отраслям
            </Text>

            {overview.topDemandTracks.map((track) => (
              <Card
                key={track.trackName}
                variant="surface"
                padding={16}
                testID={`demand-track-${track.trackName}`}
              >
                <View style={[styles.trackTopRow, { gap: theme.spacing[8] }]}>
                  <Text variant="label" color="textPrimary" style={styles.flexText}>
                    {track.trackName}
                  </Text>
                  <Badge label={`+${track.yoyGrowthPercent}% в год`} tone="success" showDot />
                </View>

                <Text
                  variant="caption"
                  color="textSecondary"
                  tabular
                  style={{ marginTop: theme.spacing[4] }}
                >
                  Активных позиций в регионе: {track.openVacanciesCount}
                </Text>

                <Divider spacing={12} />

                <View style={[styles.gradesRow, { gap: theme.spacing[8] }]}>
                  <View style={styles.gradeCell}>
                    <Text variant="caption" color="textSecondary">
                      Junior
                    </Text>
                    <Text variant="action" color="textPrimary" tabular>
                      {formatRubles(track.juniorSalaryRub)}
                    </Text>
                  </View>
                  <View style={styles.gradeCell}>
                    <Text variant="caption" color="textSecondary">
                      Middle
                    </Text>
                    <Text variant="action" color="brandBlue" tabular>
                      {formatRubles(track.middleSalaryRub)}
                    </Text>
                  </View>
                  <View style={styles.gradeCellEnd}>
                    <Text variant="caption" color="textSecondary">
                      Senior
                    </Text>
                    <Text variant="action" color="textPrimary" tabular>
                      {formatRubles(track.seniorSalaryRub)}
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={3}>
            <Card variant="goal" padding={16} testID="skill-demand-card">
              <Text variant="title" color="textPrimary">
                Востребованность компетенций у работодателей
              </Text>

              <View style={{ marginTop: theme.spacing[16], gap: theme.spacing[16] }}>
                {SKILL_DEMAND_BREAKDOWN.map((item) => (
                  <View key={item.skill} style={{ gap: theme.spacing[4] }}>
                    <ProgressBar
                      label={item.skill}
                      value={item.sharePercent}
                      showValue
                      tone={item.sharePercent >= 75 ? 'success' : 'brand'}
                    />
                    <Text variant="caption" color="textSecondary">
                      {item.vacanciesHint}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={{ marginTop: theme.spacing[20] }}>
                <Button
                  variant="primary"
                  fullWidth
                  label="Перейти к витрине стажировок ГУАП"
                  leftIcon={
                    <Briefcase size={18} color={theme.colors.textInverse} strokeWidth={1.5} />
                  }
                  onPress={() => nav.navigate('Vacancies')}
                  testID="career-open-vacancies-btn"
                />
              </View>
            </Card>
          </AnimatedStaggerItem>
        </ScrollView>
      </AnimatedScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tilesRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tileHalf: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  flexText: {
    flex: 1,
  },
  trackTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  gradesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gradeCell: {
    flex: 1,
  },
  gradeCellEnd: {
    alignItems: 'flex-end',
  },
});
