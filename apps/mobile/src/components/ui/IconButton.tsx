import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';

export type IconButtonVariant = 'subtle' | 'ghost' | 'outlined';

export interface IconButtonProps {
  icon: React.ReactNode;
  accessibilityLabel: string;
  onPress?: () => void;
  variant?: IconButtonVariant;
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
  disabled = false,
  selected = false,
  badgeDot = false,
  style,
  testID,
}: IconButtonProps): React.ReactElement {
  const { theme, reduceMotion } = useTheme();

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      style={({ pressed }) => {
        let backgroundColor: string = 'transparent';
        let borderColor: string = 'transparent';
        let borderWidth = 0;

        if (disabled) {
          backgroundColor = variant === 'ghost' ? 'transparent' : theme.colors.actionDisabled;
          borderColor = variant === 'outlined' ? theme.colors.border : 'transparent';
          borderWidth = variant === 'outlined' ? 1 : 0;
        } else if (selected) {
          backgroundColor = theme.colors.primarySubtle;
          borderColor = variant === 'outlined' ? theme.colors.primary : 'transparent';
          borderWidth = variant === 'outlined' ? 1 : 0;
        } else if (pressed) {
          backgroundColor = theme.colors.secondaryPressed;
          borderColor = variant === 'outlined' ? theme.colors.border : 'transparent';
          borderWidth = variant === 'outlined' ? 1 : 0;
        } else if (variant === 'subtle') {
          backgroundColor = theme.colors.surfaceSubtle;
        } else if (variant === 'outlined') {
          backgroundColor = theme.colors.surface;
          borderColor = theme.colors.border;
          borderWidth = 1;
        }

        return [
          styles.base,
          {
            minWidth: theme.touchTargets.minSize,
            minHeight: theme.touchTargets.minSize,
            borderRadius: theme.radii.md,
            backgroundColor,
            borderColor,
            borderWidth,
            opacity: disabled ? 0.6 : 1,
            transform: [{ scale: pressed && !disabled && !reduceMotion ? 0.96 : 1 }],
          },
          style,
        ];
      }}
    >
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
