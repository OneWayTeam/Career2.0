import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

export interface CheckboxProps {
  checked: boolean;
  onChange: (nextChecked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  error?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  error,
  accessibilityLabel,
  style,
  testID,
}: CheckboxProps): React.ReactElement {
  const { theme } = useTheme();
  const hasError = Boolean(error);

  return (
    <View style={style}>
      <Pressable
        testID={testID}
        disabled={disabled}
        onPress={() => onChange(!checked)}
        hitSlop={theme.touchTargets.defaultHitSlop}
        accessibilityRole="checkbox"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ checked, disabled }}
        style={({ pressed }) => [
          styles.row,
          {
            minHeight: theme.touchTargets.minSize,
            paddingVertical: theme.spacing[8],
            paddingHorizontal: theme.spacing[4],
            borderRadius: theme.radii.md,
            backgroundColor: pressed && !disabled ? theme.colors.secondaryPressed : 'transparent',
            gap: theme.spacing[12],
          },
        ]}
      >
        <View
          style={[
            styles.box,
            {
              borderRadius: theme.radii.xs,
              borderColor: disabled
                ? theme.colors.border
                : hasError
                  ? theme.colors.borderError
                  : checked
                    ? theme.colors.primary
                    : theme.colors.borderStrong,
              backgroundColor: disabled
                ? theme.colors.actionDisabled
                : checked
                  ? theme.colors.primary
                  : theme.colors.surface,
            },
          ]}
        >
          {checked ? (
            <Check
              size={14}
              color={disabled ? theme.colors.textDisabled : theme.colors.textInverse}
              strokeWidth={2.5}
            />
          ) : null}
        </View>

        {label || description ? (
          <View style={styles.textContainer}>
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
      </Pressable>

      {error ? (
        <Text
          variant="caption"
          color="error"
          accessibilityRole="alert"
          style={{ marginTop: theme.spacing[4], marginLeft: theme.spacing[32] }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  box: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
  },
});
