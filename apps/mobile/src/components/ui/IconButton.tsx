import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '@/theme';

export type IconButtonVariant = 'subtle' | 'ghost' | 'outlined' | 'frosted';

export interface IconButtonProps {
  icon: React.ReactNode;
  accessibilityLabel: string;
  onPress?: () => void;
  variant?: IconButtonVariant;
  size?: 38 | 40;
  disabled?: boolean;
  selected?: boolean;
  badgeDot?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  variant = 'ghost',
  size = 40,
  disabled = false,
  selected = false,
  badgeDot = false,
  style,
  testID,
}: IconButtonProps): React.ReactElement {
  const { theme, isDark, reduceMotion } = useTheme();
  const radius = size / 2;

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={disabled ? undefined : onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      style={({ pressed }) => {
        let backgroundColor: string = 'transparent';
        let borderColor: string = 'transparent';
        let borderWidth = 0;

        if (disabled) {
          backgroundColor = variant === 'ghost' ? 'transparent' : theme.colors.actionDisabled;
          borderColor = variant === 'ghost' ? 'transparent' : theme.colors.border;
          borderWidth = variant === 'ghost' ? 0 : 1;
        } else if (selected) {
          backgroundColor = theme.colors.primarySubtle;
          borderColor = isDark ? 'rgba(59, 147, 245, 0.36)' : 'rgba(0, 90, 170, 0.24)';
          borderWidth = 1;
        } else if (pressed) {
          backgroundColor = theme.colors.secondaryPressed;
          borderColor = variant === 'ghost' ? 'transparent' : theme.colors.borderStrong;
          borderWidth = variant === 'ghost' ? 0 : 1;
        } else if (variant === 'frosted') {
          backgroundColor = isDark ? 'rgba(28, 36, 54, 0.72)' : 'rgba(255, 255, 255, 0.84)';
          borderColor = isDark ? 'rgba(255, 255, 255, 0.16)' : theme.colors.border;
          borderWidth = 1;
        } else if (variant === 'subtle') {
          backgroundColor = theme.colors.surfaceElevated;
          borderColor = isDark ? 'rgba(255, 255, 255, 0.12)' : theme.colors.border;
          borderWidth = 1;
        } else if (variant === 'outlined') {
          backgroundColor = theme.colors.surface;
          borderColor = theme.colors.borderStrong;
          borderWidth = 1;
        }

        const applyLightShadow =
          !isDark && !disabled && !pressed && (variant === 'subtle' || variant === 'frosted');

        return [
          styles.base,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor,
            borderColor,
            borderWidth,
            opacity: disabled ? 0.56 : 1,
            transform: [{ scale: pressed && !disabled && !reduceMotion ? 0.94 : 1 }],
          },
          applyLightShadow ? theme.shadows.sm : null,
          style,
        ];
      }}
    >
      {variant === 'frosted' && Platform.OS === 'ios' ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: radius }, styles.clip]}
        >
          <BlurView
            intensity={isDark ? 45 : 65}
            tint={isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}

      <View style={styles.iconContainer}>
        {icon}
        {badgeDot ? (
          <View
            style={[
              styles.badgeDot,
              {
                backgroundColor: theme.colors.accent,
                borderColor: theme.colors.surface,
              },
            ]}
          />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  clip: {
    overflow: 'hidden',
  },
  iconContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
});
