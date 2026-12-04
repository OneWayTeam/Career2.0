import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { ThemeTokens } from '@career-nav/design-tokens';

export const TAB_ICON_SIZE = 22;
export const TAB_ICON_STROKE_WIDTH = 1.75;

/**
 * Shared Navigator v02 Bottom Tab Bar styling:
 * surface background, crisp 1px top border, brand.blue active tint,
 * text.secondary inactive tint, and >=44pt touch targets.
 */
export function buildBottomTabScreenOptions(theme: ThemeTokens): BottomTabNavigationOptions {
  return {
    headerShown: false,
    tabBarActiveTintColor: theme.colors.brandBlue,
    tabBarInactiveTintColor: theme.colors.textSecondary,
    tabBarHideOnKeyboard: true,
    tabBarStyle: {
      backgroundColor: theme.colors.surface,
      borderTopColor: theme.colors.border,
      borderTopWidth: 1,
      minHeight: 60,
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[4],
      ...theme.shadows.sm,
    },
    tabBarItemStyle: {
      minHeight: theme.touchTargets.minSize,
      paddingVertical: theme.spacing[2],
    },
    tabBarLabelStyle: {
      fontFamily: theme.typography.micro.fontFamily,
      fontSize: theme.typography.micro.fontSize,
      fontWeight: theme.typography.micro.fontWeight,
      lineHeight: theme.typography.micro.lineHeight,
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
