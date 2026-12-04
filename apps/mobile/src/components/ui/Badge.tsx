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
  const { theme } = useTheme();

  const resolveTone = (): { bg: string; textColor: TextColorKey; dotColor: string } => {
    switch (tone) {
      case 'neutral':
        return {
          bg: theme.colors.surfaceSubtle,
          textColor: 'textSecondary',
          dotColor: theme.colors.textSecondary,
        };
      case 'brand':
        return {
          bg: theme.colors.primarySubtle,
          textColor: 'brandBlue',
          dotColor: theme.colors.brandBlue,
        };
      case 'raspberry':
        return {
          bg: theme.colors.accentSubtle,
          textColor: 'brandRaspberry',
          dotColor: theme.colors.brandRaspberry,
        };
      case 'success':
        return {
          bg: theme.colors.successBg,
          textColor: 'success',
          dotColor: theme.colors.success,
        };
      case 'warning':
        return {
          bg: theme.colors.warningBg,
          textColor: 'warning',
          dotColor: theme.colors.warning,
        };
      case 'revision':
        return {
          bg: theme.colors.revisionBg,
          textColor: 'revision',
          dotColor: theme.colors.revision,
        };
      case 'error':
        return {
          bg: theme.colors.errorBg,
          textColor: 'error',
          dotColor: theme.colors.error,
        };
      case 'info':
        return {
          bg: theme.colors.infoBg,
          textColor: 'info',
          dotColor: theme.colors.info,
        };
    }
  };

  const { bg, textColor, dotColor } = resolveTone();

  return (
    <View
      testID={testID}
      style={[
        styles.badge,
        {
          backgroundColor: bg,
          borderRadius: theme.radii.sm,
          paddingHorizontal: theme.spacing[8],
          paddingVertical: theme.spacing[4],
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
