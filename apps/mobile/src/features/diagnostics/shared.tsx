import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ErrorState, Skeleton, Text, useToast, type ToastContextValue } from '@/components/ui';
import { normalizeError } from '@/services/api';
import { useTheme } from '@/theme';

export type AsyncState<T> =
  { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T };

export interface AsyncResource<T> {
  state: AsyncState<T>;
  reload: () => void;
  update: (updater: (previous: T) => T) => void;
}

/**
 * Loads data through a repository call and exposes loading / error / ready states.
 * `deps` restart the request; `reload()` retries after an error.
 */
export function useAsyncResource<T>(
  loader: () => Promise<T>,
  deps: readonly unknown[],
): AsyncResource<T> {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    loaderRef
      .current()
      .then((data) => {
        if (active) {
          setState({ status: 'ready', data });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({ status: 'error', message: normalizeError(error).message });
        }
      });
    return () => {
      active = false;
    };
  }, [reloadKey, ...deps]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const update = useCallback((updater: (previous: T) => T) => {
    setState((current) =>
      current.status === 'ready' ? { status: 'ready', data: updater(current.data) } : current,
    );
  }, []);

  return { state, reload, update };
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

export function useErrorToast(): (error: unknown) => void {
  const { showToast } = useSafeToast();
  return useCallback(
    (error: unknown) => {
      showToast({ message: normalizeError(error).message, tone: 'error' });
    },
    [showToast],
  );
}

export interface ScreenSkeletonProps {
  rows?: number;
  testID?: string;
}

export function ScreenSkeleton({ rows = 4, testID }: ScreenSkeletonProps): React.ReactElement {
  const { theme } = useTheme();
  return (
    <View
      testID={testID}
      accessibilityLabel="Загрузка"
      style={{ gap: theme.spacing[12], padding: theme.spacing[20] }}
    >
      <Skeleton height={24} width="60%" />
      <Skeleton height={16} width="85%" />
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} height={72} radius="lg" />
      ))}
    </View>
  );
}

export interface AsyncBoundaryProps<T> {
  resource: AsyncResource<T>;
  children: (data: T) => React.ReactNode;
  skeletonRows?: number;
  testID?: string;
}

export function AsyncBoundary<T>({
  resource,
  children,
  skeletonRows,
  testID,
}: AsyncBoundaryProps<T>): React.ReactElement {
  const { theme } = useTheme();
  const { state, reload } = resource;

  if (state.status === 'loading') {
    return <ScreenSkeleton rows={skeletonRows} testID={testID ? `${testID}-loading` : undefined} />;
  }

  if (state.status === 'error') {
    return (
      <View style={{ padding: theme.spacing[20] }}>
        <ErrorState
          testID={testID ? `${testID}-error` : undefined}
          description={state.message}
          onRetry={reload}
        />
      </View>
    );
  }

  return <>{children(state.data)}</>;
}

export interface SectionHeadingProps {
  title: string;
  caption?: string;
}

export function SectionHeading({ title, caption }: SectionHeadingProps): React.ReactElement {
  const { theme } = useTheme();
  return (
    <View style={[styles.heading, { marginBottom: theme.spacing[8], gap: theme.spacing[8] }]}>
      <Text variant="title" color="textPrimary" accessibilityRole="header" style={styles.flex}>
        {title}
      </Text>
      {caption ? (
        <Text variant="caption" color="textSecondary" tabular>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

export function formatDateRu(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  flex: {
    flex: 1,
  },
});
