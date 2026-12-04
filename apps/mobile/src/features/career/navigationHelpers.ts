import { useCallback } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useToast, type ToastOptions } from '@/components/ui';

export interface SafeNavigationHandle {
  navigate: (routeName: string, params?: Record<string, unknown>) => void;
  goBack: () => void;
  canGoBack: () => boolean;
}

interface RawNavLike {
  navigate?: (...args: unknown[]) => void;
  goBack?: () => void;
  canGoBack?: () => boolean;
  getParent?: () => RawNavLike | undefined;
  getState?: () => { routeNames?: string[] } | undefined;
}

const CATALOG_ROUTES = new Set([
  'Specialties',
  'SpecialtyDetail',
  'SpecialtyCompare',
  'AdmissionCalculator',
  'AdmissionAnalytics',
  'EnrollmentFlow',
]);

const MORE_ROUTES = new Set([
  'MoreMenu',
  'CareerAnalytics',
  'Vacancies',
  'VacancyDetail',
  'SavedVacancies',
  'Achievements',
  'Notifications',
  'Profile',
  'Settings',
]);

const TRIALS_ROUTES = new Set(['Trials', 'TrialDetail', 'Courses', 'CourseDetail']);
const ROADMAP_ROUTES = new Set(['Dashboard', 'Roadmap', 'Diagnostics', 'DiagnosticResults']);

export function useSafeNavigation(propNavigation?: unknown): SafeNavigationHandle {
  let contextNav: RawNavLike | null = null;
  try {
    contextNav = useNavigation() as RawNavLike;
  } catch {
    contextNav = null;
  }

  const activeNav = (propNavigation as RawNavLike | undefined) ?? contextNav;

  const navigate = useCallback(
    (routeName: string, params?: Record<string, unknown>) => {
      if (!activeNav?.navigate) {
        return;
      }

      const parentNav = activeNav.getParent?.();
      const currentRouteNames = activeNav.getState?.()?.routeNames;
      const hasRouteLocally =
        Array.isArray(currentRouteNames) && currentRouteNames.includes(routeName);

      if (hasRouteLocally) {
        if (params !== undefined) {
          activeNav.navigate(routeName, params);
        } else {
          activeNav.navigate(routeName);
        }
        return;
      }

      // Cross-tab routing when inside a nested stack navigator
      if (parentNav?.navigate) {
        if (CATALOG_ROUTES.has(routeName)) {
          if (Array.isArray(currentRouteNames)) {
            parentNav.navigate('CatalogTab', { screen: routeName, params });
            return;
          }
          try {
            activeNav.navigate(routeName, params);
            return;
          } catch {
            parentNav.navigate('CatalogTab', { screen: routeName, params });
            return;
          }
        }
        if (MORE_ROUTES.has(routeName)) {
          if (Array.isArray(currentRouteNames)) {
            parentNav.navigate('MoreTab', { screen: routeName, params });
            return;
          }
          try {
            activeNav.navigate(routeName, params);
            return;
          } catch {
            parentNav.navigate('MoreTab', { screen: routeName, params });
            return;
          }
        }
        if (TRIALS_ROUTES.has(routeName)) {
          parentNav.navigate('TrialsTab', { screen: routeName, params });
          return;
        }
        if (ROADMAP_ROUTES.has(routeName)) {
          parentNav.navigate('RoadmapTab', { screen: routeName, params });
          return;
        }
      }

      if (params !== undefined) {
        activeNav.navigate(routeName, params);
      } else {
        activeNav.navigate(routeName);
      }
    },
    [activeNav],
  );

  const goBack = useCallback(() => {
    if (activeNav?.canGoBack?.()) {
      activeNav.goBack?.();
    }
  }, [activeNav]);

  const canGoBack = useCallback((): boolean => {
    return Boolean(activeNav?.canGoBack?.());
  }, [activeNav]);

  return { navigate, goBack, canGoBack };
}

export function useSafeRouteParams<T extends Record<string, unknown>>(
  propRoute?: { params?: T } | null,
): Partial<T> {
  let contextParams: Partial<T> | undefined;
  try {
    const route = useRoute() as { params?: Partial<T> };
    contextParams = route?.params;
  } catch {
    contextParams = undefined;
  }

  return propRoute?.params ?? contextParams ?? {};
}

export function useSafeToast(): { showToast: (options: ToastOptions) => void } {
  let toastCtx: { showToast: (options: ToastOptions) => void } | null = null;
  try {
    toastCtx = useToast();
  } catch {
    toastCtx = null;
  }

  const showToast = useCallback(
    (options: ToastOptions) => {
      toastCtx?.showToast(options);
    },
    [toastCtx],
  );

  return { showToast };
}
