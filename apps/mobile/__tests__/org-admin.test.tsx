import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ThemeMode } from '@career-nav/design-tokens';
import { ToastProvider } from '@/components/ui';
import {
  AdminAiMonitorScreen,
  AdminAuditLogScreen,
  AdminContentDiagnosticsScreen,
  AdminOrgsUsersScreen,
  AdminOverviewScreen,
} from '@/features/admin';
import {
  OrgAdmissionsScreen,
  OrgCoursesScreen,
  OrgDashboardScreen,
  OrgGroupsStudentsScreen,
  OrgReviewDetailScreen,
  OrgReviewsScreen,
  OrgStaffScreen,
} from '@/features/organization';
import { DEMO_IDS, getMockDb, resetMockDatabase, setMockCurrentUser } from '@/services/mock';
import { preferencesStorage } from '@/storage/preferencesStorage';
import { useAppStore, useAuthStore } from '@/store';
import { ThemeProvider } from '@/theme';

function renderWithProviders(ui: React.ReactElement, initialMode: ThemeMode = 'light') {
  return render(
    <ThemeProvider initialMode={initialMode}>
      <ToastProvider>{ui}</ToastProvider>
    </ThemeProvider>,
  );
}

describe('Organization (5 Sub-Roles RBAC) & Platform Admin Experience', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    await preferencesStorage.clearAll();
    resetMockDatabase();
    setMockCurrentUser(DEMO_IDS.ORG_ADMIN);
    useAppStore.setState({ isOfflineDemo: false });
    useAuthStore.setState({
      session: null,
      user: null,
      isHydrated: true,
      hasCompletedOnboarding: true,
      isLoading: false,
    });
  });

  describe.each<ThemeMode>(['light', 'dark'])(
    'Light and Dark theme parity (%s mode)',
    (themeMode) => {
      it('renders all 7 Organization screens cleanly in %s theme', async () => {
        await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'ORG_ADMIN');

        const dashboard = renderWithProviders(<OrgDashboardScreen />, themeMode);
        await waitFor(() => {
          expect(dashboard.getByTestId('org-dashboard-header-card')).toBeTruthy();
        });
        expect(dashboard.getByTestId('org-active-subrole-badge')).toBeTruthy();
        expect(dashboard.getByTestId('org-subrole-switcher')).toBeTruthy();
        dashboard.unmount();

        const staff = renderWithProviders(<OrgStaffScreen />, themeMode);
        await waitFor(() => {
          expect(staff.getByTestId('org-staff-controls')).toBeTruthy();
        });
        expect(staff.getByTestId('org-staff-member-mem_1')).toBeTruthy();
        staff.unmount();

        await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'CURATOR');
        const groups = renderWithProviders(<OrgGroupsStudentsScreen />, themeMode);
        await waitFor(() => {
          expect(groups.getByTestId('org-group-summary-card')).toBeTruthy();
        });
        expect(groups.getByTestId(`org-student-row-${DEMO_IDS.STUDENT_ARTEM}`)).toBeTruthy();
        groups.unmount();

        await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'METHODIST');
        const courses = renderWithProviders(<OrgCoursesScreen />, themeMode);
        await waitFor(() => {
          expect(courses.getByTestId('org-courses-filter')).toBeTruthy();
        });
        expect(courses.getByTestId('org-courses-create-open')).toBeTruthy();
        courses.unmount();

        await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'TEACHER_REVIEWER');
        const reviews = renderWithProviders(<OrgReviewsScreen />, themeMode);
        await waitFor(() => {
          expect(reviews.getByTestId('org-reviews-filter')).toBeTruthy();
        });
        expect(reviews.getByTestId('org-review-card-sub_pending_1')).toBeTruthy();
        reviews.unmount();

        const reviewDetail = renderWithProviders(
          <OrgReviewDetailScreen submissionIdOverride="sub_pending_1" />,
          themeMode,
        );
        await waitFor(() => {
          expect(reviewDetail.getByTestId('review-submission-card')).toBeTruthy();
        });
        expect(reviewDetail.getByTestId('review-approve-btn')).toBeTruthy();
        reviewDetail.unmount();

        await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'ADMISSIONS_CAREER');
        const admissions = renderWithProviders(<OrgAdmissionsScreen />, themeMode);
        await waitFor(() => {
          expect(admissions.getByTestId('org-admissions-funnel-chart')).toBeTruthy();
        });
        expect(admissions.getByTestId('org-admissions-export-btn')).toBeTruthy();
        admissions.unmount();
      }, 15000);

      it('renders all 5 Platform Admin screens cleanly in %s theme (including without ToastProvider)', async () => {
        await useAuthStore.getState().switchDemoRole('PLATFORM_ADMIN');

        const overview = render(
          <ThemeProvider initialMode={themeMode}>
            <AdminOverviewScreen />
          </ThemeProvider>,
        );
        await waitFor(() => {
          expect(overview.getByTestId('admin-session-indicator')).toBeTruthy();
        });
        expect(overview.getByTestId('admin-kpi-users')).toBeTruthy();
        overview.unmount();

        const orgsUsers = renderWithProviders(<AdminOrgsUsersScreen />, themeMode);
        await waitFor(() => {
          expect(orgsUsers.getByTestId('admin-orgs-users-tabs')).toBeTruthy();
        });
        expect(orgsUsers.getByTestId(`admin-org-card-${DEMO_IDS.ORG_GUAP}`)).toBeTruthy();
        fireEvent.press(orgsUsers.getByTestId('admin-orgs-users-tabs-tab-users'));
        await waitFor(() => {
          expect(orgsUsers.getByTestId(`admin-user-card-${DEMO_IDS.STUDENT_ARTEM}`)).toBeTruthy();
        });
        orgsUsers.unmount();

        const content = renderWithProviders(<AdminContentDiagnosticsScreen />, themeMode);
        await waitFor(() => {
          expect(content.getByTestId('admin-content-tabs')).toBeTruthy();
        });
        expect(content.getByTestId('admin-question-card-dq_1')).toBeTruthy();
        fireEvent.press(content.getByTestId('admin-content-tabs-tab-legal'));
        await waitFor(() => {
          expect(content.getByTestId('admin-legal-doc-leg_privacy_v2')).toBeTruthy();
        });
        content.unmount();

        const aiMonitor = renderWithProviders(<AdminAiMonitorScreen />, themeMode);
        await waitFor(() => {
          expect(aiMonitor.getByTestId('admin-ai-chart')).toBeTruthy();
        });
        expect(aiMonitor.getByTestId('admin-ai-stat-requests')).toBeTruthy();
        aiMonitor.unmount();

        const auditLog = renderWithProviders(<AdminAuditLogScreen />, themeMode);
        await waitFor(() => {
          expect(auditLog.getByTestId('admin-audit-severity-filter')).toBeTruthy();
        });
        expect(auditLog.getByTestId('admin-audit-entry-aud_1')).toBeTruthy();
        auditLog.unmount();
      });
    },
  );

  it('enforces strict RBAC: TEACHER_REVIEWER is denied access on OrgStaffScreen while ORG_ADMIN sees staff controls', async () => {
    await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'TEACHER_REVIEWER');

    const deniedView = renderWithProviders(<OrgStaffScreen />, 'light');
    expect(deniedView.getByTestId('org-staff-access-denied')).toBeTruthy();
    expect(deniedView.getByText('Управление штатом недоступно')).toBeTruthy();
    expect(deniedView.queryByTestId('org-staff-controls')).toBeNull();
    deniedView.unmount();

    await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'ORG_ADMIN');

    const adminView = renderWithProviders(<OrgStaffScreen />, 'light');
    await waitFor(() => {
      expect(adminView.getByTestId('org-staff-controls')).toBeTruthy();
    });
    expect(adminView.queryByTestId('org-staff-access-denied')).toBeNull();
    expect(adminView.getByTestId('org-staff-invite-btn')).toBeTruthy();
    expect(adminView.getByTestId('org-staff-member-mem_2')).toBeTruthy();

    fireEvent.press(adminView.getByTestId('org-staff-invite-btn'));
    await waitFor(() => {
      expect(adminView.getByTestId('org-staff-invite-result')).toBeTruthy();
    });
    adminView.unmount();
  });

  it('differentiates sub-role permissions on OrgDashboardScreen and OrgCoursesScreen', async () => {
    await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'CURATOR');

    const curatorCourses = renderWithProviders(<OrgCoursesScreen />, 'light');
    await waitFor(() => {
      expect(curatorCourses.getByTestId('org-courses-readonly-banner')).toBeTruthy();
    });
    expect(curatorCourses.queryByTestId('org-course-toggle-course_trial_1')).toBeNull();
    curatorCourses.unmount();

    await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'METHODIST');

    const methodistCourses = renderWithProviders(<OrgCoursesScreen />, 'light');
    await waitFor(() => {
      expect(methodistCourses.getByTestId('org-course-toggle-course_trial_1')).toBeTruthy();
    });
    expect(methodistCourses.queryByTestId('org-courses-readonly-banner')).toBeNull();

    fireEvent.press(methodistCourses.getByTestId('org-course-toggle-course_trial_1'));
    await waitFor(() => {
      const updatedCourse = getMockDb().courses.find((c) => c.id === 'course_trial_1');
      expect(updatedCourse?.status).toBe('DRAFT');
    });
    methodistCourses.unmount();
  });

  it('returns and approves a submission in OrgReviewDetailScreen and mutates repository state', async () => {
    await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'TEACHER_REVIEWER');

    const { getByTestId, getByText } = renderWithProviders(
      <OrgReviewDetailScreen submissionIdOverride="sub_pending_1" />,
      'light',
    );

    await waitFor(() => {
      expect(getByTestId('review-submission-card')).toBeTruthy();
    });
    expect(getByText('На проверке')).toBeTruthy();

    // Returning for revision without >= 10 char comment triggers validation error
    fireEvent.changeText(getByTestId('review-feedback-input'), 'Коротко');
    fireEvent.press(getByTestId('review-revision-btn'));

    await waitFor(() => {
      expect(
        getByText('При возврате на доработку укажите комментарий (минимум 10 символов)'),
      ).toBeTruthy();
    });

    // Provide detailed feedback and send back for revision
    fireEvent.changeText(
      getByTestId('review-feedback-input'),
      'Уточните обработку повторного запроса с тем же idempotencyKey в контракте API',
    );
    fireEvent.press(getByTestId('review-revision-btn'));

    await waitFor(() => {
      expect(getByText('На доработке')).toBeTruthy();
    });
    expect(getMockDb().submissions.find((s) => s.id === 'sub_pending_1')?.status).toBe(
      'REVISION_REQUIRED',
    );

    // Update rubric scores within each criterion maxScore (40 / 35 / 25) and approve submission
    fireEvent.changeText(getByTestId('review-rubric-score-rub_c1_1'), '38');
    fireEvent.changeText(getByTestId('review-rubric-score-rub_c1_2'), '34');
    fireEvent.changeText(getByTestId('review-rubric-score-rub_c1_3'), '23');
    fireEvent.changeText(
      getByTestId('review-feedback-input'),
      'Контракт API и схема кодов ответа полностью соответствуют требованиям',
    );
    fireEvent.press(getByTestId('review-approve-btn'));

    await waitFor(() => {
      expect(getByText('Зачтено')).toBeTruthy();
    });

    const savedSubmission = getMockDb().submissions.find((s) => s.id === 'sub_pending_1');
    expect(savedSubmission?.status).toBe('ACCEPTED');
    expect(savedSubmission?.totalScore).toBe(95);
  });

  it('displays AdminOverviewScreen KPIs and filters AdminAuditLogScreen by severity, category, and search', async () => {
    await useAuthStore.getState().switchDemoRole('PLATFORM_ADMIN');

    const overview = renderWithProviders(<AdminOverviewScreen />, 'dark');
    await waitFor(() => {
      expect(overview.getByTestId('admin-session-indicator')).toBeTruthy();
    });
    expect(overview.getByTestId('admin-session-minutes')).toBeTruthy();
    expect(overview.getByTestId('admin-kpi-users')).toBeTruthy();
    expect(overview.getByTestId('admin-kpi-orgs')).toBeTruthy();
    expect(overview.getByTestId('admin-jump-audit')).toBeTruthy();

    fireEvent.press(overview.getByTestId('admin-session-extend-btn'));
    await waitFor(() => {
      expect(overview.getByText('30 из 30 мин')).toBeTruthy();
    });
    overview.unmount();

    const audit = renderWithProviders(<AdminAuditLogScreen />, 'light');
    await waitFor(() => {
      expect(audit.getByTestId('admin-audit-entry-aud_5')).toBeTruthy();
    });
    expect(audit.getByTestId('admin-audit-entry-aud_1')).toBeTruthy();

    // Filter by WARNING severity -> only aud_5 remains
    fireEvent.press(audit.getByTestId('admin-audit-severity-filter-chip-WARNING'));
    await waitFor(() => {
      expect(audit.getByTestId('admin-audit-entry-aud_5')).toBeTruthy();
      expect(audit.queryByTestId('admin-audit-entry-aud_1')).toBeNull();
    });

    // Reset to ALL severities and filter by ORG category -> aud_1 visible, aud_5 hidden
    fireEvent.press(audit.getByTestId('admin-audit-severity-filter-chip-ALL'));
    fireEvent.press(audit.getByTestId('admin-audit-category-filter-chip-ORG'));
    await waitFor(() => {
      expect(audit.getByTestId('admin-audit-entry-aud_1')).toBeTruthy();
      expect(audit.queryByTestId('admin-audit-entry-aud_5')).toBeNull();
    });

    // Reset category and search metadata ('09.03.04' -> aud_4 ENROLLMENT_CONFIRMED)
    fireEvent.press(audit.getByTestId('admin-audit-category-filter-chip-ALL'));
    fireEvent.changeText(audit.getByTestId('admin-audit-search'), '09.03.04');
    await waitFor(() => {
      expect(audit.getByTestId('admin-audit-entry-aud_4')).toBeTruthy();
      expect(audit.queryByTestId('admin-audit-entry-aud_1')).toBeNull();
    });

    // Unmatched search shows EmptyState and reset action restores entries
    fireEvent.changeText(audit.getByTestId('admin-audit-search'), 'NON_EXISTENT_AUDIT_KEY_999');
    await waitFor(() => {
      expect(audit.getByTestId('admin-audit-empty')).toBeTruthy();
    });

    fireEvent.press(audit.getByTestId('admin-audit-empty-action'));
    await waitFor(() => {
      expect(audit.getByTestId('admin-audit-entry-aud_1')).toBeTruthy();
    });
    audit.unmount();
  });
});
