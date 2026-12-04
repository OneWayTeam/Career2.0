import { useContext, useMemo } from 'react';
import { NavigationContext } from '@react-navigation/native';
import type { HubSwitcherItem } from '@/components/ui';

export type DiagnosticsHubKey = 'Trials' | 'Courses' | 'Diagnostics' | 'Skills';

export const DIAGNOSTICS_HUB_ITEMS: readonly HubSwitcherItem<DiagnosticsHubKey>[] = [
  { key: 'Trials', label: 'Профпробы' },
  { key: 'Courses', label: 'Курсы' },
  { key: 'Diagnostics', label: 'Диагностика' },
  { key: 'Skills', label: 'Навыки' },
];

export type DiagnosticsTarget =
  | 'Trials'
  | 'Courses'
  | 'Diagnostics'
  | 'DiagnosticRunner'
  | 'DiagnosticResults'
  | 'Skills'
  | 'SpecialtyDetail'
  | 'TrialDetail'
  | 'CourseDetail';

export interface DiagnosticsNavigationParams {
  diagnosticId?: string;
  attemptId?: string;
  resultId?: string;
  specialtyId?: string;
  trialId?: string;
  courseId?: string;
}

export interface ParentTabNavigatorLike {
  navigate(
    tab: 'RoadmapTab' | 'TrialsTab' | 'CatalogTab',
    params?: { screen: string; params?: DiagnosticsNavigationParams },
  ): void;
}

export interface DiagnosticsNavigation {
  navigate(screen: DiagnosticsTarget, params?: DiagnosticsNavigationParams): void;
  goBack(): void;
  canGoBack?(): boolean;
  getParent?(): ParentTabNavigatorLike | undefined;
  addListener?(event: 'focus', callback: () => void): () => void;
}

export interface DiagnosticsScreenProps {
  navigation?: DiagnosticsNavigation;
}

export interface DiagnosticRunnerScreenProps extends DiagnosticsScreenProps {
  route?: { params?: { diagnosticId?: string; attemptId?: string } };
}

export interface DiagnosticResultsScreenProps extends DiagnosticsScreenProps {
  route?: { params?: { resultId?: string } };
}

const NOOP_NAVIGATION: DiagnosticsNavigation = {
  navigate: () => undefined,
  goBack: () => undefined,
};

export function useResolvedDiagnosticsNav(propNav?: DiagnosticsNavigation): DiagnosticsNavigation {
  const ctxNav = useContext(NavigationContext);
  return useMemo<DiagnosticsNavigation>(() => {
    if (propNav) {
      return propNav;
    }
    if (ctxNav) {
      return {
        navigate: (screen, params) => {
          const routeNames = ctxNav.getState?.()?.routeNames;
          if (Array.isArray(routeNames) && !routeNames.includes(screen)) {
            const parent = ctxNav.getParent?.() as ParentTabNavigatorLike | undefined;
            if (
              parent &&
              (screen === 'Trials' ||
                screen === 'Courses' ||
                screen === 'Diagnostics' ||
                screen === 'Skills')
            ) {
              parent.navigate('TrialsTab', { screen, params });
              return;
            }
          }
          const rawNavigate = ctxNav.navigate as (
            routeName: string,
            routeParams?: DiagnosticsNavigationParams,
          ) => void;
          rawNavigate(screen, params);
        },
        goBack: () => {
          if (ctxNav.canGoBack()) {
            ctxNav.goBack();
          }
        },
        canGoBack: () => ctxNav.canGoBack(),
        getParent: () => ctxNav.getParent() as ParentTabNavigatorLike | undefined,
        addListener: (event, callback) => ctxNav.addListener(event, callback),
      };
    }
    return NOOP_NAVIGATION;
  }, [propNav, ctxNav]);
}

export function openSpecialtyFromDiagnostics(
  navigation: DiagnosticsNavigation,
  specialtyId: string,
): void {
  const parent = navigation.getParent?.();
  if (parent) {
    parent.navigate('CatalogTab', {
      screen: 'SpecialtyDetail',
      params: { specialtyId },
    });
    return;
  }
  navigation.navigate('SpecialtyDetail', { specialtyId });
}

export function openCourseFromDiagnostics(
  navigation: DiagnosticsNavigation,
  courseId: string,
): void {
  const parent = navigation.getParent?.();
  if (parent) {
    parent.navigate('TrialsTab', {
      screen: 'CourseDetail',
      params: { courseId },
    });
    return;
  }
  navigation.navigate('CourseDetail', { courseId });
}
