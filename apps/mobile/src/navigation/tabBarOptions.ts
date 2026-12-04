import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { ThemeTokens } from '@career-nav/design-tokens';

export const TAB_ICON_SIZE = 20;
export const TAB_ICON_STROKE_WIDTH = 1.75;
export const TAB_ICON_ACTIVE_STROKE_WIDTH = 1.75;
export const TAB_ICON_INACTIVE_STROKE_WIDTH = 1.5;

/**
 * Shared Bottom Tab Bar screen options for the floating Liquid Glass tab bar.
 */
export function buildBottomTabScreenOptions(
  theme: ThemeTokens,
  reduceMotion: boolean = false,
): BottomTabNavigationOptions {
  return {
    headerShown: false,
    animation: reduceMotion ? 'none' : 'fade',
    tabBarActiveTintColor: theme.colors.brandBlue,
    tabBarInactiveTintColor: theme.colors.textSecondary,
    tabBarHideOnKeyboard: true,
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
    gestureEnabled: true,
    fullScreenGestureEnabled: false,
  };
}
