import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  useNavigation,
  useRoute,
  type NavigationProp,
  type RouteProp,
} from '@react-navigation/native';
import { hasPermission } from '@career-nav/domain';
import type { OrgSubRole, Permission, User, UserRole } from '@career-nav/shared-types';
import {
  Badge,
  ErrorState,
  OfflineState,
  Skeleton,
  StatePanel,
  Text,
  useToast,
  type BadgeTone,
  type ToastContextValue,
} from '@/components/ui';
import type { OrgTabParamList, OrgWorkspaceStackParamList } from '@/navigation/types';
import { normalizeError } from '@/services/api';
import { getMockDb } from '@/services/mock';
import { useAppStore, useAuthStore } from '@/store';
import { useTheme } from '@/theme';

export type AsyncStatus = 'loading' | 'error' | 'ready';

export interface AsyncResource<T> {
  status: AsyncStatus;
  data: T | null;
  errorMessage: string | null;
  reload: () => void;
  setData: (next: T) => void;
}

export function useAsyncResource<T>(
  loader: () => Promise<T>,
  depsKey: string = 'default',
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
  }, [depsKey, reloadToken]);

  const reload = useCallback(() => {
    setReloadToken((prev) => prev + 1);
  }, []);

  const setData = useCallback((next: T) => {
    setDataState(next);
    setStatus('ready');
  }, []);

  return { status, data, errorMessage, reload, setData };
}

const NOOP_TOAST: ToastContextValue = {
  showToast: () => undefined,
  hideToast: () => undefined,
};

export function useSafeToast(): ToastContextValue {
  try {
    return useToast();
  } catch {
    return NOOP_TOAST;
  }
}

export interface OrgNav {
  navigateTab: <RouteName extends keyof OrgTabParamList>(
    screen: RouteName,
    params?: OrgTabParamList[RouteName],
  ) => void;
  navigateWorkspace: <RouteName extends keyof OrgWorkspaceStackParamList>(
    screen: RouteName,
    params?: OrgWorkspaceStackParamList[RouteName],
  ) => void;
  goBack: () => void;
  canGoBack: () => boolean;
}

export function useOrgNavigation(): OrgNav {
  const fallback = useMemo<OrgNav>(
    () => ({
      navigateTab: () => undefined,
      navigateWorkspace: () => undefined,
      goBack: () => undefined,
      canGoBack: () => false,
    }),
    [],
  );

  try {
    const nav = useNavigation<NavigationProp<Record<string, object | undefined>>>();
    if (!nav) {
      return fallback;
    }
    return {
      navigateTab: (screen, params) => {
        const routeKey: string = screen;
        nav.navigate(routeKey, params);
      },
      navigateWorkspace: (screen, params) => {
        const routeKey: string = screen;
        const state = nav.getState?.();
        const routeNames = state?.routeNames ?? [];
        if (routeNames.includes(routeKey)) {
          nav.navigate(routeKey, params);
        } else {
          nav.navigate('OrgWorkspaceTab', {
            screen: routeKey,
            params,
          });
        }
      },
      goBack: nav.goBack,
      canGoBack: nav.canGoBack,
    };
  } catch {
    return fallback;
  }
}

export function useOrgRouteParams<RouteName extends keyof OrgWorkspaceStackParamList>(
  _routeName: RouteName,
): Readonly<OrgWorkspaceStackParamList[RouteName]> | undefined {
  try {
    const route = useRoute<RouteProp<OrgWorkspaceStackParamList, RouteName>>();
    return route?.params;
  } catch {
    return undefined;
  }
}

export interface OrgSubRoleMeta {
  value: OrgSubRole;
  label: string;
  shortLabel: string;
  summary: string;
  tone: BadgeTone;
}

export const ORG_SUBROLE_ORDER: readonly OrgSubRole[] = [
  'ORG_ADMIN',
  'METHODIST',
  'TEACHER_REVIEWER',
  'CURATOR',
  'ADMISSIONS_CAREER',
];

export const ORG_SUBROLE_META: Record<OrgSubRole, OrgSubRoleMeta> = {
  ORG_ADMIN: {
    value: 'ORG_ADMIN',
    label: 'Администратор организации',
    shortLabel: 'Админ орг.',
    summary: 'Управление реквизитами, сотрудниками, инвайтами и сводным обзором ГУАП',
    tone: 'brand',
  },
  METHODIST: {
    value: 'METHODIST',
    label: 'Методист образовательных программ',
    shortLabel: 'Методист',
    summary: 'Проектирование профпроб, учебных модулей, рубрик и публикация курсов',
    tone: 'info',
  },
  TEACHER_REVIEWER: {
    value: 'TEACHER_REVIEWER',
    label: 'Преподаватель-эксперт',
    shortLabel: 'Проверяющий',
    summary: 'Проверка практических работ по критериям рубрики и обратная связь ученикам',
    tone: 'warning',
  },
  CURATOR: {
    value: 'CURATOR',
    label: 'Куратор учебных групп',
    shortLabel: 'Куратор',
    summary: 'Сопровождение инженерных классов, динамика учеников и инвайт-коды групп',
    tone: 'success',
  },
  ADMISSIONS_CAREER: {
    value: 'ADMISSIONS_CAREER',
    label: 'Специалист приёмной комиссии',
    shortLabel: 'Приём и карьера',
    summary: 'Верификация заявок абитуриентов, проходные баллы и воронка поступления',
    tone: 'raspberry',
  },
};

