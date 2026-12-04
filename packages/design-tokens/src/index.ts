import { darkColors, lightColors, type ThemeColors } from './colors';
import {
  getInnerRadius,
  motion,
  radii,
  shadows,
  spacing,
  touchTargets,
  type MotionTokens,
  type RadiiScale,
  type ShadowScale,
  type SpacingScale,
  type TouchTargets,
} from './layout';
import {
  fontFamilies,
  tabularNumsVariant,
  typography,
  type TypographyScale,
  type TypographyStyle,
} from './typography';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedThemeMode = 'light' | 'dark';

export interface ThemeTokens {
  mode: ResolvedThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  typography: TypographyScale;
  spacing: SpacingScale;
  radii: RadiiScale;
  shadows: ShadowScale;
  touchTargets: TouchTargets;
  motion: MotionTokens;
}

export const lightTheme: ThemeTokens = {
  mode: 'light',
  isDark: false,
  colors: lightColors,
  typography,
  spacing,
  radii,
  shadows: shadows.light,
  touchTargets,
  motion,
};

export const darkTheme: ThemeTokens = {
  mode: 'dark',
  isDark: true,
  colors: darkColors,
  typography,
  spacing,
  radii,
  shadows: shadows.dark,
  touchTargets,
  motion,
};

export function resolveTheme(mode: ResolvedThemeMode): ThemeTokens {
  return mode === 'dark' ? darkTheme : lightTheme;
}

export {
  darkColors,
  fontFamilies,
  getInnerRadius,
  lightColors,
  motion,
  radii,
  shadows,
  spacing,
  tabularNumsVariant,
  touchTargets,
  typography,
};
export type {
  MotionTokens,
  RadiiScale,
  ShadowScale,
  SpacingScale,
  ThemeColors,
  TouchTargets,
  TypographyScale,
  TypographyStyle,
};
