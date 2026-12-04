import { useContext, useMemo } from 'react';
import { NavigationContext } from '@react-navigation/native';

export type DiagnosticsTarget =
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
