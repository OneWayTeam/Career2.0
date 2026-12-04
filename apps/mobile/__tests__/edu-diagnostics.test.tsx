import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ThemeMode } from '@career-nav/design-tokens';
import { ToastProvider } from '@/components/ui';
import {
  DiagnosticResultsScreen,
  DiagnosticRunnerScreen,
  DiagnosticsHubScreen,
  SkillsProfileScreen,
  type DiagnosticsNavigation,
} from '@/features/diagnostics';
import {
  AssignmentScreen,
  CourseDetailScreen,
  CoursesCatalogScreen,
  LessonScreen,
  TrialDetailScreen,
  TrialsListScreen,
  type EducationNavigation,
} from '@/features/education';
import { resetRepositoriesToMock } from '@/services/api';
import { resetMockDatabase } from '@/services/mock';
import { ThemeProvider } from '@/theme';

function renderWithProviders(ui: React.ReactElement, mode: ThemeMode = 'light') {
  return render(
    <ThemeProvider initialMode={mode}>
      <ToastProvider>{ui}</ToastProvider>
    </ThemeProvider>,
  );
}

function createDiagnosticsNav(): DiagnosticsNavigation & {
  navigate: jest.Mock;
  goBack: jest.Mock;
} {
  return {
    navigate: jest.fn(),
    goBack: jest.fn(),
  };
}

function createEducationNav(): EducationNavigation & {
  navigate: jest.Mock;
  goBack: jest.Mock;
} {
  return {
    navigate: jest.fn(),
    goBack: jest.fn(),
  };
}

