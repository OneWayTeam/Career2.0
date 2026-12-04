import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { SpacingScale } from '@career-nav/design-tokens';
import { useTheme } from '@/theme';

export interface DividerProps {
  orientation?: 'horizontal' | 'vertical';
  spacing?: keyof SpacingScale;
  strong?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Divider({
  orientation = 'horizontal',
  spacing = 0,
  strong = false,
  style,
  testID,
}: DividerProps): React.ReactElement {
  const { theme } = useTheme();
  const color = strong ? theme.colors.borderStrong : theme.colors.border;
  const margin = theme.spacing[spacing];

  if (orientation === 'vertical') {
    return (
      <View
        testID={testID}
        style={[
          styles.vertical,
          {
            width: strong ? 1 : StyleSheet.hairlineWidth,
            backgroundColor: color,
            marginHorizontal: margin,
          },
          style,
        ]}
      />
    );
  }

  return (
    <View
      testID={testID}
      style={[
        styles.horizontal,
        {
          height: strong ? 1 : StyleSheet.hairlineWidth,
          backgroundColor: color,
          marginVertical: margin,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  horizontal: {
    width: '100%',
  },
  vertical: {
    alignSelf: 'stretch',
  },
});
