import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { getInnerRadius } from '@career-nav/design-tokens';
import { useTheme } from '@/theme';
import { Text } from './Text';

export interface SegmentedTabOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SegmentedTabsProps<T extends string = string> {
  options: readonly SegmentedTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SegmentedTabs<T extends string = string>({
  options,
  value,
  onChange,
  style,
  testID,
}: SegmentedTabsProps<T>): React.ReactElement {
  const { theme, isDark } = useTheme();
  const outerRadius = theme.radii.md;
  const containerPadding = theme.spacing[4];
  const innerRadius = getInnerRadius(outerRadius, containerPadding);

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      style={[
        styles.container,
        {
          minHeight: theme.touchTargets.minSize,
          backgroundColor: theme.colors.surfaceSubtle,
          borderRadius: outerRadius,
          borderWidth: 1,
          borderColor: theme.colors.border,
          padding: containerPadding,
          gap: theme.spacing[4],
        },
        style,
      ]}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        const isDisabled = Boolean(option.disabled);

        return (
          <Pressable
            key={option.value}
            testID={testID ? `${testID}-tab-${option.value}` : undefined}
            disabled={isDisabled}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: isSelected, disabled: isDisabled }}
            style={({ pressed }) => [
              styles.tab,
              {
                borderRadius: innerRadius,
                paddingHorizontal: theme.spacing[12],
                paddingVertical: theme.spacing[8],
                backgroundColor: isSelected
                  ? isDark
                    ? theme.colors.surfaceElevated
                    : theme.colors.surface
                  : pressed && !isDisabled
                    ? theme.colors.secondaryPressed
                    : 'transparent',
                borderWidth: 1,
                borderColor: isSelected ? theme.colors.border : 'transparent',
                borderTopColor: isSelected
                  ? isDark
                    ? 'rgba(255, 255, 255, 0.12)'
                    : theme.colors.border
                  : 'transparent',
              },
              isSelected && !isDark ? theme.shadows.sm : null,
            ]}
          >
            <Text
              variant={isSelected ? 'action' : 'label'}
              color={isDisabled ? 'textDisabled' : isSelected ? 'textPrimary' : 'textSecondary'}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  tab: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
