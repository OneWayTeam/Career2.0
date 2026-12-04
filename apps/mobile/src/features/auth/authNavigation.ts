import { useMemo } from 'react';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@/navigation';

type NativeAuthNav = NativeStackNavigationProp<AuthStackParamList>;

export interface AuthNavigation {
  navigate: NativeAuthNav['navigate'];
  replace: NativeAuthNav['replace'];
  goBack: () => void;
  canGoBack: () => boolean;
}

export function useAuthNavigation(): AuthNavigation {
  const fallback = useMemo<AuthNavigation>(
    () => ({
      navigate: () => undefined,
      replace: () => undefined,
      goBack: () => undefined,
      canGoBack: () => false,
    }),
    [],
  );

  try {
    const nav = useNavigation<NativeAuthNav>();
    if (!nav) {
      return fallback;
    }
    return {
      navigate: nav.navigate,
      replace: nav.replace,
      goBack: nav.goBack,
      canGoBack: nav.canGoBack,
    };
  } catch {
    return fallback;
  }
}

export function useAuthRoute<RouteName extends keyof AuthStackParamList>(
  _routeName: RouteName,
): Readonly<AuthStackParamList[RouteName]> | undefined {
  try {
    const route = useRoute<RouteProp<AuthStackParamList, RouteName>>();
    return route?.params;
  } catch {
    return undefined;
  }
}

export const DEMO_ACCOUNTS = {
  STUDENT: { email: 'artem.sokolov@guap.ru', label: 'Ученик' },
  PARENT: { email: 'elena.sokolova@guap.ru', label: 'Родитель' },
  ORGANIZATION: { email: 'org.admin@guap.ru', label: 'Организация' },
  PLATFORM_ADMIN: { email: 'admin@guap.ru', label: 'Администратор' },
} as const;

export type DemoAccountKey = keyof typeof DEMO_ACCOUNTS;
