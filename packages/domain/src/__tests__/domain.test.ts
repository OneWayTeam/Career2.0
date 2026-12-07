import type {
  DiagnosticAnswer,
  DiagnosticQuestion,
  RoadmapStep,
  Specialty,
} from '@career-nav/shared-types';
import {
  ADAPTIVE_MAX_QUESTIONS,
  calculateAdmissionChance,
  calculateCollegeAdmissionChance,
  calculateCollegeGpa,
  calculateEarnedRoadmapXp,
  calculateRoadmapProgress,
  canAccessRoute,
  evaluateAdaptiveStep,
  generateAccessCode,
  getNextActiveRoadmapStep,
  getRolePermissions,
  getVisibleWebNav,
  hasPermission,
  isMinorAtDate,
  isValidAccessCode,
  normalizeAccessCode,
  scoreDiagnosticAttempt,
} from '../index';

const MOCK_SPECIALTY: Specialty = {
  id: 'spec_09_02_07',
  code: '09.02.07',
  title: 'Информационные системы и программирование',
  level: 'SPO',
  organizationId: 'org_guap',
  organizationName: 'Колледж ГУАП',
  instituteName: 'Факультет СПО — Колледж ГУАП',
  durationYears: 4,
  budgetPlaces: 75,
  cutoffScoreLastYear: 4.68,
  cutoffPaidGpa: 3.85,
  admissionScale: 'COLLEGE_GPA',
  baseGrades: [9, 11],
  requiredExams: ['Конкурс аттестатов'],
  keySkills: ['Алгоритмы', 'Системное мышление', 'Сетевые технологии'],
  averageJuniorSalaryRub: 85000,
};

