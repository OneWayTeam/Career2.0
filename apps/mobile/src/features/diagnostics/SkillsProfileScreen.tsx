import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BookOpen } from 'lucide-react-native';
import { getSoftSkillLevelLabel } from '@career-nav/domain';
import type {
  DiagnosticResult,
  ProfessionalTrial,
  SoftSkillLevelLabel,
} from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AnimatedStaggerItem,
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  HubSwitcher,
  ListItem,
  ProgressBar,
  Screen,
  SegmentedTabs,
  StatTile,
  Text,
  type BadgeTone,
} from '@/components/ui';
import { repositories } from '@/services/api';
import { useTheme } from '@/theme';
import { AsyncBoundary, SectionHeading, useAsyncResource } from './shared';
import {
  DIAGNOSTICS_HUB_ITEMS,
  openCourseFromDiagnostics,
  useResolvedDiagnosticsNav,
  type DiagnosticsHubKey,
  type DiagnosticsScreenProps,
} from './types';

type SkillTab = 'hard' | 'soft';

interface SkillsData {
  result: DiagnosticResult | null;
  courses: ProfessionalTrial[];
}

async function loadSkillsProfile(): Promise<SkillsData> {
  const [result, trialsPage] = await Promise.all([
    repositories.diagnostics.getLatestResult(),
    repositories.education.listTrials({ page: 1, pageSize: 20 }),
  ]);
  return {
    result,
    courses: trialsPage.items,
  };
}

function levelBadgeTone(level: SoftSkillLevelLabel): BadgeTone {
  switch (level) {
    case 'Высокий':
      return 'success';
    case 'Уверенный':
      return 'brand';
    case 'Базовый':
      return 'neutral';
  }
}

function findRecommendedCourse(
  skillName: string,
  courses: readonly ProfessionalTrial[],
): ProfessionalTrial | undefined {
  const normalized = skillName.toLowerCase();
  return (
    courses.find((course) => course.skillTags.some((tag) => tag.toLowerCase() === normalized)) ??
    courses[0]
  );
}

const TAB_OPTIONS = [
  { value: 'hard' as const, label: 'Hard Skills' },
  { value: 'soft' as const, label: 'Soft Skills' },
];

export function SkillsProfileScreen({
  navigation: navigationProp,
}: DiagnosticsScreenProps = {}): React.ReactElement {
  const navigation = useResolvedDiagnosticsNav(navigationProp);
  const { theme } = useTheme();
  const resource = useAsyncResource(loadSkillsProfile, []);
  const [activeTab, setActiveTab] = useState<SkillTab>('hard');

  const handleHubSelect = (key: DiagnosticsHubKey): void => {
    if (key !== 'Skills') {
      navigation.navigate(key);
    }
  };

  return (
    <Screen testID="skills-profile-screen">
      <AppHeader title="Обучение" subtitle="Инженерные и гибкие компетенции" showLogo />

      <HubSwitcher
        items={DIAGNOSTICS_HUB_ITEMS}
        activeKey="Skills"
        onSelect={handleHubSelect}
        testID="skills-hub-switcher"
      />

      <AsyncBoundary resource={resource} skeletonRows={4} testID="skills-profile">
        {({ result, courses }) => {
          if (!result) {
            return (
              <View style={{ padding: theme.spacing[20] }}>
                <EmptyState
                  testID="skills-profile-empty"
                  title="Профиль навыков ещё не заполнен"
                  description="Пройдите профориентационную диагностику ГУАП для расчёта уровня компетенций"
                  actionLabel="Перейти к диагностике"
                  onAction={() => navigation.navigate('Diagnostics')}
                />
              </View>
            );
          }

          return (
            <SkillsBody
              result={result}
              courses={courses}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              onOpenCourse={(courseId) => openCourseFromDiagnostics(navigation, courseId)}
              onRetake={() => navigation.navigate('DiagnosticRunner')}
            />
          );
        }}
      </AsyncBoundary>
    </Screen>
  );
}

interface SkillsBodyProps {
  result: DiagnosticResult;
  courses: ProfessionalTrial[];
  activeTab: SkillTab;
  onTabChange: (tab: SkillTab) => void;
  onOpenCourse: (courseId: string) => void;
  onRetake: () => void;
}

