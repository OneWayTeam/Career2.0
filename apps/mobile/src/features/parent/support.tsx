import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Controller, useForm } from 'react-hook-form';
import { KeyRound, UserPlus, WifiOff } from 'lucide-react-native';
import type { ChildLink, LegalDocumentType, OrgSubRole, UserRole } from '@career-nav/shared-types';
import { linkChildByCodeSchema, type LinkChildByCodeInput } from '@career-nav/shared-validation';
import {
  BottomSheet,
  Button,
  Card,
  ErrorState,
  FilterChips,
  Input,
  Skeleton,
  Text,
  useToast,
  type FilterChipOption,
  type ToastContextValue,
} from '@/components/ui';
import { ORG_SUB_ROLE_DESCRIPTIONS, ORG_SUB_ROLE_LABELS } from '@/localization';
import type { ParentTabParamList } from '@/navigation/types';
import { normalizeError, repositories } from '@/services/api';
import { useAppStore } from '@/store';
import { useTheme } from '@/theme';

export type AsyncStatus = 'loading' | 'error' | 'ready';

export interface AsyncResource<T> {
  status: AsyncStatus;
  data: T | null;
  errorMessage: string | null;
  reload: () => void;
  setData: (next: T) => void;
}

/**
 * Loads data via repository call with automatic reload on key change and retry support.
 */
export function useAsyncResource<T>(
  loader: () => Promise<T>,
  dependencyKey: string = 'default',
): AsyncResource<T> {
  const [status, setStatus] = useState<AsyncStatus>('loading');
  const [data, setDataState] = useState<T | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    let active = true;
    setStatus('loading');
    loaderRef
      .current()
      .then((result) => {
        if (!active) {
          return;
        }
        setDataState(result);
        setErrorMessage(null);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        setErrorMessage(normalizeError(error).message);
        setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [dependencyKey, reloadToken]);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);
  const setData = useCallback((next: T) => {
    setDataState(next);
    setErrorMessage(null);
    setStatus('ready');
  }, []);

  return { status, data, errorMessage, reload, setData };
}

const NOOP_TOAST: ToastContextValue = {
  showToast: () => undefined,
  hideToast: () => undefined,
};

/**
 * Safe toast hook that works both inside ToastProvider and in isolated unit tests.
 */
export function useSafeToast(): ToastContextValue {
  try {
    return useToast();
  } catch {
    return NOOP_TOAST;
  }
}

export interface ParentNav {
  navigate: <RouteName extends keyof ParentTabParamList>(
    ...args: undefined extends ParentTabParamList[RouteName]
      ? [screen: RouteName] | [screen: RouteName, params: ParentTabParamList[RouteName]]
      : [screen: RouteName, params: ParentTabParamList[RouteName]]
  ) => void;
  goBack: () => void;
  canGoBack: () => boolean;
}

/**
 * Tab-level navigation safe for isolated tests rendered outside NavigationContainer.
 */
export function useParentNavigation(): ParentNav {
  const fallback = useMemo<ParentNav>(
    () => ({
      navigate: () => undefined,
      goBack: () => undefined,
      canGoBack: () => false,
    }),
    [],
  );

  try {
    const nav = useNavigation<NavigationProp<ParentTabParamList>>();
    if (!nav) {
      return fallback;
    }
    return {
      navigate: nav.navigate,
      goBack: nav.goBack,
      canGoBack: nav.canGoBack,
    };
  } catch {
    return fallback;
  }
}

/**
 * Resolves the active linked child from `appStore.selectedChildId` and keeps it synchronized.
 */
export function useSelectedChild(children: readonly ChildLink[]): {
  activeChild: ChildLink | null;
  selectChild: (studentId: string) => void;
} {
  const selectedChildId = useAppStore((state) => state.selectedChildId);
  const setSelectedChildId = useAppStore((state) => state.setSelectedChildId);

  const activeChild = useMemo<ChildLink | null>(() => {
    if (children.length === 0) {
      return null;
    }
    if (selectedChildId) {
      const matched = children.find((child) => child.studentId === selectedChildId);
      if (matched) {
        return matched;
      }
    }
    return children[0] ?? null;
  }, [children, selectedChildId]);

  useEffect(() => {
    if (activeChild && selectedChildId !== activeChild.studentId) {
      setSelectedChildId(activeChild.studentId);
    }
  }, [activeChild, selectedChildId, setSelectedChildId]);

  const selectChild = useCallback(
    (studentId: string) => {
      setSelectedChildId(studentId);
    },
    [setSelectedChildId],
  );

  return { activeChild, selectChild };
}