export interface ActiveOrgActor {
  user: User | null;
  role: UserRole;
  subRole: OrgSubRole | undefined;
  subRoleMeta: OrgSubRoleMeta;
  can: (permission: Permission) => boolean;
}

export function useActiveOrgActor(): ActiveOrgActor {
  const storeUser = useAuthStore((state) => state.user);

  const resolvedUser = useMemo<User | null>(() => {
    if (storeUser) {
      return storeUser;
    }
    const db = getMockDb();
    const current = db.users.find((item) => item.id === db.currentUserId);
    if (current && current.role === 'ORGANIZATION') {
      return current;
    }
    return null;
  }, [storeUser]);

  const role: UserRole = resolvedUser?.role ?? 'ORGANIZATION';
  const subRole: OrgSubRole | undefined =
    role === 'ORGANIZATION'
      ? (resolvedUser?.activeOrgSubRole ?? resolvedUser?.orgSubRoles[0] ?? 'ORG_ADMIN')
      : undefined;

  const subRoleMeta = ORG_SUBROLE_META[subRole ?? 'ORG_ADMIN'];

  const can = useCallback(
    (permission: Permission): boolean => hasPermission(role, subRole, permission),
    [role, subRole],
  );

  return {
    user: resolvedUser,
    role,
    subRole,
    subRoleMeta,
    can,
  };
}

export interface OrgAccessDeniedProps {
  title?: string;
  description: string;
  requiredSubRole: OrgSubRole;
  testID?: string;
}

export function OrgAccessDenied({
  title = 'Доступ ограничен правами роли',
  description,
  requiredSubRole,
  testID = 'org-access-denied',
}: OrgAccessDeniedProps): React.ReactElement {
  const { theme } = useTheme();
  const toast = useSafeToast();
  const switchDemoRole = useAuthStore((state) => state.switchDemoRole);
  const targetMeta = ORG_SUBROLE_META[requiredSubRole];

  const handleSwitchRole = useCallback(() => {
    void switchDemoRole('ORGANIZATION', requiredSubRole).then(() => {
      toast.showToast({
        message: `Активна подроль: ${targetMeta.label}`,
        tone: 'info',
      });
    });
  }, [requiredSubRole, switchDemoRole, targetMeta.label, toast]);

  return (
    <View style={{ padding: theme.spacing[20] }}>
      <StatePanel
        testID={testID}
        variant="locked"
        title={title}
        description={description}
        actionLabel={`Переключить на «${targetMeta.shortLabel}» (демо)`}
        onAction={handleSwitchRole}
      />
    </View>
  );
}

export function OrgSubRoleHeaderBadge({ testID }: { testID?: string }): React.ReactElement {
  const { subRoleMeta } = useActiveOrgActor();
  return <Badge testID={testID} label={subRoleMeta.label} tone={subRoleMeta.tone} showDot />;
}

export function OrgOfflineBanner(): React.ReactElement | null {
  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);
  const setOfflineDemo = useAppStore((state) => state.setOfflineDemo);
  const { theme } = useTheme();

  if (!isOfflineDemo) {
    return null;
  }

  return (
    <View style={{ marginBottom: theme.spacing[16] }}>
      <OfflineState
        testID="org-offline-banner"
        onRetry={() => setOfflineDemo(false)}
        retryLabel="Восстановить сеть"
      />
    </View>
  );
}

export function OrgScreenSkeleton({
  rows = 4,
  testID = 'org-screen-skeleton',
}: {
  rows?: number;
  testID?: string;
}): React.ReactElement {
  const { theme } = useTheme();
  return (
    <View testID={testID} style={{ gap: theme.spacing[12], padding: theme.spacing[20] }}>
      <Skeleton height={28} width="55%" />
      <Skeleton height={88} radius="lg" />
      {Array.from({ length: rows }, (_, idx) => (
        <Skeleton key={idx} height={64} radius="md" />
      ))}
    </View>
  );
}

export function OrgScreenError({
  message,
  onRetry,
  testID = 'org-screen-error',
}: {
  message: string | null;
  onRetry: () => void;
  testID?: string;
}): React.ReactElement {
  const { theme } = useTheme();
  return (
    <View style={{ padding: theme.spacing[20] }}>
      <ErrorState
        testID={testID}
        title="Не удалось загрузить данные кабинета"
        description={message ?? 'Проверьте соединение и повторите запрос'}
        onRetry={onRetry}
      />
    </View>
  );
}

export function OrgSectionHeader({
  title,
  subtitle,
  rightSlot,
}: {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}): React.ReactElement {
  const { theme } = useTheme();
  return (
    <View style={[styles.sectionHeader, { gap: theme.spacing[8] }]}>
      <View style={styles.flex}>
        <Text variant="title" color="textPrimary" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[2] }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightSlot}
    </View>
  );
}

export function formatShortDate(iso?: string): string {
  if (!iso) {
    return '—';
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${parsed.getUTCFullYear()}`;
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flex: {
    flex: 1,
  },
});
