import { StyleSheet } from 'react-native';
import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { ThemeTokens } from '@career-nav/design-tokens';

export const TAB_ICON_SIZE = 21;
export const TAB_ICON_STROKE_WIDTH = 1.7;

/**
 * Shared Bottom Tab Bar styling:
 * crisp hairline top divider, modern super-app spacing,
 * subtle active background indicator, brand cobalt active tint,
 * quiet secondary inactive tint, and >=44pt touch targets.
 */
export function buildBottomTabScreenOptions(theme: ThemeTokens): BottomTabNavigationOptions {
  return {
    headerShown: false,
    tabBarActiveTintColor: theme.colors.brandBlue,
    tabBarInactiveTintColor: theme.colors.textSecondary,
    tabBarActiveBackgroundColor: theme.colors.primarySubtle,
    tabBarHideOnKeyboard: true,
    tabBarStyle: {
      backgroundColor: theme.colors.surface,
      borderTopColor: theme.colors.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      minHeight: 64,
      paddingTop: theme.spacing[8],
      paddingBottom: theme.spacing[8],
      paddingHorizontal: theme.spacing[4],
      elevation: 0,
      shadowOpacity: 0,
    },
    tabBarItemStyle: {
      minHeight: theme.touchTargets.minSize,
      borderRadius: theme.radii.md,
      marginHorizontal: theme.spacing[2],
      paddingVertical: theme.spacing[4],
    },
    tabBarLabelStyle: {
      fontFamily: theme.typography.micro.fontFamily,
      fontSize: theme.typography.micro.fontSize,
      lineHeight: theme.typography.micro.lineHeight,
      letterSpacing: theme.typography.micro.letterSpacing,
      marginTop: theme.spacing[2],
    },
    sceneStyle: {
      backgroundColor: theme.colors.background,
    },
  };
}

export function buildStackScreenOptions(
  theme: ThemeTokens,
  reduceMotion: boolean,
): NativeStackNavigationOptions {
  return {
    headerShown: false,
    contentStyle: {
      backgroundColor: theme.colors.background,
    },
    animation: reduceMotion ? 'none' : 'default',
  };
}
