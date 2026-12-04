import React, { useContext } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { ChevronLeft } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { BrandLogo } from './BrandLogo';
import { Text } from './Text';

export const APP_HEADER_HEIGHT = 54;

export interface AppHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  hideBack?: boolean;
  backAccessibilityLabel?: string;
  showLogo?: boolean;
  leftSlot?: React.ReactNode;
  rightAction?: React.ReactNode;
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function AppHeader({
  title,
  subtitle,
  onBack,
  hideBack = false,
  backAccessibilityLabel = 'Назад',
  showLogo = false,
  leftSlot,
  rightAction,
  bordered = false,
  style,
  testID,
}: AppHeaderProps): React.ReactElement {
  const { theme, isDark } = useTheme();
  const navContext = useContext(NavigationContext);

  const canAutoGoBack =
    !onBack && !showLogo && !leftSlot && hideBack !== true && Boolean(navContext?.canGoBack?.());

  const resolvedOnBack = onBack ?? (canAutoGoBack ? () => navContext?.goBack() : undefined);

  const hairlineColor = isDark ? 'rgba(255, 255, 255, 0.08)' : theme.colors.border;

  return (
    <View
      testID={testID}
      accessibilityRole="header"
      style={[
        styles.wrapper,
        {
          backgroundColor: theme.colors.background,
          borderBottomWidth: bordered ? StyleSheet.hairlineWidth : 0,
          borderBottomColor: hairlineColor,
        },
        style,
      ]}
    >
      <View style={styles.inner}>
        {resolvedOnBack ? (
          <Pressable
            onPress={resolvedOnBack}
            accessibilityRole="button"
            accessibilityLabel={backAccessibilityLabel}
            hitSlop={8}
            testID={testID ? `${testID}-back` : undefined}
            style={({ pressed }) => [styles.backButton, pressed ? styles.backButtonPressed : null]}
          >
            <ChevronLeft size={24} color={theme.colors.textPrimary} strokeWidth={2} />
          </Pressable>
        ) : leftSlot ? (
          <View style={styles.slot}>{leftSlot}</View>
        ) : null}

        {showLogo ? <BrandLogo size={28} variant="plain" /> : null}

        <View style={styles.titleContainer}>
          <Text variant="title" color="textPrimary" numberOfLines={1} style={styles.titleText}>
            {title}
          </Text>
          {subtitle ? (
            <Text
              variant="caption"
              color="textSecondary"
              numberOfLines={1}
              style={styles.subtitleText}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        {rightAction ? <View style={styles.slot}>{rightAction}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    zIndex: 10,
  },
  inner: {
    height: APP_HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    marginLeft: -10,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonPressed: {
    opacity: 0.5,
  },
  titleContainer: {
    flex: 1,
    justifyContent: 'center',
    minWidth: 0,
  },
  titleText: {
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  subtitleText: {
    marginTop: 1,
  },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
