import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { hasPermission } from '@career-nav/domain';
import type { Permission, Session, User, UserRole } from '@career-nav/shared-types';
import {
  ErrorState,
  OfflineState,
  Skeleton,
  StatePanel,
  Text,
  useToast,
  type ToastContextValue,
} from '@/components/ui';
import type { AdminTabParamList } from '@/navigation/types';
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

export interface AdminNav {
  navigateTab: <RouteName extends keyof AdminTabParamList>(
    screen: RouteName,
    params?: AdminTabParamList[RouteName],
  ) => void;
  goBack: () => void;
  canGoBack: () => boolean;
}

export function useAdminNavigation(): AdminNav {
  const fallback = useMemo<AdminNav>(
    () => ({
      navigateTab: () => undefined,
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
      goBack: nav.goBack,
      canGoBack: nav.canGoBack,
    };
  } catch {
    return fallback;
  }
}

export interface ActiveAdminActor {
  user: User | null;
  session: Session | null;
  role: UserRole;
  can: (permission: Permission) => boolean;
  remainingMinutes: number;
}

export function useActiveAdminActor(): ActiveAdminActor {
  const storeUser = useAuthStore((state) => state.user);
  const session = useAuthStore((state) => state.session);

  const resolvedUser = useMemo<User | null>(() => {
    if (storeUser) {
      return storeUser;
    }
    const db = getMockDb();
    const current = db.users.find((item) => item.id === db.currentUserId);
    if (current && current.role === 'PLATFORM_ADMIN') {
      return current;
    }
    return null;
  }, [storeUser]);

  const role: UserRole = storeUser ? storeUser.role : (resolvedUser?.role ?? 'PLATFORM_ADMIN');

  const can = useCallback(
    (permission: Permission): boolean =>
      hasPermission(role, storeUser?.activeOrgSubRole, permission),
    [role, storeUser?.activeOrgSubRole],
  );

  const remainingMinutes = useMemo(() => {
    if (!session?.expiresAt) {
      return 30;
    }
    const diffMs = Date.parse(session.expiresAt) - Date.now();
    if (!Number.isFinite(diffMs) || diffMs <= 0) {
      return 0;
    }
    return Math.min(30, Math.max(1, Math.ceil(diffMs / (60 * 1000))));
  }, [session?.expiresAt]);

  return {
    user: resolvedUser,
    session,
    role,
    can,
    remainingMinutes,
  };
}

export function AdminAccessDenied({
  testID = 'admin-access-denied',
}: {
  testID?: string;
}): React.ReactElement {
  const { theme } = useTheme();
  const toast = useSafeToast();
  const switchDemoRole = useAuthStore((state) => state.switchDemoRole);

  const handleSwitchOperator = useCallback(() => {
    void switchDemoRole('PLATFORM_ADMIN').then(() => {
      toast.showToast({
        message: 'Активирован операторский контур платформы',
        tone: 'info',
      });
    });
  }, [switchDemoRole, toast]);

  return (
    <View style={{ padding: theme.spacing[20] }}>
      <StatePanel
        testID={testID}
        variant="locked"
        title="Требуется операторский доступ"
        description="Раздел доступен только верифицированному оператору платформы с подтверждённой 2FA и 30-минутной сессией."
        actionLabel="Переключить на оператора (демо)"
        onAction={handleSwitchOperator}
      />
    </View>
  );
}

export function AdminOfflineBanner(): React.ReactElement | null {
  const isOfflineDemo = useAppStore((state) => state.isOfflineDemo);
  const setOfflineDemo = useAppStore((state) => state.setOfflineDemo);
  const { theme } = useTheme();

  if (!isOfflineDemo) {
    return null;
  }

  return (
    <View style={{ marginBottom: theme.spacing[16] }}>
      <OfflineState
        testID="admin-offline-banner"
        onRetry={() => setOfflineDemo(false)}
        retryLabel="Восстановить сеть"
      />
    </View>
  );
}

export function AdminScreenSkeleton({
  rows = 4,
  testID = 'admin-screen-skeleton',
}: {
  rows?: number;
  testID?: string;
}): React.ReactElement {
  const { theme } = useTheme();
  return (
    <View testID={testID} style={{ gap: theme.spacing[12], padding: theme.spacing[20] }}>
      <Skeleton height={28} width="52%" />
      <Skeleton height={84} radius="lg" />
      {Array.from({ length: rows }, (_, idx) => (
        <Skeleton key={idx} height={64} radius="md" />
      ))}
    </View>
  );
}

export function AdminScreenError({
  message,
  onRetry,
  testID = 'admin-screen-error',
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
        title="Ошибка загрузки операторской панели"
        description={message ?? 'Проверьте соединение и повторите запрос'}
        onRetry={onRetry}
      />
    </View>
  );
}

export function AdminSectionHeader({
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

export function formatShortDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const year = parsed.getUTCFullYear();
  const hours = String(parsed.getUTCHours()).padStart(2, '0');
  const minutes = String(parsed.getUTCMinutes()).padStart(2, '0');
  return `${day}.${month}.${year} ${hours}:${minutes}`;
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