function SkillsBody({
  result,
  courses,
  activeTab,
  onTabChange,
  onOpenCourse,
  onRetake,
}: SkillsBodyProps): React.ReactElement {
  const { theme } = useTheme();
  const { hardSkills, softSkills } = result.skillProfile;

  const averageHard = useMemo(() => {
    if (hardSkills.length === 0) {
      return 0;
    }
    const sum = hardSkills.reduce((acc, item) => acc + item.score, 0);
    return Math.round(sum / hardSkills.length);
  }, [hardSkills]);

  const averageSoft = useMemo(() => {
    if (softSkills.length === 0) {
      return 0;
    }
    const sum = softSkills.reduce((acc, item) => acc + item.score, 0);
    return Math.round(sum / softSkills.length);
  }, [softSkills]);

  return (
    <AnimatedScreen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          padding: theme.spacing[20],
          gap: theme.spacing[24],
          paddingBottom: 112,
        }}
      >
        <AnimatedStaggerItem index={0}>
          <View style={[styles.statsRow, { gap: theme.spacing[12] }]}>
            <StatTile
              testID="stat-hard-avg"
              label="Инженерные навыки"
              value={`${averageHard}%`}
              delta={`${hardSkills.length} направлений`}
              style={styles.statItem}
            />
            <StatTile
              testID="stat-soft-avg"
              label="Гибкие навыки"
              value={`${averageSoft}%`}
              delta={`${softSkills.length} компетенции`}
              style={styles.statItem}
            />
          </View>
        </AnimatedStaggerItem>

        <AnimatedStaggerItem index={1}>
          <SegmentedTabs
            testID="skills-tabs"
            options={TAB_OPTIONS}
            value={activeTab}
            onChange={onTabChange}
          />
        </AnimatedStaggerItem>

        <AnimatedStaggerItem index={2}>
          {activeTab === 'hard' ? (
            <View style={{ gap: theme.spacing[12] }} testID="hard-skills-list">
              <SectionHeading title="Инженерные компетенции" caption={`${hardSkills.length}`} />
              {hardSkills.map((skill) => {
                const level = getSoftSkillLevelLabel(skill.score);
                const recommended = findRecommendedCourse(skill.name, courses);

                return (
                  <Card key={skill.id} padding={16} testID={`hard-skill-${skill.id}`}>
                    <View style={{ gap: theme.spacing[12] }}>
                      <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                        <View style={styles.titleBlock}>
                          <Text variant="label" color="textPrimary">
                            {skill.name}
                          </Text>
                          <Text variant="caption" color="textSecondary">
                            {skill.category}
                          </Text>
                        </View>
                        <Badge tone={levelBadgeTone(level)} label={level} />
                      </View>

                      <ProgressBar
                        testID={`skill-progress-${skill.id}`}
                        label="Уровень освоения"
                        value={skill.score}
                        showValue
                      />

                      {recommended ? (
                        <>
                          <Divider spacing={4} />
                          <ListItem
                            testID={`skill-course-${skill.id}`}
                            title={recommended.title}
                            subtitle={`Профпроба для развития навыка · ${recommended.durationHours} ч`}
                            leading={
                              <BookOpen
                                size={18}
                                color={theme.colors.brandBlue}
                                strokeWidth={1.5}
                              />
                            }
                            showChevron
                            bordered={false}
                            onPress={() => onOpenCourse(recommended.id)}
                          />
                        </>
                      ) : null}
                    </View>
                  </Card>
                );
              })}
            </View>
          ) : (
            <View style={{ gap: theme.spacing[12] }} testID="soft-skills-list">
              <SectionHeading title="Гибкие компетенции" caption={`${softSkills.length}`} />
              {softSkills.map((skill) => {
                const recommended = findRecommendedCourse(skill.name, courses);

                return (
                  <Card key={skill.id} padding={16} testID={`soft-skill-${skill.id}`}>
                    <View style={{ gap: theme.spacing[12] }}>
                      <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                        <Text variant="label" color="textPrimary" style={styles.titleBlock}>
                          {skill.name}
                        </Text>
                        <Badge tone={levelBadgeTone(skill.levelLabel)} label={skill.levelLabel} />
                      </View>

                      <Text variant="bodySmall" color="textSecondary">
                        {skill.description}
                      </Text>

                      <ProgressBar
                        testID={`skill-progress-${skill.id}`}
                        label="Оценка профиля"
                        value={skill.score}
                        showValue
                      />

                      {recommended ? (
                        <>
                          <Divider spacing={4} />
                          <ListItem
                            testID={`skill-course-${skill.id}`}
                            title={recommended.title}
                            subtitle={`Рекомендуемый практикум · ${recommended.durationHours} ч`}
                            leading={
                              <BookOpen
                                size={18}
                                color={theme.colors.brandBlue}
                                strokeWidth={1.5}
                              />
                            }
                            showChevron
                            bordered={false}
                            onPress={() => onOpenCourse(recommended.id)}
                          />
                        </>
                      ) : null}
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </AnimatedStaggerItem>

        <AnimatedStaggerItem index={3}>
          <Button
            testID="skills-update-diagnostic"
            label="Обновить профиль в диагностике"
            variant="secondary"
            fullWidth
            onPress={onRetake}
          />
        </AnimatedStaggerItem>
      </ScrollView>
    </AnimatedScreen>
  );
}

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: 'row',
  },
  statItem: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  titleBlock: {
    flex: 1,
  },
});
