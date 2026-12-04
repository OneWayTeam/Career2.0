import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { Text, type TextColorKey } from './Text';

export type BadgeTone =
  'neutral' | 'brand' | 'raspberry' | 'success' | 'warning' | 'revision' | 'error' | 'info';

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  showDot?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Badge({
  label,
  tone = 'neutral',
  showDot = false,
  icon,
  style,
  testID,
}: BadgeProps): React.ReactElement {
  const { theme, isDark } = useTheme();

  const resolveTone = (): {
    bg: string;
    borderColor: string;
    textColor: TextColorKey;
    dotColor: string;
  } => {
    switch (tone) {
      case 'neutral':
        return {
          bg: theme.colors.surfaceSubtle,
          borderColor: theme.colors.border,
          textColor: 'textSecondary',
          dotColor: theme.colors.textSecondary,
        };
      case 'brand':
        return {
          bg: theme.colors.primarySubtle,
          borderColor: isDark ? 'rgba(59, 147, 245, 0.24)' : 'rgba(0, 90, 170, 0.16)',
          textColor: 'brandBlue',
          dotColor: theme.colors.brandBlue,
        };
      case 'raspberry':
        return {
          bg: theme.colors.accentSubtle,
          borderColor: isDark ? 'rgba(240, 86, 140, 0.24)' : 'rgba(231, 43, 112, 0.16)',
          textColor: 'brandRaspberry',
          dotColor: theme.colors.brandRaspberry,
        };
      case 'success':
        return {
          bg: theme.colors.successBg,
          borderColor: isDark ? 'rgba(76, 195, 138, 0.24)' : 'rgba(21, 128, 61, 0.16)',
          textColor: 'success',
          dotColor: theme.colors.success,
        };
      case 'warning':
        return {
          bg: theme.colors.warningBg,
          borderColor: isDark ? 'rgba(234, 179, 72, 0.24)' : 'rgba(161, 98, 7, 0.16)',
          textColor: 'warning',
          dotColor: theme.colors.warning,
        };
      case 'revision':
        return {
          bg: theme.colors.revisionBg,
          borderColor: isDark ? 'rgba(240, 86, 140, 0.24)' : 'rgba(184, 31, 88, 0.16)',
          textColor: 'revision',
          dotColor: theme.colors.revision,
        };
      case 'error':
        return {
          bg: theme.colors.errorBg,
          borderColor: isDark ? 'rgba(229, 72, 77, 0.24)' : 'rgba(220, 38, 38, 0.16)',
          textColor: 'error',
          dotColor: theme.colors.error,
        };
      case 'info':
        return {
          bg: theme.colors.infoBg,
          borderColor: isDark ? 'rgba(90, 166, 248, 0.24)' : 'rgba(0, 90, 170, 0.16)',
          textColor: 'info',
          dotColor: theme.colors.info,
        };
    }
  };

  const { bg, borderColor, textColor, dotColor } = resolveTone();

  return (
    <View
      testID={testID}
      style={[
        styles.badge,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: 1,
          borderRadius: theme.radii.sm,
          paddingHorizontal: theme.spacing[8],
          paddingVertical: 3,
          gap: theme.spacing[4],
        },
        style,
      ]}
    >
      {showDot ? (
        <View
          style={[
            styles.dot,
            {
              backgroundColor: dotColor,
              borderRadius: theme.radii.full,
            },
          ]}
        />
      ) : null}
      {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
      <Text variant="caption" color={textColor} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
