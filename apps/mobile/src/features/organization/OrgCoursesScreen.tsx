import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Clock,
  Eye,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react-native';
import type {
  AssignmentCheckMode,
  Course,
  CourseStatus,
  LessonType,
  RubricCriterion,
} from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  FilterChips,
  IconButton,
  Input,
  Screen,
  SearchInput,
  Text,
  type BadgeTone,
  type FilterChipOption,
} from '@/components/ui';
import { normalizeError, repositories } from '@/services/api';
import {
  getCourseEditorBundle,
  getCourseFormatMeta,
  saveCourseConstructor,
  type CourseDeliveryFormat,
  type CourseTargetGrades,
} from '@/services/mock/organizationRepo';
import { useTheme } from '@/theme';
import {
  OrgOfflineBanner,
  OrgScreenError,
  OrgScreenSkeleton,
  OrgSubRoleHeaderBadge,
  formatShortDate,
  useActiveOrgActor,
  useAsyncResource,
  useSafeToast,
} from './support';

type CourseFilterValue = 'ALL' | 'PUBLISHED' | 'DRAFT';

interface LessonDraftState {
  localId: string;
  id?: string;
  title: string;
  type: LessonType;
  durationMinutes: number;
}

interface AssignmentDraftState {
  localId: string;
  id?: string;
  title: string;
  instructions: string;
  checkMode: AssignmentCheckMode;
  passingScore: string;
  rubric: Array<{
    id: string;
    title: string;
    description: string;
    maxScore: string;
  }>;
}

interface SpoSpecialtyOption {
  id: string;
  code: string;
  shortTitle: string;
}

const SPO_GUAP_SPECIALTIES: readonly SpoSpecialtyOption[] = [
  { id: 'spec_09_02_07', code: '09.02.07', shortTitle: '09.02.07 Программирование' },
  { id: 'spec_10_02_05', code: '10.02.05', shortTitle: '10.02.05 Инфобезопасность' },
  { id: 'spec_09_02_06', code: '09.02.06', shortTitle: '09.02.06 Сетевое адм.' },
  { id: 'spec_11_02_16', code: '11.02.16', shortTitle: '11.02.16 Электроника' },
  { id: 'spec_15_02_10', code: '15.02.10', shortTitle: '15.02.10 Робототехника' },
  { id: 'spec_27_02_07', code: '27.02.07', shortTitle: '27.02.07 Качество систем' },
];

const TARGET_GRADE_OPTIONS: FilterChipOption<CourseTargetGrades>[] = [
  { value: '8-9', label: '8–9 класс' },
  { value: '10-11', label: '10–11 класс' },
];

const DELIVERY_FORMAT_OPTIONS: FilterChipOption<CourseDeliveryFormat>[] = [
  { value: 'ONLINE', label: 'Онлайн' },
  { value: 'OFFLINE', label: 'Офлайн · Кампус ГУАП' },
];

const LESSON_TYPE_OPTIONS: FilterChipOption<LessonType>[] = [
  { value: 'THEORY', label: 'Теория' },
  { value: 'ASSIGNMENT', label: 'Практика' },
  { value: 'VIDEO', label: 'Видео' },
];

const CHECK_MODE_OPTIONS: FilterChipOption<AssignmentCheckMode>[] = [
  { value: 'AUTO_TEST', label: 'AUTO' },
  { value: 'AI_RUBRIC', label: 'AI_RUBRIC' },
  { value: 'MANUAL_REVIEW', label: 'MANUAL' },
];

function resolveCourseBadge(status: CourseStatus): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'PUBLISHED':
      return { label: 'Опубликована', tone: 'success' };
    case 'DRAFT':
      return { label: 'Черновик', tone: 'neutral' };
    case 'REVIEW':
      return { label: 'На модерации', tone: 'warning' };
    case 'ARCHIVED':
      return { label: 'Архив', tone: 'neutral' };
  }
}

function getSpecialtyCodeLabel(specialtyIds: string[]): string | null {
  const firstId = specialtyIds[0];
  if (!firstId) {
    return null;
  }
  const found = SPO_GUAP_SPECIALTIES.find((s) => s.id === firstId);
  return found ? found.code : null;
}

