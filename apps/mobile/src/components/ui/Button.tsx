import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme';
import { Text, type TextColorKey } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm';

export interface ButtonProps {
  label?: string;
  children?: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Button({
  label,
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  onPress,
  accessibilityLabel,
  style,
  testID,
}: ButtonProps): React.ReactElement {
  const { theme } = useTheme();
  const isDisabled = disabled || loading;
  const minHeight = size === 'sm' ? 40 : theme.touchTargets.buttonMinHeight;
  const horizontalPadding = size === 'sm' ? theme.spacing[12] : theme.spacing[20];

  const getTextColorKey = (): TextColorKey => {
    if (disabled) {
      return 'textDisabled';
    }
    switch (variant) {
      case 'primary':
      case 'accent':
      case 'danger':
        return 'textInverse';
      case 'secondary':
        return 'textPrimary';
      case 'ghost':
        return 'textLink';
    }
  };

  const textColorKey = getTextColorKey();
  const contentText = label ?? (typeof children === 'string' ? children : undefined);

  return (
    <Pressable
      testID={testID}
      disabled={isDisabled}
      onPress={isDisabled ? undefined : onPress}
      hitSlop={size === 'sm' ? { top: 4, bottom: 4, left: 0, right: 0 } : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? contentText}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => {
        let backgroundColor: string = theme.colors.primary;
        let borderColor: string = 'transparent';
        let borderWidth = 0;

        if (disabled) {
          backgroundColor = variant === 'ghost' ? 'transparent' : theme.colors.actionDisabled;
        } else {
          switch (variant) {
            case 'primary':
              backgroundColor = pressed ? theme.colors.primaryPressed : theme.colors.primary;
              break;
            case 'secondary':
              backgroundColor = pressed ? theme.colors.secondaryPressed : theme.colors.secondary;
              borderColor = theme.colors.border;
              borderWidth = 1;
              break;
            case 'accent':
              backgroundColor = theme.colors.accent;
              break;
            case 'ghost':
              backgroundColor = pressed ? theme.colors.secondaryPressed : 'transparent';
              break;
            case 'danger':
              backgroundColor = theme.colors.error;
              break;
          }
        }

        return [
          styles.base,
          {
            minHeight,
            paddingHorizontal: horizontalPadding,
            paddingVertical: theme.spacing[8],
            borderRadius: theme.radii.md,
            backgroundColor,
            borderColor,
            borderWidth,
            alignSelf: fullWidth ? 'stretch' : 'auto',
            opacity:
              pressed && !isDisabled && (variant === 'accent' || variant === 'danger') ? 0.9 : 1,
          },
          style,
        ];
      }}
    >
      <View style={[styles.content, { gap: theme.spacing[8] }]}>
        {loading ? (
          <ActivityIndicator
            testID={testID ? `${testID}-spinner` : 'button-spinner'}
            size="small"
            color={theme.colors[textColorKey]}
          />
        ) : leftIcon ? (
          <View style={styles.iconSlot}>{leftIcon}</View>
        ) : null}

        {contentText ? (
          <Text variant="action" color={textColorKey} numberOfLines={1}>
            {contentText}
          </Text>
        ) : (
          children
        )}

        {!loading && rightIcon ? <View style={styles.iconSlot}>{rightIcon}</View> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
