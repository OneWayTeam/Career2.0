import type { LinkingOptions } from '@react-navigation/native';
import { z } from 'zod';
import type { RootStackParamList } from './types';

const safeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);

export function sanitizeDeepLinkParam(raw: string): string {
  const parsed = safeIdSchema.safeParse(raw);
  return parsed.success ? parsed.data : '';
}

export const APP_LINK_PREFIXES: string[] = ['careernav://', 'https://navigator.guap.ru'];

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: APP_LINK_PREFIXES,
  config: {
    screens: {
      Auth: {
        screens: {
          Welcome: 'welcome',
          Login: 'auth/login',
          OperatorLogin: 'operator/login',
          RegisterRole: 'auth/invite',
          VerifyEmail: 'auth/verify',
          ForgotPassword: 'auth/forgot-password',
          LinkError: 'auth/link-error',
          HelpAndDocs: 'help',
        },
      },
      Student: {
        screens: {
          RoadmapTab: {
            screens: {
              Dashboard: 'student/home',
              Roadmap: 'student/roadmap',
              RoadmapNodeDetail: {
                path: 'student/roadmap/:stepId',
                parse: { stepId: sanitizeDeepLinkParam },
              },
              Diagnostics: 'student/diagnostics',
              DiagnosticResults: 'student/diagnostics/results',
              Skills: 'student/skills',
              SoftSkills: 'student/soft-skills',
            },
          },
          TrialsTab: {
            screens: {
              Trials: 'student/trials',
              TrialDetail: {
                path: 'student/trials/:trialId',
                parse: { trialId: sanitizeDeepLinkParam },
              },
              Courses: 'student/courses',
              CourseDetail: {
                path: 'student/courses/:courseId',
                parse: { courseId: sanitizeDeepLinkParam },
              },
              Lesson: {
                path: 'student/trials/:trialId/lessons/:lessonId',
                parse: {
                  trialId: sanitizeDeepLinkParam,
                  lessonId: sanitizeDeepLinkParam,
                },
              },
              Assignment: {
                path: 'student/submissions/:submissionId',
                parse: { submissionId: sanitizeDeepLinkParam },
              },
            },
          },
          CatalogTab: {
            screens: {
              Specialties: 'student/specialties',
              SpecialtyDetail: {
                path: 'student/specialties/:specialtyId',
                parse: { specialtyId: sanitizeDeepLinkParam },
              },
              AdmissionCalculator: 'student/calculator',
              AdmissionAnalytics: 'student/admission',
            },
          },
          AssistantTab: {
            screens: {
              AiAssistant: {
                path: 'student/navi/:threadId?',
                parse: { threadId: sanitizeDeepLinkParam },
              },
              AiHistory: 'student/navi-history',
            },
          },
          MoreTab: {
            screens: {
              CareerAnalytics: 'student/career',
              Vacancies: 'student/vacancies',
              VacancyDetail: {
                path: 'student/vacancies/:vacancyId',
                parse: { vacancyId: sanitizeDeepLinkParam },
              },
              Achievements: 'student/achievements',
              Notifications: 'student/notifications',
              Profile: 'student/profile',
              Settings: 'student/settings',
              AccessCode: 'student/access-code',
            },
          },
        },
      },
      Parent: {
        screens: {
          ParentHomeTab: {
            screens: {
              Dashboard: 'parent/home',
              ChildDetail: {
                path: 'parent/children/:childId',
                parse: { childId: sanitizeDeepLinkParam },
              },
              AddChild: 'parent/add-child',
              Recommendations: 'parent/recommendations',
            },
          },
          ParentProgressTab: {
            screens: {
              Progress: 'parent/progress',
              Reports: 'parent/reports',
              Diagnostics: 'parent/diagnostics',
              Trials: 'parent/trials',
            },
          },
          ParentConsentsTab: {
            screens: {
              Consents: 'parent/consents',
              SignConsent: {
                path: 'parent/consents/:consentId',
                parse: { consentId: sanitizeDeepLinkParam },
              },
              WithdrawConsent: {
                path: 'parent/consents/:consentId/withdraw',
                parse: { consentId: sanitizeDeepLinkParam },
              },
            },
          },
          ParentMoreTab: {
            screens: {
              MoreMenu: 'parent/more',
              Notifications: 'parent/notifications',
              Settings: 'parent/settings',
              Profile: 'parent/profile',
            },
          },
        },
      },
      Organization: {
        screens: {
          OrgDashboardTab: {
            screens: {
              Dashboard: 'org/dashboard',
            },
          },
          OrgWorkspaceTab: {
            screens: {
              Groups: 'org/groups',
              Students: 'org/students',
              Courses: 'org/courses',
              CourseEditor: {
                path: 'org/courses/:courseId?',
                parse: { courseId: sanitizeDeepLinkParam },
              },
              Reviews: 'org/reviews',
              ReviewDetail: {
                path: 'org/reviews/:submissionId',
                parse: { submissionId: sanitizeDeepLinkParam },
              },
              Admissions: 'org/admissions',
              EnrollmentReview: {
                path: 'org/enrollments/:requestId',
                parse: { requestId: sanitizeDeepLinkParam },
              },
              PassingScores: 'org/passing-scores',
              Staff: 'org/staff',
            },
          },
          OrgAnalyticsTab: {
            screens: {
              Reports: 'org/reports',
            },
          },
          OrgMoreTab: {
            screens: {
              Settings: 'org/settings',
              Profile: 'org/profile',
              Notifications: 'org/notifications',
            },
          },
        },
      },
      Admin: {
        screens: {
          AdminOverviewTab: {
            screens: {
              Overview: 'admin/overview',
              Users: 'admin/users',
              Settings: 'admin/settings',
              Profile: 'admin/profile',
              Notifications: 'admin/notifications',
            },
          },
          AdminOrgsTab: {
            screens: {
              Organizations: 'admin/organizations',
              OrganizationDetail: {
                path: 'admin/organizations/:organizationId',
                parse: { organizationId: sanitizeDeepLinkParam },
              },
            },
          },
          AdminContentTab: {
            screens: {
              DiagnosticsConfig: 'admin/diagnostics',
              LegalDocs: 'admin/legal-docs',
            },
          },
          AdminAiTab: {
            screens: {
              AiMonitor: 'admin/ai',
            },
          },
          AdminAuditTab: {
            screens: {
              AuditLogs: 'admin/audit',
            },
          },
        },
      },
    },
  },
};
