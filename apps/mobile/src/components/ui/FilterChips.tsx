import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

export interface FilterChipOption<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  disabled?: boolean;
}

export interface FilterChipsProps<T extends string = string> {
  options: readonly FilterChipOption<T>[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  scrollable?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function FilterChips<T extends string = string>({
  options,
  selected,
  onToggle,
  scrollable = true,
  style,
  testID,
}: FilterChipsProps<T>): React.ReactElement {
  const { theme, reduceMotion } = useTheme();

  const chips = options.map((option) => {
    const isSelected = selected.includes(option.value);
    const isDisabled = Boolean(option.disabled);

    return (
      <Pressable
        key={option.value}
        testID={testID ? `${testID}-chip-${option.value}` : undefined}
        disabled={isDisabled}
        onPress={() => onToggle(option.value)}
        hitSlop={{ top: 4, bottom: 4, left: 0, right: 0 }}
        accessibilityRole="button"
        accessibilityLabel={option.label}
        accessibilityState={{ selected: isSelected, disabled: isDisabled }}
        style={({ pressed }) => [
          styles.chip,
          {
            minHeight: 36,
            paddingHorizontal: theme.spacing[12],
            paddingVertical: 6,
            borderRadius: theme.radii.md,
            gap: theme.spacing[4],
            backgroundColor: isDisabled
              ? theme.colors.actionDisabled
              : isSelected
                ? theme.colors.primarySubtle
                : pressed
                  ? theme.colors.secondaryPressed
                  : theme.colors.surface,
            borderWidth: 1,
            borderColor: isDisabled
              ? theme.colors.border
              : isSelected
                ? theme.colors.primary
                : theme.colors.border,
            transform: [{ scale: pressed && !isDisabled && !reduceMotion ? 0.98 : 1 }],
          },
        ]}
      >
        <Text
          variant="label"
          color={isDisabled ? 'textDisabled' : isSelected ? 'primary' : 'textPrimary'}
          numberOfLines={1}
        >
          {option.label}
        </Text>
        {option.count !== undefined ? (
          <Text
            variant="caption"
            color={isDisabled ? 'textDisabled' : isSelected ? 'primary' : 'textSecondary'}
            tabular
          >
            {option.count}
          </Text>
        ) : null}
      </Pressable>
    );
  });

  if (scrollable) {
    return (
      <ScrollView
        testID={testID}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { gap: theme.spacing[8] }, style]}
      >
        {chips}
      </ScrollView>
    );
  }

  return (
    <View testID={testID} style={[styles.wrapContainer, { gap: theme.spacing[8] }, style]}>
      {chips}
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wrapContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
