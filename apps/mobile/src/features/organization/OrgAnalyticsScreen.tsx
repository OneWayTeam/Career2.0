import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BookOpen, TrendingUp } from 'lucide-react-native';
import type { Course } from '@career-nav/shared-types';
import type { BarChartTone } from '@/components/ui';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  BarChart,
  Card,
  FilterChips,
  ProgressBar,
  Screen,
  StatTile,
  Text,
  type BarChartDatum,
  type FilterChipOption,
} from '@/components/ui';
import { IS_MOCK_MODE, isForceMockMode, repositories } from '@/services/api';
import { useTheme } from '@/theme';
import {
  OrgAccessDenied,
  OrgOfflineBanner,
  OrgScreenError,
  OrgScreenSkeleton,
  OrgSectionHeader,
  OrgSubRoleHeaderBadge,
  useActiveOrgActor,
  useAsyncResource,
} from './support';

type AnalyticsPeriod = 'MONTH' | 'QUARTER' | 'YEAR';

interface PeriodSnapshot {
  totalStudents: number;
  completedTrials: number;
  selectedSpecialty: number;
  conversionPercent: number;
  deltaStudents: string;
  deltaCompleted: string;
  deltaTarget: string;
  deltaConversion: string;
  specialtyInterest: Array<{
    code: string;
    label: string;
    count: number;
    tone: BarChartDatum['tone'];
  }>;
  trialMultiplier: number;
}

const PERIOD_OPTIONS: FilterChipOption<AnalyticsPeriod>[] = [
  { value: 'MONTH', label: 'Месяц' },
  { value: 'QUARTER', label: 'Квартал' },
  { value: 'YEAR', label: 'Учебный год' },
];

const PERIOD_SNAPSHOTS: Record<AnalyticsPeriod, PeriodSnapshot> = {
  MONTH: {
    totalStudents: 148,
    completedTrials: 86,
    selectedSpecialty: 64,
    conversionPercent: 24,
    deltaStudents: '+18 за месяц',
    deltaCompleted: '58% завершили',
    deltaTarget: '43% определились',
    deltaConversion: '+3% к прошлому мес.',
    specialtyInterest: [
      { code: '09.02.07', label: '09.02.07 Программирование', count: 52, tone: 'primary' },
      { code: '10.02.05', label: '10.02.05 Кибербезопасность', count: 38, tone: 'accent' },
      { code: '09.02.06', label: '09.02.06 Сетевое админ.', count: 24, tone: 'secondary' },
      { code: '15.02.10', label: '15.02.10 Робототехника', count: 19, tone: 'positive' },
      { code: '11.02.16', label: '11.02.16 Электроника', count: 10, tone: 'caution' },
      { code: '27.02.07', label: '27.02.07 Качество систем', count: 5, tone: 'secondary' },
    ],
    trialMultiplier: 1,
  },
  QUARTER: {
    totalStudents: 412,
    completedTrials: 248,
    selectedSpecialty: 184,
    conversionPercent: 28,
    deltaStudents: '+64 за квартал',
    deltaCompleted: '60% завершили',
    deltaTarget: '45% определились',
    deltaConversion: '+4% к прошлому кв.',
    specialtyInterest: [
      { code: '09.02.07', label: '09.02.07 Программирование', count: 146, tone: 'primary' },
      { code: '10.02.05', label: '10.02.05 Кибербезопасность', count: 104, tone: 'accent' },
      { code: '09.02.06', label: '09.02.06 Сетевое админ.', count: 68, tone: 'secondary' },
      { code: '15.02.10', label: '15.02.10 Робототехника', count: 51, tone: 'positive' },
      { code: '11.02.16', label: '11.02.16 Электроника', count: 27, tone: 'caution' },
      { code: '27.02.07', label: '27.02.07 Качество систем', count: 16, tone: 'secondary' },
    ],
    trialMultiplier: 2.6,
  },
  YEAR: {
    totalStudents: 960,
    completedTrials: 612,
    selectedSpecialty: 468,
    conversionPercent: 31,
    deltaStudents: '+210 за год',
    deltaCompleted: '64% завершили',
    deltaTarget: '49% определились',
    deltaConversion: '+6% к прошлому году',
    specialtyInterest: [
      { code: '09.02.07', label: '09.02.07 Программирование', count: 328, tone: 'primary' },
      { code: '10.02.05', label: '10.02.05 Кибербезопасность', count: 234, tone: 'accent' },
      { code: '09.02.06', label: '09.02.06 Сетевое админ.', count: 158, tone: 'secondary' },
      { code: '15.02.10', label: '15.02.10 Робототехника', count: 122, tone: 'positive' },
      { code: '11.02.16', label: '11.02.16 Электроника', count: 74, tone: 'caution' },
      { code: '27.02.07', label: '27.02.07 Качество систем', count: 44, tone: 'secondary' },
    ],
    trialMultiplier: 5.8,
  },
};

