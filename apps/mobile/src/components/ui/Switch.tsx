import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { Text } from './Text';

export interface SwitchProps {
  value: boolean;
  onValueChange: (nextValue: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const TRACK_WIDTH = 44;
const TRACK_HEIGHT = 24;
const THUMB_SIZE = 20;
const THUMB_OFFSET_ON = TRACK_WIDTH - THUMB_SIZE - 4;

export function Switch({
  value,
  onValueChange,
  label,
  description,
  disabled = false,
  accessibilityLabel,
  style,
  testID,
}: SwitchProps): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const translateX = useSharedValue(value ? THUMB_OFFSET_ON : 0);

  useEffect(() => {
    const target = value ? THUMB_OFFSET_ON : 0;
    translateX.value = reduceMotion
      ? target
      : withTiming(target, { duration: theme.motion.switchDurationMs });
  }, [value, reduceMotion, theme.motion.switchDurationMs, translateX]);

  const thumbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const trackColor = disabled
    ? theme.colors.actionDisabled
    : value
      ? theme.colors.primary
      : theme.colors.borderStrong;

  const thumbColor = disabled ? theme.colors.surfaceSubtle : theme.colors.textInverse;

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      hitSlop={theme.touchTargets.defaultHitSlop}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked: value, disabled }}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: theme.touchTargets.minSize,
          paddingVertical: theme.spacing[8],
          gap: theme.spacing[12],
          opacity: pressed && !disabled ? 0.92 : 1,
        },
        style,
      ]}
    >
      {label || description ? (
        <View style={styles.textBlock}>
          {label ? (
            <Text variant="bodySmall" color={disabled ? 'textDisabled' : 'textPrimary'}>
              {label}
            </Text>
          ) : null}
          {description ? (
            <Text
              variant="caption"
              color={disabled ? 'textDisabled' : 'textSecondary'}
              style={{ marginTop: theme.spacing[2] }}
            >
              {description}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View
        style={[
          styles.track,
          {
            width: TRACK_WIDTH,
            height: TRACK_HEIGHT,
            borderRadius: theme.radii.full,
            backgroundColor: trackColor,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.thumb,
            {
              width: THUMB_SIZE,
              height: THUMB_SIZE,
              borderRadius: theme.radii.full,
              backgroundColor: thumbColor,
            },
            thumbAnimatedStyle,
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textBlock: {
    flex: 1,
  },
  track: {
    padding: 2,
    justifyContent: 'center',
  },
  thumb: {
    alignSelf: 'flex-start',
  },
});