function makeDefaultLessons(): LessonDraftState[] {
  return [
    {
      localId: 'draft_les_1',
      title: 'Знакомство с профессией и задачей',
      type: 'THEORY',
      durationMinutes: 20,
    },
    {
      localId: 'draft_les_2',
      title: 'Практический разбор кейса',
      type: 'ASSIGNMENT',
      durationMinutes: 35,
    },
  ];
}

function makeDefaultAssignments(): AssignmentDraftState[] {
  return [
    {
      localId: 'draft_asgn_1',
      title: 'Итоговая практическая задача профпробы',
      instructions: 'Выполните практический кейс и приложите результат на проверку.',
      checkMode: 'MANUAL_REVIEW',
      passingScore: '70',
      rubric: [
        {
          id: 'rub_new_1',
          title: 'Корректность инженерного решения',
          description: 'Соответствие условиям задания',
          maxScore: '60',
        },
        {
          id: 'rub_new_2',
          title: 'Оформление и аргументация',
          description: 'Понятное описание выбранного подхода',
          maxScore: '40',
        },
      ],
    },
  ];
}

export function OrgCoursesScreen(): React.ReactElement {
  const { theme } = useTheme();
  const toast = useSafeToast();
  const { subRole, can } = useActiveOrgActor();

  const canTogglePublish = can('org:publish_courses') || can('org:manage_settings');
  const canAuthorCourses = can('org:manage_courses');

  const [statusFilter, setStatusFilter] = useState<CourseFilterValue>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [updatingCourseId, setUpdatingCourseId] = useState<string | null>(null);

  // Full Constructor state (create NEW or edit EXISTING)
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [editingCourseId, setEditingCourseId] = useState<string | undefined>(undefined);
  const [editingStatus, setEditingStatus] = useState<CourseStatus>('DRAFT');
  const [titleInput, setTitleInput] = useState<string>('');
  const [descriptionInput, setDescriptionInput] = useState<string>('');
  const [specialtyId, setSpecialtyId] = useState<string>('spec_09_02_07');
  const [targetGrades, setTargetGrades] = useState<CourseTargetGrades>('8-9');
  const [deliveryFormat, setDeliveryFormat] = useState<CourseDeliveryFormat>('ONLINE');
  const [durationHoursInput, setDurationHoursInput] = useState<string>('4');
  const [lessonDrafts, setLessonDrafts] = useState<LessonDraftState[]>(makeDefaultLessons);
  const [assignmentDrafts, setAssignmentDrafts] =
    useState<AssignmentDraftState[]>(makeDefaultAssignments);
  const [savingEditor, setSavingEditor] = useState<boolean>(false);

  const coursesResource = useAsyncResource(
    () => repositories.organization.listCourses({ page: 1, pageSize: 50 }),
    subRole ?? 'ORG_ADMIN',
  );

  const courses = useMemo<Course[]>(
    () => coursesResource.data?.items ?? [],
    [coursesResource.data],
  );

  const specialtyChipOptions = useMemo<FilterChipOption<string>[]>(
    () =>
      SPO_GUAP_SPECIALTIES.map((spec) => ({
        value: spec.id,
        label: spec.shortTitle,
      })),
    [],
  );

  const filterOptions = useMemo<FilterChipOption<CourseFilterValue>[]>(
    () => [
      { value: 'ALL', label: 'Все профпробы', count: courses.length },
      {
        value: 'PUBLISHED',
        label: 'Опубликованы',
        count: courses.filter((c) => c.status === 'PUBLISHED').length,
      },
      {
        value: 'DRAFT',
        label: 'Черновики',
        count: courses.filter((c) => c.status !== 'PUBLISHED').length,
      },
    ],
    [courses],
  );

  const filteredCourses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return courses.filter((course) => {
      const matchesStatus =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'PUBLISHED'
            ? course.status === 'PUBLISHED'
            : course.status !== 'PUBLISHED';
      if (!matchesStatus) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        course.title.toLowerCase().includes(query) ||
        course.shortDescription.toLowerCase().includes(query) ||
        course.skillTags.some((tag) => tag.toLowerCase().includes(query))
      );
    });
  }, [courses, searchQuery, statusFilter]);

  const handleOpenCreateEditor = useCallback(() => {
    setEditingCourseId(undefined);
    setEditingStatus('DRAFT');
    setTitleInput('');
    setDescriptionInput('');
    setSpecialtyId('spec_09_02_07');
    setTargetGrades('8-9');
    setDeliveryFormat('ONLINE');
    setDurationHoursInput('4');
    setLessonDrafts(makeDefaultLessons());
    setAssignmentDrafts(makeDefaultAssignments());
    setEditorOpen(true);
  }, []);

  const handleOpenEditEditor = useCallback((course: Course) => {
    const bundle = getCourseEditorBundle(course.id);
    setEditingCourseId(course.id);
    setEditingStatus(course.status);
    setTitleInput(course.title);
    setDescriptionInput(course.shortDescription);
    const matchingSpo = course.specialtyIds.find((id) =>
      SPO_GUAP_SPECIALTIES.some((spec) => spec.id === id),
    );
    setSpecialtyId(matchingSpo ?? 'spec_09_02_07');
    setTargetGrades(bundle?.targetGrades ?? '8-9');
    setDeliveryFormat(bundle?.deliveryFormat ?? 'ONLINE');
    setDurationHoursInput(String(course.durationHours));

    if (bundle && bundle.lessons.length > 0) {
      setLessonDrafts(
        bundle.lessons.map((lesson, idx) => ({
          localId: lesson.id || `les_${idx}`,
          id: lesson.id,
          title: lesson.title,
          type: lesson.type === 'CHECKLIST' ? 'THEORY' : lesson.type,
          durationMinutes: lesson.durationMinutes,
        })),
      );
    } else {
      setLessonDrafts(makeDefaultLessons());
    }

    if (bundle && bundle.assignments.length > 0) {
      setAssignmentDrafts(
        bundle.assignments.map((asgn, idx) => ({
          localId: asgn.id || `asgn_${idx}`,
          id: asgn.id,
          title: asgn.title,
          instructions: asgn.instructions,
          checkMode: asgn.checkMode,
          passingScore: String(asgn.passingScore),
          rubric: asgn.rubric.map((r) => ({
            id: r.id,
            title: r.title,
            description: r.description,
            maxScore: String(r.maxScore),
          })),
        })),
      );
    } else {
      setAssignmentDrafts(makeDefaultAssignments());
    }

    setEditorOpen(true);
  }, []);

  const handleAddLesson = useCallback(() => {
    setLessonDrafts((prev) => [
      ...prev,
      {
        localId: `les_new_${Date.now()}_${prev.length}`,
        title: `Урок ${prev.length + 1}`,
        type: 'THEORY',
        durationMinutes: 20,
      },
    ]);
  }, []);

  const handleMoveLesson = useCallback((index: number, direction: -1 | 1) => {
    setLessonDrafts((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const current = next[index];
      const swapped = next[targetIndex];
      if (!current || !swapped) {
        return prev;
      }
      next[index] = swapped;
      next[targetIndex] = current;
      return next;
    });
  }, []);

  const handleDeleteLesson = useCallback((index: number) => {
    setLessonDrafts((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const handleAddAssignment = useCallback(() => {
    setAssignmentDrafts((prev) => [
      ...prev,
      {
        localId: `asgn_new_${Date.now()}_${prev.length}`,
        title: `Практическое задание ${prev.length + 1}`,
        instructions: 'Выполните задачу и загрузите файл результата для проверки.',
        checkMode: 'MANUAL_REVIEW',
        passingScore: '70',
        rubric: [
          {
            id: `rub_${Date.now()}_1`,
            title: 'Точность выполнения задания',
            description: 'Соответствие требованиям профпробы',
            maxScore: '100',
          },
        ],
      },
    ]);
  }, []);

  const handleDeleteAssignment = useCallback((index: number) => {
    setAssignmentDrafts((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const handleAddRubricCriterion = useCallback((assignmentIndex: number) => {
    setAssignmentDrafts((prev) =>
      prev.map((asgn, idx) =>
        idx === assignmentIndex
          ? {
              ...asgn,
              rubric: [
                ...asgn.rubric,
                {
                  id: `rub_${Date.now()}_${asgn.rubric.length + 1}`,
                  title: `Критерий ${asgn.rubric.length + 1}`,
                  description: 'Оценка качества выполненного шага',
                  maxScore: '25',
                },
              ],
            }
          : asgn,
      ),
    );
  }, []);

  const handleDeleteRubricCriterion = useCallback(
    (assignmentIndex: number, criterionIndex: number) => {
      setAssignmentDrafts((prev) =>
        prev.map((asgn, idx) =>
          idx === assignmentIndex
            ? {
                ...asgn,
                rubric: asgn.rubric.filter((_, cIdx) => cIdx !== criterionIndex),
              }
            : asgn,
        ),
      );
    },
    [],
  );

  const handleSaveEditor = useCallback(
    async (targetStatus: CourseStatus) => {
      if (!canAuthorCourses) {
        return;
      }
      setSavingEditor(true);
      try {
        const parsedHours = Math.max(1, Number(durationHoursInput) || 4);
        const saved = await saveCourseConstructor({
          courseId: editingCourseId,
          title: titleInput,
          shortDescription: descriptionInput,
          specialtyId,
          targetGrades,
          deliveryFormat,
          durationHours: parsedHours,
          status: targetStatus,
          lessons: lessonDrafts.map((les) => ({
            id: les.id,
            title: les.title,
            type: les.type,
            durationMinutes: les.durationMinutes,
          })),
          assignments: assignmentDrafts.map((asgn) => {
            const rubric: RubricCriterion[] = asgn.rubric.map((r) => ({
              id: r.id,
              title: r.title,
              description: r.description,
              maxScore: Math.max(5, Number(r.maxScore) || 25),
            }));
            return {
              id: asgn.id,
              title: asgn.title,
              instructions: asgn.instructions,
              checkMode: asgn.checkMode,
              passingScore: Math.max(1, Number(asgn.passingScore) || 70),
              rubric,
            };
          }),
        });

        if (coursesResource.data) {
          const exists = coursesResource.data.items.some((item) => item.id === saved.id);
          coursesResource.setData({
            ...coursesResource.data,
            items: exists
              ? coursesResource.data.items.map((item) => (item.id === saved.id ? saved : item))
              : [saved, ...coursesResource.data.items],
            totalItems: exists
              ? coursesResource.data.totalItems
              : coursesResource.data.totalItems + 1,
          });
        }

        setEditorOpen(false);
        toast.showToast({
          message:
            targetStatus === 'PUBLISHED'
              ? 'Профпроба сохранена и опубликована'
              : editingCourseId
                ? 'Изменения профпробы сохранены в черновик'
                : 'Черновик профпробы создан',
          tone: 'success',
        });
      } catch (error) {
        toast.showToast({
          message: normalizeError(error).message,
          tone: 'error',
        });
      } finally {
        setSavingEditor(false);
      }
    },
    [
      assignmentDrafts,
      canAuthorCourses,
      coursesResource,
      deliveryFormat,
      descriptionInput,
      durationHoursInput,
      editingCourseId,
      lessonDrafts,
      specialtyId,
      targetGrades,
      titleInput,
      toast,
    ],
  );

  const handleToggleCourseStatus = useCallback(
    async (course: Course) => {
      if (!canTogglePublish) {
        return;
      }
      setUpdatingCourseId(course.id);
      try {
        const nextStatus: CourseStatus = course.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
        const updated =
          nextStatus === 'PUBLISHED'
            ? await repositories.organization.publishCourse(course.id)
            : await repositories.organization.upsertCourse({
                id: course.id,
                title: course.title,
                status: 'DRAFT',
              });

        if (coursesResource.data) {
          coursesResource.setData({
            ...coursesResource.data,
            items: coursesResource.data.items.map((item) =>
              item.id === updated.id ? updated : item,
            ),
          });
        }

        toast.showToast({
          message:
            updated.status === 'PUBLISHED'
              ? 'Профпроба опубликована в каталоге'
              : 'Профпроба снята с публикации',
          tone: 'success',
        });
      } catch (error) {
        toast.showToast({
          message: normalizeError(error).message,
          tone: 'error',
        });
      } finally {
        setUpdatingCourseId(null);
      }
    },
    [canTogglePublish, coursesResource, toast],
  );

  if (coursesResource.status === 'loading') {
    return (
      <Screen testID="org-courses-screen">
        <OrgScreenSkeleton testID="org-courses-loading" />
      </Screen>
    );
  }

  if (coursesResource.status === 'error') {
    return (
      <Screen testID="org-courses-screen">
        <OrgScreenError
          testID="org-courses-error"
          message={coursesResource.errorMessage}
          onRetry={coursesResource.reload}
        />
      </Screen>
    );
  }

  return (
    <Screen testID="org-courses-screen">
      <AppHeader
        title="Профпробы"
        subtitle="Профпробы Колледжа СПО ГУАП для школьников"
        rightAction={<OrgSubRoleHeaderBadge />}
      />
      <AnimatedScreen style={{ flex: 1 }}>
        <FlatList
          data={filteredCourses}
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

              {!canTogglePublish ? (
                <Card variant="subtle" padding={12} testID="org-courses-readonly-banner">
                  <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                    <Eye size={18} color={theme.colors.textSecondary} strokeWidth={1.5} />
                    <Text variant="caption" color="textSecondary" style={styles.flex}>
                      Редактирование конструктора и публикация профпроб доступны методисту и
                      администратору Колледжа ГУАП
                    </Text>
                  </View>
                </Card>
              ) : null}

              {canAuthorCourses ? (
                <Button
                  testID="org-courses-create-open"
                  label="Создать профпробу"
                  variant="primary"
                  leftIcon={<Plus size={18} color={theme.colors.textInverse} strokeWidth={1.5} />}
                  onPress={handleOpenCreateEditor}
                />
              ) : null}

              <SearchInput
                testID="org-courses-search"
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Поиск по названию или компетенции"
              />

              <FilterChips
                testID="org-courses-filter"
                options={filterOptions}
                selected={[statusFilter]}
                onToggle={(val) => setStatusFilter(val)}
              />
            </View>
          }
          renderItem={({ item }) => {
            const statusMeta = resolveCourseBadge(item.status);
            const formatMeta = getCourseFormatMeta(item.id);
            const isPublished = item.status === 'PUBLISHED';
            const specCode = getSpecialtyCodeLabel(item.specialtyIds);

            return (
              <Card testID={`org-course-card-${item.id}`} padding={16}>
                <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                  <View style={[styles.badgeGroup, { gap: theme.spacing[8] }]}>
                    <Badge
                      testID={`org-course-status-${item.id}`}
                      label={statusMeta.label}
                      tone={statusMeta.tone}
                      showDot
                    />
                    <Badge
                      testID={`org-course-format-${item.id}`}
                      label={formatMeta.badgeLabel}
                      tone={formatMeta.isOnline ? 'info' : 'warning'}
                    />
                  </View>
                  <Text variant="caption" color="textSecondary" tabular>
                    {`Обновлено ${formatShortDate(item.updatedAt)}`}
                  </Text>
                </View>

                <Text variant="title" color="textPrimary" style={{ marginTop: theme.spacing[8] }}>
                  {item.title}
                </Text>

                <Text
                  variant="bodySmall"
                  color="textSecondary"
                  numberOfLines={2}
                  style={{ marginTop: theme.spacing[4] }}
                >
                  {item.shortDescription}
                </Text>

                <View
                  style={[
                    styles.metaStrip,
                    { marginTop: theme.spacing[12], gap: theme.spacing[12] },
                  ]}
                >
                  <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                    <BookOpen size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
                    <Text variant="caption" color="textSecondary" tabular>
                      {`${item.lessonsCount} ур.`}
                    </Text>
                  </View>
                  <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                    <Clock size={16} color={theme.colors.textSecondary} strokeWidth={1.5} />
                    <Text variant="caption" color="textSecondary" tabular>
                      {`${item.durationHours} ч`}
                    </Text>
                  </View>
                  {specCode ? <Badge label={`СПО ${specCode}`} tone="brand" /> : null}
                  {item.skillTags[0] ? <Badge label={item.skillTags[0]} tone="info" /> : null}
                </View>

                {canAuthorCourses || canTogglePublish ? (
                  <View
                    style={[
                      styles.actionsRow,
                      { marginTop: theme.spacing[16], gap: theme.spacing[8] },
                    ]}
                  >
                    {canAuthorCourses ? (
                      <Button
                        testID={`org-course-edit-${item.id}`}
                        size="sm"
                        variant="secondary"
                        label="Редактировать"
                        leftIcon={
                          <Pencil size={15} color={theme.colors.textPrimary} strokeWidth={1.5} />
                        }
                        onPress={() => handleOpenEditEditor(item)}
                        style={styles.flex}
                      />
                    ) : null}
                    {canTogglePublish ? (
                      <Button
                        testID={`org-course-toggle-${item.id}`}
                        size="sm"
                        variant={isPublished ? 'secondary' : 'primary'}
                        loading={updatingCourseId === item.id}
                        label={isPublished ? 'Снять с публикации' : 'Опубликовать'}
                        onPress={() => void handleToggleCourseStatus(item)}
                        style={styles.flex}
                      />
                    ) : null}
                  </View>
                ) : null}
              </Card>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              testID="org-courses-empty"
              title="Профпробы не найдены"
              description="Сбросьте параметры поиска, чтобы увидеть все программы Колледжа СПО ГУАП"
              actionLabel="Показать все профпробы"
              onAction={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
              }}
            />
          }
        />
      </AnimatedScreen>

      <BottomSheet
        testID="org-course-editor-sheet"
        visible={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingCourseId ? 'Редактор профпробы' : 'Новая профпроба'}
        subtitle="Колледж СПО ГУАП · Конструктор уроков и практических заданий"
        footer={
          <View style={[styles.actionsRow, { gap: theme.spacing[8] }]}>
            <Button
              testID="org-course-save-draft"
              variant="secondary"
              label="Сохранить черновик"
              loading={savingEditor}
              onPress={() => void handleSaveEditor('DRAFT')}
              style={styles.flex}
            />
            {canTogglePublish ? (
              <Button
                testID="org-course-publish-btn"
                variant="primary"
                label={editingStatus === 'PUBLISHED' ? 'Обновить публикацию' : 'Опубликовать'}
                loading={savingEditor}
                onPress={() => void handleSaveEditor('PUBLISHED')}
                style={styles.flex}
              />
            ) : null}
          </View>
        }
      >
        <ScrollView
          style={styles.editorScroll}
          contentContainerStyle={{ gap: theme.spacing[16], paddingBottom: theme.spacing[16] }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ gap: theme.spacing[12] }}>
            <Text variant="label" color="textPrimary">
              Основные параметры
            </Text>
            <Input
              testID="org-course-title-input"
              label="Название профпробы"
              value={titleInput}
              onChangeText={setTitleInput}
              placeholder="Например, Профпроба: Веб-сервисы на Python"
            />
            <Input
              testID="org-course-desc-input"
              label="Описание для школьников"
              multiline
              value={descriptionInput}
              onChangeText={setDescriptionInput}
              placeholder="Какую профессию примерит школьник и какой результат получит"
            />
            <View style={{ gap: theme.spacing[8] }}>
              <Text variant="caption" color="textSecondary">
                Специальность СПО ГУАП
              </Text>
              <FilterChips
                testID="org-course-specialty-picker"
                options={specialtyChipOptions}
                selected={[specialtyId]}
                onToggle={(val) => setSpecialtyId(val)}
              />
            </View>
            <View style={{ gap: theme.spacing[8] }}>
              <Text variant="caption" color="textSecondary">
                Формат проведения
              </Text>
              <FilterChips
                testID="org-course-format-picker"
                options={DELIVERY_FORMAT_OPTIONS}
                selected={[deliveryFormat]}
                onToggle={(val) => setDeliveryFormat(val)}
              />
            </View>
            <View style={{ gap: theme.spacing[8] }}>
              <Text variant="caption" color="textSecondary">
                Целевые классы
              </Text>
              <FilterChips
                testID="org-course-grades-picker"
                options={TARGET_GRADE_OPTIONS}
                selected={[targetGrades]}
                onToggle={(val) => setTargetGrades(val)}
              />
            </View>
            <Input
              testID="org-course-hours-input"
              label="Длительность (часов)"
              keyboardType="numeric"
              value={durationHoursInput}
              onChangeText={(val) => setDurationHoursInput(val.replace(/[^0-9]/g, ''))}
              placeholder="4"
            />
          </View>

          <View style={{ gap: theme.spacing[12] }}>
            <View style={styles.headerRow}>
              <Text variant="label" color="textPrimary">
                {`Конструктор уроков (${lessonDrafts.length})`}
              </Text>
              <Button
                testID="org-course-add-lesson"
                size="sm"
                variant="secondary"
                label="Добавить урок"
                leftIcon={<Plus size={14} color={theme.colors.textPrimary} strokeWidth={1.5} />}
                onPress={handleAddLesson}
              />
            </View>

            {lessonDrafts.map((lesson, idx) => (
              <Card
                key={lesson.localId}
                testID={`org-course-lesson-${idx}`}
                variant="subtle"
                padding={12}
              >
                <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                  <Badge label={`Урок ${idx + 1}`} tone="neutral" />
                  <View style={[styles.actionsRow, { gap: theme.spacing[4] }]}>
                    <IconButton
                      testID={`org-course-lesson-up-${idx}`}
                      accessibilityLabel="Переместить урок вверх"
                      size={38}
                      disabled={idx === 0}
                      icon={<ArrowUp size={15} color={theme.colors.textPrimary} />}
                      onPress={() => handleMoveLesson(idx, -1)}
                    />
                    <IconButton
                      testID={`org-course-lesson-down-${idx}`}
                      accessibilityLabel="Переместить урок вниз"
                      size={38}
                      disabled={idx === lessonDrafts.length - 1}
                      icon={<ArrowDown size={15} color={theme.colors.textPrimary} />}
                      onPress={() => handleMoveLesson(idx, 1)}
                    />
                    <IconButton
                      testID={`org-course-lesson-delete-${idx}`}
                      accessibilityLabel="Удалить урок"
                      size={38}
                      icon={<Trash2 size={15} color={theme.colors.error} />}
                      onPress={() => handleDeleteLesson(idx)}
                    />
                  </View>
                </View>

                <View style={{ marginTop: theme.spacing[8], gap: theme.spacing[8] }}>
                  <Input
                    testID={`org-course-lesson-title-${idx}`}
                    label="Название урока"
                    value={lesson.title}
                    onChangeText={(text) =>
                      setLessonDrafts((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, title: text } : item)),
                      )
                    }
                  />
                  <FilterChips
                    testID={`org-course-lesson-type-${idx}`}
                    options={LESSON_TYPE_OPTIONS}
                    selected={[lesson.type]}
                    onToggle={(nextType) =>
                      setLessonDrafts((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, type: nextType } : item)),
                      )
                    }
                  />
                </View>
              </Card>
            ))}
          </View>

          <View style={{ gap: theme.spacing[12] }}>
            <View style={styles.headerRow}>
              <Text variant="label" color="textPrimary">
                {`Практические задания (${assignmentDrafts.length})`}
              </Text>
              <Button
                testID="org-course-add-assignment"
                size="sm"
                variant="secondary"
                label="Добавить задание"
                leftIcon={<Plus size={14} color={theme.colors.textPrimary} strokeWidth={1.5} />}
                onPress={handleAddAssignment}
              />
            </View>

            {assignmentDrafts.map((asgn, aIdx) => (
              <Card
                key={asgn.localId}
                testID={`org-course-assignment-${aIdx}`}
                variant="subtle"
                padding={12}
              >
                <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                  <Badge label={`Задание ${aIdx + 1}`} tone="info" />
                  <IconButton
                    testID={`org-course-assignment-delete-${aIdx}`}
                    accessibilityLabel="Удалить задание"
                    size={38}
                    icon={<Trash2 size={15} color={theme.colors.error} />}
                    onPress={() => handleDeleteAssignment(aIdx)}
                  />
                </View>

                <View style={{ marginTop: theme.spacing[8], gap: theme.spacing[12] }}>
                  <Input
                    testID={`org-course-assignment-title-${aIdx}`}
                    label="Название задания"
                    value={asgn.title}
                    onChangeText={(text) =>
                      setAssignmentDrafts((prev) =>
                        prev.map((item, i) => (i === aIdx ? { ...item, title: text } : item)),
                      )
                    }
                  />

                  <View style={{ gap: theme.spacing[8] }}>
                    <Text variant="caption" color="textSecondary">
                      Режим проверки
                    </Text>
                    <FilterChips
                      testID={`org-course-assignment-mode-${aIdx}`}
                      options={CHECK_MODE_OPTIONS}
                      selected={[asgn.checkMode]}
                      onToggle={(mode) =>
                        setAssignmentDrafts((prev) =>
                          prev.map((item, i) => (i === aIdx ? { ...item, checkMode: mode } : item)),
                        )
                      }
                    />
                  </View>

                  <Input
                    testID={`org-course-assignment-passing-${aIdx}`}
                    label="Проходной балл"
                    keyboardType="numeric"
                    value={asgn.passingScore}
                    onChangeText={(val) =>
                      setAssignmentDrafts((prev) =>
                        prev.map((item, i) =>
                          i === aIdx ? { ...item, passingScore: val.replace(/[^0-9]/g, '') } : item,
                        ),
                      )
                    }
                  />

                  <View style={{ gap: theme.spacing[8] }}>
                    <View style={styles.headerRow}>
                      <Text variant="caption" color="textSecondary">
                        {`Критерии рубрики (${asgn.rubric.length})`}
                      </Text>
                      <Button
                        testID={`org-course-assignment-add-rubric-${aIdx}`}
                        size="sm"
                        variant="ghost"
                        label="Добавить критерий"
                        onPress={() => handleAddRubricCriterion(aIdx)}
                      />
                    </View>

                    {asgn.rubric.map((criterion, cIdx) => (
                      <View
                        key={criterion.id}
                        style={[styles.rubricRow, { gap: theme.spacing[8] }]}
                      >
                        <View style={styles.flex}>
                          <Input
                            testID={`org-course-rubric-title-${aIdx}-${cIdx}`}
                            label={`Критерий ${cIdx + 1}`}
                            value={criterion.title}
                            onChangeText={(text) =>
                              setAssignmentDrafts((prev) =>
                                prev.map((item, i) =>
                                  i === aIdx
                                    ? {
                                        ...item,
                                        rubric: item.rubric.map((r, ri) =>
                                          ri === cIdx ? { ...r, title: text } : r,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }
                          />
                        </View>
                        <View style={styles.rubricScoreInput}>
                          <Input
                            testID={`org-course-rubric-score-${aIdx}-${cIdx}`}
                            label="Макс."
                            keyboardType="numeric"
                            value={criterion.maxScore}
                            onChangeText={(val) =>
                              setAssignmentDrafts((prev) =>
                                prev.map((item, i) =>
                                  i === aIdx
                                    ? {
                                        ...item,
                                        rubric: item.rubric.map((r, ri) =>
                                          ri === cIdx
                                            ? { ...r, maxScore: val.replace(/[^0-9]/g, '') }
                                            : r,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }
                          />
                        </View>
                        {asgn.rubric.length > 1 ? (
                          <IconButton
                            testID={`org-course-rubric-delete-${aIdx}-${cIdx}`}
                            accessibilityLabel="Удалить критерий"
                            size={38}
                            icon={<Trash2 size={14} color={theme.colors.error} />}
                            onPress={() => handleDeleteRubricCriterion(aIdx, cIdx)}
                          />
                        ) : null}
                      </View>
                    ))}
                  </View>
                </View>
              </Card>
            ))}
          </View>
        </ScrollView>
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
  badgeGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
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
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  editorScroll: {
    maxHeight: 500,
  },
  rubricRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  rubricScoreInput: {
    width: 78,
  },
  flex: {
    flex: 1,
  },
});