const BASE_TRIAL_STATS: Record<string, { started: number; completed: number }> = {
  course_trial_1: { started: 54, completed: 39 },
  course_trial_2: { started: 36, completed: 24 },
  course_trial_3: { started: 34, completed: 21 },
  course_trial_4: { started: 24, completed: 15 },
};

export function OrgAnalyticsScreen(): React.ReactElement {
  const { theme } = useTheme();
  const { subRole, can } = useActiveOrgActor();
  const [period, setPeriod] = useState<AnalyticsPeriod>('MONTH');

  const canReadAnalytics = can('org:read_admissions');

  const coursesResource = useAsyncResource(
    () => repositories.organization.listCourses({ page: 1, pageSize: 20 }),
    subRole ?? 'ADMISSIONS_CAREER',
  );

  const apiAnalyticsResource = useAsyncResource(
    () =>
      !IS_MOCK_MODE && !isForceMockMode() && repositories.organization.getSchoolAnalytics
        ? repositories.organization.getSchoolAnalytics(period)
        : Promise.resolve(null),
    `${subRole ?? 'ADMISSIONS_CAREER'}:${period}`,
  );

  const snapshot = useMemo(() => {
    const apiData = apiAnalyticsResource.data as
      | {
          kpi?: {
            totalStudents?: number;
            completedStudents?: number;
            selectedSpecialty?: number;
            conversionPercent?: number;
          };
          specialtyInterest?: Array<{
            code?: string;
            title?: string;
            count?: number;
          }>;
        }
      | null
      | undefined;

    if (!IS_MOCK_MODE && !isForceMockMode() && apiData?.kpi) {
      return {
        ...PERIOD_SNAPSHOTS[period],
        totalStudents: apiData.kpi.totalStudents ?? 0,
        completedTrials: apiData.kpi.completedStudents ?? 0,
        selectedSpecialty: apiData.kpi.selectedSpecialty ?? 0,
        conversionPercent: Math.round(apiData.kpi.conversionPercent ?? 0),
        specialtyInterest: Array.isArray(apiData.specialtyInterest)
          ? apiData.specialtyInterest.map((item, idx) => {
              const tones: BarChartTone[] = ['primary', 'positive', 'caution', 'accent'];
              return {
                label: item.code ? `${item.code} ${item.title ?? ''}`.trim() : (item.title ?? 'СПО'),
                count: item.count ?? 0,
                tone: tones[idx % tones.length] ?? 'primary',
              };
            })
          : [],
      };
    }
    return PERIOD_SNAPSHOTS[period];
  }, [apiAnalyticsResource.data, period]);

  const popularityChartData = useMemo<BarChartDatum[]>(
    () =>
      snapshot.specialtyInterest.map((item) => ({
        label: item.label,
        value: item.count,
        tone: item.tone,
      })),
    [snapshot],
  );

  const trialCompletionRows = useMemo(() => {
    const publishedCourses: Course[] = (coursesResource.data?.items ?? []).filter(
      (c) => c.status === 'PUBLISHED',
    );
    return publishedCourses.map((course, idx) => {
      const base = BASE_TRIAL_STATS[course.id] ?? {
        started: Math.max(14, 28 - idx * 4),
        completed: Math.max(8, 17 - idx * 3),
      };
      const started = Math.round(base.started * snapshot.trialMultiplier);
      const completed = Math.round(base.completed * snapshot.trialMultiplier);
      const completionRate =
        started > 0 ? Math.min(100, Math.round((completed / started) * 100)) : 0;
      return {
        id: course.id,
        title: course.title,
        started,
        completed,
        completionRate,
      };
    });
  }, [coursesResource.data?.items, snapshot.trialMultiplier]);

  if (!canReadAnalytics) {
    return (
      <Screen testID="org-analytics-screen">
        <OrgAccessDenied
          testID="org-analytics-access-denied"
          description="Аналитика профориентации школьников доступна администратору организации и специалисту приёмной комиссии"
          requiredSubRole="ADMISSIONS_CAREER"
        />
      </Screen>
    );
  }

  if (coursesResource.status === 'loading') {
    return (
      <Screen testID="org-analytics-screen">
        <OrgScreenSkeleton testID="org-analytics-loading" />
      </Screen>
    );
  }

  if (coursesResource.status === 'error') {
    return (
      <Screen testID="org-analytics-screen">
        <OrgScreenError
          testID="org-analytics-error"
          message={coursesResource.errorMessage}
          onRetry={coursesResource.reload}
        />
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      padded
      testID="org-analytics-screen"
      contentContainerStyle={{ paddingBottom: 112, gap: theme.spacing[20] }}
    >
      <AppHeader
        title="Аналитика профориентации"
        subtitle="Колледж СПО ГУАП · Вовлечённость школьников"
        rightAction={<OrgSubRoleHeaderBadge />}
        style={{ marginHorizontal: -theme.spacing[20] }}
      />

      <AnimatedScreen style={{ gap: theme.spacing[20] }}>
        <OrgOfflineBanner />

        <View style={{ gap: theme.spacing[8] }}>
          <Text variant="caption" color="textSecondary">
            Отчётный период
          </Text>
          <FilterChips
            testID="org-analytics-period-filter"
            options={PERIOD_OPTIONS}
            selected={[period]}
            onToggle={(next) => setPeriod(next)}
          />
        </View>

        <View style={{ gap: theme.spacing[12] }}>
          <OrgSectionHeader
            title="Ключевые показатели"
            subtitle="Воронка профориентации школьников Колледжа СПО ГУАП"
          />
          <View style={[styles.tilesGrid, { gap: theme.spacing[12] }]}>
            <StatTile
              testID="org-analytics-kpi-students"
              label="Школьников в профориентации"
              value={snapshot.totalStudents}
              delta={snapshot.deltaStudents}
              deltaTone="success"
              style={styles.tileItem}
            />
            <StatTile
              testID="org-analytics-kpi-completed"
              label="Завершили профпробы"
              value={snapshot.completedTrials}
              delta={snapshot.deltaCompleted}
              deltaTone="success"
              style={styles.tileItem}
            />
            <StatTile
              testID="org-analytics-kpi-target"
              label="Выбрали специальность СПО"
              value={snapshot.selectedSpecialty}
              delta={snapshot.deltaTarget}
              deltaTone="neutral"
              style={styles.tileItem}
            />
            <StatTile
              testID="org-analytics-kpi-conversion"
              label="Конверсия в заявку"
              value={`${snapshot.conversionPercent}%`}
              delta={snapshot.deltaConversion}
              deltaTone="success"
              style={styles.tileItem}
            />
          </View>
        </View>

        <Card padding={16} testID="org-analytics-specialty-card">
          <OrgSectionHeader
            title="Интерес по специальностям СПО ГУАП"
            subtitle="Сколько школьников выбрали направление после профпроб"
            rightSlot={<TrendingUp size={18} color={theme.colors.brandBlue} strokeWidth={1.5} />}
          />
          <View style={{ marginTop: theme.spacing[12] }}>
            <BarChart
              testID="org-analytics-specialty-chart"
              data={popularityChartData}
              orientation="horizontal"
              accessibilityLabel="Популярность специальностей СПО ГУАП среди школьников"
            />
          </View>
        </Card>

        <View style={{ gap: theme.spacing[12] }} testID="org-analytics-trials-section">
          <OrgSectionHeader
            title="Завершаемость профпроб"
            subtitle="Доля школьников, дошедших до итогового практического задания"
          />

          {trialCompletionRows.map((row) => (
            <Card key={row.id} testID={`org-analytics-trial-${row.id}`} padding={16}>
              <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                <BookOpen size={16} color={theme.colors.brandBlue} strokeWidth={1.5} />
                <Text variant="label" color="textPrimary" style={styles.flex} numberOfLines={2}>
                  {row.title}
                </Text>
                <Badge label={`${row.completionRate}%`} tone="success" />
              </View>

              <View style={{ marginTop: theme.spacing[12] }}>
                <ProgressBar
                  label={`Завершили ${row.completed} из ${row.started} школьников`}
                  value={row.completionRate}
                  showValue
                />
              </View>
            </Card>
          ))}
        </View>
      </AnimatedScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tileItem: {
    flexGrow: 1,
    flexBasis: '46%',
  },
  flex: {
    flex: 1,
  },
});
