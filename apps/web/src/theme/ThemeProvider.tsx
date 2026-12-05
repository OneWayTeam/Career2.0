import type { ResolvedThemeMode, ThemeMode } from '@career-nav/design-tokens';
import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { DARK_THEME_QUERY, THEME_STORAGE_KEY } from './preference';

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedMode: ResolvedThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readMode(): ThemeMode {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (value === 'light' || value === 'dark') return value;
  } catch {
    // Theme controls still work in browsers that block storage.
  }
  return 'system';
}

function subscribeToSystemTheme(notify: () => void) {
  const preference = window.matchMedia(DARK_THEME_QUERY);
  preference.addEventListener('change', notify);
  return () => preference.removeEventListener('change', notify);
}

function getSystemTheme(): ResolvedThemeMode {
  return window.matchMedia(DARK_THEME_QUERY).matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState(readMode);
  const systemMode = useSyncExternalStore(subscribeToSystemTheme, getSystemTheme);
  const resolvedMode = mode === 'system' ? systemMode : mode;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolvedMode;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // The current document already has the selected theme.
    }
  }, [mode, resolvedMode]);

  const theme = useMemo(() => ({ mode, resolvedMode, setMode }), [mode, resolvedMode]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme requires ThemeProvider');
  return theme;
}
