import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { BottomSheet } from './BottomSheet';
import { SearchInput } from './SearchInput';
import { Text } from './Text';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface SelectProps<T extends string = string> {
  label?: string;
  placeholder?: string;
  title?: string;
  options: readonly SelectOption<T>[];
  value?: T;
  onChange: (value: T) => void;
  error?: string;
  helper?: string;
  disabled?: boolean;
  searchable?: boolean;
  emptyLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Select<T extends string = string>({
  label,
  placeholder = 'Выберите значение',
  title,
  options,
  value,
  onChange,
  error,
  helper,
  disabled = false,
  searchable,
  emptyLabel = 'Ничего не найдено',
  style,
  testID,
}: SelectProps<T>): React.ReactElement {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedOption = useMemo(
    () => options.find((option) => option.value === value),
    [options, value],
  );

  const shouldShowSearch = searchable ?? options.length > 8;

  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return options;
    }
    return options.filter(
      (item) =>
        item.label.toLowerCase().includes(normalized) ||
        item.description?.toLowerCase().includes(normalized),
    );
  }, [options, query]);

  const hasError = Boolean(error);
  const borderColor = hasError
    ? theme.colors.borderError
    : open
      ? theme.colors.borderFocus
      : theme.colors.border;

  const handleSelect = (optionValue: T) => {
    onChange(optionValue);
    setOpen(false);
    setQuery('');
  };

  const handleClose = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View style={[styles.wrapper, style]}>
      {label ? (
        <Text
          variant="label"
          color={disabled ? 'textDisabled' : 'textPrimary'}
          style={{ marginBottom: theme.spacing[8] }}
        >
          {label}
        </Text>
      ) : null}

      <Pressable
        testID={testID}
        disabled={disabled}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label ?? placeholder}
        accessibilityState={{ disabled, expanded: open }}
        style={({ pressed }) => [
          styles.trigger,
          {
            minHeight: theme.touchTargets.inputMinHeight,
            borderRadius: theme.radii.md,
            borderWidth: 1.5,
            borderColor,
            opacity: disabled ? 0.72 : 1,
            backgroundColor: disabled
              ? theme.colors.surfaceSubtle
              : open
                ? theme.colors.surface
                : pressed
                  ? theme.colors.secondaryPressed
                  : theme.colors.surfaceSubtle,
            paddingHorizontal: theme.spacing[12],
            gap: theme.spacing[8],
          },
        ]}
      >
        <Text
          variant="body"
          color={disabled ? 'textDisabled' : selectedOption ? 'textPrimary' : 'textSecondary'}
          numberOfLines={1}
          style={styles.triggerText}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <ChevronDown
          size={18}
          color={disabled ? theme.colors.textDisabled : theme.colors.textSecondary}
          strokeWidth={1.6}
        />
      </Pressable>

      {error ? (
        <Text
          variant="caption"
          color="error"
          accessibilityRole="alert"
          style={{ marginTop: theme.spacing[4] }}
        >
          {error}
        </Text>
      ) : helper ? (
        <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
          {helper}
        </Text>
      ) : null}

      <BottomSheet
        visible={open}
        onClose={handleClose}
        title={title ?? label ?? placeholder}
        testID={testID ? `${testID}-sheet` : undefined}
      >
        {shouldShowSearch ? (
          <SearchInput
            value={query}
            onChangeText={setQuery}
            placeholder="Поиск по списку"
            containerStyle={{ marginBottom: theme.spacing[12] }}
          />
        ) : null}

        <FlatList
          data={filteredOptions}
          keyExtractor={(item) => item.value}
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          ListEmptyComponent={
            <View style={{ paddingVertical: theme.spacing[24], alignItems: 'center' }}>
              <Text variant="bodySmall" color="textSecondary">
                {emptyLabel}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isSelected = item.value === value;
            const isItemDisabled = Boolean(item.disabled);

            return (
              <Pressable
                disabled={isItemDisabled}
                onPress={() => handleSelect(item.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected, disabled: isItemDisabled }}
                style={({ pressed }) => [
                  styles.optionItem,
                  {
                    minHeight: theme.touchTargets.buttonMinHeight,
                    paddingHorizontal: theme.spacing[12],
                    paddingVertical: theme.spacing[12],
                    borderRadius: theme.radii.md,
                    backgroundColor: isSelected
                      ? theme.colors.primarySubtle
                      : pressed && !isItemDisabled
                        ? theme.colors.secondaryPressed
                        : 'transparent',
                    marginBottom: theme.spacing[4],
                  },
                ]}
              >
                <View style={styles.optionText}>
                  <Text
                    variant="body"
                    color={isItemDisabled ? 'textDisabled' : isSelected ? 'primary' : 'textPrimary'}
                  >
                    {item.label}
                  </Text>
                  {item.description ? (
                    <Text
                      variant="caption"
                      color="textSecondary"
                      style={{ marginTop: theme.spacing[2] }}
                    >
                      {item.description}
                    </Text>
                  ) : null}
                </View>

                {isSelected ? (
                  <Check size={20} color={theme.colors.primary} strokeWidth={2} />
                ) : null}
              </Pressable>
            );
          }}
        />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  triggerText: {
    flex: 1,
  },
  list: {
    maxHeight: 360,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  optionText: {
    flex: 1,
  },
});
