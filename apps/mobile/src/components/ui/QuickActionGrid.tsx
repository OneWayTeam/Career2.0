import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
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

function resolveToneColors(colors: ThemeColors, tone: QuickActionTone): { fg: string; bg: string } {
  switch (tone) {
    case 'cobalt':
      return { fg: colors.categoryCobalt, bg: colors.categoryCobaltBg };
    case 'emerald':
      return { fg: colors.categoryEmerald, bg: colors.categoryEmeraldBg };
    case 'indigo':
      return { fg: colors.categoryIndigo, bg: colors.categoryIndigoBg };
    case 'amber':
      return { fg: colors.categoryAmber, bg: colors.categoryAmberBg };
    case 'raspberry':
      return { fg: colors.categoryRaspberry, bg: colors.categoryRaspberryBg };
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
    return <IconComponent size={size} color={color} strokeWidth={1.8} />;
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

export function QuickActionGrid({
  items,
  columns = 4,
  style,
  testID,
}: QuickActionGridProps): React.ReactElement {
  const { theme, isDark, reduceMotion } = useTheme();
  const rows = chunkItems(items, columns);
  const gap = columns === 2 ? theme.spacing[12] : theme.spacing[8];
  const darkTopHighlight = isDark ? 'rgba(255, 255, 255, 0.10)' : undefined;

  return (
    <View testID={testID} style={[styles.grid, { gap }, style]}>
      {rows.map((row, rowIndex) => {
        const emptySlots = columns - row.length;

        return (
          <View key={`row-${rowIndex}`} style={[styles.row, { gap }]}>
            {row.map((item) => {
              const { fg, bg } = resolveToneColors(theme.colors, item.tone);
              const isDisabled = Boolean(item.disabled);
              const iconElement = renderActionIcon(
                item.icon,
                isDisabled ? theme.colors.textDisabled : fg,
                columns === 2 ? 22 : 21,
              );

              if (columns === 2) {
                return (
                  <Pressable
                    key={item.key}
                    testID={item.testID}
                    disabled={isDisabled}
                    onPress={isDisabled ? undefined : item.onPress}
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
                        transform: [{ scale: pressed && !isDisabled && !reduceMotion ? 0.97 : 1 }],
                      },
                      !isDark && !isDisabled && !pressed ? theme.shadows.sm : null,
                    ]}
                  >
                    <View style={styles.cardHeader}>
                      <View
                        style={[
                          styles.iconTile,
                          {
                            backgroundColor: isDisabled ? theme.colors.actionDisabled : bg,
                          },
                        ]}
                      >
                        {iconElement}
                      </View>
                      {item.badgeText ? (
                        <View
                          style={[
                            styles.badgePill,
                            {
                              backgroundColor: isDisabled ? theme.colors.actionDisabled : bg,
                            },
                          ]}
                        >
                          <Text
                            variant="micro"
                            style={{ color: isDisabled ? theme.colors.textDisabled : fg }}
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
                  </Pressable>
                );
              }

              return (
                <Pressable
                  key={item.key}
                  testID={item.testID}
                  disabled={isDisabled}
                  onPress={isDisabled ? undefined : item.onPress}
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
                      transform: [{ scale: pressed && !isDisabled && !reduceMotion ? 0.97 : 1 }],
                    },
                    !isDark && !isDisabled && !pressed ? theme.shadows.sm : null,
                  ]}
                >
                  <View style={styles.compactIconWrap}>
                    <View
                      style={[
                        styles.iconTile,
                        {
                          backgroundColor: isDisabled ? theme.colors.actionDisabled : bg,
                        },
                      ]}
                    >
                      {iconElement}
                    </View>
                    {item.badgeText ? (
                      <View
                        style={[
                          styles.compactBadge,
                          {
                            backgroundColor: isDisabled ? theme.colors.textDisabled : fg,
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
                </Pressable>
              );
            })}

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
  spacer: {
    flex: 1,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactTile: {
    flex: 1,
    minHeight: 88,
    paddingHorizontal: 6,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  compactIconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBadge: {
    position: 'absolute',
    top: -4,
    right: -6,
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
    marginTop: 7,
  },
  cardTile: {
    flex: 1,
    minHeight: 112,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'flex-start',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  cardLabel: {
    marginTop: 12,
  },
  cardSubtitle: {
    marginTop: 3,
  },
});