export interface ChildSwitcherBarProps {
  childrenList: readonly ChildLink[];
  selectedStudentId: string | null;
  onSelectChild: (studentId: string) => void;
  onPressAddChild?: () => void;
  testID?: string;
  addTestID?: string;
}

export function ChildSwitcherBar({
  childrenList,
  selectedStudentId,
  onSelectChild,
  onPressAddChild,
  testID = 'parent-child-switcher',
  addTestID = 'parent-link-child-open',
}: ChildSwitcherBarProps): React.ReactElement {
  const { theme } = useTheme();

  const chipOptions = useMemo<readonly FilterChipOption<string>[]>(
    () =>
      childrenList.map((child) => ({
        value: child.studentId,
        label: child.studentName,
      })),
    [childrenList],
  );

  return (
    <View style={[styles.switcherWrap, { gap: theme.spacing[12] }]}>
      <View style={styles.switcherHeader}>
        <Text variant="caption" color="textSecondary">
          Профиль ребёнка
        </Text>
        {onPressAddChild ? (
          <Button
            testID={addTestID}
            label="Привязать ребёнка"
            variant="ghost"
            size="sm"
            leftIcon={<UserPlus size={16} color={theme.colors.textLink} strokeWidth={1.5} />}
            onPress={onPressAddChild}
          />
        ) : null}
      </View>
      {chipOptions.length > 0 ? (
        <FilterChips
          testID={testID}
          options={chipOptions}
          selected={selectedStudentId ? [selectedStudentId] : []}
          onToggle={onSelectChild}
        />
      ) : null}
    </View>
  );
}

export interface LinkChildSheetProps {
  visible: boolean;
  onClose: () => void;
  onLinked: (link: ChildLink) => void;
  testID?: string;
}

export function LinkChildSheet({
  visible,
  onClose,
  onLinked,
  testID = 'link-child-sheet',
}: LinkChildSheetProps): React.ReactElement {
  const { theme } = useTheme();
  const { showToast } = useSafeToast();
  const setSelectedChildId = useAppStore((state) => state.setSelectedChildId);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LinkChildByCodeInput>({
    resolver: zodResolver(linkChildByCodeSchema),
    defaultValues: {
      childAccessCode: '',
    },
  });

  const handleDismiss = useCallback(() => {
    setSubmitError(null);
    reset({ childAccessCode: '' });
    onClose();
  }, [onClose, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const linked = await repositories.parent.linkChildByCode(values.childAccessCode);
      setSelectedChildId(linked.studentId);
      reset({ childAccessCode: '' });
      onLinked(linked);
      onClose();
      showToast({
        message: `Привязан профиль: ${linked.studentName}`,
        tone: 'success',
      });
    } catch (error: unknown) {
      setSubmitError(normalizeError(error).message);
    }
  });

  return (
    <BottomSheet
      visible={visible}
      onClose={handleDismiss}
      title="Привязать ребёнка по коду"
      subtitle="Введите 6–8-значный код из профиля ученика в Навигаторе ГУАП"
      testID={testID}
      footer={
        <View style={[styles.sheetFooter, { gap: theme.spacing[8] }]}>
          <Button
            testID={`${testID}-cancel`}
            label="Отмена"
            variant="secondary"
            onPress={handleDismiss}
            style={styles.flex}
          />
          <Button
            testID={`${testID}-submit`}
            label="Привязать"
            loading={isSubmitting}
            onPress={onSubmit}
            style={styles.flex}
          />
        </View>
      }
    >
      <View style={{ gap: theme.spacing[12] }}>
        <Controller
          control={control}
          name="childAccessCode"
          render={({ field: { value, onChange, onBlur } }) => (
            <Input
              testID={`${testID}-input`}
              label="Код доступа ребёнка"
              placeholder="Код ребёнка"
              helper="Например, GUAP26 или GUAP27 — код создаётся в разделе «Профиль» у ученика"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={8}
              leftIcon={<KeyRound size={18} color={theme.colors.textSecondary} strokeWidth={1.5} />}
              value={value}
              onChangeText={(nextText) => {
                if (submitError) {
                  setSubmitError(null);
                }
                onChange(nextText.toUpperCase());
              }}
              onBlur={onBlur}
              error={errors.childAccessCode?.message}
            />
          )}
        />

        {submitError ? (
          <Card
            variant="subtle"
            padding={12}
            testID={`${testID}-error`}
            style={{
              backgroundColor: theme.colors.errorBg,
              borderWidth: 1,
              borderColor: theme.colors.borderError,
            }}
          >
            <Text variant="caption" color="error" accessibilityRole="alert">
              {submitError}
            </Text>
          </Card>
        ) : null}
      </View>
    </BottomSheet>
  );
}

