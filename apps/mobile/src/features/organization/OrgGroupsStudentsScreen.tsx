import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Activity, BookOpen, RefreshCw, UserCheck, Users } from 'lucide-react-native';
import type { StudentGroup } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  FilterChips,
  Input,
  Screen,
  SearchInput,
  Text,
  type BadgeTone,
  type FilterChipOption,
} from '@/components/ui';
import { IS_MOCK_MODE, isForceMockMode, normalizeError, repositories } from '@/services/api';
import { DEMO_IDS } from '@/services/mock';
import { useTheme } from '@/theme';
import {
  OrgAccessDenied,
  OrgOfflineBanner,
  OrgScreenError,
  OrgScreenSkeleton,
  OrgSubRoleHeaderBadge,
  useActiveOrgActor,
  useAsyncResource,
  useSafeToast,
} from './support';

type TrialActivityLevel = 'HIGH' | 'MEDIUM' | 'LOW';

interface SchoolStudentRow {
  id: string;
  groupId: string;
  groupShortName: string;
  fullName: string;
  schoolGradeLabel: string;
  interestedSpecialties: string[];
  completedTrialNames: string[];
  completedTrialsCount: number;
  activityLevel: TrialActivityLevel;
  activitySummary: string;
  curatorNote: string;
}

function getActivityMeta(level: TrialActivityLevel): { label: string; tone: BadgeTone } {
  switch (level) {
    case 'HIGH':
      return { label: 'Высокая активность', tone: 'success' };
    case 'MEDIUM':
      return { label: 'Умеренная активность', tone: 'info' };
    case 'LOW':
      return { label: 'Нужна поддержка', tone: 'warning' };
  }
}

const INITIAL_SCHOOL_STUDENTS: readonly SchoolStudentRow[] = [
  {
    id: DEMO_IDS.STUDENT_ARTEM,
    groupId: 'grp_1',
    groupShortName: 'СОШ № 321 · 9А',
    fullName: 'Артём Соколов',
    schoolGradeLabel: '9А класс · ГБОУ СОШ № 321',
    interestedSpecialties: ['09.02.07 Программирование', '15.02.10 Робототехника'],
    completedTrialNames: ['Веб-сервисы и Python-бот', 'Робототехника и схема БПЛА'],
    completedTrialsCount: 2,
    activityLevel: 'HIGH',
    activitySummary: 'Сдал 2 профпробы на этой неделе, активен в разборах задач',
    curatorNote:
      'Проявляет сильный интерес к разработке ПО и Python-ботам, планирует день открытых дверей.',
  },
  {
    id: 'stu_sch_2',
    groupId: 'grp_1',
    groupShortName: 'СОШ № 321 · 9А',
    fullName: 'Максим Лебедев',
    schoolGradeLabel: '9А класс · ГБОУ СОШ № 321',
    interestedSpecialties: ['15.02.10 Робототехника', '11.02.16 Электроника'],
    completedTrialNames: ['Робототехника и схема БПЛА'],
    completedTrialsCount: 1,
    activityLevel: 'MEDIUM',
    activitySummary: 'Прошёл практикум по схеме датчиков, начал 2-ю пробу',
    curatorNote:
      'Уверенно разбирается в электронике, рекомендовал попробовать пробу по сетевым узлам.',
  },
  {
    id: 'stu_lic_1',
    groupId: 'grp_2',
    groupShortName: 'Лицей № 369 · 9Б',
    fullName: 'София Крылова',
    schoolGradeLabel: '9Б класс · Лицей № 369',
    interestedSpecialties: ['10.02.05 Кибербезопасность', '09.02.06 Сетевое адм.'],
    completedTrialNames: ['Аудит защищённости школьной сети'],
    completedTrialsCount: 1,
    activityLevel: 'HIGH',
    activitySummary: 'Выполнила все шаги кибераудита, оставила вопросы эксперту',
    curatorNote:
      'Понравилась роль специалиста по информационной безопасности, хочет ещё кейсы по сетям.',
  },
  {
    id: DEMO_IDS.STUDENT_DARYA,
    groupId: 'grp_2',
    groupShortName: 'Лицей № 369 · 9Б',
    fullName: 'Дарья Морозова',
    schoolGradeLabel: '9Б класс · Лицей № 369',
    interestedSpecialties: ['10.02.05 Кибербезопасность', '09.02.07 Программирование'],
    completedTrialNames: ['Аудит защищённости школьной сети'],
    completedTrialsCount: 1,
    activityLevel: 'MEDIUM',
    activitySummary: 'Отправила отчёт по профпробе на проверку преподавателю',
    curatorNote:
      'Сравнивает направления 10.02.05 и 09.02.07, ждём обратную связь эксперта по отчёту.',
  },
  {
    id: 'stu_ing_1',
    groupId: 'grp_3',
    groupShortName: 'Инж. класс · 8–9 кл.',
    fullName: 'Кирилл Захаров',
    schoolGradeLabel: '8 класс · Инженерный класс ГУАП',
    interestedSpecialties: ['11.02.16 Электроника', '27.02.07 Качество систем'],
    completedTrialNames: ['Анализ данных и контроль качества'],
    completedTrialsCount: 1,
    activityLevel: 'LOW',
    activitySummary: 'Давно не открывал практический модуль (10 дней назад)',
    curatorNote: 'Напомнить о завершении практического шага онлайн-профпробы на следующем занятии.',
  },
];