describe('RBAC permission matrix', () => {
  it('enforces least privilege across base roles', () => {
    expect(hasPermission('GUEST', undefined, 'catalog:read')).toBe(true);
    expect(hasPermission('GUEST', undefined, 'ai_navigator:use')).toBe(false);
    expect(hasPermission('STUDENT', undefined, 'ai_navigator:use')).toBe(true);
    expect(hasPermission('STUDENT', undefined, 'admin:verify_organizations')).toBe(false);
    expect(hasPermission('PARENT', undefined, 'parent:manage_consents')).toBe(true);
    expect(hasPermission('PARENT', undefined, 'diagnostic:take')).toBe(false);
    expect(hasPermission('PLATFORM_ADMIN', undefined, 'admin:verify_organizations')).toBe(true);
  });

  it('strictly isolates the 5 organization sub-roles', () => {
    expect(hasPermission('ORGANIZATION', 'ORG_ADMIN', 'org:manage_staff')).toBe(true);
    expect(hasPermission('ORGANIZATION', 'ORG_ADMIN', 'org:review_submissions')).toBe(true);

    expect(hasPermission('ORGANIZATION', 'METHODIST', 'org:publish_courses')).toBe(true);
    expect(hasPermission('ORGANIZATION', 'METHODIST', 'org:manage_admissions')).toBe(false);

    expect(hasPermission('ORGANIZATION', 'TEACHER_REVIEWER', 'org:review_submissions')).toBe(true);
    expect(hasPermission('ORGANIZATION', 'TEACHER_REVIEWER', 'org:manage_courses')).toBe(false);

    expect(hasPermission('ORGANIZATION', 'CURATOR', 'org:manage_groups')).toBe(true);
    expect(hasPermission('ORGANIZATION', 'CURATOR', 'org:manage_cutoffs')).toBe(false);

    expect(hasPermission('ORGANIZATION', 'ADMISSIONS_CAREER', 'org:manage_cutoffs')).toBe(true);
    expect(hasPermission('ORGANIZATION', 'ADMISSIONS_CAREER', 'org:manage_staff')).toBe(false);

    expect(getRolePermissions('ORGANIZATION', undefined)).toEqual(['catalog:read']);
  });

  it('checks minor age gate', () => {
    const refDate = new Date('2026-09-01T00:00:00Z');
    expect(isMinorAtDate('2010-05-15', refDate)).toBe(true);
    expect(isMinorAtDate('2008-09-01', refDate)).toBe(false);
    expect(isMinorAtDate('2008-09-02', refDate)).toBe(true);
  });

  it('enforces Web route access and returns role-scoped sidebar navigation', () => {
    expect(canAccessRoute('GUEST', undefined, '/')).toBe(true);
    expect(canAccessRoute('GUEST', undefined, '/guest')).toBe(true);
    expect(canAccessRoute('GUEST', undefined, '/trajectory')).toBe(false);

    expect(canAccessRoute('STUDENT', undefined, '/trajectory')).toBe(true);
    expect(canAccessRoute('STUDENT', undefined, '/career')).toBe(true);
    expect(canAccessRoute('STUDENT', undefined, '/career/vacancies')).toBe(false);
    expect(canAccessRoute('STUDENT', undefined, '/parent/overview')).toBe(false);

    expect(canAccessRoute('PARENT', undefined, '/parent/overview')).toBe(true);
    expect(canAccessRoute('PARENT', undefined, '/parent/consents')).toBe(true);
    expect(canAccessRoute('PARENT', undefined, '/admin/overview')).toBe(false);

    expect(canAccessRoute('ORGANIZATION', 'ORG_ADMIN', '/org/team')).toBe(true);
    expect(canAccessRoute('ORGANIZATION', 'ORG_ADMIN', '/org/reviews')).toBe(true);
    expect(canAccessRoute('ORGANIZATION', 'METHODIST', '/org/courses')).toBe(true);
    expect(canAccessRoute('ORGANIZATION', 'ORG_ADMIN', '/org/courses')).toBe(true);
    for (const pathname of [
      '/org/courses/new',
      '/org/courses/c0ffee00-0000-4000-8000-000000000001/edit',
      '/org/courses/c0ffee00-0000-4000-8000-000000000001/lessons/c0ffee00-0000-4000-8000-000000000002',
    ]) {
      expect(canAccessRoute('ORGANIZATION', 'METHODIST', pathname)).toBe(true);
      expect(canAccessRoute('ORGANIZATION', 'ORG_ADMIN', pathname)).toBe(false);
      expect(canAccessRoute('ORGANIZATION', 'TEACHER_REVIEWER', pathname)).toBe(false);
      expect(canAccessRoute('STUDENT', undefined, pathname)).toBe(false);
    }
    expect(canAccessRoute('ORGANIZATION', 'METHODIST', '/org/admissions')).toBe(false);
    expect(canAccessRoute('ORGANIZATION', 'TEACHER_REVIEWER', '/org/reviews')).toBe(true);
    expect(canAccessRoute('ORGANIZATION', 'CURATOR', '/org/groups')).toBe(true);
    expect(canAccessRoute('ORGANIZATION', 'ADMISSIONS_CAREER', '/org/admissions')).toBe(true);
    expect(canAccessRoute('ORGANIZATION', undefined, '/org/dashboard')).toBe(false);

    expect(canAccessRoute('PLATFORM_ADMIN', undefined, '/admin/audit')).toBe(true);
    expect(canAccessRoute('PLATFORM_ADMIN', undefined, '/org/team')).toBe(false);

    expect(getVisibleWebNav('STUDENT').map((n) => n.href)).toContain('/trajectory');
    expect(getVisibleWebNav('PARENT').map((n) => n.href)).toContain('/parent/consents');
    expect(getVisibleWebNav('ORGANIZATION', 'METHODIST').map((n) => n.href)).toEqual([
      '/org/dashboard',
      '/org/courses',
    ]);
    expect(getVisibleWebNav('ORGANIZATION', 'TEACHER_REVIEWER').map((n) => n.href)).toEqual([
      '/org/dashboard',
      '/org/reviews',
    ]);
    expect(getVisibleWebNav('PLATFORM_ADMIN').map((n) => n.href)).toContain('/admin/audit');
  });
});

describe('Admission calculator (College Certificate GPA)', () => {
  it('calculates HIGH, BORDERLINE, and BELOW bands accurately from Certificate GPA', () => {
    const high = calculateAdmissionChance(
      { certificateGpa: 4.85, baseGrade: 9 },
      MOCK_SPECIALTY,
      '2026-09-01T12:00:00Z',
    );
    expect(high.studentScore).toBe(4.85);
    expect(high.delta).toBe(0.17);
    expect(high.band).toBe('HIGH');

    const borderline = calculateAdmissionChance(
      { certificateGpa: 4.6, baseGrade: 9 },
      MOCK_SPECIALTY,
    );
    expect(borderline.delta).toBe(-0.08);
    expect(borderline.band).toBe('BORDERLINE');

    const below = calculateAdmissionChance({ certificateGpa: 4.15, baseGrade: 11 }, MOCK_SPECIALTY);
    expect(below.studentScore).toBe(4.15);
    expect(below.delta).toBe(-0.53);
    expect(below.band).toBe('BELOW');
  });
});

