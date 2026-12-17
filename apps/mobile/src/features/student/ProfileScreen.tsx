import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Copy, KeyRound, Pencil, RefreshCw, Repeat } from 'lucide-react-native';
import type { OrgSubRole, StudentProfile, UserRole } from '@career-nav/shared-types';
import {
  AnimatedScreen,
  AppHeader,
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  Divider,
  Input,
  ListItem,
  Screen,
  StatTile,
  Text,
} from '@/components/ui';
import { ORG_SUB_ROLE_DESCRIPTIONS, ORG_SUB_ROLE_LABELS, ROLE_LABELS, ru } from '@/localization';
import { IS_MOCK_MODE, isForceMockMode, repositories } from '@/services/api';
import { DEMO_ACCESS_CODE, getMockDb } from '@/services/mock';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import {
  ScreenError,
  ScreenSkeleton,
  formatShortDate,
  useAsyncResource,
  useSafeToast,
  useStudentNavigation,
} from './support';

function normalizeCertificateGpa(score: number | undefined): number {
  if (score === undefined || !Number.isFinite(score)) {
    return 4.5;
  }
  if (score >= 3 && score <= 5) {
    return Math.round(score * 100) / 100;
  }
  if (score > 5) {
    const scale = score <= 100 ? 100 : 300;
    const normalized = 3 + (Math.min(score, scale) / scale) * 2;
    return Math.round(Math.min(5, Math.max(3, normalized)) * 100) / 100;
  }
  return 3;
}

function parseCertificateGpa(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 3 || value > 5) {
    return null;
  }
  return Math.round(value * 100) / 100;
}

const editProfileFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Введите имя и фамилию').max(120, 'Слишком длинное имя'),
  phone: z
    .string()
    .trim()
    .refine((val) => val.length === 0 || /^\+?[0-9\s()-]{10,18}$/.test(val), {
      message: 'Некорректный формат телефона',
    }),
  city: z.string().trim().min(2, 'Укажите город').max(100, 'Слишком длинное название'),
  gradeOrCourse: z.string().trim().min(1, 'Укажите класс или курс').max(40, 'Максимум 40 символов'),
  gpaText: z
    .string()
    .trim()
    .refine((val) => val.length === 0 || parseCertificateGpa(val) !== null, {
      message: 'Введите балл аттестата от 3.00 до 5.00',
    }),
});

type EditProfileFormValues = z.infer<typeof editProfileFormSchema>;

export interface DemoRoleOption {
  key: string;
  role: UserRole;
  subRole?: OrgSubRole;
  title: string;
  subtitle: string;
}

export const DEMO_ROLE_OPTIONS: readonly DemoRoleOption[] = [
  {
    key: 'STUDENT',
    role: 'STUDENT',
    title: 'Ученик — Артём Соколов',
    subtitle: '9 класс, поступление в Колледж ГУАП (СПО)',
  },
  {
    key: 'PARENT',
    role: 'PARENT',
    title: 'Родитель — Елена Соколова',
    subtitle: 'Просмотр прогресса ребёнка и согласий родителей',
  },
  {
    key: 'ORG_ADMIN',
    role: 'ORGANIZATION',
    subRole: 'ORG_ADMIN',
    title: ORG_SUB_ROLE_LABELS.ORG_ADMIN,
    subtitle: ORG_SUB_ROLE_DESCRIPTIONS.ORG_ADMIN,
  },
  {
    key: 'METHODIST',
    role: 'ORGANIZATION',
    subRole: 'METHODIST',
    title: ORG_SUB_ROLE_LABELS.METHODIST,
    subtitle: ORG_SUB_ROLE_DESCRIPTIONS.METHODIST,
  },
  {
    key: 'TEACHER_REVIEWER',
    role: 'ORGANIZATION',
    subRole: 'TEACHER_REVIEWER',
    title: ORG_SUB_ROLE_LABELS.TEACHER_REVIEWER,
    subtitle: ORG_SUB_ROLE_DESCRIPTIONS.TEACHER_REVIEWER,
  },
  {
    key: 'CURATOR',
    role: 'ORGANIZATION',
    subRole: 'CURATOR',
    title: ORG_SUB_ROLE_LABELS.CURATOR,
    subtitle: ORG_SUB_ROLE_DESCRIPTIONS.CURATOR,
  },
  {
    key: 'ADMISSIONS_CAREER',
    role: 'ORGANIZATION',
    subRole: 'ADMISSIONS_CAREER',
    title: ORG_SUB_ROLE_LABELS.ADMISSIONS_CAREER,
    subtitle: ORG_SUB_ROLE_DESCRIPTIONS.ADMISSIONS_CAREER,
  },
  {
    key: 'PLATFORM_ADMIN',
    role: 'PLATFORM_ADMIN',
    title: 'Администратор платформы',
    subtitle: 'Верификация организаций, контент, аудит и AI-мониторинг',
  },
];

