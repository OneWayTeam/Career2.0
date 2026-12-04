import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useTheme } from '@/theme';

export interface SearchInputProps extends Omit<TextInputProps, 'editable'> {
  value: string;
  onChangeText: (text: string) => void;
  onClear?: () => void;
  loading?: boolean;
  disabled?: boolean;
  clearAccessibilityLabel?: string;
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SearchInput({
  value,
  onChangeText,
  onClear,
  placeholder = 'Поиск',
  loading = false,
  disabled = false,
  clearAccessibilityLabel = 'Очистить поиск',
  containerStyle,
  style,
  onFocus,
  onBlur,
  testID,
  ...rest
}: SearchInputProps): React.ReactElement {
  const { theme } = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  const bodyType = theme.typography.body;
  const borderColor = isFocused ? theme.colors.borderFocus : theme.colors.border;
  const backgroundColor = disabled
    ? theme.colors.surfaceSubtle
    : isFocused
      ? theme.colors.surface
      : theme.colors.surfaceSubtle;

  const handleClear = () => {
    onChangeText('');
    onClear?.();
  };

  return (
    <View
      style={[
        styles.container,
        {
          minHeight: theme.touchTargets.inputMinHeight,
          borderRadius: theme.radii.md,
          backgroundColor,
          borderColor,
          borderWidth: 1.5,
          opacity: disabled ? 0.72 : 1,
          paddingLeft: theme.spacing[12],
          paddingRight: value.length > 0 ? theme.spacing[4] : theme.spacing[12],
          gap: theme.spacing[8],
        },
        containerStyle,
      ]}
    >
      <Search
        size={18}
        color={disabled ? theme.colors.textDisabled : theme.colors.textSecondary}
        strokeWidth={1.6}
      />

      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        editable={!disabled}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        selectionColor={theme.colors.primary}
        returnKeyType="search"
        accessibilityRole="search"
        accessibilityLabel={rest.accessibilityLabel ?? placeholder}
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
            color: disabled ? theme.colors.textDisabled : theme.colors.textPrimary,
            fontFamily: bodyType.fontFamily,
            fontSize: bodyType.fontSize,
            lineHeight: bodyType.lineHeight,
          },
          style,
        ]}
        {...rest}
      />

      {loading ? (
        <View style={styles.spinner}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
        </View>
      ) : null}

      {value.length > 0 && !disabled ? (
        <Pressable
          onPress={handleClear}
          accessibilityRole="button"
          accessibilityLabel={clearAccessibilityLabel}
          style={[
            styles.clearButton,
            {
              minWidth: theme.touchTargets.minSize,
              minHeight: theme.touchTargets.minSize,
            },
          ]}
        >
          <X size={16} color={theme.colors.textSecondary} strokeWidth={1.6} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 8,
  },
  spinner: {
    marginRight: 4,
  },
  clearButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