describe('Diagnostics & Education Screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetMockDatabase();
    resetRepositoriesToMock();
  });

  describe.each<ThemeMode>(['light', 'dark'])('Light & Dark theme parity (%s)', (themeMode) => {
    it('renders DiagnosticsHubScreen, DiagnosticResultsScreen, and SkillsProfileScreen', async () => {
      const nav = createDiagnosticsNav();

      const hub = renderWithProviders(<DiagnosticsHubScreen navigation={nav} />, themeMode);
      await waitFor(() => {
        expect(hub.getByTestId('diagnostic-card')).toBeTruthy();
      });
      expect(hub.getByText('Комплексная инженерно-цифровая диагностика ГУАП')).toBeTruthy();
      expect(hub.getByTestId('diagnostic-view-results')).toBeTruthy();
      hub.unmount();

      const results = renderWithProviders(<DiagnosticResultsScreen navigation={nav} />, themeMode);
      await waitFor(() => {
        expect(results.getByTestId('results-radar-chart')).toBeTruthy();
      });
      expect(results.getByTestId('results-bar-chart')).toBeTruthy();
      fireEvent.press(results.getByTestId('open-specialty-spec_09_03_04'));
      expect(nav.navigate).toHaveBeenCalledWith('SpecialtyDetail', {
        specialtyId: 'spec_09_03_04',
      });
      results.unmount();

      const skills = renderWithProviders(<SkillsProfileScreen navigation={nav} />, themeMode);
      await waitFor(() => {
        expect(skills.getByTestId('hard-skills-list')).toBeTruthy();
      });
      fireEvent.press(skills.getByTestId('skills-tabs-tab-soft'));
      await waitFor(() => {
        expect(skills.getByTestId('soft-skills-list')).toBeTruthy();
      });
      skills.unmount();

      const runner = renderWithProviders(<DiagnosticRunnerScreen navigation={nav} />, themeMode);
      await waitFor(() => {
        expect(runner.getByTestId('question-counter')).toBeTruthy();
      });
      runner.unmount();
    });

    it('renders TrialsListScreen, TrialDetailScreen, CoursesCatalogScreen, and CourseDetailScreen', async () => {
      const nav = createEducationNav();

      const trials = renderWithProviders(<TrialsListScreen navigation={nav} />, themeMode);
      await waitFor(() => {
        expect(trials.getByTestId('trial-card-course_trial_1')).toBeTruthy();
      });
      expect(trials.getByTestId('trial-enrolled-course_trial_1')).toBeTruthy();
      trials.unmount();

      const trialDetail = renderWithProviders(
        <TrialDetailScreen navigation={nav} route={{ params: { trialId: 'course_trial_3' } }} />,
        themeMode,
      );
      await waitFor(() => {
        expect(trialDetail.getByTestId('trial-overview-card')).toBeTruthy();
      });
      expect(trialDetail.getByTestId('trial-mentor-card')).toBeTruthy();
      expect(trialDetail.getByTestId('trial-enroll-button')).toBeTruthy();
      fireEvent.press(trialDetail.getByTestId('trial-enroll-button'));
      await waitFor(() => {
        expect(trialDetail.getByTestId('trial-complete-button')).toBeTruthy();
      });
      trialDetail.unmount();

      const courses = renderWithProviders(<CoursesCatalogScreen navigation={nav} />, themeMode);
      await waitFor(() => {
        expect(courses.getByTestId('course-card-course_trial_1')).toBeTruthy();
      });
      fireEvent.changeText(
        courses.getByTestId('courses-search-input'),
        'несуществующий-запрос-999',
      );
      await waitFor(() => {
        expect(courses.getByTestId('courses-empty-state')).toBeTruthy();
      });
      courses.unmount();

      const courseDetail = renderWithProviders(
        <CourseDetailScreen navigation={nav} route={{ params: { courseId: 'course_trial_1' } }} />,
        themeMode,
      );
      await waitFor(() => {
        expect(courseDetail.getByTestId('course-syllabus-list')).toBeTruthy();
      });
      expect(courseDetail.getByTestId('course-assignments-list')).toBeTruthy();
      courseDetail.unmount();

      const lessonView = renderWithProviders(
        <LessonScreen
          navigation={nav}
          route={{ params: { trialId: 'course_trial_1', lessonId: 'les_c1_1' } }}
        />,
        themeMode,
      );
      await waitFor(() => {
        expect(lessonView.getByTestId('lesson-reading-card')).toBeTruthy();
      });
      lessonView.unmount();

      const assignmentView = renderWithProviders(
        <AssignmentScreen
          navigation={nav}
          route={{ params: { trialId: 'course_trial_1', assignmentId: 'asgn_c1_manual' } }}
        />,
        themeMode,
      );
      await waitFor(() => {
        expect(assignmentView.getByTestId('assignment-brief-card')).toBeTruthy();
      });
      assignmentView.unmount();
    });
  });

  it('completes diagnostic questions in DiagnosticRunnerScreen and navigates to DiagnosticResults', async () => {
    const nav = createDiagnosticsNav();
    const runner = renderWithProviders(<DiagnosticRunnerScreen navigation={nav} />, 'light');

    await waitFor(() => {
      expect(runner.getByTestId('question-counter')).toBeTruthy();
    });

    // Q1: SINGLE
    expect(runner.getByText('Вопрос 1 из 10')).toBeTruthy();
    fireEvent.press(runner.getByTestId('question-options-option-dq_1_opt_1'));
    fireEvent.press(runner.getByTestId('diagnostic-next'));

    // Q2: MULTI
    await waitFor(() => {
      expect(runner.getByText('Вопрос 2 из 10')).toBeTruthy();
    });
    fireEvent.press(runner.getByTestId('option-dq_2_opt_1'));
    fireEvent.press(runner.getByTestId('diagnostic-next'));

    // Q3: SCALE
    await waitFor(() => {
      expect(runner.getByText('Вопрос 3 из 10')).toBeTruthy();
    });
    fireEvent.press(runner.getByTestId('scale-5'));
    fireEvent.press(runner.getByTestId('diagnostic-next'));

    // Q4: CASE
    await waitFor(() => {
      expect(runner.getByText('Вопрос 4 из 10')).toBeTruthy();
    });
    fireEvent.press(runner.getByTestId('question-options-option-dq_4_opt_2'));
    fireEvent.press(runner.getByTestId('diagnostic-next'));

    // Q5: SCALE
    await waitFor(() => {
      expect(runner.getByText('Вопрос 5 из 10')).toBeTruthy();
    });
    fireEvent.press(runner.getByTestId('scale-4'));
    fireEvent.press(runner.getByTestId('diagnostic-next'));

    // Q6: SCENARIO
    await waitFor(() => {
      expect(runner.getByText('Вопрос 6 из 10')).toBeTruthy();
    });
    fireEvent.press(runner.getByTestId('question-options-option-dq_6_opt_1'));
    fireEvent.press(runner.getByTestId('diagnostic-next'));

    // Q7: SINGLE
    await waitFor(() => {
      expect(runner.getByText('Вопрос 7 из 10')).toBeTruthy();
    });
    fireEvent.press(runner.getByTestId('question-options-option-dq_7_opt_3'));
    fireEvent.press(runner.getByTestId('diagnostic-next'));

    // Q8: SCALE
    await waitFor(() => {
      expect(runner.getByText('Вопрос 8 из 10')).toBeTruthy();
    });
    fireEvent.press(runner.getByTestId('scale-4'));
    fireEvent.press(runner.getByTestId('diagnostic-next'));

    // Q9: CASE
    await waitFor(() => {
      expect(runner.getByText('Вопрос 9 из 10')).toBeTruthy();
    });
    fireEvent.press(runner.getByTestId('question-options-option-dq_9_opt_1'));
    fireEvent.press(runner.getByTestId('diagnostic-next'));

    // Q10: SCALE + Submit
    await waitFor(() => {
      expect(runner.getByText('Вопрос 10 из 10')).toBeTruthy();
    });
    fireEvent.press(runner.getByTestId('scale-5'));
    fireEvent.press(runner.getByTestId('diagnostic-submit'));

    await waitFor(() => {
      expect(nav.navigate).toHaveBeenCalledWith(
        'DiagnosticResults',
        expect.objectContaining({ resultId: expect.any(String) }),
      );
    });
    runner.unmount();

    const resultsView = renderWithProviders(<DiagnosticResultsScreen navigation={nav} />, 'dark');
    await waitFor(() => {
      expect(resultsView.getByTestId('results-summary-card')).toBeTruthy();
      expect(resultsView.getByTestId('results-radar-chart')).toBeTruthy();
    });
  });

  it('marks a lesson complete on LessonScreen and shows confirmation toast', async () => {
    const nav = createEducationNav();
    const view = renderWithProviders(
      <LessonScreen
        navigation={nav}
        route={{ params: { trialId: 'course_trial_1', lessonId: 'les_c1_2' } }}
      />,
      'light',
    );

    await waitFor(() => {
      expect(view.getByTestId('lesson-takeaways-card')).toBeTruthy();
    });

    fireEvent.press(view.getByTestId('complete-lesson-button'));

    await waitFor(() => {
      expect(view.getByTestId('lesson-completed-badge')).toBeTruthy();
      expect(view.getByTestId('toast-banner')).toBeTruthy();
    });
  });

  it('validates assignment submission form and displays submitted & reviewed states', async () => {
    const nav = createEducationNav();

    // 1. Manual review assignment: test empty validation, URL validation, then valid submit
    const manualView = renderWithProviders(
      <AssignmentScreen
        navigation={nav}
        route={{ params: { trialId: 'course_trial_1', assignmentId: 'asgn_c1_manual' } }}
      />,
      'light',
    );

    await waitFor(() => {
      expect(manualView.getByTestId('assignment-brief-card')).toBeTruthy();
      expect(manualView.getByTestId('assignment-rubric-card')).toBeTruthy();
    });

    // Empty submit triggers Zod validation error
    fireEvent.press(manualView.getByTestId('submit-assignment-button'));
    await waitFor(() => {
      expect(
        manualView.getByText(
          'Добавьте текстовое решение (минимум 10 символов) или ссылку на работу',
        ),
      ).toBeTruthy();
    });

    // Invalid link triggers URL validation error
    fireEvent.changeText(manualView.getByTestId('assignment-link-input'), 'invalid-link');
    fireEvent.press(manualView.getByTestId('submit-assignment-button'));
    await waitFor(() => {
      expect(manualView.getByText('Укажите корректную ссылку (https://...)')).toBeTruthy();
    });

    // Valid answer + valid repository link submits cleanly
    fireEvent.changeText(
      manualView.getByTestId('assignment-answer-input'),
      'POST /api/v1/lab-slots/book с проверкой уникального интервала и кодом 409 Conflict.',
    );
    fireEvent.changeText(
      manualView.getByTestId('assignment-link-input'),
      'https://github.com/student/guap-api-contract',
    );
    fireEvent.press(manualView.getByTestId('submit-assignment-button'));

    await waitFor(() => {
      expect(manualView.getByTestId('assignment-submitted-banner')).toBeTruthy();
      expect(manualView.getByText('Отправлено на проверку')).toBeTruthy();
    });
    manualView.unmount();

    // 2. AI rubric assignment: displays reviewer feedback and score after evaluation
    const reviewedView = renderWithProviders(
      <AssignmentScreen
        navigation={nav}
        route={{ params: { trialId: 'course_trial_3', assignmentId: 'asgn_c3_ai' } }}
      />,
      'dark',
    );

    await waitFor(() => {
      expect(reviewedView.getByTestId('assignment-form-card')).toBeTruthy();
    });

    fireEvent.changeText(
      reviewedView.getByTestId('assignment-answer-input'),
      'Изолируем скомпрометированный узел в отдельную VLAN, блокируем исходящий трафик на межсетевом экране и снимаем дамп памяти для криминалистического анализа.',
    );
    fireEvent.press(reviewedView.getByTestId('submit-assignment-button'));

    await waitFor(() => {
      expect(reviewedView.getByTestId('reviewer-feedback-card')).toBeTruthy();
      expect(reviewedView.getByTestId('reviewer-score-value')).toBeTruthy();
      expect(reviewedView.getByTestId('reviewer-feedback-text')).toBeTruthy();
    });
  });
});
