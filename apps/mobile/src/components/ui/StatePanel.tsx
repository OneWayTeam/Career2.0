import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Inbox,
  Lock,
  WifiOff,
} from 'lucide-react-native';
import type { RadiiScale } from '@career-nav/design-tokens';
import { useTheme } from '@/theme';
import { Button } from './Button';
import { Text } from './Text';

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: keyof RadiiScale;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Skeleton({
  width = '100%',
  height = 16,
  radius = 'sm',
  style,
  testID,
}: SkeletonProps): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const opacity = useRef(new Animated.Value(0.82)).current;

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(0.82);
      return;
    }

    const duration = theme.motion.skeletonPulseMs;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.5,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.92,
          duration,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();
    return () => {
      animation.stop();
    };
  }, [opacity, reduceMotion, theme.motion.skeletonPulseMs]);

  return (
    <Animated.View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        {
          width,
          height,
          borderRadius: theme.radii[radius],
          backgroundColor: theme.colors.surfaceSubtle,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.colors.border,
          opacity,
        },
        style,
      ]}
    />
  );
}

export type StatePanelVariant =
  'loading' | 'empty' | 'error' | 'offline' | 'locked' | 'success' | 'warning';

export interface StatePanelProps {
  variant: StatePanelVariant;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function StatePanel({
  variant,
  title,
  description,
  icon,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  style,
  testID,
}: StatePanelProps): React.ReactElement {
  const { theme, isDark } = useTheme();

  const resolveVisuals = () => {
    switch (variant) {
      case 'loading':
        return {
          bg: theme.colors.surfaceSubtle,
          iconBg: theme.colors.surface,
          defaultIcon: <ActivityIndicator size="small" color={theme.colors.brandBlue} />,
        };
      case 'empty':
        return {
          bg: theme.colors.surface,
          iconBg: theme.colors.surfaceSubtle,
          defaultIcon: <Inbox size={22} color={theme.colors.textSecondary} strokeWidth={1.6} />,
        };
      case 'error':
        return {
          bg: theme.colors.errorBg,
          iconBg: theme.colors.surface,
          defaultIcon: <AlertCircle size={22} color={theme.colors.error} strokeWidth={1.6} />,
        };
      case 'offline':
        return {
          bg: theme.colors.surfaceSubtle,
          iconBg: theme.colors.surface,
          defaultIcon: <WifiOff size={22} color={theme.colors.textSecondary} strokeWidth={1.6} />,
        };
      case 'locked':
        return {
          bg: theme.colors.surfaceSubtle,
          iconBg: theme.colors.surface,
          defaultIcon: <Lock size={22} color={theme.colors.textSecondary} strokeWidth={1.6} />,
        };
      case 'success':
        return {
          bg: theme.colors.successBg,
          iconBg: theme.colors.surface,
          defaultIcon: <CheckCircle2 size={22} color={theme.colors.success} strokeWidth={1.6} />,
        };
      case 'warning':
        return {
          bg: theme.colors.warningBg,
          iconBg: theme.colors.surface,
          defaultIcon: <AlertTriangle size={22} color={theme.colors.warning} strokeWidth={1.6} />,
        };
    }
  };

  const { bg, iconBg, defaultIcon } = resolveVisuals();

  return (
    <View
      testID={testID}
      accessibilityLiveRegion={variant === 'loading' || variant === 'error' ? 'polite' : 'none'}
      style={[
        styles.panel,
        !isDark && variant === 'empty' ? theme.shadows.sm : null,
        {
          backgroundColor: bg,
          borderRadius: theme.radii.lg,
          borderWidth: 1,
          borderColor: theme.colors.border,
          borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : theme.colors.border,
          padding: theme.spacing[24],
        },
        style,
      ]}
    >
      <View
        style={[
          styles.iconBox,
          {
            backgroundColor: iconBg,
            borderRadius: theme.radii.md,
            marginBottom: theme.spacing[16],
          },
        ]}
      >
        {icon ?? defaultIcon}
      </View>

      <Text variant="title" color="textPrimary" align="center">
        {title}
      </Text>

      {description ? (
        <Text
          variant="bodySmall"
          color="textSecondary"
          align="center"
          style={{ marginTop: theme.spacing[8] }}
        >
          {description}
        </Text>
      ) : null}

      {actionLabel && onAction ? (
        <View style={[styles.actions, { marginTop: theme.spacing[16], gap: theme.spacing[8] }]}>
          <Button
            label={actionLabel}
            onPress={onAction}
            variant={variant === 'error' ? 'secondary' : 'primary'}
            testID={testID ? `${testID}-action` : undefined}
          />
          {secondaryActionLabel && onSecondaryAction ? (
            <Button
              label={secondaryActionLabel}
              onPress={onSecondaryAction}
              variant="ghost"
              testID={testID ? `${testID}-secondary-action` : undefined}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export interface LoadingStateProps {
  title?: string;
  description?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function LoadingState({
  title = 'Загрузка данных',
  description,
  style,
  testID,
}: LoadingStateProps): React.ReactElement {
  return (
    <StatePanel
      variant="loading"
      title={title}
      description={description}
      style={style}
      testID={testID}
    />
  );
}

export interface EmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  style,
  testID,
}: EmptyStateProps): React.ReactElement {
  return (
    <StatePanel
      variant="empty"
      title={title}
      description={description}
      actionLabel={actionLabel}
      onAction={onAction}
      icon={icon}
      style={style}
      testID={testID}
    />
  );
}

export interface ErrorStateProps {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function ErrorState({
  title = 'Не удалось загрузить данные',
  description = 'Проверьте подключение и попробуйте снова',
  retryLabel = 'Повторить',
  onRetry,
  style,
  testID,
}: ErrorStateProps): React.ReactElement {
  return (
    <StatePanel
      variant="error"
      title={title}
      description={description}
      actionLabel={onRetry ? retryLabel : undefined}
      onAction={onRetry}
      style={style}
      testID={testID}
    />
  );
}

export interface OfflineStateProps {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function OfflineState({
  title = 'Нет подключения к сети',
  description = 'Показаны сохранённые данные. Подключитесь к интернету для обновления',
  retryLabel = 'Проверить соединение',
  onRetry,
  style,
  testID,
}: OfflineStateProps): React.ReactElement {
  return (
    <StatePanel
      variant="offline"
      title={title}
      description={description}
      actionLabel={onRetry ? retryLabel : undefined}
      onAction={onRetry}
      style={style}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  panel: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    width: '100%',
    alignItems: 'center',
  },
});
