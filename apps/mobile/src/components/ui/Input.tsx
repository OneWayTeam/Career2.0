import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

export interface InputProps extends Omit<TextInputProps, 'editable'> {
  label?: string;
  helper?: string;
  error?: string;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  showCharacterCount?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Input({
  label,
  helper,
  error,
  disabled = false,
  secureTextEntry = false,
  multiline = false,
  leftIcon,
  rightSlot,
  showCharacterCount = false,
  maxLength,
  value,
  onFocus,
  onBlur,
  containerStyle,
  style,
  testID,
  ...rest
}: InputProps): React.ReactElement {
  const { theme } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordHidden, setIsPasswordHidden] = useState(secureTextEntry);

  const hasError = Boolean(error);
  const borderColor = hasError
    ? theme.colors.borderError
    : isFocused
      ? theme.colors.borderFocus
      : theme.colors.border;
  const backgroundColor = disabled
    ? theme.colors.surfaceSubtle
    : isFocused
      ? theme.colors.surface
      : theme.colors.surfaceSubtle;
  const textColor = disabled ? theme.colors.textDisabled : theme.colors.textPrimary;
  const minHeight = multiline
    ? theme.touchTargets.textareaMinHeight
    : theme.touchTargets.inputMinHeight;

  const bodyType = theme.typography.body;
  const currentLength = typeof value === 'string' ? value.length : 0;

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label ? (
        <Text
          variant="label"
          color={disabled ? 'textDisabled' : 'textPrimary'}
          style={{ marginBottom: theme.spacing[8] }}
        >
          {label}
        </Text>
      ) : null}

      <View
        style={[
          styles.fieldContainer,
          {
            minHeight,
            borderRadius: theme.radii.md,
            borderColor,
            borderWidth: 1.5,
            backgroundColor,
            opacity: disabled ? 0.72 : 1,
            paddingLeft: theme.spacing[12],
            paddingRight: secureTextEntry ? theme.spacing[4] : theme.spacing[12],
            alignItems: multiline ? 'flex-start' : 'center',
            gap: theme.spacing[8],
          },
        ]}
      >
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}

        <TextInput
          testID={testID}
          value={value}
          editable={!disabled}
          multiline={multiline}
          maxLength={maxLength}
          secureTextEntry={secureTextEntry && isPasswordHidden}
          placeholderTextColor={theme.colors.textSecondary}
          selectionColor={theme.colors.primary}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          accessibilityState={{ disabled }}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            {
              color: textColor,
              fontFamily: bodyType.fontFamily,
              fontSize: bodyType.fontSize,
              lineHeight: bodyType.lineHeight,
              paddingVertical: multiline ? theme.spacing[12] : theme.spacing[8],
              textAlignVertical: multiline ? 'top' : 'center',
            },
            style,
          ]}
          {...rest}
        />

        {secureTextEntry ? (
          <Pressable
            onPress={() => setIsPasswordHidden((prev) => !prev)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={isPasswordHidden ? 'Показать пароль' : 'Скрыть пароль'}
            style={[
              styles.eyeButton,
              {
                minWidth: theme.touchTargets.minSize,
                minHeight: theme.touchTargets.minSize,
              },
            ]}
          >
            {isPasswordHidden ? (
              <Eye size={18} color={theme.colors.textSecondary} strokeWidth={1.6} />
            ) : (
              <EyeOff size={18} color={theme.colors.textSecondary} strokeWidth={1.6} />
            )}
          </Pressable>
        ) : rightSlot ? (
          <View style={styles.rightSlot}>{rightSlot}</View>
        ) : null}
      </View>

      {error || helper || (showCharacterCount && maxLength !== undefined) ? (
        <View style={[styles.metaRow, { marginTop: theme.spacing[4], gap: theme.spacing[8] }]}>
          <View style={styles.metaText}>
            {error ? (
              <Text variant="caption" color="error" accessibilityRole="alert">
                {error}
              </Text>
            ) : helper ? (
              <Text variant="caption" color="textSecondary">
                {helper}
              </Text>
            ) : null}
          </View>
          {showCharacterCount && maxLength !== undefined ? (
            <Text variant="caption" color="textSecondary" tabular>
              {currentLength}/{maxLength}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  fieldContainer: {
    flexDirection: 'row',
    width: '100%',
  },
  leftIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
  },
  eyeButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  metaText: {
    flex: 1,
  },
});
