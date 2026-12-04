import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type InitialState,
  type NavigationState,
  type Theme as NavigationTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { Session, User } from '@career-nav/shared-types';
import { SplashScreen } from '@/features/auth';
import { preferencesStorage } from '@/storage/preferencesStorage';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { AdminNavigator } from './AdminNavigator';
import { AuthNavigator } from './AuthNavigator';
import { linking } from './linking';
import { OrgNavigator } from './OrgNavigator';
import { ParentNavigator } from './ParentNavigator';
import { StudentNavigator } from './StudentNavigator';
import type { RootStackParamList } from './types';

export type ActiveRootBranch = keyof RootStackParamList;

const RootStack = createNativeStackNavigator<RootStackParamList>();

export function resolveRootBranch(session: Session | null, user: User | null): ActiveRootBranch {
  if (!session || !user) {
    return 'Auth';
  }
  switch (user.role) {
    case 'STUDENT':
      return 'Student';
    case 'PARENT':
      return 'Parent';
    case 'ORGANIZATION':
      return 'Organization';
    case 'PLATFORM_ADMIN':
      return 'Admin';
    case 'GUEST':
    default:
      return 'Auth';
  }
}

function isCompatibleInitialState(
  state: InitialState | undefined,
  expectedBranch: ActiveRootBranch,
): state is InitialState {
  if (!state || !Array.isArray(state.routes) || state.routes.length === 0) {
    return false;
  }
  const activeIndex = typeof state.index === 'number' ? state.index : state.routes.length - 1;
  const activeRoute = state.routes[activeIndex];
  return activeRoute?.name === expectedBranch;
}

export function RootNavigator(): React.ReactElement {
  const { theme, isDark } = useTheme();
  const session = useAuthStore((state) => state.session);
  const user = useAuthStore((state) => state.user);
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const hydrateSession = useAuthStore((state) => state.hydrateSession);

  const [navStateReady, setNavStateReady] = useState<boolean>(false);
  const [restoredState, setRestoredState] = useState<InitialState | undefined>(undefined);

  useEffect(() => {
    let active = true;

    const bootstrap = async (): Promise<void> => {
      try {
        const [, savedState] = await Promise.all([
          isHydrated ? Promise.resolve() : hydrateSession(),
          preferencesStorage.getNavigationState<InitialState>(),
        ]);
        if (active && savedState) {
          setRestoredState(savedState);
        }
      } catch {
        // Ignore storage errors and proceed with fresh navigation state
      } finally {
        if (active) {
          setNavStateReady(true);
        }
      }
    };

    void bootstrap();

    return () => {
      active = false;
    };
  }, [hydrateSession, isHydrated]);

  const activeBranch = resolveRootBranch(session, user);

  const navigationTheme = useMemo<NavigationTheme>(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: isDark,
      colors: {
        ...base.colors,
        primary: theme.colors.brandBlue,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.textPrimary,
        border: theme.colors.border,
        notification: theme.colors.brandRaspberry,
      },
    };
  }, [isDark, theme]);

  const initialState = useMemo<InitialState | undefined>(() => {
    if (!isCompatibleInitialState(restoredState, activeBranch)) {
      return undefined;
    }
    return restoredState;
  }, [restoredState, activeBranch]);

  const handleStateChange = useCallback((state: NavigationState | undefined) => {
    if (!state) {
      return;
    }
    void preferencesStorage.setNavigationState(state);
  }, []);

  if (!isHydrated || !navStateReady) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer
      theme={navigationTheme}
      linking={linking}
      initialState={initialState}
      onStateChange={handleStateChange}
    >
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {activeBranch === 'Auth' ? (
          <RootStack.Screen name="Auth" component={AuthNavigator} />
        ) : null}
        {activeBranch === 'Student' ? (
          <RootStack.Screen name="Student" component={StudentNavigator} />
        ) : null}
        {activeBranch === 'Parent' ? (
          <RootStack.Screen name="Parent" component={ParentNavigator} />
        ) : null}
        {activeBranch === 'Organization' ? (
          <RootStack.Screen name="Organization" component={OrgNavigator} />
        ) : null}
        {activeBranch === 'Admin' ? (
          <RootStack.Screen name="Admin" component={AdminNavigator} />
        ) : null}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
