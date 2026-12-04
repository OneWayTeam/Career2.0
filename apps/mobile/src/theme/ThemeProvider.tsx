import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  resolveTheme,
  type ResolvedThemeMode,
  type ThemeMode,
  type ThemeTokens,
} from '@career-nav/design-tokens';

export const THEME_STORAGE_KEY = '@career-nav/theme-mode';

export interface ThemeContextValue {
  theme: ThemeTokens;
  mode: ThemeMode;
  resolvedScheme: ResolvedThemeMode;
  isDark: boolean;
  reduceMotion: boolean;
  isHydrated: boolean;
  setMode: (nextMode: ThemeMode) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  children: React.ReactNode;
  initialMode?: ThemeMode;
}

function isValidThemeMode(value: string | null): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function ThemeProvider({ children, initialMode }: ThemeProviderProps): React.ReactElement {
  const systemColorScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(initialMode ?? 'system');
  const [isHydrated, setIsHydrated] = useState<boolean>(initialMode !== undefined);
  const [reduceMotion, setReduceMotion] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    if (initialMode === undefined) {
      AsyncStorage.getItem(THEME_STORAGE_KEY)
        .then((stored) => {
          if (!isMounted) {
            return;
          }
          if (isValidThemeMode(stored)) {
            setModeState(stored);
          }
          setIsHydrated(true);
        })
        .catch(() => {
          if (isMounted) {
            setIsHydrated(true);
          }
        });
    }

    return () => {
      isMounted = false;
    };
  }, [initialMode]);

  useEffect(() => {
    let isMounted = true;

    if (typeof AccessibilityInfo.isReduceMotionEnabled === 'function') {
      AccessibilityInfo.isReduceMotionEnabled()
        .then((enabled) => {
          if (isMounted) {
            setReduceMotion(Boolean(enabled));
          }
        })
        .catch(() => {
          // Ignore platform environments without reduce-motion support
        });
    }

    const subscription =
      typeof AccessibilityInfo.addEventListener === 'function'
        ? AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled: boolean) => {
            if (isMounted) {
              setReduceMotion(Boolean(enabled));
            }
          })
        : null;

    return () => {
      isMounted = false;
      subscription?.remove();
    };
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode).catch(() => {
      // Storage write failure should not crash the UI
    });
  }, []);

  const resolvedScheme: ResolvedThemeMode = useMemo(() => {
    if (mode === 'light' || mode === 'dark') {
      return mode;
    }
    return systemColorScheme === 'dark' ? 'dark' : 'light';
  }, [mode, systemColorScheme]);

  const theme = useMemo(() => resolveTheme(resolvedScheme), [resolvedScheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      mode,
      resolvedScheme,
      isDark: resolvedScheme === 'dark',
      reduceMotion,
      isHydrated,
      setMode,
    }),
    [theme, mode, resolvedScheme, reduceMotion, isHydrated, setMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
