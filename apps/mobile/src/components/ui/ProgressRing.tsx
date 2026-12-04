import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '@/theme';
import type { ProgressTone } from './ProgressBar';
import { Text } from './Text';

export interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  showValue?: boolean;
  label?: string;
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

export function ProgressRing({
  value,
  size = 64,
  strokeWidth = 7,
  showValue = true,
  label,
  tone = 'auto',
  style,
  testID,
}: ProgressRingProps): React.ReactElement {
  const { theme } = useTheme();
  const clamped = clampProgress(value);
  const radius = Math.max(1, (size - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const resolveStrokeColor = (): string => {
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
      accessibilityLabel={label ?? `${clamped}%`}
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      style={[styles.container, { width: size, height: size }, style]}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.colors.chartTrack}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={resolveStrokeColor()}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>

      {showValue ? (
        <View style={styles.centerLabel}>
          <Text
            variant={size >= 76 ? 'title' : size >= 56 ? 'label' : 'micro'}
            color="textPrimary"
            tabular
          >
            {clamped}%
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerLabel: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
