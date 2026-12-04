import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ActiveToast extends ToastOptions {
  id: number;
  tone: ToastTone;
}

export interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export interface ToastProviderProps {
  children: React.ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps): React.ReactElement {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idCounterRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hideToast = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const showToast = useCallback(
    (options: ToastOptions) => {
      clearTimer();
      idCounterRef.current += 1;
      const tone: ToastTone = options.tone ?? 'info';
      const nextToast: ActiveToast = {
        ...options,
        id: idCounterRef.current,
        tone,
      };
      setToast(nextToast);

      if (typeof AccessibilityInfo.announceForAccessibility === 'function') {
        AccessibilityInfo.announceForAccessibility(options.message);
      }

      const defaultDuration = tone === 'error' ? 0 : theme.motion.toastDurationMs;
      const duration = options.durationMs ?? defaultDuration;

      if (duration > 0) {
        timerRef.current = setTimeout(() => {
          setToast((current) => (current?.id === nextToast.id ? null : current));
        }, duration);
      }
    },
    [clearTimer, theme.motion.toastDurationMs],
  );

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  const contextValue = useMemo<ToastContextValue>(
    () => ({ showToast, hideToast }),
    [showToast, hideToast],
  );

  const resolveToneStyle = (tone: ToastTone) => {
    switch (tone) {
      case 'success':
        return {
          accent: theme.colors.success,
          icon: <CheckCircle2 size={18} color={theme.colors.success} strokeWidth={1.75} />,
        };
      case 'warning':
        return {
          accent: theme.colors.warning,
          icon: <AlertTriangle size={18} color={theme.colors.warning} strokeWidth={1.75} />,
        };
      case 'error':
        return {
          accent: theme.colors.error,
          icon: <AlertCircle size={18} color={theme.colors.error} strokeWidth={1.75} />,
        };
      case 'info':
        return {
          accent: theme.colors.info,
          icon: <Info size={18} color={theme.colors.info} strokeWidth={1.75} />,
        };
    }
  };

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {toast ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.host,
            {
              bottom: insets.bottom + theme.spacing[16],
              paddingHorizontal: theme.spacing[16],
            },
          ]}
        >
          <View
            testID="toast-banner"
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[
              styles.toast,
              theme.shadows.overlay,
              {
                minHeight: theme.touchTargets.buttonMinHeight,
                backgroundColor: theme.colors.surfaceElevated,
                borderRadius: theme.radii.md,
                borderWidth: 1,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.accentBar,
                {
                  backgroundColor: resolveToneStyle(toast.tone).accent,
                },
              ]}
            />

            <View
              style={[
                styles.body,
                {
                  paddingHorizontal: theme.spacing[12],
                  paddingVertical: theme.spacing[12],
                  gap: theme.spacing[8],
                },
              ]}
            >
              {resolveToneStyle(toast.tone).icon}

              <Text variant="bodySmall" color="textPrimary" style={styles.message}>
                {toast.message}
              </Text>

              {toast.actionLabel && toast.onAction ? (
                <Pressable
                  onPress={() => {
                    toast.onAction?.();
                    hideToast();
                  }}
                  hitSlop={theme.touchTargets.defaultHitSlop}
                  accessibilityRole="button"
                >
                  <Text variant="action" color="textLink">
                    {toast.actionLabel}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={hideToast}
                hitSlop={theme.touchTargets.defaultHitSlop}
                accessibilityRole="button"
                accessibilityLabel="Закрыть уведомление"
                style={styles.closeButton}
              >
                <X size={16} color={theme.colors.textSecondary} strokeWidth={1.75} />
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 1000,
  },
  toast: {
    flexDirection: 'row',
    overflow: 'hidden',
    alignItems: 'stretch',
  },
  accentBar: {
    width: 4,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  message: {
    flex: 1,
  },
  closeButton: {
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