describe('Diagnostic scoring and specialty matching', () => {
  it('scores answers and ranks matching specialties', () => {
    const questions: DiagnosticQuestion[] = [
      {
        id: 'q1',
        diagnosticId: 'diag_1',
        order: 1,
        type: 'SINGLE',
        prompt: 'Какую задачу вы выберете?',
        skillDomain: 'Алгоритмы',
        isPublished: true,
        options: [
          { id: 'o1', label: 'Оптимизировать поиск', weightMap: { Алгоритмы: 10 } },
          { id: 'o2', label: 'Собрать макет', weightMap: { Алгоритмы: 2 } },
        ],
      },
      {
        id: 'q2',
        diagnosticId: 'diag_1',
        order: 2,
        type: 'SCALE',
        prompt: 'Оцените интерес к системному мышлению',
        scaleMin: 1,
        scaleMax: 5,
        skillDomain: 'Системное мышление',
        isPublished: true,
      },
    ];

    const answers: DiagnosticAnswer[] = [
      { questionId: 'q1', selectedOptionIds: ['o1'], answeredAt: '2026-09-01T10:00:00Z' },
      { questionId: 'q2', scaleValue: 5, answeredAt: '2026-09-01T10:01:00Z' },
    ];

    const result = scoreDiagnosticAttempt({
      attemptId: 'att_1',
      studentId: 'stu_1',
      questions,
      answers,
      specialties: [MOCK_SPECIALTY],
      recommendedTrialIds: ['trial_1'],
      nowIso: '2026-09-01T10:05:00Z',
    });

    expect(result.skillProfile.dominantTracks).toContain('Алгоритмы');
    expect(result.skillProfile.dominantTracks).toContain('Системное мышление');
    expect(result.recommendedSpecialtyIds).toEqual(['spec_09_02_07']);
    expect(result.recommendedTrialIds).toEqual(['trial_1']);
  });
});

describe('Roadmap progress and access codes', () => {
  const steps: RoadmapStep[] = [
    {
      id: 'st_1',
      roadmapId: 'rm_1',
      order: 1,
      title: 'Диагностика',
      description: 'Пройти профориентацию',
      category: 'DIAGNOSTIC',
      status: 'COMPLETED',
      targetRoute: 'careernav://diagnostic',
      xpReward: 100,
    },
    {
      id: 'st_2',
      roadmapId: 'rm_1',
      order: 2,
      title: 'Профпроба',
      description: 'Завершить первый модуль',
      category: 'TRIAL',
      status: 'ACTIVE',
      targetRoute: 'careernav://trials',
      xpReward: 150,
    },
    {
      id: 'st_3',
      roadmapId: 'rm_1',
      order: 3,
      title: 'Поступление',
      description: 'Рассчитать шансы',
      category: 'ADMISSION',
      status: 'LOCKED',
      targetRoute: 'careernav://admission',
      xpReward: 200,
    },
  ];

  it('computes roadmap progress, active step, and earned XP', () => {
    expect(calculateRoadmapProgress([])).toBe(0);
    expect(calculateRoadmapProgress(steps)).toBe(33);
    expect(getNextActiveRoadmapStep(steps)?.id).toBe('st_2');
    expect(calculateEarnedRoadmapXp(steps)).toBe(100);
  });

  it('generates and validates 6-8 character uppercase alphanumeric access codes', () => {
    const code6 = generateAccessCode(6);
    const code8 = generateAccessCode(8);

    expect(code6).toHaveLength(6);
    expect(code8).toHaveLength(8);
    expect(isValidAccessCode(code6)).toBe(true);
    expect(isValidAccessCode(code8)).toBe(true);
    expect(normalizeAccessCode(' ab12cd ')).toBe('AB12CD');
    expect(isValidAccessCode('ab12cd')).toBe(true);
    expect(isValidAccessCode('ABC12')).toBe(false);
    expect(isValidAccessCode('ABC123456')).toBe(false);
    expect(isValidAccessCode('AB-1234')).toBe(false);
  });
});

