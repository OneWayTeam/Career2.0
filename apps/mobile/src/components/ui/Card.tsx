import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { SpacingScale } from '@career-nav/design-tokens';
import { useTheme } from '@/theme';

export type CardVariant = 'surface' | 'subtle' | 'goal' | 'assistant' | 'outlined';

export interface CardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  padding?: keyof SpacingScale;
  onPress?: () => void;
  disabled?: boolean;
  selected?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Card({
  children,
  variant = 'surface',
  padding = 16,
  onPress,
  disabled = false,
  selected = false,
  accessibilityLabel,
  style,
  testID,
}: CardProps): React.ReactElement {
  const { theme, isDark, reduceMotion } = useTheme();

  const shouldClip = padding === 0 || variant === 'goal';
  const showGoalStripe = variant === 'goal' && !disabled;
  const lightElevation =
    !isDark && !disabled && !selected && variant === 'surface' && !shouldClip
      ? theme.shadows.sm
      : undefined;

  const resolveColors = (pressed: boolean): ViewStyle => {
    if (selected) {
      return {
        backgroundColor: theme.colors.primarySubtle,
        borderColor: theme.colors.primary,
        borderWidth: 1.5,
      };
    }

    if (disabled) {
      return {
        backgroundColor: theme.colors.surfaceSubtle,
        borderColor: theme.colors.border,
        borderWidth: 1,
      };
    }

    const darkTopHighlight = isDark ? 'rgba(255, 255, 255, 0.10)' : undefined;

    switch (variant) {
      case 'surface':
        return {
          backgroundColor: pressed ? theme.colors.secondaryPressed : theme.colors.surface,
          borderColor: theme.colors.border,
          borderTopColor: darkTopHighlight ?? theme.colors.border,
          borderWidth: 1,
        };
      case 'subtle':
        return {
          backgroundColor: pressed ? theme.colors.secondaryPressed : theme.colors.surfaceSubtle,
          borderColor: theme.colors.border,
          borderWidth: 1,
        };
      case 'goal':
        return {
          backgroundColor: pressed ? theme.colors.secondaryPressed : theme.colors.surfaceGoal,
          borderColor: theme.colors.border,
          borderTopColor: darkTopHighlight ?? theme.colors.border,
          borderWidth: 1,
        };
      case 'assistant':
        return {
          backgroundColor: theme.colors.surfaceAssistant,
          borderColor: isDark ? theme.colors.border : 'transparent',
          borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
          borderWidth: isDark ? 1 : 0,
        };
      case 'outlined':
        return {
          backgroundColor: pressed ? theme.colors.secondaryPressed : 'transparent',
          borderColor: theme.colors.borderStrong,
          borderWidth: 1,
        };
    }
  };

  const baseStyle: ViewStyle = {
    borderRadius: theme.radii.lg,
    padding: theme.spacing[padding],
    overflow: shouldClip ? 'hidden' : 'visible',
  };

  const goalStripe = showGoalStripe ? (
    <View
      pointerEvents="none"
      style={[styles.goalStripe, { backgroundColor: theme.colors.brandBlue }]}
    />
  ) : null;

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        disabled={disabled}
        onPress={disabled ? undefined : onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled, selected }}
        style={({ pressed }) => [
          styles.card,
          baseStyle,
          lightElevation,
          resolveColors(pressed),
          pressed && !disabled && !reduceMotion ? { transform: [{ scale: 0.985 }] } : null,
          pressed && variant === 'assistant' && !disabled ? { opacity: 0.94 } : null,
          style,
        ]}
      >
        {goalStripe}
        {children}
      </Pressable>
    );
  }

  return (
    <View
      testID={testID}
      style={[styles.card, baseStyle, lightElevation, resolveColors(false), style]}
    >
      {goalStripe}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    position: 'relative',
  },
  goalStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
  },
});
