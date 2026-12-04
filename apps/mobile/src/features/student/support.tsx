import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { ErrorState, Skeleton, Text, useToast, type ToastContextValue } from '@/components/ui';
import { normalizeError } from '@/services/api';
import { useTheme } from '@/theme';
import type { StudentTabParamList } from '@/navigation/types';

export type AsyncStatus = 'loading' | 'error' | 'ready';

export interface AsyncResource<T> {
  status: AsyncStatus;
  data: T | null;
  errorMessage: string | null;
  reload: () => void;
  setData: (next: T) => void;
}

/**
 * Loads data through a repository call and exposes loading / error / ready states
 * with a working retry.
 */
export function useAsyncResource<T>(loader: () => Promise<T>): AsyncResource<T> {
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
  }, [reloadToken]);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);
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

/**
 * Safe toast hook that works both inside ToastProvider and in isolated component tests.
 */
export function useSafeToast(): ToastContextValue {
  try {
    return useToast();
  } catch {
    return NOOP_TOAST;
  }
}

export interface StudentNav {
  navigate: <RouteName extends keyof StudentTabParamList>(
    ...args: undefined extends StudentTabParamList[RouteName]
      ? [screen: RouteName] | [screen: RouteName, params: StudentTabParamList[RouteName]]
      : [screen: RouteName, params: StudentTabParamList[RouteName]]
  ) => void;
  goBack: () => void;
  canGoBack: () => boolean;
}

/**
 * Tab-level navigation safe for isolated tests rendered outside NavigationContainer.
 */
export function useStudentNavigation(): StudentNav {
  const fallback = useMemo<StudentNav>(
    () => ({
      navigate: () => undefined,
      goBack: () => undefined,
      canGoBack: () => false,
    }),
    [],
  );

  try {
    const nav = useNavigation<NavigationProp<StudentTabParamList>>();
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

/** Opens a module referenced by a roadmap step `targetRoute`. */
export function openRoadmapTarget(nav: StudentNav, route: string): void {
  switch (route) {
    case 'Diagnostics':
      nav.navigate('TrialsTab', { screen: 'Diagnostics' });
      return;
    case 'Specialties':
      nav.navigate('CatalogTab', { screen: 'Specialties' });
      return;
    case 'AdmissionCalculator':
      nav.navigate('CatalogTab', { screen: 'AdmissionCalculator' });
      return;
    case 'Vacancies':
      nav.navigate('CatalogTab', { screen: 'Vacancies' });
      return;
    case 'Trials':
    case 'TrialDetail':
      nav.navigate('TrialsTab', { screen: 'Trials' });
      return;
    default:
      nav.navigate('RoadmapTab', { screen: 'Roadmap' });
  }
}

export interface ScreenSkeletonProps {
  rows?: number;
  testID?: string;
}

export function ScreenSkeleton({ rows = 4, testID }: ScreenSkeletonProps): React.ReactElement {
  const { theme } = useTheme();
  return (
    <View testID={testID} style={{ gap: theme.spacing[12], padding: theme.spacing[20] }}>
      <Skeleton height={32} width="60%" />
      <Skeleton height={96} radius="lg" />
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} height={56} radius="md" />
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

export interface ScreenTitleProps {
  title: string;
  subtitle?: string;
}

export function ScreenTitle({ title, subtitle }: ScreenTitleProps): React.ReactElement {
  const { theme } = useTheme();
  return (
    <View style={{ gap: theme.spacing[4] }}>
      <Text variant="mobileTitle" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodySmall" color="textSecondary">
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export const supportStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
});

export function formatShortDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${parsed.getUTCFullYear()}`;
}