function resolveInitialAccessCode(studentId: string | undefined): {
  code: string;
  expiresAt?: string;
} {
  if (!IS_MOCK_MODE && !isForceMockMode()) {
    return { code: '—' };
  }
  const db = getMockDb();
  const active = db.accessCodes.find(
    (entry) =>
      (!studentId || entry.studentId === studentId) &&
      !entry.revokedAt &&
      Date.parse(entry.expiresAt) > Date.now(),
  );
  if (active) {
    return { code: active.code, expiresAt: active.expiresAt };
  }
  return { code: DEMO_ACCESS_CODE };
}

export function ProfileScreen(): React.ReactElement {
  const { theme } = useTheme();
  const nav = useStudentNavigation();
  const { showToast } = useSafeToast();

  const user = useAuthStore((state) => state.user);
  const updateUserProfile = useAuthStore((state) => state.updateUserProfile);
  const switchDemoRole = useAuthStore((state) => state.switchDemoRole);

  const loader = useCallback(() => repositories.student.getProfile(), []);
  const profileResource = useAsyncResource<StudentProfile>(loader);
  const profile = profileResource.data;

  const initialCode = useMemo(() => resolveInitialAccessCode(user?.id), [user?.id]);
  const [accessCode, setAccessCode] = useState<string>(initialCode.code);
  const [codeExpiresAt, setCodeExpiresAt] = useState<string | undefined>(initialCode.expiresAt);
  const [copied, setCopied] = useState<boolean>(false);
  const [regenerating, setRegenerating] = useState<boolean>(false);
  const [editOpen, setEditOpen] = useState<boolean>(false);
  const [roleSheetOpen, setRoleSheetOpen] = useState<boolean>(false);
  const [switchingKey, setSwitchingKey] = useState<string | null>(null);

  useEffect(() => {
    const resolved = resolveInitialAccessCode(user?.id);
    setAccessCode(resolved.code);
    setCodeExpiresAt(resolved.expiresAt);
  }, [user?.id]);

  const buildEditDefaults = useCallback((): EditProfileFormValues => {
    return {
      fullName: user?.fullName ?? 'Артём Соколов',
      phone: user?.phone ?? '',
      city: profile?.city ?? 'Санкт-Петербург',
      gradeOrCourse: profile?.gradeOrCourse ?? '11 класс',
      gpaText:
        profile?.gpaOrExamScore !== undefined
          ? normalizeCertificateGpa(profile.gpaOrExamScore).toFixed(2)
          : '',
    };
  }, [profile, user]);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EditProfileFormValues>({
    resolver: zodResolver(editProfileFormSchema),
    defaultValues: buildEditDefaults(),
  });

  useEffect(() => {
    if (profile || user) {
      reset(buildEditDefaults());
    }
  }, [buildEditDefaults, profile, reset, user]);

  const handleOpenEdit = useCallback(() => {
    reset(buildEditDefaults());
    setEditOpen(true);
  }, [buildEditDefaults, reset]);

  const handleCopyCode = useCallback(async () => {
    if (!accessCode || accessCode === '—') {
      showToast({ message: 'Сначала выпустите новый код доступа', tone: 'info' });
      return;
    }
    try {
      const maybeClipboard = (
        globalThis as unknown as {
          navigator?: { clipboard?: { writeText?: (text: string) => Promise<void> } };
        }
      ).navigator?.clipboard;
      if (maybeClipboard?.writeText) {
        await maybeClipboard.writeText(accessCode);
      } else {
        await Share.share({
          message: accessCode,
          title: 'Код доступа для родителя ГУАП',
        });
      }
      setCopied(true);
      showToast({ message: `Код доступа ${accessCode} скопирован`, tone: 'success' });
    } catch {
      showToast({ message: 'Не удалось передать код доступа', tone: 'error' });
    }
  }, [accessCode, showToast]);

  const handleRegenerateCode = useCallback(() => {
    setRegenerating(true);
    setCopied(false);
    repositories.student
      .generateParentAccessCode({
        canViewDiagnostics: true,
        canViewTrials: true,
        canViewRoadmap: true,
      })
      .then((generated) => {
        setAccessCode(generated.code);
        setCodeExpiresAt(generated.expiresAt);
        showToast({ message: `Сформирован новый код: ${generated.code}`, tone: 'success' });
      })
      .catch(() => {
        showToast({ message: 'Не удалось выпустить новый код доступа', tone: 'error' });
      })
      .finally(() => setRegenerating(false));
  }, [showToast]);

  const onSubmitProfile = handleSubmit(async (values) => {
    try {
      const trimmedGpa = values.gpaText.trim();
      const parsedGpa = trimmedGpa.length > 0 ? parseCertificateGpa(trimmedGpa) : null;
      const profilePatch = {
        fullName: values.fullName.trim(),
        phone: values.phone.trim() ? values.phone.trim() : undefined,
        city: values.city.trim(),
        gradeOrCourse: values.gradeOrCourse.trim(),
        ...(parsedGpa !== null ? { gpaOrExamScore: parsedGpa } : {}),
      };
      await updateUserProfile(profilePatch);
      if (user?.role !== 'STUDENT' && parsedGpa !== null) {
        await repositories.student.updateProfile({ gpaOrExamScore: parsedGpa });
      }
      const updated = await repositories.student.getProfile();
      profileResource.setData(updated);
      setEditOpen(false);
      showToast({ message: 'Профиль обновлён', tone: 'success' });
    } catch {
      showToast({ message: 'Не удалось сохранить изменения профиля', tone: 'error' });
    }
  });

  const handleSwitchRole = useCallback(
    (option: DemoRoleOption) => {
      setSwitchingKey(option.key);
      switchDemoRole(option.role, option.subRole)
        .then(() => {
          setRoleSheetOpen(false);
          showToast({ message: `Активна роль: ${option.title}`, tone: 'info' });
        })
        .catch(() => {
          showToast({ message: 'Не удалось переключить демо-роль', tone: 'error' });
        })
        .finally(() => setSwitchingKey(null));
    },
    [showToast, switchDemoRole],
  );

  const displayName = user?.fullName ?? 'Артём Соколов';
  const displayEmail = user?.email ?? 'artem.sokolov@guap.ru';
  const activeRoleLabel = user ? ROLE_LABELS[user.role] : ROLE_LABELS.STUDENT;

  return (
    <Screen edges={['top', 'left', 'right']} testID="profile-screen">
      <AppHeader
        title="Профиль"
        onBack={nav.canGoBack() ? nav.goBack : undefined}
        rightAction={
          <Button
            testID="profile-edit-open"
            label="Изменить"
            variant="ghost"
            size="sm"
            leftIcon={<Pencil size={16} color={theme.colors.textLink} strokeWidth={1.5} />}
            onPress={handleOpenEdit}
          />
        }
      />

      {profileResource.status === 'loading' ? <ScreenSkeleton testID="profile-loading" /> : null}
      {profileResource.status === 'error' ? (
        <ScreenError
          testID="profile-error"
          message={profileResource.errorMessage}
          onRetry={profileResource.reload}
        />
      ) : null}

      {profileResource.status === 'ready' && profile ? (
        <AnimatedScreen style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: theme.spacing[20],
              paddingBottom: 112,
              gap: theme.spacing[24],
            }}
          >
            <View style={[styles.identityRow, { gap: theme.spacing[16] }]}>
              <Avatar uri={user?.avatarUrl} size="lg" testID="profile-avatar" />
              <View style={styles.flex}>
                <Text variant="section" testID="profile-full-name">
                  {displayName}
                </Text>
                <Text
                  variant="bodySmall"
                  color="textSecondary"
                  style={{ marginTop: theme.spacing[2] }}
                >
                  {displayEmail}
                </Text>
                <View
                  style={[styles.badgeRow, { gap: theme.spacing[8], marginTop: theme.spacing[8] }]}
                >
                  <Badge label={activeRoleLabel} tone="brand" />
                  <Badge label={ru.educationStages[profile.educationStage]} tone="neutral" />
                </View>
              </View>
            </View>

            <View style={[styles.statsGrid, { gap: theme.spacing[12] }]}>
              <StatTile
                testID="profile-stat-score"
                label="Средний балл аттестата"
                value={normalizeCertificateGpa(profile.gpaOrExamScore).toFixed(2)}
                delta={profile.gradeOrCourse}
                style={styles.flex}
              />
              <StatTile
                testID="profile-stat-xp"
                label="Опыт траектории"
                value={`${profile.xp} XP`}
                delta={`Уровень ${profile.level}`}
                style={styles.flex}
              />
            </View>

            <Card variant="goal" padding={20} testID="access-code-card">
              <View style={[styles.codeHeader, { gap: theme.spacing[12] }]}>
                <View style={styles.iconColumn}>
                  <KeyRound size={20} color={theme.colors.brandBlue} strokeWidth={1.6} />
                </View>
                <View style={styles.flex}>
                  <Text variant="title">Код доступа для родителя</Text>
                  <Text
                    variant="bodySmall"
                    color="textSecondary"
                    style={{ marginTop: theme.spacing[4] }}
                  >
                    Передайте этот код родителю при регистрации, чтобы связать аккаунты и управлять
                    согласиями
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.codeBox,
                  {
                    marginTop: theme.spacing[16],
                    paddingVertical: theme.spacing[12],
                    paddingHorizontal: theme.spacing[16],
                    backgroundColor: theme.colors.surface,
                    borderRadius: theme.radii.md,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Text variant="goal" tabular testID="access-code-value">
                  {accessCode}
                </Text>
                {codeExpiresAt ? (
                  <Text variant="caption" color="textSecondary" tabular>
                    {`Действует до ${formatShortDate(codeExpiresAt)}`}
                  </Text>
                ) : null}
              </View>

              <View
                style={[
                  styles.codeActions,
                  { gap: theme.spacing[8], marginTop: theme.spacing[12] },
                ]}
              >
                <Button
                  testID="access-code-copy"
                  label={copied ? 'Скопировано' : 'Скопировать код'}
                  variant="primary"
                  size="sm"
                  leftIcon={<Copy size={16} color={theme.colors.textInverse} strokeWidth={1.5} />}
                  onPress={handleCopyCode}
                />
                <Button
                  testID="access-code-regenerate"
                  label="Выпустить новый"
                  variant="secondary"
                  size="sm"
                  loading={regenerating}
                  leftIcon={
                    <RefreshCw size={16} color={theme.colors.textPrimary} strokeWidth={1.5} />
                  }
                  onPress={handleRegenerateCode}
                />
              </View>
            </Card>

            <View>
              <Text
                variant="label"
                color="textSecondary"
                style={{ marginBottom: theme.spacing[8] }}
              >
                Учебные данные
              </Text>
              <Card padding={0}>
                <ListItem
                  title="Город"
                  trailing={<Text variant="bodySmall">{profile.city}</Text>}
                />
                <ListItem
                  title="Класс или курс"
                  trailing={<Text variant="bodySmall">{profile.gradeOrCourse}</Text>}
                />
                <ListItem
                  testID="profile-info-gpa"
                  title="Балл аттестата"
                  trailing={
                    <Text variant="bodySmall" tabular>
                      {normalizeCertificateGpa(profile.gpaOrExamScore).toFixed(2)}
                    </Text>
                  }
                />
                <ListItem
                  title="Телефон"
                  bordered={false}
                  trailing={<Text variant="bodySmall">{user?.phone ?? 'Не указан'}</Text>}
                />
              </Card>
            </View>

            {profile.interests.length > 0 ? (
              <View>
                <Text
                  variant="label"
                  color="textSecondary"
                  style={{ marginBottom: theme.spacing[8] }}
                >
                  Приоритетные интересы
                </Text>
                <View style={[styles.badgeRow, { gap: theme.spacing[8] }]}>
                  {profile.interests.map((interest) => (
                    <Badge key={interest} label={interest} tone="neutral" />
                  ))}
                </View>
              </View>
            ) : null}

            <Divider />

            <Card variant="subtle" padding={16}>
              <Text variant="label">{ru.auth.demoRoleSwitchTitle}</Text>
              <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
                Проверьте интерфейс родителя, сотрудников организации (5 подролей) или
                администратора платформы
              </Text>
              <Button
                testID="role-switcher-open"
                label="Переключить демо-роль"
                variant="secondary"
                size="sm"
                leftIcon={<Repeat size={16} color={theme.colors.textPrimary} strokeWidth={1.5} />}
                style={{ marginTop: theme.spacing[12], alignSelf: 'flex-start' }}
                onPress={() => setRoleSheetOpen(true)}
              />
            </Card>
          </ScrollView>
        </AnimatedScreen>
      ) : null}

      <BottomSheet
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        title="Редактирование профиля"
        subtitle="Обновите контактные и учебные данные"
        testID="profile-edit-sheet"
        footer={
          <View style={[styles.sheetFooter, { gap: theme.spacing[8] }]}>
            <Button
              testID="profile-edit-cancel"
              label="Отмена"
              variant="secondary"
              onPress={() => setEditOpen(false)}
              style={styles.flex}
            />
            <Button
              testID="profile-edit-save"
              label="Сохранить"
              loading={isSubmitting}
              onPress={onSubmitProfile}
              style={styles.flex}
            />
          </View>
        }
      >
        <ScrollView
          style={styles.editFormScroll}
          contentContainerStyle={{
            gap: theme.spacing[12],
            paddingBottom: theme.spacing[16],
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Controller
            control={control}
            name="fullName"
            render={({ field: { value, onChange, onBlur } }) => (
              <Input
                testID="profile-input-fullname"
                label="Имя и фамилия"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.fullName?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="phone"
            render={({ field: { value, onChange, onBlur } }) => (
              <Input
                testID="profile-input-phone"
                label="Телефон"
                placeholder="+7 (921) 000-00-00"
                keyboardType="phone-pad"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.phone?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="city"
            render={({ field: { value, onChange, onBlur } }) => (
              <Input
                testID="profile-input-city"
                label="Город"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.city?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="gradeOrCourse"
            render={({ field: { value, onChange, onBlur } }) => (
              <Input
                testID="profile-input-grade"
                label="Класс или курс"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.gradeOrCourse?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="gpaText"
            render={({ field: { value, onChange, onBlur } }) => (
              <Input
                testID="profile-input-gpa"
                label="Средний балл аттестата (3.00 – 5.00)"
                placeholder="Например, 4.65"
                keyboardType="decimal-pad"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.gpaText?.message}
              />
            )}
          />
        </ScrollView>
      </BottomSheet>

      <BottomSheet
        visible={roleSheetOpen}
        onClose={() => setRoleSheetOpen(false)}
        title="Демо-роли платформы"
        subtitle="Мгновенный переход между ролями для проверки сценариев"
        testID="role-switcher-sheet"
      >
        <ScrollView style={styles.roleScroll} showsVerticalScrollIndicator={false}>
          <Card padding={0}>
            {DEMO_ROLE_OPTIONS.map((option, index) => {
              const isCurrent =
                user?.role === option.role &&
                (!option.subRole || user?.activeOrgSubRole === option.subRole);
              return (
                <ListItem
                  key={option.key}
                  testID={`demo-role-${option.key}`}
                  title={option.title}
                  subtitle={option.subtitle}
                  selected={isCurrent}
                  disabled={switchingKey !== null}
                  bordered={index < DEMO_ROLE_OPTIONS.length - 1}
                  trailing={isCurrent ? <Badge label="Текущая" tone="brand" /> : undefined}
                  onPress={() => handleSwitchRole(option)}
                />
              );
            })}
          </Card>
        </ScrollView>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
  },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconColumn: {
    width: 24,
    paddingTop: 3,
    alignItems: 'center',
  },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  codeActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  sheetFooter: {
    flexDirection: 'row',
  },
  editFormScroll: {
    maxHeight: 420,
  },
  roleScroll: {
    maxHeight: 400,
  },
});
