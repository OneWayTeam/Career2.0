import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

export interface RadioOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps<T extends string = string> {
  options: readonly RadioOption<T>[];
  value?: T;
  onChange: (value: T) => void;
  label?: string;
  error?: string;
  disabled?: boolean;
  variant?: 'list' | 'card';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function RadioGroup<T extends string = string>({
  options,
  value,
  onChange,
  label,
  error,
  disabled = false,
  variant = 'list',
  style,
  testID,
}: RadioGroupProps<T>): React.ReactElement {
  const { theme } = useTheme();
  const hasError = Boolean(error);

  return (
    <View testID={testID} accessibilityRole="radiogroup" style={[styles.container, style]}>
      {label ? (
        <Text
          variant="label"
          color={disabled ? 'textDisabled' : 'textPrimary'}
          style={{ marginBottom: theme.spacing[8] }}
        >
          {label}
        </Text>
      ) : null}

      <View style={{ gap: variant === 'card' ? theme.spacing[8] : theme.spacing[4] }}>
        {options.map((option) => {
          const isSelected = option.value === value;
          const isOptionDisabled = disabled || Boolean(option.disabled);

          return (
            <Pressable
              key={option.value}
              testID={testID ? `${testID}-option-${option.value}` : undefined}
              disabled={isOptionDisabled}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: isSelected, disabled: isOptionDisabled }}
              style={({ pressed }) => {
                const cardBg = isSelected
                  ? theme.colors.primarySubtle
                  : pressed && !isOptionDisabled
                    ? theme.colors.secondaryPressed
                    : theme.colors.surface;

                return [
                  styles.optionRow,
                  {
                    minHeight: theme.touchTargets.minSize,
                    paddingVertical: variant === 'card' ? theme.spacing[12] : theme.spacing[8],
                    paddingHorizontal: variant === 'card' ? theme.spacing[16] : theme.spacing[4],
                    borderRadius: variant === 'card' ? theme.radii.md : theme.radii.sm,
                    backgroundColor:
                      variant === 'card'
                        ? cardBg
                        : pressed && !isOptionDisabled
                          ? theme.colors.secondaryPressed
                          : 'transparent',
                    borderWidth: variant === 'card' ? (isSelected ? 1.5 : 1) : 0,
                    borderColor:
                      variant === 'card'
                        ? hasError
                          ? theme.colors.borderError
                          : isSelected
                            ? theme.colors.primary
                            : theme.colors.border
                        : 'transparent',
                    gap: theme.spacing[12],
                  },
                ];
              }}
            >
              <View
                style={[
                  styles.outerCircle,
                  {
                    borderRadius: theme.radii.full,
                    borderWidth: isSelected ? 2 : 1.5,
                    borderColor: isOptionDisabled
                      ? theme.colors.border
                      : hasError
                        ? theme.colors.borderError
                        : isSelected
                          ? theme.colors.primary
                          : theme.colors.borderStrong,
                    backgroundColor: isOptionDisabled
                      ? theme.colors.actionDisabled
                      : theme.colors.surface,
                  },
                ]}
              >
                {isSelected ? (
                  <View
                    style={[
                      styles.innerDot,
                      {
                        borderRadius: theme.radii.full,
                        backgroundColor: isOptionDisabled
                          ? theme.colors.textDisabled
                          : theme.colors.primary,
                      },
                    ]}
                  />
                ) : null}
              </View>

              <View style={styles.textBlock}>
                <Text variant="bodySmall" color={isOptionDisabled ? 'textDisabled' : 'textPrimary'}>
                  {option.label}
                </Text>
                {option.description ? (
                  <Text
                    variant="caption"
                    color={isOptionDisabled ? 'textDisabled' : 'textSecondary'}
                    style={{ marginTop: theme.spacing[2] }}
                  >
                    {option.description}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <Text
          variant="caption"
          color="error"
          accessibilityRole="alert"
          style={{ marginTop: theme.spacing[4] }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  outerCircle: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerDot: {
    width: 10,
    height: 10,
  },
  textBlock: {
    flex: 1,
  },
});
