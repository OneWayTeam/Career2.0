import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { BookOpen, Clock, Eye, Plus } from 'lucide-react-native';
import type { Course, CourseStatus } from '@career-nav/shared-types';
import {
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
import { normalizeError, repositories } from '@/services/api';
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

function resolveCourseBadge(status: CourseStatus): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'PUBLISHED':
      return { label: 'Опубликован', tone: 'success' };
    case 'DRAFT':
      return { label: 'Черновик', tone: 'neutral' };
    case 'REVIEW':
      return { label: 'На модерации', tone: 'warning' };
    case 'ARCHIVED':
      return { label: 'Архив', tone: 'neutral' };
  }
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
  const [createSheetOpen, setCreateSheetOpen] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newDescription, setNewDescription] = useState<string>('');
  const [creating, setCreating] = useState<boolean>(false);

  const coursesResource = useAsyncResource(
    () => repositories.organization.listCourses({ page: 1, pageSize: 50 }),
    subRole ?? 'ORG_ADMIN',
  );

  const courses = useMemo<Course[]>(
    () => coursesResource.data?.items ?? [],
    [coursesResource.data],
  );

  const filterOptions = useMemo<FilterChipOption<CourseFilterValue>[]>(
    () => [
      { value: 'ALL', label: 'Все программы', count: courses.length },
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
              : 'Курс переведён в черновики',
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

  const handleCreateCourse = useCallback(async () => {
    if (!canAuthorCourses) {
      return;
    }
    setCreating(true);
    try {
      const created = await repositories.organization.upsertCourse({
        title: newTitle,
        shortDescription:
          newDescription.trim() ||
          'Практический образовательный модуль для абитуриентов инженерных направлений ГУАП.',
        status: 'DRAFT',
      });
      if (coursesResource.data) {
        coursesResource.setData({
          ...coursesResource.data,
          items: [created, ...coursesResource.data.items],
          totalItems: coursesResource.data.totalItems + 1,
        });
      }
      setNewTitle('');
      setNewDescription('');
      setCreateSheetOpen(false);
      toast.showToast({
        message: 'Черновик профпробы создан',
        tone: 'success',
      });
    } catch (error) {
      toast.showToast({
        message: normalizeError(error).message,
        tone: 'error',
      });
    } finally {
      setCreating(false);
    }
  }, [canAuthorCourses, coursesResource, newDescription, newTitle, toast]);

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
      <FlatList
        data={filteredCourses}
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
                  Курсы и профпробы
                </Text>
                <Text
                  variant="caption"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[4] }}
                >
                  {canTogglePublish
                    ? 'Управление каталогом и публикацией учебных программ ГУАП'
                    : 'Режим чтения образовательного каталога организации'}
                </Text>
              </View>
              <OrgSubRoleHeaderBadge />
            </View>

            {!canTogglePublish ? (
              <Card variant="subtle" padding={12} testID="org-courses-readonly-banner">
                <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                  <Eye size={18} color={theme.colors.textSecondary} strokeWidth={1.75} />
                  <Text variant="caption" color="textSecondary" style={styles.flex}>
                    Изменение статуса публикации доступно методисту и администратору организации
                  </Text>
                </View>
              </Card>
            ) : null}

            {canAuthorCourses ? (
              <Button
                testID="org-courses-create-open"
                label="Создать новую профпробу"
                variant="secondary"
                leftIcon={<Plus size={18} color={theme.colors.textPrimary} strokeWidth={1.75} />}
                onPress={() => setCreateSheetOpen(true)}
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
          const isPublished = item.status === 'PUBLISHED';

          return (
            <Card testID={`org-course-card-${item.id}`} padding={16}>
              <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
                <Badge
                  testID={`org-course-status-${item.id}`}
                  label={statusMeta.label}
                  tone={statusMeta.tone}
                  showDot
                />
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
                style={[styles.metaStrip, { marginTop: theme.spacing[12], gap: theme.spacing[16] }]}
              >
                <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                  <BookOpen size={16} color={theme.colors.textSecondary} strokeWidth={1.75} />
                  <Text variant="caption" color="textSecondary" tabular>
                    {`${item.lessonsCount} ур.`}
                  </Text>
                </View>
                <View style={[styles.metaItem, { gap: theme.spacing[4] }]}>
                  <Clock size={16} color={theme.colors.textSecondary} strokeWidth={1.75} />
                  <Text variant="caption" color="textSecondary" tabular>
                    {`${item.durationHours} ч`}
                  </Text>
                </View>
                {item.skillTags[0] ? <Badge label={item.skillTags[0]} tone="info" /> : null}
              </View>

              {canTogglePublish ? (
                <View style={{ marginTop: theme.spacing[16] }}>
                  <Button
                    testID={`org-course-toggle-${item.id}`}
                    size="sm"
                    variant={isPublished ? 'secondary' : 'primary'}
                    loading={updatingCourseId === item.id}
                    label={isPublished ? 'Снять в черновик' : 'Опубликовать курс'}
                    onPress={() => void handleToggleCourseStatus(item)}
                  />
                </View>
              ) : null}
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            testID="org-courses-empty"
            title="Курсы по фильтру не найдены"
            description="Сбросьте параметры поиска, чтобы увидеть все учебные модули ГУАП"
            actionLabel="Показать все курсы"
            onAction={() => {
              setSearchQuery('');
              setStatusFilter('ALL');
            }}
          />
        }
      />

      <BottomSheet
        testID="org-course-create-sheet"
        visible={createSheetOpen}
        onClose={() => setCreateSheetOpen(false)}
        title="Новая профпроба"
        subtitle="Черновик образовательного модуля организации"
        footer={
          <Button
            testID="org-course-create-submit"
            label="Сохранить черновик"
            fullWidth
            loading={creating}
            onPress={() => void handleCreateCourse()}
          />
        }
      >
        <View style={{ gap: theme.spacing[16] }}>
          <Input
            testID="org-course-title-input"
            label="Название курса или профпробы"
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder="Например, Архитектура бортовых систем"
          />
          <Input
            testID="org-course-desc-input"
            label="Краткое описание"
            multiline
            value={newDescription}
            onChangeText={setNewDescription}
            placeholder="Чему научится школьник или студент на практикуме"
          />
        </View>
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