describe('College GPA admission calculator (СПО / Колледж ГУАП)', () => {
  const MOCK_SPO_SPECIALTY: Specialty = {
    id: 'spec_09_02_07',
    code: '09.02.07',
    title: 'Информационные системы и программирование',
    level: 'SPO',
    organizationId: 'org_guap',
    organizationName: 'Колледж ГУАП',
    instituteName: 'Факультет СПО — Колледж ГУАП',
    durationYears: 4,
    budgetPlaces: 75,
    cutoffScoreLastYear: 4.68,
    cutoffPaidGpa: 3.85,
    admissionScale: 'COLLEGE_GPA',
    baseGrades: [9, 11],
    requiredExams: ['Конкурс аттестатов'],
    keySkills: ['Алгоритмы и программирование'],
    averageJuniorSalaryRub: 85000,
  };

  it('calculates rounded 2-decimal certificate GPA in 3.00..5.00 range', () => {
    expect(calculateCollegeGpa(15, 0, 0)).toBe(5);
    expect(calculateCollegeGpa(0, 0, 12)).toBe(3);
    expect(calculateCollegeGpa(10, 5, 0)).toBe(4.67);
    expect(calculateCollegeGpa(11, 6, 1)).toBe(4.56);
    expect(calculateCollegeGpa(0, 0, 0)).toBe(3);
  });

  it('evaluates HIGH, MEDIUM, and LOW college admission chances with GPA gap and honors boost', () => {
    const high = calculateCollegeAdmissionChance({
      certificateGpa: 4.85,
      baseGrade: 9,
      cutoffBudgetGpa: 4.68,
      cutoffPaidGpa: 3.85,
    });
    expect(high.budgetGap).toBe(0.17);
    expect(high.budgetChance).toBe('HIGH');
    expect(high.paidChance).toBe('HIGH');
    expect(high.band).toBe('HIGH');
    expect(high.explanation).toContain('+0.17');
    expect(high.explanation).toContain('после 9 класса');

    const borderline = calculateCollegeAdmissionChance({
      certificateGpa: 4.6,
      baseGrade: 9,
      cutoffBudgetGpa: 4.68,
      cutoffPaidGpa: 3.85,
    });
    expect(borderline.budgetGap).toBe(-0.08);
    expect(borderline.budgetChance).toBe('MEDIUM');
    expect(borderline.paidChance).toBe('HIGH');
    expect(borderline.band).toBe('BORDERLINE');
    expect(borderline.explanation).toContain('-0.08');

    const low = calculateCollegeAdmissionChance({
      certificateGpa: 4.1,
      baseGrade: 11,
      cutoffBudgetGpa: 4.68,
      cutoffPaidGpa: 3.85,
    });
    expect(low.budgetGap).toBe(-0.58);
    expect(low.budgetChance).toBe('LOW');
    expect(low.paidChance).toBe('HIGH');
    expect(low.band).toBe('BELOW');
    expect(low.explanation).toContain('после 11 класса');

    const withHonors = calculateCollegeAdmissionChance({
      certificateGpa: 4.68,
      baseGrade: 9,
      cutoffBudgetGpa: 4.68,
      cutoffPaidGpa: 3.85,
      hasHonorsCertificate: true,
    });
    expect(withHonors.budgetChance).toBe('HIGH');
    expect(withHonors.explanation).toContain('Аттестат с отличием');
  });

  it('supports College GPA scale cleanly inside calculateAdmissionChance', () => {
    const result = calculateAdmissionChance(
      { certificateGpa: 4.78, baseGrade: 9 },
      MOCK_SPO_SPECIALTY,
      '2026-09-01T12:00:00Z',
    );
    expect(result.studentScore).toBe(4.78);
    expect(result.cutoffScore).toBe(4.68);
    expect(result.delta).toBe(0.1);
    expect(result.band).toBe('HIGH');
  });
});

