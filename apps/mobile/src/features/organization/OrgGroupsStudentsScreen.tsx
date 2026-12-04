import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { RefreshCw, UserCheck, Users } from 'lucide-react-native';
import type { StudentGroup } from '@career-nav/shared-types';
import {
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  FilterChips,
  Input,
  ProgressBar,
  Screen,
  SearchInput,
  Text,
  type FilterChipOption,
} from '@/components/ui';
import { normalizeError, repositories } from '@/services/api';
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

interface GroupStudentRow {
  id: string;
  groupId: string;
  groupShortName: string;
  fullName: string;
  gradeLabel: string;
  targetSpecialty: string;
  progressPercent: number;
  completedTrials: number;
  examScore: number;
  curatorNote: string;
}

const INITIAL_GROUP_STUDENTS: readonly GroupStudentRow[] = [
  {
    id: DEMO_IDS.STUDENT_ARTEM,
    groupId: 'grp_1',
    groupShortName: 'ИШ-11А',
    fullName: 'Артём Соколов',
    gradeLabel: '11 класс • Инженерный профиль',
    targetSpecialty: '09.03.04 Программная инженерия',
    progressPercent: 78,
    completedTrials: 2,
    examScore: 256,
    curatorNote: 'Уверенно идёт по треку разработки ПО, готовит диплом олимпиады ГУАП.',
  },
  {
    id: 'stu_ish_2',
    groupId: 'grp_1',
    groupShortName: 'ИШ-11А',
    fullName: 'Максим Лебедев',
    gradeLabel: '11 класс • Лицей № 366',
    targetSpecialty: '24.03.02 Системы управления движением и навигация',
    progressPercent: 64,
    completedTrials: 1,
    examScore: 238,
    curatorNote: 'Прошёл практикум по телеметрии БПЛА, рекомендована консультация по физике.',
  },
  {
    id: 'stu_cyber_1',
    groupId: 'grp_2',
    groupShortName: 'КБ-10',
    fullName: 'София Крылова',
    gradeLabel: '10 класс • Киберполигон',
    targetSpecialty: '10.03.01 Информационная безопасность',
    progressPercent: 61,
    completedTrials: 1,
    examScore: 244,
    curatorNote: 'Активна на разборах сетевой безопасности Института № 5 ГУАП.',
  },
  {
    id: DEMO_IDS.STUDENT_DARYA,
    groupId: 'grp_3',
    groupShortName: 'СПО-204',
    fullName: 'Дарья Морозова',
    gradeLabel: '2 курс СПО • СПб КЭП',
    targetSpecialty: '10.03.01 Информационная безопасность',
    progressPercent: 67,
    completedTrials: 1,
    examScore: 259,
    curatorNote: 'Отправила заявку на верификацию поступления и контракт REST API на проверку.',
  },
  {
    id: 'stu_spo_2',
    groupId: 'grp_3',
    groupShortName: 'СПО-204',
    fullName: 'Кирилл Захаров',
    gradeLabel: '3 курс СПО • Радиотехника',
    targetSpecialty: '11.03.02 Инфокоммуникационные технологии',
    progressPercent: 52,
    completedTrials: 1,
    examScore: 224,
    curatorNote: 'Нужно закрыть диагностику гибких навыков до конца месяца.',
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
  const [students, setStudents] = useState<GroupStudentRow[]>(() => [...INITIAL_GROUP_STUDENTS]);
  const [activeStudent, setActiveStudent] = useState<GroupStudentRow | null>(null);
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

  const groupChipOptions = useMemo<FilterChipOption<string>[]>(() => {
    const base: FilterChipOption<string>[] = [
      { value: 'ALL', label: 'Все группы', count: students.length },
    ];
    for (const grp of groups) {
      const shortTitle = grp.name.split('•')[0]?.trim() || grp.name;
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
        student.targetSpecialty.toLowerCase().includes(normalized) ||
        student.groupShortName.toLowerCase().includes(normalized)
      );
    });
  }, [searchQuery, selectedGroupId, students]);

  const handleOpenStudent = useCallback((student: GroupStudentRow) => {
    setActiveStudent(student);
    setNoteDraft(student.curatorNote);
  }, []);

  const handleSaveNote = useCallback(() => {
    if (!activeStudent || !canEditStudentNotes) {
      return;
    }
    const cleaned = noteDraft.trim();
    setStudents((prev) =>
      prev.map((item) => (item.id === activeStudent.id ? { ...item, curatorNote: cleaned } : item)),
    );
    setActiveStudent((prev) => (prev ? { ...prev, curatorNote: cleaned } : null));
    toast.showToast({
      message: 'Заметка куратора сохранена',
      tone: 'success',
    });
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
          message: `Новый код группы: ${updatedGroup.inviteCode}`,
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
          description="Раздел учебных групп и прогресса учеников доступен куратору учебных групп и администратору организации."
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

  return (
    <Screen testID="org-groups-screen">
      <FlatList
        data={filteredStudents}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing[20],
          paddingTop: theme.spacing[16],
          paddingBottom: theme.spacing[40],
          gap: theme.spacing[12],
        }}
        ListHeaderComponent={
          <View style={{ gap: theme.spacing[16], marginBottom: theme.spacing[4] }}>
            <OrgOfflineBanner />

            <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
              <View style={styles.flex}>
                <Text variant="section" color="textPrimary" accessibilityRole="header">
                  Учебные группы и ученики
                </Text>
                <Text
                  variant="caption"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[4] }}
                >
                  {canManageGroups
                    ? 'Управление кодами приглашений и сопровождение учеников'
                    : 'Обзор состава и среднего прогресса учебных групп ГУАП'}
                </Text>
              </View>
              <OrgSubRoleHeaderBadge />
            </View>

            {selectedGroupObj ? (
              <Card variant="subtle" padding={16} testID="org-group-summary-card">
                <View style={[styles.headerRow, { gap: theme.spacing[12] }]}>
                  <View
                    style={[
                      styles.groupIcon,
                      { backgroundColor: theme.colors.surface, borderRadius: theme.radii.md },
                    ]}
                  >
                    <Users size={20} color={theme.colors.brandBlue} strokeWidth={1.75} />
                  </View>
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
                      {`Учеников: ${selectedGroupObj.studentCount} • Средний прогресс: ${selectedGroupObj.averageProgressPercent}%`}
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
                    label={`Код группы: ${selectedGroupObj.inviteCode}`}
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
                        <RefreshCw size={16} color={theme.colors.textPrimary} strokeWidth={1.75} />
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
              placeholder="Поиск ученика или специальности"
            />

            <FilterChips
              testID="org-groups-filter"
              options={groupChipOptions}
              selected={[selectedGroupId]}
              onToggle={(groupId) => setSelectedGroupId(groupId)}
            />
          </View>
        }
        renderItem={({ item }) => (
          <Card
            testID={`org-student-row-${item.id}`}
            padding={16}
            onPress={() => handleOpenStudent(item)}
            accessibilityLabel={`${item.fullName}, прогресс ${item.progressPercent}%`}
          >
            <View style={[styles.headerRow, { gap: theme.spacing[12] }]}>
              <Avatar size="sm" accessibilityLabel={item.fullName} />
              <View style={styles.flex}>
                <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                  <Text variant="label" color="textPrimary" style={styles.flex} numberOfLines={1}>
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
                  {item.targetSpecialty}
                </Text>
              </View>
            </View>

            <View style={{ marginTop: theme.spacing[12] }}>
              <ProgressBar
                label={`Траектория • ЕГЭ/балл ${item.examScore}`}
                value={item.progressPercent}
                showValue
              />
            </View>
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState
            testID="org-groups-empty"
            title="Ученики не найдены"
            description="Измените параметры поиска или выберите другую учебную группу"
            actionLabel="Сбросить фильтры"
            onAction={() => {
              setSearchQuery('');
              setSelectedGroupId('ALL');
            }}
          />
        }
      />

      <BottomSheet
        testID="org-student-detail-sheet"
        visible={Boolean(activeStudent)}
        onClose={() => setActiveStudent(null)}
        title={activeStudent?.fullName ?? 'Карточка ученика'}
        subtitle={
          activeStudent
            ? `${activeStudent.groupShortName} • ${activeStudent.gradeLabel}`
            : undefined
        }
        footer={
          canEditStudentNotes ? (
            <Button
              testID="org-student-save-note"
              label="Сохранить заметку куратора"
              fullWidth
              leftIcon={<UserCheck size={18} color={theme.colors.textInverse} strokeWidth={1.75} />}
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
                Целевое направление ГУАП
              </Text>
              <Text variant="label" color="textPrimary" style={{ marginTop: theme.spacing[4] }}>
                {activeStudent.targetSpecialty}
              </Text>
              <View
                style={[
                  styles.metricsRow,
                  { marginTop: theme.spacing[12], gap: theme.spacing[16] },
                ]}
              >
                <View>
                  <Text variant="caption" color="textSecondary">
                    Ориентир баллов
                  </Text>
                  <Text variant="title" color="textPrimary" tabular>
                    {activeStudent.examScore}
                  </Text>
                </View>
                <View>
                  <Text variant="caption" color="textSecondary">
                    Завершено профпроб
                  </Text>
                  <Text variant="title" color="textPrimary" tabular>
                    {activeStudent.completedTrials}
                  </Text>
                </View>
                <View>
                  <Text variant="caption" color="textSecondary">
                    Готовность
                  </Text>
                  <Text variant="title" color="brandBlue" tabular>
                    {`${activeStudent.progressPercent}%`}
                  </Text>
                </View>
              </View>
            </Card>

            <Input
              testID="org-student-note-input"
              label="Заметка куратора"
              multiline
              disabled={!canEditStudentNotes}
              value={noteDraft}
              onChangeText={setNoteDraft}
              placeholder="Зафиксируйте договорённости и рекомендации для ученика"
              helper={
                canEditStudentNotes
                  ? 'Видна только куратору учебной группы'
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
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  groupIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
});