export function OfflineBanner({ testID }: { testID?: string }): React.ReactElement | null {
  const { theme } = useTheme();
  const isOffline = useAppStore((state) => state.isOfflineDemo);

  if (!isOffline) {
    return null;
  }

  return (
    <View
      testID={testID ?? 'parent-offline-banner'}
      style={[
        styles.offlineBanner,
        {
          backgroundColor: theme.colors.warningBg,
          borderBottomColor: theme.colors.border,
          paddingHorizontal: theme.spacing[20],
          paddingVertical: theme.spacing[8],
          gap: theme.spacing[8],
        },
      ]}
    >
      <WifiOff size={16} color={theme.colors.warning} strokeWidth={1.5} />
      <Text variant="caption" color="textPrimary" style={styles.flex}>
        Офлайн-режим: отображаются сохранённые данные профиля
      </Text>
    </View>
  );
}

export interface ScreenSkeletonProps {
  rows?: number;
  testID?: string;
}

export function ScreenSkeleton({ rows = 4, testID }: ScreenSkeletonProps): React.ReactElement {
  const { theme } = useTheme();
  return (
    <View testID={testID} style={{ gap: theme.spacing[12], padding: theme.spacing[20] }}>
      <Skeleton height={36} width="55%" />
      <Skeleton height={112} radius="lg" />
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} height={60} radius="md" />
      ))}
    </View>
  );
}

export interface ScreenErrorProps {
  message: string | null;
  onRetry: () => void;
  testID?: string;
}

export function ScreenError({ message, onRetry, testID }: ScreenErrorProps): React.ReactElement {
  const { theme } = useTheme();
  return (
    <View style={{ padding: theme.spacing[20] }}>
      <ErrorState
        testID={testID}
        description={message ?? undefined}
        onRetry={onRetry}
        title="Не удалось загрузить раздел"
      />
    </View>
  );
}

export function normalizeParentGpa(score: number): number {
  if (score <= 5) {
    return Math.round(score * 100) / 100;
  }
  const mapped = 3.4 + ((score - 170) / 110) * 1.4;
  return Math.round(Math.min(5, Math.max(3.4, mapped)) * 100) / 100;
}

export function calculateReadiness(score: number, cutoff: number): number {
  if (cutoff <= 0) {
    return 0;
  }
  const normalizedScore = normalizeParentGpa(score);
  const normalizedCutoff = normalizeParentGpa(cutoff);
  return Math.max(0, Math.min(100, Math.round((normalizedScore / normalizedCutoff) * 100)));
}

export function formatShortDate(iso: string | undefined): string {
  if (!iso) {
    return '';
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${parsed.getUTCFullYear()}`;
}

export interface ConsentDocumentMeta {
  title: string;
  summary: string;
  clauseReference: string;
  required: boolean;
}

export const CONSENT_DOCUMENT_META: Record<LegalDocumentType, ConsentDocumentMeta> = {
  MINOR_DATA_CONSENT: {
    title: 'Согласие законного представителя на обработку ПДн несовершеннолетнего',
    summary:
      'Разрешает формирование профиля компетенций, участие ребёнка в профпробах ГУАП и передачу анкеты в приёмную комиссию по запросу ученика.',
    clauseReference: 'Ст. 9 Федерального закона № 152-ФЗ',
    required: true,
  },
  PRIVACY_POLICY: {
    title: 'Политика обработки персональных данных (152-ФЗ)',
    summary:
      'Определяет порядок сбора, хранения, защиты и обезличивания данных в экосистеме «Карьерный навигатор ГУАП».',
    clauseReference: 'Ст. 18.1 Федерального закона № 152-ФЗ',
    required: true,
  },
  TERMS_OF_USE: {
    title: 'Пользовательское соглашение платформы «Карьерный навигатор ГУАП»',
    summary:
      'Регламентирует правила прохождения профориентационной диагностики, профпроб и взаимодействия с институтами ГУАП.',
    clauseReference: 'Публичная оферта платформы',
    required: true,
  },
  AI_PROCESSING_NOTICE: {
    title: 'Рекомендательные алгоритмы и ИИ-навигатор «Нави»',
    summary:
      'Разрешает построение персональных учебных рекомендаций и диалоговых подсказок по обезличенному профилю навыков.',
    clauseReference: 'Дополнительное согласие',
    required: false,
  },
};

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
    subtitle: 'Просмотр прогресса ребёнка и согласий 152-ФЗ',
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

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  switcherWrap: {
    width: '100%',
  },
  switcherHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetFooter: {
    flexDirection: 'row',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
