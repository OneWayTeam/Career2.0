import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

export interface ListItemProps {
  title: string;
  subtitle?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  selected?: boolean;
  bordered?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function ListItem({
  title,
  subtitle,
  leading,
  trailing,
  showChevron = false,
  onPress,
  disabled = false,
  selected = false,
  bordered = true,
  accessibilityLabel,
  style,
  testID,
}: ListItemProps): React.ReactElement {
  const { theme } = useTheme();

  const content = (
    <>
      {leading ? <View style={styles.leading}>{leading}</View> : null}

      <View style={styles.textBlock}>
        <Text
          variant="label"
          color={disabled ? 'textDisabled' : selected ? 'primary' : 'textPrimary'}
          numberOfLines={2}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            variant="caption"
            color={disabled ? 'textDisabled' : 'textSecondary'}
            numberOfLines={2}
            style={{ marginTop: theme.spacing[2] }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}

      {showChevron ? (
        <ChevronRight
          size={16}
          color={disabled ? theme.colors.textDisabled : theme.colors.textSecondary}
          strokeWidth={1.5}
          style={disabled ? undefined : styles.chevronActive}
        />
      ) : null}

      {bordered ? (
        <View
          pointerEvents="none"
          style={[
            styles.divider,
            {
              left: leading ? 56 : theme.spacing[16],
              backgroundColor: theme.colors.border,
            },
          ]}
        />
      ) : null}
    </>
  );

  const containerBase: ViewStyle = {
    minHeight: theme.touchTargets.buttonMinHeight,
    paddingHorizontal: theme.spacing[16],
    paddingVertical: theme.spacing[12],
    gap: theme.spacing[12],
  };

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        disabled={disabled}
        onPress={disabled ? undefined : onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ disabled, selected }}
        style={({ pressed }) => [
          styles.row,
          containerBase,
          {
            backgroundColor: selected
              ? theme.colors.primarySubtle
              : pressed && !disabled
                ? theme.colors.surfaceSubtle
                : 'transparent',
          },
          style,
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      testID={testID}
      style={[
        styles.row,
        containerBase,
        {
          backgroundColor: selected ? theme.colors.primarySubtle : 'transparent',
        },
        style,
      ]}
    >
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    position: 'relative',
  },
  leading: {
    minWidth: 28,
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    flexShrink: 0,
  },
  textBlock: {
    flex: 1,
    minWidth: 0,
  },
  trailing: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  chevronActive: {
    opacity: 0.72,
  },
  divider: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
});
