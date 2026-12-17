import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { ThemeColors } from '@career-nav/design-tokens';
import { useTheme } from '@/theme';
import { Text } from './Text';

export type QuickActionTone = 'cobalt' | 'emerald' | 'indigo' | 'amber' | 'raspberry';

export type QuickActionIconComponent = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

export interface QuickActionItem {
  key: string;
  label: string;
  subtitle?: string;
  icon: React.ReactNode | QuickActionIconComponent;
  tone: QuickActionTone;
  badgeText?: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

export interface QuickActionGridProps {
  items: readonly QuickActionItem[];
  columns?: 2 | 4;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const SPRING_CONFIG = {
  damping: 18,
  stiffness: 320,
  mass: 0.7,
};

function resolveToneAccent(colors: ThemeColors, tone?: QuickActionTone): string {
  switch (tone) {
    case 'cobalt':
      return colors.categoryCobalt;
    case 'emerald':
      return colors.categoryEmerald;
    case 'indigo':
      return colors.categoryIndigo;
    case 'amber':
      return colors.categoryAmber;
    case 'raspberry':
      return colors.categoryRaspberry;
    default:
      return colors.categoryCobalt;
  }
}

function renderActionIcon(
  icon: QuickActionItem['icon'],
  color: string,
  size: number,
): React.ReactNode {
  if (React.isValidElement(icon)) {
    return icon;
  }
  if (
    typeof icon === 'function' ||
    (typeof icon === 'object' && icon !== null && '$$typeof' in icon)
  ) {
    const IconComponent = icon as QuickActionIconComponent;
    return <IconComponent size={size} color={color} strokeWidth={1.75} />;
  }
  return icon;
}

function chunkItems<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

interface QuickActionTileProps {
  item: QuickActionItem;
  columns: 2 | 4;
}

function QuickActionTile({ item, columns }: QuickActionTileProps): React.ReactElement | null {
  const { theme, isDark, reduceMotion } = useTheme();
  const scale = useSharedValue(1);
  if (!item) {
    return null;
  }
  const accent = resolveToneAccent(theme.colors, item.tone);
  const isDisabled = Boolean(item.disabled);
  const darkTopHighlight = isDark ? 'rgba(255, 255, 255, 0.10)' : undefined;

  const iconColor = isDisabled ? theme.colors.textDisabled : accent;
  const iconElement = renderActionIcon(item.icon, iconColor, columns === 2 ? 22 : 21);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = (): void => {
    if (isDisabled || reduceMotion) {
      return;
    }
    scale.value = withSpring(0.96, SPRING_CONFIG);
  };

  const handlePressOut = (): void => {
    if (isDisabled || reduceMotion) {
      return;
    }
    scale.value = withSpring(1, SPRING_CONFIG);
  };

  if (columns === 2) {
    return (
      <Animated.View style={[styles.tileWrap, animatedStyle]}>
        <Pressable
          testID={item.testID}
          disabled={isDisabled}
          onPress={isDisabled ? undefined : item.onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          accessibilityRole="button"
          accessibilityLabel={item.accessibilityLabel ?? item.label}
          accessibilityState={{ disabled: isDisabled }}
          style={({ pressed }) => [
            styles.cardTile,
            {
              backgroundColor: isDisabled
                ? theme.colors.surfaceSubtle
                : pressed
                  ? theme.colors.secondaryPressed
                  : theme.colors.surface,
              borderColor: theme.colors.border,
              borderTopColor: darkTopHighlight ?? theme.colors.border,
            },
            !isDark && !isDisabled && !pressed ? theme.shadows.sm : null,
          ]}
        >
          <View style={styles.cardHeader}>
            <View style={styles.iconBare}>{iconElement}</View>
            {item.badgeText ? (
              <View
                style={[
                  styles.badgeHairline,
                  {
                    borderColor: isDisabled ? theme.colors.border : theme.colors.borderStrong,
                  },
                ]}
              >
                <View
                  style={[
                    styles.badgeDot,
                    { backgroundColor: isDisabled ? theme.colors.textDisabled : accent },
                  ]}
                />
                <Text
                  variant="micro"
                  style={{ color: isDisabled ? theme.colors.textDisabled : accent }}
                  numberOfLines={1}
                >
                  {item.badgeText}
                </Text>
              </View>
            ) : null}
          </View>

          <Text
            variant="label"
            color={isDisabled ? 'textDisabled' : 'textPrimary'}
            numberOfLines={2}
            style={styles.cardLabel}
          >
            {item.label}
          </Text>

          {item.subtitle ? (
            <Text
              variant="caption"
              color={isDisabled ? 'textDisabled' : 'textSecondary'}
              numberOfLines={2}
              style={styles.cardSubtitle}
            >
              {item.subtitle}
            </Text>
          ) : null}

          <View
            pointerEvents="none"
            style={[
              styles.bottomAccentBar,
              { backgroundColor: isDisabled ? theme.colors.border : accent },
            ]}
          />
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.tileWrap, animatedStyle]}>
      <Pressable
        testID={item.testID}
        disabled={isDisabled}
        onPress={isDisabled ? undefined : item.onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={item.accessibilityLabel ?? item.label}
        accessibilityState={{ disabled: isDisabled }}
        style={({ pressed }) => [
          styles.compactTile,
          {
            backgroundColor: isDisabled
              ? theme.colors.surfaceSubtle
              : pressed
                ? theme.colors.secondaryPressed
                : theme.colors.surface,
            borderColor: theme.colors.border,
            borderTopColor: darkTopHighlight ?? theme.colors.border,
          },
          !isDark && !isDisabled && !pressed ? theme.shadows.sm : null,
        ]}
      >
        <View style={styles.compactIconWrap}>
          {iconElement}
          {item.badgeText ? (
            <View
              style={[
                styles.compactBadge,
                {
                  backgroundColor: isDisabled ? theme.colors.textDisabled : accent,
                  borderColor: theme.colors.surface,
                },
              ]}
            >
              <Text variant="micro" style={styles.compactBadgeText} numberOfLines={1}>
                {item.badgeText}
              </Text>
            </View>
          ) : null}
        </View>

        <Text
          variant="micro"
          color={isDisabled ? 'textDisabled' : 'textPrimary'}
          align="center"
          numberOfLines={2}
          style={styles.compactLabel}
        >
          {item.label}
        </Text>

        <View
          pointerEvents="none"
          style={[
            styles.compactAccentBar,
            { backgroundColor: isDisabled ? theme.colors.border : accent },
          ]}
        />
      </Pressable>
    </Animated.View>
  );
}

export function QuickActionGrid({
  items,
  columns = 4,
  style,
  testID,
}: QuickActionGridProps): React.ReactElement {
  const { theme } = useTheme();
  const rows = chunkItems(items, columns);
  const gap = columns === 2 ? theme.spacing[12] : theme.spacing[8];

  return (
    <View testID={testID} style={[styles.grid, { gap }, style]}>
      {rows.map((row, rowIndex) => {
        const emptySlots = columns - row.length;

        return (
          <View key={`row-${rowIndex}`} style={[styles.row, { gap }]}>
            {row.map((item) => (
              <QuickActionTile key={item.key} item={item} columns={columns} />
            ))}

            {emptySlots > 0
              ? Array.from({ length: emptySlots }).map((_, idx) => (
                  <View key={`spacer-${rowIndex}-${idx}`} style={styles.spacer} />
                ))
              : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    width: '100%',
  },
  tileWrap: {
    flex: 1,
  },
  spacer: {
    flex: 1,
  },
  iconBare: {
    width: 28,
    height: 28,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  compactTile: {
    flex: 1,
    minHeight: 86,
    paddingHorizontal: 6,
    paddingTop: 14,
    paddingBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  compactIconWrap: {
    position: 'relative',
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBadge: {
    position: 'absolute',
    top: -6,
    right: -10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
  },
  compactLabel: {
    marginTop: 8,
  },
  compactAccentBar: {
    position: 'absolute',
    bottom: 0,
    left: 16,
    right: 16,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    opacity: 0.9,
  },
  cardTile: {
    flex: 1,
    minHeight: 108,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 16,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'flex-start',
    overflow: 'hidden',
    position: 'relative',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgeHairline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  badgeDot: {
    width: 5,
    height: 5,
    borderRadius: 999,
  },
  cardLabel: {
    marginTop: 12,
  },
  cardSubtitle: {
    marginTop: 3,
  },
  bottomAccentBar: {
    position: 'absolute',
    bottom: 0,
    left: 14,
    width: 28,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    opacity: 0.92,
  },
});
