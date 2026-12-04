import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react-native';
import { fontFamilies } from '@career-nav/design-tokens';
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

const TOAST_BORDER_RADIUS = 18;
const ENTER_TRANSLATE_Y = -32;
const ENTER_SCALE = 0.96;

export function ToastProvider({ children }: ToastProviderProps): React.ReactElement {
  const { theme, isDark, reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idCounterRef = useRef(0);

  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;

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

  useEffect(() => {
    if (!toast) {
      return;
    }

    if (reduceMotion) {
      translateY.setValue(0);
      opacity.setValue(1);
      scale.setValue(1);
      return;
    }

    translateY.setValue(ENTER_TRANSLATE_Y);
    opacity.setValue(0);
    scale.setValue(ENTER_SCALE);

    const anim = Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        damping: 22,
        stiffness: 280,
        mass: 0.78,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        damping: 22,
        stiffness: 280,
        mass: 0.78,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    anim.start();

    return () => {
      anim.stop();
    };
  }, [toast?.id, reduceMotion, translateY, opacity, scale]);

  const contextValue = useMemo<ToastContextValue>(
    () => ({ showToast, hideToast }),
    [showToast, hideToast],
  );

  const resolveToneStyle = (tone: ToastTone) => {
    switch (tone) {
      case 'success':
        return {
          badgeBg: theme.colors.successBg,
          icon: <CheckCircle2 size={16} color={theme.colors.success} strokeWidth={2} />,
        };
      case 'warning':
        return {
          badgeBg: theme.colors.warningBg,
          icon: <AlertTriangle size={16} color={theme.colors.warning} strokeWidth={2} />,
        };
      case 'error':
        return {
          badgeBg: theme.colors.errorBg,
          icon: <AlertCircle size={16} color={theme.colors.error} strokeWidth={2} />,
        };
      case 'info':
        return {
          badgeBg: theme.colors.infoBg,
          icon: <Info size={16} color={theme.colors.info} strokeWidth={2} />,
        };
    }
  };

  const backdropTint = isDark ? 'rgba(18, 24, 38, 0.86)' : 'rgba(255, 255, 255, 0.92)';
  const specularBorder = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.08)';
  const topHighlight = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.92)';
  const closeBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.05)';
  const toneStyle = toast ? resolveToneStyle(toast.tone) : null;

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {toast && toneStyle ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.host,
            {
              top: insets.top + 8,
              paddingHorizontal: theme.spacing[16],
            },
          ]}
        >
          <Animated.View
            style={[
              styles.shadowWrap,
              {
                shadowColor: isDark ? '#000000' : '#0A1935',
                shadowOpacity: isDark ? 0.42 : 0.14,
                opacity,
                transform: [{ translateY }, { scale }],
              },
            ]}
          >
            <View
              testID="toast-banner"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[
                styles.toast,
                {
                  minHeight: theme.touchTargets.buttonMinHeight,
                  borderColor: specularBorder,
                },
              ]}
            >
              {Platform.OS === 'ios' ? (
                <BlurView
                  intensity={isDark ? 72 : 85}
                  tint={isDark ? 'dark' : 'light'}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}

              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: backdropTint }]}
              />

              <View
                pointerEvents="none"
                style={[styles.topSpecular, { backgroundColor: topHighlight }]}
              />

              <View style={styles.body}>
                <View style={[styles.iconBadge, { backgroundColor: toneStyle.badgeBg }]}>
                  {toneStyle.icon}
                </View>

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
                    style={({ pressed }) => [
                      styles.actionButton,
                      pressed ? styles.pressedOpacity : null,
                    ]}
                  >
                    <Text variant="action" color="textLink" style={styles.actionText}>
                      {toast.actionLabel}
                    </Text>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={hideToast}
                  hitSlop={theme.touchTargets.defaultHitSlop}
                  accessibilityRole="button"
                  accessibilityLabel="Закрыть уведомление"
                  style={({ pressed }) => [
                    styles.closeButton,
                    { backgroundColor: closeBg },
                    pressed ? styles.pressedOpacity : null,
                  ]}
                >
                  <X size={14} color={theme.colors.textSecondary} strokeWidth={2} />
                </Pressable>
              </View>
            </View>
          </Animated.View>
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
    alignItems: 'center',
  },
  shadowWrap: {
    width: '100%',
    maxWidth: 520,
    borderRadius: TOAST_BORDER_RADIUS,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
    elevation: 10,
  },
  toast: {
    borderRadius: TOAST_BORDER_RADIUS,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    position: 'relative',
  },
  topSpecular: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: StyleSheet.hairlineWidth,
  },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  message: {
    flex: 1,
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 13.5,
    lineHeight: 19,
  },
  actionButton: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 8,
  },
  actionText: {
    fontFamily: fontFamilies.headingSemiBold,
    fontWeight: '600',
    fontSize: 13,
  },
  closeButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pressedOpacity: {
    opacity: 0.65,
  },
});
