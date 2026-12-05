import { ApiError } from '@career-nav/api-contracts';
import { getOrgSubRoleLabel, getRoleLabel, pluralizeRu } from '@/localization';
import { sanitizeDeepLinkParam } from '@/navigation';
import { IS_MOCK_MODE, logger, normalizeError, repositories } from '@/services/api';
import {
  completeStudentRoadmapStep,
  DEMO_ACCESS_CODE,
  DEMO_IDS,
  DEMO_PASSWORD,
  DEMO_TOTP_CODE,
  enrollStudentInTrial,
  getAdaptiveQuestionBank,
  getAdaptiveState,
  resetMockDatabase,
  submitAdaptiveAnswer,
} from '@/services/mock';
import { preferencesStorage } from '@/storage/preferencesStorage';
import { secureStorage } from '@/storage/secureStorage';
import { useAppStore, useAuthStore } from '@/store';

describe('Career Navigator 2.0 — Stateful Mock Repositories & Mobile Infra', () => {
  beforeEach(async () => {
    resetMockDatabase();
    secureStorage.clearMemoryFallback();
    await secureStorage.clearSession();
    await preferencesStorage.clearAll();
    useAuthStore.setState({
      session: null,
      user: null,
      isHydrated: false,
      hasCompletedOnboarding: false,
      isLoading: false,
    });
    useAppStore.setState({
      selectedChildId: null,
      unreadNotificationsCount: 0,
      isOfflineDemo: false,
    });
  });

  it('exposes explicit mock mode and redacts sensitive fields in logger', () => {
    expect(IS_MOCK_MODE).toBe(true);
    const redacted = logger.redact({
      email: 'artem.sokolov@guap.ru',
      password: 'SecretPassword123',
      accessToken: 'mock_access_secret',
      totpCode: '123456',
      childAccessCode: 'GUAP26',
    }) as Record<string, unknown>;

    expect(redacted.email).toBe('artem.sokolov@guap.ru');
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.accessToken).toBe('[REDACTED]');
    expect(redacted.totpCode).toBe('[REDACTED]');
    expect(redacted.childAccessCode).toBe('[REDACTED]');
  });

  it('provides accurate Russian role labels, pluralization, and deep link sanitization', () => {
    expect(getRoleLabel('STUDENT')).toBe('Ученик');
    expect(getRoleLabel('PARENT')).toBe('Родитель');
    expect(getRoleLabel('ORGANIZATION')).toBe('Организация');
    expect(getRoleLabel('PLATFORM_ADMIN')).toBe('Администратор');
    expect(getOrgSubRoleLabel('TEACHER_REVIEWER')).toBe('Преподаватель-проверяющий');
    expect(getOrgSubRoleLabel('ADMISSIONS_CAREER')).toBe('Приёмная комиссия / Карьера');

    expect(pluralizeRu(1, 'курс', 'курса', 'курсов')).toBe('1 курс');
    expect(pluralizeRu(3, 'курс', 'курса', 'курсов')).toBe('3 курса');
    expect(pluralizeRu(12, 'курс', 'курса', 'курсов')).toBe('12 курсов');

    expect(sanitizeDeepLinkParam('course_trial_1')).toBe('course_trial_1');
    expect(sanitizeDeepLinkParam('bad/../../script')).toBe('');
  });

  it('seeds all required GUAP entities (12 specialties [6 SPO + 6 VO], 20 adaptive questions, 4 trials, 5 courses, 6 vacancies, 6 achievements, 8 notifications, 6 roadmap stages)', async () => {
    const specialties = await repositories.career.listSpecialties({ page: 1, pageSize: 20 });
    expect(specialties.totalItems).toBe(12);
    expect(specialties.items.map((m) => m.specialty.code).sort()).toEqual([
      '09.02.06',
      '09.02.07',
      '09.03.01',
      '09.03.04',
      '10.02.05',
      '10.03.01',
      '11.02.16',
      '11.03.02',
      '15.02.10',
      '24.03.02',
      '27.02.07',
      '27.03.04',
    ]);

    const spoSpecialties = await repositories.career.listSpecialties({
      level: 'SPO',
      page: 1,
      pageSize: 20,
    });
    expect(spoSpecialties.totalItems).toBe(6);

    const { diagnostic, questions } = await repositories.diagnostics.getActiveDiagnostic();
    expect(diagnostic.questionCount).toBe(10);
    expect(questions).toHaveLength(10);

    const adaptiveBank = await getAdaptiveQuestionBank();
    expect(adaptiveBank).toHaveLength(20);
    expect(adaptiveBank.filter((q) => q.adaptiveStage === 'CORE')).toHaveLength(5);
    expect(adaptiveBank.filter((q) => q.adaptiveStage === 'CLARIFYING')).toHaveLength(6);
    expect(adaptiveBank.filter((q) => q.adaptiveStage === 'SPECIALTY_DEEP')).toHaveLength(6);
    expect(adaptiveBank.filter((q) => q.adaptiveStage === 'SOFT_SKILL')).toHaveLength(3);

    const trials = await repositories.education.listTrials({ page: 1, pageSize: 20 });
    expect(trials.totalItems).toBe(4);

    const orgCourses = await repositories.organization.listCourses({ page: 1, pageSize: 20 });
    expect(orgCourses.totalItems).toBe(5);

    const vacancies = await repositories.career.listVacancies({ page: 1, pageSize: 20 });
    expect(vacancies.totalItems).toBe(6);

    const achievements = await repositories.student.getAchievements();
    expect(achievements).toHaveLength(6);

    const notifications = await repositories.notifications.listNotifications({
      page: 1,
      pageSize: 20,
    });
    expect(notifications.totalItems).toBe(8);

    const roadmap = await repositories.student.getRoadmap();
    expect(roadmap.steps).toHaveLength(6);
  });

  it('authenticates Student, Organization, and Platform Admin (with 2FA enforcement)', async () => {
    const studentSession = await repositories.auth.login({
      email: 'artem.sokolov@guap.ru',
      password: DEMO_PASSWORD,
    });
    expect(studentSession.user.role).toBe('STUDENT');
    expect(studentSession.user.fullName).toBe('Артём Соколов');

    await expect(
      repositories.auth.login({
        email: 'admin@guap.ru',
        password: DEMO_PASSWORD,
      }),
    ).rejects.toMatchObject({ code: 'MFA_REQUIRED' });

    const adminSession = await repositories.auth.operatorLogin({
      email: 'admin@guap.ru',
      password: DEMO_PASSWORD,
      totpCode: DEMO_TOTP_CODE,
    });
    expect(adminSession.user.role).toBe('PLATFORM_ADMIN');
    expect(adminSession.mfaVerified).toBe(true);
  });

  it('supports role-specific registration including Parent registration via access code GUAP26', async () => {
    await expect(
      repositories.auth.registerParent({
        fullName: 'Андрей Соколов',
        email: 'andrey.sokolov@example.ru',
        password: 'ParentPassword1',
        confirmPassword: 'ParentPassword1',
        childAccessCode: 'INVALID1',
        privacyAccepted: true,
      }),
    ).rejects.toBeInstanceOf(ApiError);

    const parentSession = await repositories.auth.registerParent({
      fullName: 'Андрей Соколов',
      email: 'andrey.sokolov@example.ru',
      password: 'ParentPassword1',
      confirmPassword: 'ParentPassword1',
      childAccessCode: DEMO_ACCESS_CODE,
      privacyAccepted: true,
    });

    expect(parentSession.user.role).toBe('PARENT');
    const children = await repositories.parent.listChildren();
    expect(children).toHaveLength(1);
    expect(children[0]?.studentId).toBe(DEMO_IDS.STUDENT_ARTEM);
    expect(children[0]?.studentName).toBe('Артём Соколов');

    const newOrgSession = await repositories.auth.registerOrganization({
      shortName: 'АО «АэроТех»',
      fullName: 'Акционерное общество «АэроТех Инжиниринг»',
      inn: '7810456789',
      city: 'Санкт-Петербург',
      contactFullName: 'Павел Смирнов',
      email: 'pavel@aerotech.ru',
      password: 'OrgPassword123',
    });
    expect(newOrgSession.user.role).toBe('ORGANIZATION');
    const orgDashboard = await repositories.organization.getDashboard();
    expect(orgDashboard.organization.verificationStatus).toBe('PENDING');
  });

  it('calculates real diagnostic scores and specialty recommendations via @career-nav/domain', async () => {
    const newStudent = await repositories.auth.registerStudent({
      fullName: 'Кирилл Петров',
      email: 'kirill.petrov@example.ru',
      password: 'StudentPassword1',
      confirmPassword: 'StudentPassword1',
      privacyAccepted: true,
    });
    expect(newStudent.user.role).toBe('STUDENT');

    const { diagnostic, questions } = await repositories.diagnostics.getActiveDiagnostic();
    const attempt = await repositories.diagnostics.startAttempt(diagnostic.id);

    const nowIso = new Date().toISOString();
    const completedAnswers = questions.map((q) => {
      if (q.type === 'SCALE') {
        return {
          questionId: q.id,
          scaleValue: 5,
          answeredAt: nowIso,
        };
      }
      const firstOptionId = q.options?.[0]?.id;
      return {
        questionId: q.id,
        selectedOptionIds: firstOptionId ? [firstOptionId] : [],
        answeredAt: nowIso,
      };
    });

    await repositories.diagnostics.saveAttemptProgress({
      ...attempt,
      currentQuestionIndex: questions.length - 1,
      answers: completedAnswers,
    });

    const result = await repositories.diagnostics.submitAttempt(attempt.id);
    expect(result.skillProfile.hardSkills.length).toBeGreaterThan(0);
    expect(result.recommendedSpecialtyIds).toHaveLength(3);
    expect(result.recommendedTrialIds.length).toBeGreaterThan(0);

    const latest = await repositories.diagnostics.getLatestResult();
    expect(latest?.id).toBe(result.id);

    const roadmap = await repositories.student.getRoadmap();
    expect(roadmap.steps[0]?.status).toBe('COMPLETED');
    expect(roadmap.steps[1]?.status).toBe('ACTIVE');
  });

  it('runs variable-length adaptive diagnostics via getAdaptiveState and submitAdaptiveAnswer', async () => {
    const { diagnostic } = await repositories.diagnostics.getActiveDiagnostic();
    const attempt = await repositories.diagnostics.startAttempt(diagnostic.id);
    const nowIso = new Date().toISOString();

    let payload = await getAdaptiveState(attempt.id);
    expect(payload.state.phase).toBe('CORE');
    expect(payload.nextQuestion?.id).toBe('adq_1');

    while (!payload.state.shouldFinish && payload.nextQuestion) {
      const q = payload.nextQuestion;
      if (q.type === 'SCALE') {
        payload = await submitAdaptiveAnswer(attempt.id, {
          questionId: q.id,
          scaleValue: 5,
          answeredAt: nowIso,
        });
      } else {
        const firstOption = q.options![0]!;
        payload = await submitAdaptiveAnswer(attempt.id, {
          questionId: q.id,
          selectedOptionIds: [firstOption.id],
          answeredAt: nowIso,
        });
      }
    }

    expect(payload.state.shouldFinish).toBe(true);
    expect(payload.state.phase).toBe('READY');
    expect(payload.state.confidencePercent).toBeGreaterThanOrEqual(85);
    expect(payload.attempt.answers.length).toBeLessThanOrEqual(8);
    expect(payload.state.leadingDirections[0]?.id).toBe('it_dev');
  });

  it('mutates trial enrollment, lesson completion, assignment submission, and teacher review status', async () => {
    await repositories.auth.login({
      email: 'artem.sokolov@guap.ru',
      password: DEMO_PASSWORD,
    });

    const enrolled = await enrollStudentInTrial('course_trial_3');
    expect(enrolled.studentStatus).toBe('IN_PROGRESS');

    // Complete checklist lesson in course_trial_1 and submit manual assignment
    const completedLesson = await repositories.education.completeLesson(
      'course_trial_1',
      'les_c1_2',
    );
    expect(completedLesson.isCompleted).toBe(true);

    const detailAfterLesson = await repositories.education.getTrialDetail('course_trial_1');
    expect(detailAfterLesson.trial.progressPercent).toBe(67);

    const submission = await repositories.education.submitAssignment('asgn_c1_manual', {
      textAnswer:
        'POST /api/v1/lab-slots/book с проверкой уникального ключа идемпотентности и возвратом 409 Conflict.',
      attachmentUrls: ['https://navigator.guap.ru/uploads/artem-slot-api.pdf'],
    });
    expect(submission.status).toBe('MANUAL_PENDING');

    // Switch to TEACHER_REVIEWER and request revision first, then accept
    await repositories.auth.login({
      email: 'reviewer@guap.ru',
      password: DEMO_PASSWORD,
    });

    const queue = await repositories.organization.listReviewQueue({ page: 1, pageSize: 20 });
    expect(queue.items.some((item) => item.id === submission.id)).toBe(true);

    const revisionResult = await repositories.organization.submitReviewDecision({
      submissionId: submission.id,
      decision: 'REVISION_REQUIRED',
      rubricScores: [
        { criterionId: 'rub_c1_1', score: 25, comment: 'Уточните формат временной зоны' },
      ],
      feedbackComment: 'Добавьте обработку часовых поясов ISO-8601 и пример тела 409 ответа.',
    });
    expect(revisionResult.status).toBe('REVISION_REQUIRED');

    const acceptedResult = await repositories.organization.submitReviewDecision({
      submissionId: submission.id,
      decision: 'ACCEPTED',
      rubricScores: [
        { criterionId: 'rub_c1_1', score: 38, comment: 'Отличная схема DTO' },
        { criterionId: 'rub_c1_2', score: 34, comment: 'Конфликты обработаны надёжно' },
        { criterionId: 'rub_c1_3', score: 24, comment: 'Документация полная' },
      ],
      feedbackComment: 'Прекрасная архитектурная проработка контракта!',
    });
    expect(acceptedResult.status).toBe('ACCEPTED');
    expect(acceptedResult.totalScore).toBe(96);

    // Verify trial reached 100% COMPLETED for Artem and issued certificate
    await repositories.auth.login({
      email: 'artem.sokolov@guap.ru',
      password: DEMO_PASSWORD,
    });
    const completedTrial = await repositories.education.getTrialDetail('course_trial_1');
    expect(completedTrial.trial.studentStatus).toBe('COMPLETED');
    expect(completedTrial.trial.progressPercent).toBe(100);
    expect(completedTrial.trial.certificateId).toBeDefined();
  });

  it('toggles parent consents (sign & withdraw) and enforces child report visibility', async () => {
    await repositories.auth.login({
      email: 'elena.sokolova@guap.ru',
      password: DEMO_PASSWORD,
    });

    const consentsBefore = await repositories.parent.listConsents();
    const pendingAiConsent = consentsBefore.find((c) => c.id === 'cons_parent_ai');
    expect(pendingAiConsent?.status).toBe('PENDING');

    const signed = await repositories.parent.signConsent('cons_parent_ai');
    expect(signed.status).toBe('SIGNED');
    expect(signed.signedAt).toBeDefined();

    const withdrawn = await repositories.parent.withdrawConsent(
      'cons_parent_ai',
      'Хочу временно отключить ИИ-рекомендации',
    );
    expect(withdrawn.status).toBe('WITHDRAWN');
    expect(withdrawn.withdrawalReason).toContain('ИИ-рекомендации');

    const report = await repositories.parent.getChildReport(DEMO_IDS.STUDENT_ARTEM);
    expect(report.profile.userId).toBe(DEMO_IDS.STUDENT_ARTEM);
    expect(report.skillProfile).not.toBeNull();
  });

  it('generates contextual AI assistant ("Нави") replies and marks notifications read', async () => {
    await repositories.auth.login({
      email: 'artem.sokolov@guap.ru',
      password: DEMO_PASSWORD,
    });

    const aiResponse = await repositories.aiAssistant.sendMessage({
      prompt: 'Какие специальности Колледжа ГУАП подойдут под мой средний балл аттестата?',
    });

    expect(aiResponse.userMessage.sender).toBe('USER');
    expect(aiResponse.assistantMessage.sender).toBe('ASSISTANT');
    expect(aiResponse.assistantMessage.content).toContain('09.02.07');
    expect(aiResponse.assistantMessage.structuredPlan).toHaveLength(3);

    const calc = await repositories.career.calculateAdmission({
      specialtyId: 'spec_09_02_07',
      certificateGpa: 4.72,
      baseGrade: 9,
      honorsCertificate: true,
    });
    expect(calc.specialtyId).toBe('spec_09_02_07');
    expect(calc.studentScore).toBe(4.72);
    expect(calc.band).toBe('HIGH');

    const threadMessages = await repositories.aiAssistant.getThreadMessages(aiResponse.thread.id);
    expect(threadMessages).toHaveLength(2);

    const beforeRead = await repositories.notifications.listNotifications({
      page: 1,
      pageSize: 20,
    });
    const unreadItem = beforeRead.items.find((n) => n.status === 'UNREAD');
    expect(unreadItem).toBeDefined();

    const marked = await repositories.notifications.markAsRead(unreadItem!.id);
    expect(marked.status).toBe('READ');

    await repositories.notifications.markAllAsRead();
    const afterMarkAll = await repositories.notifications.listNotifications({
      page: 1,
      pageSize: 20,
    });
    expect(afterMarkAll.items.every((n) => n.status === 'READ')).toBe(true);
  });

  it('hydrates authStore from secureStorage, switches demo roles, and updates profile & roadmap', async () => {
    const orgSession = await useAuthStore
      .getState()
      .switchDemoRole('ORGANIZATION', 'ADMISSIONS_CAREER');
    expect(orgSession?.user.activeOrgSubRole).toBe('ADMISSIONS_CAREER');
    expect(useAuthStore.getState().user?.email).toBe('admissions@guap.ru');

    // Simulate app restart & hydrateSession from secureStorage
    useAuthStore.setState({ session: null, user: null, isHydrated: false });
    await useAuthStore.getState().hydrateSession();
    expect(useAuthStore.getState().isHydrated).toBe(true);
    expect(useAuthStore.getState().user?.activeOrgSubRole).toBe('ADMISSIONS_CAREER');

    await useAuthStore.getState().switchDemoRole('STUDENT');
    await useAuthStore.getState().updateUserProfile({
      fullName: 'Артём Андреевич Соколов',
      gpaOrExamScore: 4.82,
    });
    expect(useAuthStore.getState().user?.fullName).toBe('Артём Андреевич Соколов');
    const updatedProfile = await repositories.student.getProfile();
    expect(updatedProfile.gpaOrExamScore).toBe(4.82);

    const updatedRoadmap = await completeStudentRoadmapStep('step_3');
    expect(updatedRoadmap.steps.find((s) => s.id === 'step_3')?.status).toBe('COMPLETED');

    const normalizedErr = normalizeError(new Error('Network request failed'));
    expect(normalizedErr.code).toBe('NETWORK_OFFLINE');

    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().session).toBeNull();
  });
});