export function OrgGroupsStudentsScreen(): React.ReactElement {
  const { theme } = useTheme();
  const toast = useSafeToast();
  const { subRole, can } = useActiveOrgActor();

  const canReadGroups = can('org:read_groups');
  const canManageGroups = can('org:manage_groups');
  const canEditStudentNotes = can('org:view_group_students');

  const [selectedGroupId, setSelectedGroupId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [students, setStudents] = useState<SchoolStudentRow[]>(() =>
    IS_MOCK_MODE || isForceMockMode() ? [...INITIAL_SCHOOL_STUDENTS] : [],
  );
  const [activeStudent, setActiveStudent] = useState<SchoolStudentRow | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [regeneratingGroupId, setRegeneratingGroupId] = useState<string | null>(null);

  const groupsResource = useAsyncResource(
    () => repositories.organization.listGroups({ page: 1, pageSize: 20 }),
    subRole ?? 'ORG_ADMIN',
  );

  const groups = useMemo<StudentGroup[]>(
    () => groupsResource.data?.items ?? [],
    [groupsResource.data],
  );

  useEffect(() => {
    if (IS_MOCK_MODE || isForceMockMode() || !repositories.organization.listGroupStudents) {
      return;
    }
    const targetGroups =
      selectedGroupId === 'ALL' ? groups : groups.filter((g) => g.id === selectedGroupId);
    if (targetGroups.length === 0) {
      return;
    }
    let cancelled = false;
    void Promise.all(
      targetGroups.map(async (grp) => {
        const list = await repositories.organization.listGroupStudents!(grp.id).catch(() => []);
        return list.map((raw) => {
          const fullName = String(raw.fullName ?? raw.name ?? 'Школьник');
          const trials = Array.isArray(raw.trials) ? raw.trials : [];
          const specialties = Array.isArray(raw.specialties) ? raw.specialties : [];
          const completedTrialNames = trials
            .filter((t: Record<string, unknown>) => t.status === 'COMPLETED')
            .map((t: Record<string, unknown>) => String(t.title ?? 'Профпроба'));
          const completedCount = completedTrialNames.length;
          const activityLevel: TrialActivityLevel =
            completedCount >= 2 ? 'HIGH' : completedCount === 1 || trials.length > 0 ? 'MEDIUM' : 'LOW';
          const lastActivity = raw.lastActivityAt
            ? new Date(String(raw.lastActivityAt)).toLocaleDateString('ru-RU')
            : 'нет данных';
          return {
            id: String(raw.studentId ?? raw.id ?? ''),
            groupId: grp.id,
            groupShortName: grp.name.split('·')[0]?.trim() || grp.name,
            fullName,
            schoolGradeLabel: String(raw.gradeOrCourse ?? '9 класс'),
            completedTrialsCount: completedCount,
            completedTrialNames,
            activityLevel,
            activitySummary: `Последняя активность: ${lastActivity}`,
            interestedSpecialties: specialties.map((s: Record<string, unknown>) =>
              String(s.title ?? s.code ?? ''),
            ),
            curatorNote: String(raw.curatorNote ?? ''),
          } satisfies SchoolStudentRow;
        });
      }),
    ).then((batches) => {
      if (!cancelled) {
        setStudents(batches.flat());
      }
    });
    return () => {
      cancelled = true;
    };
  }, [groups, selectedGroupId]);

  const groupChipOptions = useMemo<FilterChipOption<string>[]>(() => {
    const base: FilterChipOption<string>[] = [
      { value: 'ALL', label: 'Все классы', count: students.length },
    ];
    for (const grp of groups) {
      const shortTitle = grp.name.split('·')[0]?.trim() || grp.name;
      const count = students.filter((s) => s.groupId === grp.id).length;
      base.push({ value: grp.id, label: shortTitle, count });
    }
    return base;
  }, [groups, students]);

  const filteredStudents = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    return students.filter((student) => {
      const matchesGroup = selectedGroupId === 'ALL' || student.groupId === selectedGroupId;
      if (!matchesGroup) {
        return false;
      }
      if (!normalized) {
        return true;
      }
      return (
        student.fullName.toLowerCase().includes(normalized) ||
        student.groupShortName.toLowerCase().includes(normalized) ||
        student.interestedSpecialties.some((spec) => spec.toLowerCase().includes(normalized)) ||
        student.completedTrialNames.some((trial) => trial.toLowerCase().includes(normalized))
      );
    });
  }, [searchQuery, selectedGroupId, students]);

  const handleOpenStudent = useCallback((student: SchoolStudentRow) => {
    setActiveStudent(student);
    setNoteDraft(student.curatorNote);
  }, []);

  const handleSaveNote = useCallback(async () => {
    if (!activeStudent || !canEditStudentNotes) {
      return;
    }
    const cleaned = noteDraft.trim();
    try {
      if (!IS_MOCK_MODE && !isForceMockMode() && repositories.organization.updateStudentNote) {
        await repositories.organization.updateStudentNote(activeStudent.id, cleaned);
      }
      setStudents((prev) =>
        prev.map((item) => (item.id === activeStudent.id ? { ...item, curatorNote: cleaned } : item)),
      );
      setActiveStudent((prev) => (prev ? { ...prev, curatorNote: cleaned } : null));
      toast.showToast({
        message: 'Заметка куратора сохранена',
        tone: 'success',
      });
    } catch (error) {
      toast.showToast({
        message: normalizeError(error).message,
        tone: 'error',
      });
    }
  }, [activeStudent, canEditStudentNotes, noteDraft, toast]);

  const handleRegenerateInvite = useCallback(
    async (groupId: string) => {
      if (!canManageGroups) {
        return;
      }
      setRegeneratingGroupId(groupId);
      try {
        const updatedGroup = await repositories.organization.regenerateGroupInviteCode(groupId);
        if (groupsResource.data) {
          groupsResource.setData({
            ...groupsResource.data,
            items: groupsResource.data.items.map((g) => (g.id === groupId ? updatedGroup : g)),
          });
        }
        toast.showToast({
          message: `Новый код школьного класса: ${updatedGroup.inviteCode}`,
          tone: 'success',
        });
      } catch (error) {
        toast.showToast({
          message: normalizeError(error).message,
          tone: 'error',
        });
      } finally {
        setRegeneratingGroupId(null);
      }
    },
    [canManageGroups, groupsResource, toast],
  );

  if (!canReadGroups) {
    return (
      <Screen testID="org-groups-screen">
        <OrgAccessDenied
          testID="org-groups-access-denied"
          description="Раздел школьных профориентационных классов доступен куратору и администратору Колледжа СПО ГУАП"
          requiredSubRole="CURATOR"
        />
      </Screen>
    );
  }

  if (groupsResource.status === 'loading') {
    return (
      <Screen testID="org-groups-screen">
        <OrgScreenSkeleton testID="org-groups-loading" />
      </Screen>
    );
  }

  if (groupsResource.status === 'error') {
    return (
      <Screen testID="org-groups-screen">
        <OrgScreenError
          testID="org-groups-error"
          message={groupsResource.errorMessage}
          onRetry={groupsResource.reload}
        />
      </Screen>
    );
  }

  const selectedGroupObj =
    selectedGroupId === 'ALL' ? groups[0] : groups.find((g) => g.id === selectedGroupId);

  const selectedGroupStudents = selectedGroupObj
    ? students.filter((s) => s.groupId === selectedGroupObj.id)
    : [];
  const selectedGroupCompletedTrials = selectedGroupStudents.reduce(
    (sum, s) => sum + s.completedTrialsCount,
    0,
  );

  return (
    <Screen testID="org-groups-screen">
      <AppHeader
        title="Школьные группы"
        subtitle={
          canManageGroups
            ? 'Классы-партнёры · Профориентация и онлайн-профпробы'
            : 'Обзор школьных профориентационных классов Колледжа ГУАП'
        }
        rightAction={<OrgSubRoleHeaderBadge />}
      />
      <AnimatedScreen style={{ flex: 1 }}>
        <FlatList
          data={filteredStudents}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing[20],
            paddingTop: theme.spacing[16],
            paddingBottom: 112,
            gap: theme.spacing[12],
          }}
          ListHeaderComponent={
            <View style={{ gap: theme.spacing[16], marginBottom: theme.spacing[4] }}>
              <OrgOfflineBanner />

              {selectedGroupObj ? (
                <Card variant="subtle" padding={16} testID="org-group-summary-card">
                  <View style={[styles.headerRow, { gap: theme.spacing[12] }]}>
                    <Users size={18} color={theme.colors.brandBlue} strokeWidth={1.5} />
                    <View style={styles.flex}>
                      <Text variant="label" color="textPrimary">
                        {selectedGroupObj.name}
                      </Text>
                      <Text
                        variant="caption"
                        color="textSecondary"
                        tabular
                        style={{ marginTop: theme.spacing[2] }}
                      >
                        {`Школьников в группе: ${selectedGroupObj.studentCount} • Пройдено профпроб: ${selectedGroupCompletedTrials}`}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.inviteRow,
                      { marginTop: theme.spacing[12], gap: theme.spacing[8] },
                    ]}
                  >
                    <Badge
                      testID="org-group-invite-badge"
                      label={`Код класса: ${selectedGroupObj.inviteCode}`}
                      tone="brand"
                    />
                    {canManageGroups ? (
                      <Button
                        testID="org-group-regenerate-code"
                        size="sm"
                        variant="secondary"
                        label="Обновить код"
                        loading={regeneratingGroupId === selectedGroupObj.id}
                        leftIcon={
                          <RefreshCw size={16} color={theme.colors.textPrimary} strokeWidth={1.5} />
                        }
                        onPress={() => void handleRegenerateInvite(selectedGroupObj.id)}
                      />
                    ) : (
                      <Badge label="Только просмотр" tone="neutral" />
                    )}
                  </View>
                </Card>
              ) : null}

              <SearchInput
                testID="org-groups-search"
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Поиск школьника, класса или направления СПО"
              />

              <FilterChips
                testID="org-groups-filter"
                options={groupChipOptions}
                selected={[selectedGroupId]}
                onToggle={(groupId) => setSelectedGroupId(groupId)}
              />
            </View>
          }
          renderItem={({ item }) => {
            const activityMeta = getActivityMeta(item.activityLevel);
            return (
              <Card
                testID={`org-student-row-${item.id}`}
                padding={16}
                onPress={() => handleOpenStudent(item)}
                accessibilityLabel={`${item.fullName}, пройдено профпроб: ${item.completedTrialsCount}`}
              >
                <View style={[styles.headerRow, { gap: theme.spacing[12] }]}>
                  <Avatar size="sm" accessibilityLabel={item.fullName} />
                  <View style={styles.flex}>
                    <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                      <Text
                        variant="label"
                        color="textPrimary"
                        style={styles.flex}
                        numberOfLines={1}
                      >
                        {item.fullName}
                      </Text>
                      <Badge label={item.groupShortName} tone="neutral" />
                    </View>
                    <Text
                      variant="caption"
                      color="textSecondary"
                      numberOfLines={1}
                      style={{ marginTop: theme.spacing[2] }}
                    >
                      {item.schoolGradeLabel}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.metaStrip,
                    { marginTop: theme.spacing[12], gap: theme.spacing[8] },
                  ]}
                >
                  <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                    <BookOpen size={14} color={theme.colors.brandBlue} strokeWidth={1.5} />
                    <Text variant="caption" color="textPrimary" tabular>
                      {`Профпроб пройдено: ${item.completedTrialsCount}`}
                    </Text>
                  </View>
                  <Badge label={activityMeta.label} tone={activityMeta.tone} />
                </View>

                <View
                  style={[styles.metaStrip, { marginTop: theme.spacing[8], gap: theme.spacing[8] }]}
                >
                  {item.interestedSpecialties.map((spec) => (
                    <Badge key={spec} label={spec} tone="info" />
                  ))}
                </View>

                <View
                  style={[styles.metaItem, { marginTop: theme.spacing[8], gap: theme.spacing[8] }]}
                >
                  <Activity size={14} color={theme.colors.textSecondary} strokeWidth={1.5} />
                  <Text
                    variant="caption"
                    color="textSecondary"
                    numberOfLines={1}
                    style={styles.flex}
                  >
                    {item.activitySummary}
                  </Text>
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              testID="org-groups-empty"
              title="Школьники не найдены"
              description="Измените параметры поиска или выберите другой школьный класс"
              actionLabel="Сбросить фильтры"
              onAction={() => {
                setSearchQuery('');
                setSelectedGroupId('ALL');
              }}
            />
          }
        />
      </AnimatedScreen>

      <BottomSheet
        testID="org-student-detail-sheet"
        visible={Boolean(activeStudent)}
        onClose={() => setActiveStudent(null)}
        title={activeStudent?.fullName ?? 'Карточка школьника'}
        subtitle={activeStudent ? activeStudent.schoolGradeLabel : undefined}
        footer={
          canEditStudentNotes ? (
            <Button
              testID="org-student-save-note"
              label="Сохранить заметку куратора"
              fullWidth
              leftIcon={<UserCheck size={18} color={theme.colors.textInverse} strokeWidth={1.5} />}
              onPress={handleSaveNote}
            />
          ) : (
            <Button
              label="Закрыть"
              variant="secondary"
              fullWidth
              onPress={() => setActiveStudent(null)}
            />
          )
        }
      >
        {activeStudent ? (
          <View style={{ gap: theme.spacing[16] }}>
            <Card variant="subtle" padding={12}>
              <Text variant="caption" color="textSecondary">
                Интересные направления СПО ГУАП
              </Text>
              <View
                style={[styles.metaStrip, { marginTop: theme.spacing[8], gap: theme.spacing[8] }]}
              >
                {activeStudent.interestedSpecialties.map((spec) => (
                  <Badge key={spec} label={spec} tone="brand" />
                ))}
              </View>

              <Text
                variant="caption"
                color="textSecondary"
                style={{ marginTop: theme.spacing[12] }}
              >
                {`Пройденные онлайн-профпробы (${activeStudent.completedTrialsCount})`}
              </Text>
              <View style={{ marginTop: theme.spacing[4], gap: theme.spacing[4] }}>
                {activeStudent.completedTrialNames.map((trialName) => (
                  <Text key={trialName} variant="bodySmall" color="textPrimary">
                    {`• ${trialName}`}
                  </Text>
                ))}
              </View>

              <Text
                variant="caption"
                color="textSecondary"
                style={{ marginTop: theme.spacing[12] }}
              >
                Активность на пробах
              </Text>
              <Text variant="bodySmall" color="textPrimary" style={{ marginTop: theme.spacing[4] }}>
                {activeStudent.activitySummary}
              </Text>
            </Card>

            <Input
              testID="org-student-note-input"
              label="Заметка куратора"
              multiline
              disabled={!canEditStudentNotes}
              value={noteDraft}
              onChangeText={setNoteDraft}
              placeholder="Зафиксируйте интересы школьника и рекомендации по профпробам"
              helper={
                canEditStudentNotes
                  ? 'Видна только куратору школьной профориентационной группы'
                  : 'Редактирование заметок доступно только подроли «Куратор»'
              }
            />
          </View>
        ) : null}
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inviteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
});
