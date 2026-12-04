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

export const HUB_SWITCHER_HEIGHT = 48;

export interface HubSwitcherItem<T extends string = string> {
  key: T;
  label: string;
  icon?: React.ReactNode;
  badgeCount?: number;
  testID?: string;
}

export interface HubSwitcherProps<T extends string = string> {
  items: readonly HubSwitcherItem<T>[];
  activeKey: T;
  onSelect: (key: T) => void;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function HubSwitcher<T extends string = string>({
  items,
  activeKey,
  onSelect,
  style,
  contentContainerStyle,
  testID,
}: HubSwitcherProps<T>): React.ReactElement {
  const { theme, reduceMotion } = useTheme();

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: theme.colors.background,
          borderBottomColor: theme.colors.border,
        },
        style,
      ]}
    >
      <ScrollView
        testID={testID}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: theme.spacing[20], gap: theme.spacing[8] },
          contentContainerStyle,
        ]}
        accessibilityRole="tablist"
      >
        {items.map((item) => {
          const isActive = item.key === activeKey;

          return (
            <Pressable
              key={item.key}
              testID={item.testID ?? (testID ? `${testID}-${item.key}` : undefined)}
              onPress={() => onSelect(item.key)}
              hitSlop={{ top: 4, bottom: 4, left: 0, right: 0 }}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: isActive }}
              style={({ pressed }) => [
                styles.pill,
                {
                  borderRadius: theme.radii.full,
                  backgroundColor: isActive
                    ? theme.colors.primary
                    : pressed
                      ? theme.colors.secondaryPressed
                      : theme.colors.surface,
                  borderColor: isActive ? theme.colors.primary : theme.colors.border,
                  transform: [{ scale: pressed && !reduceMotion ? 0.97 : 1 }],
                },
              ]}
            >
              {item.icon ? <View style={styles.iconSlot}>{item.icon}</View> : null}

              <Text
                variant="label"
                color={isActive ? 'textInverse' : 'textPrimary'}
                numberOfLines={1}
              >
                {item.label}
              </Text>

              {item.badgeCount !== undefined && item.badgeCount > 0 ? (
                <View
                  style={[
                    styles.countPill,
                    {
                      backgroundColor: isActive
                        ? 'rgba(255, 255, 255, 0.22)'
                        : theme.colors.primarySubtle,
                    },
                  ]}
                >
                  <Text
                    variant="micro"
                    color={isActive ? 'textInverse' : 'primary'}
                    tabular
                    numberOfLines={1}
                  >
                    {item.badgeCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    height: HUB_SWITCHER_HEIGHT,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scrollView: {
    flexGrow: 0,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    gap: 6,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPill: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
