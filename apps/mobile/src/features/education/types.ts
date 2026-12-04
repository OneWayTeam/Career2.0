import { useContext, useMemo } from 'react';
import { NavigationContext, NavigationRouteContext } from '@react-navigation/native';
import type { AssignmentSubmission } from '@career-nav/shared-types';
import type { HubSwitcherItem } from '@/components/ui';

export type EducationHubKey = 'Trials' | 'Courses' | 'Diagnostics' | 'Skills';

export const EDUCATION_HUB_ITEMS: readonly HubSwitcherItem<EducationHubKey>[] = [
  { key: 'Trials', label: 'Профпробы' },
  { key: 'Courses', label: 'Курсы' },
  { key: 'Diagnostics', label: 'Диагностика' },
  { key: 'Skills', label: 'Навыки' },
];

export type EducationTarget =
  | 'Trials'
  | 'TrialDetail'
  | 'Courses'
  | 'CourseDetail'
  | 'Diagnostics'
  | 'Skills'
  | 'Lesson'
  | 'Assignment'
  | 'AutoTest'
  | 'AiAppeal'
  | 'SubmissionChat'
  | 'Certificate';

export interface EducationNavigationParams {
  skillTag?: string;
  onlyRecommended?: boolean;
  trialId?: string;
  courseId?: string;
  lessonId?: string;
  assignmentId?: string;
  submissionId?: string;
  achievementId?: string;
}

export interface EducationNavigation {
  navigate(screen: EducationTarget, params?: EducationNavigationParams): void;
  goBack(): void;
  canGoBack?(): boolean;
  addListener?(event: 'focus', callback: () => void): () => void;
}

export interface TrialsListScreenProps {
  navigation?: EducationNavigation;
  route?: { params?: { skillTag?: string; onlyRecommended?: boolean } };
}

export interface TrialDetailScreenProps {
  navigation?: EducationNavigation;
  route?: { params?: { trialId?: string } };
}

export interface CoursesCatalogScreenProps {
  navigation?: EducationNavigation;
}

export interface CourseDetailScreenProps {
  navigation?: EducationNavigation;
  route?: { params?: { courseId?: string } };
}

export interface LessonScreenProps {
  navigation?: EducationNavigation;
  route?: { params?: { trialId?: string; lessonId?: string } };
}

export interface AssignmentScreenProps {
  navigation?: EducationNavigation;
  route?: {
    params?: {
      trialId?: string;
      assignmentId?: string;
      submissionId?: string;
    };
  };
  initialSubmission?: AssignmentSubmission;
}

const NOOP_EDUCATION_NAV: EducationNavigation = {
  navigate: () => undefined,
  goBack: () => undefined,
};

export function useResolvedEducationNav(propNav?: EducationNavigation): EducationNavigation {
  const ctxNav = useContext(NavigationContext);
  return useMemo<EducationNavigation>(() => {
    if (propNav) {
      return propNav;
    }
    if (ctxNav) {
      return {
        navigate: (screen, params) => {
          const routeNames = ctxNav.getState?.()?.routeNames;
          if (Array.isArray(routeNames) && !routeNames.includes(screen)) {
            const parent = ctxNav.getParent?.() as
              { navigate?: (tab: string, nested?: unknown) => void } | undefined;
            if (parent?.navigate) {
              parent.navigate('TrialsTab', { screen, params });
              return;
            }
          }
          const rawNavigate = ctxNav.navigate as (
            routeName: string,
            routeParams?: EducationNavigationParams,
          ) => void;
          rawNavigate(screen, params);
        },
        goBack: () => {
          if (ctxNav.canGoBack()) {
            ctxNav.goBack();
          }
        },
        canGoBack: () => ctxNav.canGoBack(),
        addListener: (event, callback) => ctxNav.addListener(event, callback),
      };
    }
    return NOOP_EDUCATION_NAV;
  }, [propNav, ctxNav]);
}

export function useResolvedRouteParams<T extends Record<string, unknown>>(
  propParams?: T,
): Partial<T> {
  const routeCtx = useContext(NavigationRouteContext);
  if (propParams) {
    return propParams;
  }
  if (routeCtx?.params && typeof routeCtx.params === 'object') {
    return routeCtx.params as Partial<T>;
  }
  return {};
}
