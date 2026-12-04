import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

export type ProgressTone = 'auto' | 'brand' | 'success' | 'warning' | 'error' | 'locked';

export interface ProgressBarProps {
  value: number;
  label?: string;
  showValue?: boolean;
  height?: 6 | 8;
  tone?: ProgressTone;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function clampProgress(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function ProgressBar({
  value,
  label,
  showValue = false,
  height = 8,
  tone = 'auto',
  style,
  testID,
}: ProgressBarProps): React.ReactElement {
  const { theme } = useTheme();
  const clamped = clampProgress(value);

  const resolveFillColor = (): string => {
    switch (tone) {
      case 'brand':
        return theme.colors.progressActive;
      case 'success':
        return theme.colors.progressComplete;
      case 'warning':
        return theme.colors.warning;
      case 'error':
        return theme.colors.error;
      case 'locked':
        return theme.colors.progressLocked;
      case 'auto':
        return clamped >= 100 ? theme.colors.progressComplete : theme.colors.progressActive;
    }
  };

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      style={[styles.wrapper, style]}
    >
      {label || showValue ? (
        <View style={[styles.header, { marginBottom: theme.spacing[4], gap: theme.spacing[8] }]}>
          {label ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.label}>
              {label}
            </Text>
          ) : (
            <View style={styles.label} />
          )}
          {showValue ? (
            <Text variant="caption" color="textPrimary" tabular>
              {clamped}%
            </Text>
          ) : null}
        </View>
      ) : null}

      <View
        style={[
          styles.track,
          {
            height,
            borderRadius: theme.radii.full,
            backgroundColor: theme.colors.chartTrack,
          },
        ]}
      >
        <View
          testID={testID ? `${testID}-fill` : undefined}
          style={[
            styles.fill,
            {
              width: `${clamped}%`,
              height,
              borderRadius: theme.radii.full,
              backgroundColor: resolveFillColor(),
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    flex: 1,
  },
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    alignSelf: 'flex-start',
  },
});
