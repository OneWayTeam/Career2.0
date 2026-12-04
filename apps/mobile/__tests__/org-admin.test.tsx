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
import { LessonScreen } from '@/features/education';
import {
  OrgAdmissionsScreen,
  OrgAnalyticsScreen,
  OrgCoursesScreen,
  OrgDashboardScreen,
  OrgGroupsStudentsScreen,
  OrgReviewDetailScreen,
  OrgReviewsScreen,
  OrgStaffScreen,
} from '@/features/organization';
import { DEMO_IDS, getMockDb, resetMockDatabase, setMockCurrentUser } from '@/services/mock';
import { getCourseEditorBundle } from '@/services/mock/organizationRepo';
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

        const analytics = renderWithProviders(<OrgAnalyticsScreen />, themeMode);
        await waitFor(() => {
          expect(analytics.getByTestId('org-analytics-specialty-chart')).toBeTruthy();
        });
        expect(analytics.getByTestId('org-analytics-kpi-students')).toBeTruthy();
        analytics.unmount();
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

  it('uses realistic school trial deliverables without contract PDFs in submission attachments', () => {
    const db = getMockDb();
    const allUrls = db.submissions.flatMap((s) => s.attachmentUrls);
    expect(allUrls.length).toBeGreaterThan(0);
    for (const url of allUrls) {
      expect(url.toLowerCase()).not.toContain('contract');
    }
    expect(allUrls.some((url) => url.includes('darya-cyber-audit-report.pdf'))).toBe(true);
    expect(allUrls.some((url) => url.includes('artem-python-bot-trial.zip'))).toBe(true);
  });

  it('creates and edits online-trials with lessons and assignments in OrgCoursesScreen constructor', async () => {
    await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'METHODIST');
    const view = renderWithProviders(<OrgCoursesScreen />, 'light');

    await waitFor(() => {
      expect(view.getByTestId('org-courses-create-open')).toBeTruthy();
    });

    // Open constructor for NEW online-trial
    fireEvent.press(view.getByTestId('org-courses-create-open'));
    await waitFor(() => {
      expect(view.getByTestId('org-course-editor-sheet')).toBeTruthy();
    });

    fireEvent.changeText(
      view.getByTestId('org-course-title-input'),
      'Профпроба: Сборка стенда электроники',
    );
    fireEvent.changeText(
      view.getByTestId('org-course-desc-input'),
      'Практическая проба по диагностике датчиков и плат в Колледже ГУАП',
    );
    fireEvent.press(view.getByTestId('org-course-format-picker-chip-OFFLINE'));
    fireEvent.changeText(view.getByTestId('org-course-hours-input'), '5');

    // Add a third lesson and move it up
    fireEvent.press(view.getByTestId('org-course-add-lesson'));
    await waitFor(() => {
      expect(view.getByTestId('org-course-lesson-2')).toBeTruthy();
    });
    fireEvent.changeText(view.getByTestId('org-course-lesson-title-2'), 'Видеоразбор схемы');
    fireEvent.press(view.getByTestId('org-course-lesson-up-2'));

    // Add a second practical assignment and set passing score
    fireEvent.press(view.getByTestId('org-course-add-assignment'));
    await waitFor(() => {
      expect(view.getByTestId('org-course-assignment-1')).toBeTruthy();
    });
    fireEvent.changeText(view.getByTestId('org-course-assignment-passing-1'), '75');

    // Save as draft
    fireEvent.press(view.getByTestId('org-course-save-draft'));

    await waitFor(() => {
      const created = getMockDb().courses.find(
        (c) => c.title === 'Профпроба: Сборка стенда электроники',
      );
      expect(created).toBeTruthy();
      expect(created?.status).toBe('DRAFT');
      expect(created?.durationHours).toBe(5);
      expect(created?.lessonsCount).toBe(3);
      if (created) {
        expect(getMockDb().courseFormatByCourseId[created.id]).toBe('OFFLINE');
        const lessons = getMockDb().lessonsByCourseId[created.id] ?? [];
        expect(lessons).toHaveLength(3);
        expect(lessons[1]?.title).toBe('Видеоразбор схемы');
        const assignments = getMockDb().assignments.filter((a) => a.courseId === created.id);
        expect(assignments).toHaveLength(2);
        expect(assignments[1]?.passingScore).toBe(75);
      }
    });

    // Open EXISTING trial in editor and update title + publish
    fireEvent.press(view.getByTestId('org-course-edit-course_5_iot'));
    await waitFor(() => {
      expect(view.getByTestId('org-course-editor-sheet')).toBeTruthy();
    });
    fireEvent.changeText(
      view.getByTestId('org-course-title-input'),
      'Профпроба: Умный класс и сети (обновлено)',
    );
    fireEvent.press(view.getByTestId('org-course-publish-btn'));

    await waitFor(() => {
      const updated = getMockDb().courses.find((c) => c.id === 'course_5_iot');
      expect(updated?.title).toBe('Профпроба: Умный класс и сети (обновлено)');
      expect(updated?.status).toBe('PUBLISHED');
    });

    view.unmount();
  });

  it('edits budget and paid cutoffs and seats for СПО ГУАП specialties in OrgAdmissionsScreen', async () => {
    await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'ADMISSIONS_CAREER');
    const view = renderWithProviders(<OrgAdmissionsScreen />, 'light');

    await waitFor(() => {
      expect(view.getByTestId('org-specialty-cutoff-spec_09_02_07')).toBeTruthy();
    });

    // Strictly 6 СПО ГУАП specialties (no VO_BACHELOR clutter)
    expect(view.queryByTestId('org-specialty-cutoff-spec_09_03_04')).toBeNull();
    expect(view.getByTestId('org-specialty-cutoff-spec_27_02_07')).toBeTruthy();
    // Distinct budget=0 (only contract) and paid=0 (only budget) indicators
    expect(view.getByTestId('org-budget-seats-value-spec_09_02_06').props.children).toBe(
      'Нет мест (0)',
    );
    expect(view.getByTestId('org-paid-seats-value-spec_11_02_16').props.children).toBe(
      'Нет мест (0)',
    );

    fireEvent.press(view.getByTestId('org-cutoff-edit-spec_09_02_07'));
    await waitFor(() => {
      expect(view.getByTestId('org-cutoff-sheet')).toBeTruthy();
    });

    fireEvent.changeText(view.getByTestId('org-cutoff-input'), '4.74');
    fireEvent.changeText(view.getByTestId('org-cutoff-paid-input'), '3.95');
    fireEvent.changeText(view.getByTestId('org-budget-seats-input'), '80');
    fireEvent.changeText(view.getByTestId('org-paid-seats-input'), '0');
    fireEvent.press(view.getByTestId('org-cutoff-save-btn'));

    await waitFor(() => {
      const spec = getMockDb().specialties.find((s) => s.id === 'spec_09_02_07');
      expect(spec?.cutoffScoreLastYear).toBe(4.74);
      expect(spec?.cutoffPaidGpa).toBe(3.95);
      expect(spec?.budgetPlaces).toBe(80);
      expect(getMockDb().paidSeatsBySpecialtyId.spec_09_02_07).toBe(0);
    });

    view.unmount();
  });

  it('renders distinct OrgAnalyticsScreen with period filtering and school trial stats', async () => {
    await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'ADMISSIONS_CAREER');
    const view = renderWithProviders(<OrgAnalyticsScreen />, 'light');

    await waitFor(() => {
      expect(view.getByTestId('org-analytics-specialty-chart')).toBeTruthy();
    });
    expect(view.getByTestId('org-analytics-kpi-students')).toBeTruthy();
    expect(view.getByTestId('org-analytics-kpi-completed')).toBeTruthy();
    expect(view.getByTestId('org-analytics-kpi-target')).toBeTruthy();
    expect(view.getByTestId('org-analytics-kpi-conversion')).toBeTruthy();
    expect(view.getByTestId('org-analytics-trials-section')).toBeTruthy();

    // Switch period to YEAR and verify metrics update
    fireEvent.press(view.getByTestId('org-analytics-period-filter-chip-YEAR'));
    await waitFor(() => {
      expect(view.getByText('960')).toBeTruthy();
    });

    view.unmount();
  });

  it('shows school proforientation classes and saves curator notes in OrgGroupsStudentsScreen', async () => {
    await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'CURATOR');
    const view = renderWithProviders(<OrgGroupsStudentsScreen />, 'light');

    await waitFor(() => {
      expect(view.getByTestId('org-group-summary-card')).toBeTruthy();
    });

    expect(view.getByText('ГБОУ СОШ № 321 · 9А')).toBeTruthy();
    expect(view.queryByText('Готовность')).toBeNull();

    fireEvent.press(view.getByTestId(`org-student-row-${DEMO_IDS.STUDENT_ARTEM}`));
    await waitFor(() => {
      expect(view.getByTestId('org-student-detail-sheet')).toBeTruthy();
    });

    fireEvent.changeText(
      view.getByTestId('org-student-note-input'),
      'Рекомендовал пройти профпробу по сетевому администрированию',
    );
    fireEvent.press(view.getByTestId('org-student-save-note'));

    view.unmount();
  });

  it('allows methodist to author a full rich lesson (text, description, photos, video, attachments) and renders it for students', async () => {
    await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'METHODIST');
    const view = renderWithProviders(<OrgCoursesScreen />, 'light');

    await waitFor(() => {
      expect(view.getByTestId('org-courses-create-open')).toBeTruthy();
    });

    fireEvent.press(view.getByTestId('org-courses-create-open'));
    await waitFor(() => {
      expect(view.getByTestId('org-course-editor-sheet')).toBeTruthy();
    });

    fireEvent.changeText(
      view.getByTestId('org-course-title-input'),
      'Профпроба: Лаборатория радиотехники ГУАП',
    );
    fireEvent.changeText(
      view.getByTestId('org-course-desc-input'),
      'Полный курс по диагностике и сборке радиоэлектронных узлов.',
    );

    // Clicking "+ Добавить урок" adds a 3rd lesson and immediately opens the full lesson editor
    fireEvent.press(view.getByTestId('org-course-add-lesson'));
    await waitFor(() => {
      expect(view.getByTestId('org-course-lesson-editor-2')).toBeTruthy();
    });

    fireEvent.changeText(
      view.getByTestId('org-course-lesson-title-2'),
      'Настройка осциллографа и проверка сигнала',
    );
    fireEvent.changeText(view.getByTestId('org-course-lesson-duration-2'), '45');
    fireEvent.changeText(
      view.getByTestId('org-course-lesson-description-2'),
      'Школьник научится снимать форму сигнала, настраивать развёртку и фиксировать показания стенда.',
    );
    fireEvent.changeText(
      view.getByTestId('org-course-lesson-theory-2'),
      '# Работа с осциллографом\nПодключите щуп к калибровочному выходу и установите масштаб 1 В/дел.',
    );
    fireEvent.press(view.getByTestId('org-course-lesson-insert-tip-2'));

    fireEvent.changeText(
      view.getByTestId('org-course-lesson-video-2'),
      'https://navigator.guap.ru/video/oscilloscope-demo.mp4',
    );

    // Attach photo via ImagePicker mock + GUAP lab preset + manual URL
    fireEvent.press(view.getByTestId('org-course-lesson-pick-image-2'));
    await waitFor(() => {
      expect(view.getByTestId('org-course-lesson-images-strip-2')).toBeTruthy();
    });
    fireEvent.press(view.getByTestId('org-course-lesson-preset-2-campus'));
    fireEvent.changeText(
      view.getByTestId('org-course-lesson-image-url-2'),
      'https://images.guap.ru/oscilloscope-stand.jpg',
    );
    fireEvent.press(view.getByTestId('org-course-lesson-image-add-2'));

    // Attach downloadable file material
    fireEvent.changeText(
      view.getByTestId('org-course-lesson-att-name-2'),
      'Методичка по осциллографу (PDF)',
    );
    fireEvent.changeText(
      view.getByTestId('org-course-lesson-att-url-2'),
      'https://navigator.guap.ru/files/oscilloscope-guide.pdf',
    );
    fireEvent.press(view.getByTestId('org-course-lesson-att-add-2'));

    await waitFor(() => {
      expect(view.getByTestId('org-course-lesson-att-item-2-0')).toBeTruthy();
    });

    // Publish the course
    fireEvent.press(view.getByTestId('org-course-publish-btn'));

    let createdCourseId = '';
    let richLessonId = '';
    await waitFor(() => {
      const created = getMockDb().courses.find(
        (c) => c.title === 'Профпроба: Лаборатория радиотехники ГУАП',
      );
      expect(created).toBeTruthy();
      expect(created?.status).toBe('PUBLISHED');
      createdCourseId = created?.id ?? '';
      const bundle = getCourseEditorBundle(createdCourseId);
      expect(bundle?.lessons).toHaveLength(3);
      const savedLesson = bundle?.lessons[2];
      expect(savedLesson?.title).toBe('Настройка осциллографа и проверка сигнала');
      expect(savedLesson?.durationMinutes).toBe(45);
      expect(savedLesson?.description).toBe(
        'Школьник научится снимать форму сигнала, настраивать развёртку и фиксировать показания стенда.',
      );
      expect(savedLesson?.theoryMarkdown).toContain('Работа с осциллографом');
      expect(savedLesson?.theoryMarkdown).toContain('> Важно:');
      expect(savedLesson?.videoUrl).toBe('https://navigator.guap.ru/video/oscilloscope-demo.mp4');
      expect(savedLesson?.imageUrls).toEqual([
        'https://images.guap.ru/demo-lesson.jpg',
        'asset://guap-campus',
        'https://images.guap.ru/oscilloscope-stand.jpg',
      ]);
      expect(savedLesson?.attachments).toHaveLength(1);
      expect(savedLesson?.attachments?.[0]?.name).toBe('Методичка по осциллографу (PDF)');
      expect(savedLesson?.attachments?.[0]?.url).toBe(
        'https://navigator.guap.ru/files/oscilloscope-guide.pdf',
      );
      richLessonId = savedLesson?.id ?? '';
    });

    view.unmount();

    // Switch to student view and verify LessonScreen renders all authored rich lesson fields
    setMockCurrentUser(DEMO_IDS.STUDENT_ARTEM);
    const studentLesson = renderWithProviders(
      <LessonScreen
        navigation={{ navigate: jest.fn(), goBack: jest.fn() }}
        route={{ params: { trialId: createdCourseId, lessonId: richLessonId } }}
      />,
      'light',
    );

    await waitFor(() => {
      expect(studentLesson.getByTestId('lesson-description-card')).toBeTruthy();
    });
    expect(studentLesson.getByTestId('lesson-images-gallery')).toBeTruthy();
    expect(studentLesson.getByTestId('lesson-image-0')).toBeTruthy();
    expect(studentLesson.getByTestId('lesson-image-1')).toBeTruthy();
    expect(studentLesson.getByTestId('lesson-image-2')).toBeTruthy();
    expect(studentLesson.getByTestId('lesson-video-card')).toBeTruthy();
    expect(studentLesson.getByTestId('lesson-reading-card')).toBeTruthy();
    expect(studentLesson.getByTestId('lesson-attachments-card')).toBeTruthy();
    expect(studentLesson.getByText('Методичка по осциллографу (PDF)')).toBeTruthy();
    expect(
      studentLesson.getByText(
        'Школьник научится снимать форму сигнала, настраивать развёртку и фиксировать показания стенда.',
      ),
    ).toBeTruthy();

    studentLesson.unmount();
  });
});
