import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { CheckCircle2, Share2, ShieldCheck } from 'lucide-react-native';
import type {
  AdmissionChanceBand,
  CareerRoadmap,
  ChildLink,
  Consent,
  ProfessionalTrial,
  SkillProfile,
  Specialty,
  StudentProfile,
} from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  Button,
  Card,
  EmptyState,
  ListItem,
  ProgressBar,
  Screen,
  StatTile,
  Text,
  type BadgeTone,
} from '@/components/ui';
import { ru } from '@/localization';
import { repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';
import {
  ChildSwitcherBar,
  OfflineBanner,
  ScreenError,
  ScreenSkeleton,
  calculateReadiness,
  normalizeParentGpa,
  useAsyncResource,
  useParentNavigation,
  useSafeToast,
  useSelectedChild,
} from './support';

interface ParentReportBundle {
  children: ChildLink[];
  profile: StudentProfile | null;
  skillProfile: SkillProfile | null;
  roadmap: CareerRoadmap | null;
  targetSpecialty: Specialty | null;
  backupSpecialty: Specialty | null;
  trials: ProfessionalTrial[];
  consents: Consent[];
}

interface ParentActionItem {
  id: string;
  title: string;
  description: string;
  timeframe: string;
}

function resolveBand(
  score: number,
  cutoff: number,
): {
  band: AdmissionChanceBand;
  tone: BadgeTone;
  deltaLabel: string;
} {
  const gpa = normalizeParentGpa(score);
  const cutoffGpa = normalizeParentGpa(cutoff);
  const delta = Math.round((gpa - cutoffGpa) * 100) / 100;
  if (delta >= 0.05) {
    return {
      band: 'HIGH',
      tone: 'success',
      deltaLabel: `+${delta.toFixed(2)} к проходному баллу аттестата`,
    };
  }
  if (delta >= -0.15) {
    return {
      band: 'BORDERLINE',
      tone: 'warning',
      deltaLabel:
        delta >= 0
          ? `Запас +${delta.toFixed(2)} относительно проходного аттестата`
          : `До ориентира приёма не хватает ${Math.abs(delta).toFixed(2)} балла аттестата`,
    };
  }
  return {
    band: 'BELOW',
    tone: 'error',
    deltaLabel: `Ниже проходного балла аттестата на ${Math.abs(delta).toFixed(2)}`,
  };
}

function buildParentRecommendations(bundle: ParentReportBundle): ParentActionItem[] {
  const items: ParentActionItem[] = [];
  const profile = bundle.profile;
  const target = bundle.targetSpecialty;

  if (profile && target) {
    const gap =
      Math.round(
        (normalizeParentGpa(target.cutoffScoreLastYear) -
          normalizeParentGpa(profile.gpaOrExamScore)) *
          100,
      ) / 100;
    if (gap > 0) {
      items.push({
        id: 'rec_id_points',
        title: `Подтянуть средний балл аттестата на +${gap.toFixed(2)} до подачи документов`,
        description:
          'Повышение 2–3 итоговых оценок с «4» на «5» и наличие аттестата с отличием дают преимущество в конкурсе аттестатов Колледжа ГУАП (СПО).',
        timeframe: 'Ближайшие 4–6 недель',
      });
    } else {
      items.push({
        id: 'rec_keep_pace',
        title: `Удержать запас среднего балла аттестата для ${target.code} «${target.title}»`,
        description:
          'Текущий средний балл аттестата позволяет рассматривать Колледж ГУАП как основной приоритет при подаче оригинала документа.',
        timeframe: 'До старта приёма',
      });
    }
  }

  const inProgressTrial = bundle.trials.find((t) => t.studentStatus === 'IN_PROGRESS');
  if (inProgressTrial) {
    items.push({
      id: 'rec_trial_finish',
      title: `Поддержать завершение профпробы «${inProgressTrial.title}»`,
      description: `Сейчас выполнено ${inProgressTrial.progressPercent}%. Сдача итогового задания закрепит практический интерес к направлению и добавит сертификат в портфолио.`,
      timeframe: 'На этой неделе',
    });
  } else {
    items.push({
      id: 'rec_trial_start',
      title: 'Выбрать практическую профпробу от институтов или партнёров ГУАП',
      description:
        'Короткий 4–6-часовой практикум помогает подростку проверить интерес к инженерной специальности на реальной задаче до подачи документов.',
      timeframe: 'В течение месяца',
    });
  }

  if (bundle.backupSpecialty) {
    items.push({
      id: 'rec_backup_spec',
      title: `Обсудить резервную специальность ${bundle.backupSpecialty.code} «${bundle.backupSpecialty.title}»`,
      description: `Проходной балл аттестата прошлого года — ${normalizeParentGpa(bundle.backupSpecialty.cutoffScoreLastYear).toFixed(2)}, бюджетных мест — ${bundle.backupSpecialty.budgetPlaces}. Запасная специальность СПО снижает риски при конкурсе.`,
      timeframe: 'До 20 июня',
    });
  }

  const pendingConsents = bundle.consents.filter((c) => c.status === 'PENDING');
  if (pendingConsents.length > 0) {
    items.push({
      id: 'rec_consents',
      title: 'Проверить ожидающие согласия родителя',
      description:
        'Актуальные согласия необходимы для персональных рекомендаций и передачи анкеты абитуриента в приёмную комиссию ГУАП.',
      timeframe: 'Занимает 2 минуты',
    });
  }

  return items;
}

export function ParentReportsScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useParentNavigation();
  const { showToast } = useSafeToast();
  const selectedChildId = useAppStore((state) => state.selectedChildId);
  const [sharedChildId, setSharedChildId] = useState<string | null>(null);

  const loadReport = useCallback(async (): Promise<ParentReportBundle> => {
    const [children, consents, specialtiesPage] = await Promise.all([
      repositories.parent.listChildren(),
      repositories.parent.listConsents(),
      repositories.career.listSpecialties({ page: 1, pageSize: 20 }),
    ]);

    if (children.length === 0) {
      return {
        children,
        profile: null,
        skillProfile: null,
        roadmap: null,
        targetSpecialty: null,
        backupSpecialty: null,
        trials: [],
        consents: [],
      };
    }

    const currentChildId = useAppStore.getState().selectedChildId;
    const targetChild = children.find((c) => c.studentId === currentChildId) ?? children[0];

    if (!targetChild) {
      return {
        children,
        profile: null,
        skillProfile: null,
        roadmap: null,
        targetSpecialty: null,
        backupSpecialty: null,
        trials: [],
        consents: [],
      };
    }

    const [report, trialsPage] = await Promise.all([
      repositories.parent.getChildReport(targetChild.studentId),
      repositories.parent.listChildTrials(targetChild.studentId, { page: 1, pageSize: 20 }),
    ]);

    const allSpecialties = specialtiesPage.items.map((item) => item.specialty);
    const goalSpecId =
      report.roadmap.currentGoalSpecialtyId ?? report.profile.enrolledSpecialtyId ?? null;
    const targetSpecialty =
      allSpecialties.find((spec) => spec.id === goalSpecId) ?? allSpecialties[0] ?? null;

    const backupSpecialty =
      allSpecialties
        .filter((spec) => spec.id !== targetSpecialty?.id)
        .sort((a, b) => a.cutoffScoreLastYear - b.cutoffScoreLastYear)[0] ?? null;

    return {
      children,
      profile: report.profile,
      skillProfile: report.skillProfile,
      roadmap: report.roadmap,
      targetSpecialty,
      backupSpecialty,
      trials: trialsPage.items,
      consents: consents.filter((c) => c.subjectUserId === targetChild.studentId),
    };
  }, []);

  const resource = useAsyncResource<ParentReportBundle>(loadReport, selectedChildId ?? 'initial');
  const childrenList = resource.data?.children ?? [];
  const { activeChild, selectChild } = useSelectedChild(childrenList);
  const bundle = resource.data;

  const recommendations = useMemo(
    () => (bundle ? buildParentRecommendations(bundle) : []),
    [bundle],
  );

  const handleShareReport = useCallback(async () => {
    if (!activeChild) {
      return;
    }
    const gpaText = bundle?.profile?.gpaOrExamScore
      ? `Средний балл: ${bundle.profile.gpaOrExamScore.toFixed(2)}`
      : '';
    const specText = bundle?.targetSpecialty
      ? `Целевая специальность: ${bundle.targetSpecialty.code} ${bundle.targetSpecialty.title}`
      : '';
    const message = [
      `Сводный отчёт абитуриента: ${activeChild.studentName}`,
      gpaText,
      specText,
      recommendations[0] ? `Рекомендация: ${recommendations[0]}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    setSharedChildId(activeChild.studentId);
    try {
      await Share.share({
        title: `Сводный отчёт · ${activeChild.studentName}`,
        message,
      });
      showToast({
        message: `Сводный отчёт (${activeChild.studentName}) отправлен`,
        tone: 'success',
      });
    } catch {
      setSharedChildId(null);
      showToast({
        message: 'Не удалось открыть окно отправки отчёта',
        tone: 'error',
      });
    }
  }, [activeChild, bundle, recommendations, showToast]);

  const bandInfo = useMemo(() => {
    if (!bundle?.profile || !bundle.targetSpecialty) {
      return null;
    }
    return resolveBand(bundle.profile.gpaOrExamScore, bundle.targetSpecialty.cutoffScoreLastYear);
  }, [bundle]);

  const completedTrials = useMemo(
    () => bundle?.trials.filter((t) => t.studentStatus === 'COMPLETED').length ?? 0,
    [bundle],
  );

  const isSharedForCurrent = Boolean(activeChild && sharedChildId === activeChild.studentId);

  return (
    <Screen edges={['top', 'left', 'right']} testID="parent-reports-screen">
      <AppHeader
        title="Сводный отчёт"
        subtitle={
          activeChild ? `Траектория ГУАП • ${activeChild.studentName}` : 'Аналитика родителя'
        }
        onBack={nav.canGoBack() ? nav.goBack : undefined}
      />
      <OfflineBanner />

      {resource.status === 'loading' ? <ScreenSkeleton testID="parent-reports-loading" /> : null}

      {resource.status === 'error' ? (
        <ScreenError
          testID="parent-reports-error"
          message={resource.errorMessage}
          onRetry={resource.reload}
        />
      ) : null}

      {resource.status === 'ready' && childrenList.length === 0 ? (
        <View style={{ padding: theme.spacing[20] }}>
          <EmptyState
            testID="parent-reports-empty"
            title="Отчёты пока недоступны"
            description="Привяжите профиль ребёнка по коду доступа, чтобы сформировать персональный отчёт о готовности к поступлению в ГУАП"
            actionLabel="Перейти к обзору"
            onAction={() => nav.navigate('ParentHomeTab', { screen: 'Dashboard' })}
          />
        </View>
      ) : null}

      {resource.status === 'ready' && activeChild && bundle?.profile && bundle.roadmap ? (
        <AnimatedScreen style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: theme.spacing[20],
              paddingBottom: 112,
              gap: theme.spacing[24],
            }}
          >
            {childrenList.length > 1 ? (
              <ChildSwitcherBar
                childrenList={childrenList}
                selectedStudentId={activeChild.studentId}
                onSelectChild={selectChild}
                testID="reports-child-switcher"
              />
            ) : null}

            <Card variant="goal" padding={20} testID="parent-report-summary-card">
              <View style={[styles.headerRow, { gap: theme.spacing[12] }]}>
                <View style={styles.flex}>
                  <Text variant="caption" color="textSecondary">
                    Целевой трек поступления
                  </Text>
                  <Text variant="section" style={{ marginTop: theme.spacing[4] }}>
                    {bundle.targetSpecialty
                      ? `${bundle.targetSpecialty.code} ${bundle.targetSpecialty.title}`
                      : bundle.roadmap.currentGoalTitle}
                  </Text>
                </View>
                {bandInfo ? (
                  <Badge
                    testID="parent-report-band-badge"
                    label={ru.admissionBands[bandInfo.band]}
                    tone={bandInfo.tone}
                  />
                ) : null}
              </View>

              {bundle.targetSpecialty && bandInfo ? (
                <View style={{ marginTop: theme.spacing[16], gap: theme.spacing[8] }}>
                  <ProgressBar
                    testID="parent-report-readiness-bar"
                    label={`Готовность по аттестату (${normalizeParentGpa(bundle.profile.gpaOrExamScore).toFixed(2)} из ${normalizeParentGpa(bundle.targetSpecialty.cutoffScoreLastYear).toFixed(2)})`}
                    value={calculateReadiness(
                      bundle.profile.gpaOrExamScore,
                      bundle.targetSpecialty.cutoffScoreLastYear,
                    )}
                    showValue
                  />
                  <Text variant="caption" color="textSecondary" tabular>
                    {`${bandInfo.deltaLabel} • Бюджетных мест: ${bundle.targetSpecialty.budgetPlaces}`}
                  </Text>
                </View>
              ) : null}

              <View
                style={[styles.shareRow, { marginTop: theme.spacing[16], gap: theme.spacing[12] }]}
              >
                <Button
                  testID="parent-share-report"
                  label="Поделиться отчётом"
                  variant="primary"
                  size="sm"
                  leftIcon={<Share2 size={16} color={theme.colors.textInverse} strokeWidth={1.5} />}
                  onPress={handleShareReport}
                />
                {isSharedForCurrent ? (
                  <View
                    testID="parent-share-confirmed"
                    style={[styles.confirmedBadge, { gap: theme.spacing[4] }]}
                  >
                    <CheckCircle2 size={16} color={theme.colors.success} strokeWidth={1.5} />
                    <Text variant="caption" color="success">
                      Ссылка на сводку сформирована
                    </Text>
                  </View>
                ) : null}
              </View>
            </Card>

            <View style={[styles.statsRow, { gap: theme.spacing[12] }]}>
              <StatTile
                testID="parent-report-stat-roadmap"
                label="Маршрут"
                value={`${bundle.roadmap.completionPercent}%`}
                delta={`${bundle.profile.xp} XP накоплено`}
                style={styles.flex}
              />
              <StatTile
                testID="parent-report-stat-trials"
                label="Профпробы"
                value={`${completedTrials}/${bundle.trials.length}`}
                delta="подтверждено в портфолио"
                style={styles.flex}
              />
            </View>

            <View style={{ gap: theme.spacing[12] }}>
              <Text variant="title">Рекомендации для поддержки ребёнка</Text>
              {recommendations.map((rec, index) => (
                <Card key={rec.id} padding={16} testID={`parent-recommendation-${rec.id}`}>
                  <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                    <Text variant="caption" color="textSecondary" tabular>
                      {`Шаг ${index + 1}`}
                    </Text>
                    <Badge label={rec.timeframe} tone="neutral" />
                  </View>
                  <Text variant="label" style={{ marginTop: theme.spacing[8] }}>
                    {rec.title}
                  </Text>
                  <Text
                    variant="bodySmall"
                    color="textSecondary"
                    style={{ marginTop: theme.spacing[4] }}
                  >
                    {rec.description}
                  </Text>
                </Card>
              ))}
            </View>

            {bundle.targetSpecialty ? (
              <View>
                <Text
                  variant="label"
                  color="textSecondary"
                  style={{ marginBottom: theme.spacing[8] }}
                >
                  Условия приёма в Колледж ГУАП
                </Text>
                <Card padding={0}>
                  <ListItem
                    title="Конкурс средних баллов аттестата (3.00–5.00)"
                    subtitle={`Приоритетная специальность · ${bundle.targetSpecialty.code}`}
                  />
                  <ListItem
                    title="Аттестат с отличием и сертификаты профпроб"
                    subtitle="Преимущество при равенстве среднего балла"
                    bordered={false}
                  />
                </Card>
              </View>
            ) : null}

            <Card
              variant="subtle"
              padding={16}
              onPress={() => nav.navigate('ParentConsentsTab', { screen: 'Consents' })}
              accessibilityLabel="Управление согласиями родителей"
              testID="parent-report-consents-link"
            >
              <View style={[styles.consentsRow, { gap: theme.spacing[12] }]}>
                <ShieldCheck size={20} color={theme.colors.brandBlue} strokeWidth={1.6} />
                <View style={styles.flex}>
                  <Text variant="label">Согласия родителей</Text>
                  <Text
                    variant="caption"
                    color="textSecondary"
                    style={{ marginTop: theme.spacing[2] }}
                  >
                    Проверьте статус согласий на обработку данных и рекомендательные алгоритмы
                  </Text>
                </View>
              </View>
            </Card>
          </ScrollView>
        </AnimatedScreen>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  shareRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  confirmedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
  },
  consentsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