describe('Adaptive diagnostic engine (variable length)', () => {
  function buildAdaptiveBank(): DiagnosticQuestion[] {
    const coreQuestions: DiagnosticQuestion[] = [1, 2, 3, 4, 5].map(
      (order): DiagnosticQuestion => ({
        id: `core_${order}`,
        diagnosticId: 'diag_adaptive',
        order,
        type: 'SINGLE',
        adaptiveStage: 'CORE',
        targetDirections: ['it_dev', 'cyber', 'networks', 'embedded', 'robotics', 'quality'],
        prompt: `Базовый вопрос ${order}`,
        skillDomain: 'Алгоритмы и программирование',
        isPublished: true,
        options: [
          { id: `c${order}_it`, label: 'IT', weightMap: { 'Алгоритмы и программирование': 35 } },
          {
            id: `c${order}_cyber`,
            label: 'Cyber',
            weightMap: { 'Информационная безопасность': 35 },
          },
          { id: `c${order}_net`, label: 'Networks', weightMap: { 'Телекоммуникации и сети': 35 } },
          { id: `c${order}_emb`, label: 'Embedded', weightMap: { 'Электроника и навигация': 35 } },
        ],
      }),
    );

    const clarifyingQuestions: DiagnosticQuestion[] = [
      {
        id: 'clar_it_cyber',
        diagnosticId: 'diag_adaptive',
        order: 6,
        type: 'SINGLE',
        adaptiveStage: 'CLARIFYING',
        targetDirections: ['it_dev', 'cyber'],
        prompt: 'IT vs Cyber',
        skillDomain: 'Алгоритмы и программирование',
        isPublished: true,
        options: [
          { id: 'cl1_it', label: 'IT', weightMap: { 'Алгоритмы и программирование': 40 } },
          { id: 'cl1_cyber', label: 'Cyber', weightMap: { 'Информационная безопасность': 40 } },
        ],
      },
      {
        id: 'clar_cyber_net',
        diagnosticId: 'diag_adaptive',
        order: 7,
        type: 'SINGLE',
        adaptiveStage: 'CLARIFYING',
        targetDirections: ['cyber', 'networks'],
        prompt: 'Cyber vs Networks',
        skillDomain: 'Информационная безопасность',
        isPublished: true,
        options: [
          { id: 'cl2_cyber', label: 'Cyber', weightMap: { 'Информационная безопасность': 40 } },
          { id: 'cl2_net', label: 'Net', weightMap: { 'Телекоммуникации и сети': 40 } },
        ],
      },
      {
        id: 'clar_it_net',
        diagnosticId: 'diag_adaptive',
        order: 8,
        type: 'SINGLE',
        adaptiveStage: 'CLARIFYING',
        targetDirections: ['it_dev', 'networks'],
        prompt: 'IT vs Networks',
        skillDomain: 'Телекоммуникации и сети',
        isPublished: true,
        options: [
          { id: 'cl3_it', label: 'IT', weightMap: { 'Алгоритмы и программирование': 40 } },
          { id: 'cl3_net', label: 'Net', weightMap: { 'Телекоммуникации и сети': 40 } },
        ],
      },
      {
        id: 'clar_emb_rob',
        diagnosticId: 'diag_adaptive',
        order: 9,
        type: 'SINGLE',
        adaptiveStage: 'CLARIFYING',
        targetDirections: ['embedded', 'robotics'],
        prompt: 'Embedded vs Robotics',
        skillDomain: 'Электроника и навигация',
        isPublished: true,
        options: [
          { id: 'cl4_emb', label: 'Emb', weightMap: { 'Электроника и навигация': 40 } },
          { id: 'cl4_rob', label: 'Rob', weightMap: { 'Мехатроника и робототехника': 40 } },
        ],
      },
    ];

    const deepQuestions: DiagnosticQuestion[] = [
      {
        id: 'deep_it',
        diagnosticId: 'diag_adaptive',
        order: 12,
        type: 'SCALE',
        adaptiveStage: 'SPECIALTY_DEEP',
        targetDirections: ['it_dev'],
        prompt: 'Deep IT',
        scaleMin: 1,
        scaleMax: 5,
        skillDomain: 'Алгоритмы и программирование',
        isPublished: true,
      },
      {
        id: 'deep_cyber',
        diagnosticId: 'diag_adaptive',
        order: 13,
        type: 'SCALE',
        adaptiveStage: 'SPECIALTY_DEEP',
        targetDirections: ['cyber'],
        prompt: 'Deep Cyber',
        scaleMin: 1,
        scaleMax: 5,
        skillDomain: 'Информационная безопасность',
        isPublished: true,
      },
      {
        id: 'deep_net',
        diagnosticId: 'diag_adaptive',
        order: 14,
        type: 'SCALE',
        adaptiveStage: 'SPECIALTY_DEEP',
        targetDirections: ['networks'],
        prompt: 'Deep Networks',
        scaleMin: 1,
        scaleMax: 5,
        skillDomain: 'Телекоммуникации и сети',
        isPublished: true,
      },
    ];

    const softQuestions: DiagnosticQuestion[] = [
      {
        id: 'soft_1',
        diagnosticId: 'diag_adaptive',
        order: 18,
        type: 'SCALE',
        adaptiveStage: 'SOFT_SKILL',
        prompt: 'Командная работа',
        scaleMin: 1,
        scaleMax: 5,
        skillDomain: 'Командная работа',
        isPublished: true,
      },
      {
        id: 'soft_2',
        diagnosticId: 'diag_adaptive',
        order: 19,
        type: 'SCALE',
        adaptiveStage: 'SOFT_SKILL',
        prompt: 'Аналитика',
        scaleMin: 1,
        scaleMax: 5,
        skillDomain: 'Аналитическое мышление',
        isPublished: true,
      },
    ];

    return [...coreQuestions, ...clarifyingQuestions, ...deepQuestions, ...softQuestions];
  }

  it('finishes early (~7-8 questions) when student answers decisively for one direction', () => {
    const bank = buildAdaptiveBank();
    const answers: DiagnosticAnswer[] = [];
    const nowIso = '2026-09-01T10:00:00Z';

    let state = evaluateAdaptiveStep(bank, answers);
    expect(state.phase).toBe('CORE');
    expect(state.nextQuestionId).toBe('core_1');

    while (!state.shouldFinish && state.nextQuestionId) {
      const q = bank.find((item) => item.id === state.nextQuestionId)!;
      if (q.type === 'SCALE') {
        answers.push({ questionId: q.id, scaleValue: 5, answeredAt: nowIso });
      } else {
        const itOpt = q.options?.find((o) => o.id.includes('_it')) ?? q.options![0]!;
        answers.push({ questionId: q.id, selectedOptionIds: [itOpt.id], answeredAt: nowIso });
      }
      state = evaluateAdaptiveStep(bank, answers);
    }

    expect(state.shouldFinish).toBe(true);
    expect(state.phase).toBe('READY');
    expect(state.confidencePercent).toBeGreaterThanOrEqual(85);
    expect(state.leadingDirections[0]?.id).toBe('it_dev');
    expect(answers.length).toBeGreaterThanOrEqual(6);
    expect(answers.length).toBeLessThanOrEqual(8);
  });

  it('dynamically adds targeted CLARIFYING questions for top-2 directions when answers are mixed', () => {
    const bank = buildAdaptiveBank();
    const nowIso = '2026-09-01T10:00:00Z';

    // Split CORE answers almost evenly between it_dev (3) and cyber (2)
    const mixedAnswers: DiagnosticAnswer[] = [
      { questionId: 'core_1', selectedOptionIds: ['c1_it'], answeredAt: nowIso },
      { questionId: 'core_2', selectedOptionIds: ['c2_cyber'], answeredAt: nowIso },
      { questionId: 'core_3', selectedOptionIds: ['c3_it'], answeredAt: nowIso },
      { questionId: 'core_4', selectedOptionIds: ['c4_cyber'], answeredAt: nowIso },
      { questionId: 'core_5', selectedOptionIds: ['c5_it'], answeredAt: nowIso },
    ];

    const afterCore = evaluateAdaptiveStep(bank, mixedAnswers);
    expect(afterCore.shouldFinish).toBe(false);
    expect(afterCore.confidencePercent).toBeLessThan(82);
    expect(afterCore.phase).toBe('CLARIFYING');
    // Must pick the clarifying question that specifically discriminates between it_dev and cyber
    expect(afterCore.nextQuestionId).toBe('clar_it_cyber');

    // Keep answering ambiguously -> requires more questions than decisive student
    let state = afterCore;
    let toggle = 0;
    while (
      !state.shouldFinish &&
      state.nextQuestionId &&
      mixedAnswers.length <= ADAPTIVE_MAX_QUESTIONS
    ) {
      const q = bank.find((item) => item.id === state.nextQuestionId)!;
      if (q.type === 'SCALE') {
        mixedAnswers.push({ questionId: q.id, scaleValue: 4, answeredAt: nowIso });
      } else {
        const pick = q.options![toggle % q.options!.length]!;
        toggle += 1;
        mixedAnswers.push({ questionId: q.id, selectedOptionIds: [pick.id], answeredAt: nowIso });
      }
      state = evaluateAdaptiveStep(bank, mixedAnswers);
    }

    expect(state.shouldFinish).toBe(true);
    expect(mixedAnswers.length).toBeGreaterThan(8);
  });
});
