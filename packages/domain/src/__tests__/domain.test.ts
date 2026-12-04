import type {
  DiagnosticAnswer,
  DiagnosticQuestion,
  RoadmapStep,
  Specialty,
} from '@career-nav/shared-types';
import {
  calculateAdmissionChance,
  calculateEarnedRoadmapXp,
  calculateRoadmapProgress,
  canAccessVacancies,
  generateAccessCode,
  getNextActiveRoadmapStep,
  getRolePermissions,
  hasPermission,
  isMinorAtDate,
  isValidAccessCode,
  normalizeAccessCode,
  scoreDiagnosticAttempt,
} from '../index';

const MOCK_SPECIALTY: Specialty = {
  id: 'spec_09_03_01',
  code: '09.03.01',
  title: 'Информатика и вычислительная техника',
  level: 'VO_BACHELOR',
  organizationId: 'org_guap',
  organizationName: 'ГУАП',
  instituteName: 'Институт информационных технологий и программирования',
  durationYears: 4,
  budgetPlaces: 120,
  cutoffScoreLastYear: 245,
  requiredExams: ['Математика', 'Информатика', 'Русский язык'],
  keySkills: ['Алгоритмы', 'Системное мышление', 'Сетевые технологии'],
  averageJuniorSalaryRub: 110000,
};

describe('RBAC permission matrix', () => {
  it('enforces least privilege across base roles', () => {
    expect(hasPermission('GUEST', undefined, 'catalog:read')).toBe(true);
    expect(hasPermission('GUEST', undefined, 'vacancies:read')).toBe(false);
    expect(hasPermission('STUDENT', undefined, 'ai_navigator:use')).toBe(true);
    expect(hasPermission('STUDENT', undefined, 'admin:verify_organizations')).toBe(false);
    expect(hasPermission('PARENT', undefined, 'parent:manage_consents')).toBe(true);
    expect(hasPermission('PARENT', undefined, 'diagnostic:take')).toBe(false);
    expect(hasPermission('PLATFORM_ADMIN', undefined, 'admin:verify_organizations')).toBe(true);
  });

  it('strictly isolates the 5 organization sub-roles', () => {
    expect(hasPermission('ORGANIZATION', 'ORG_ADMIN', 'org:manage_staff')).toBe(true);
    expect(hasPermission('ORGANIZATION', 'ORG_ADMIN', 'org:review_submissions')).toBe(false);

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

  it('checks vacancy enrollment gate and minor age gate (152-FZ)', () => {
    expect(canAccessVacancies('CONFIRMED')).toBe(true);
    expect(canAccessVacancies('PENDING')).toBe(false);
    expect(canAccessVacancies('NOT_APPLIED')).toBe(false);

    const refDate = new Date('2026-09-01T00:00:00Z');
    expect(isMinorAtDate('2010-05-15', refDate)).toBe(true);
    expect(isMinorAtDate('2008-09-01', refDate)).toBe(false);
    expect(isMinorAtDate('2008-09-02', refDate)).toBe(true);
  });
});

describe('Admission calculator', () => {
  it('calculates HIGH, BORDERLINE, and BELOW bands accurately with extra points clamped to 10', () => {
    const high = calculateAdmissionChance(
      [
        { subject: 'Математика', score: 86 },
        { subject: 'Информатика', score: 88 },
        { subject: 'Русский язык', score: 82 },
      ],
      15, // clamped to 10
      MOCK_SPECIALTY,
      '2026-09-01T12:00:00Z',
    );
    expect(high.studentScore).toBe(266);
    expect(high.delta).toBe(21);
    expect(high.band).toBe('HIGH');

    const borderline = calculateAdmissionChance(
      [
        { subject: 'Математика', score: 80 },
        { subject: 'Информатика', score: 80 },
        { subject: 'Русский язык', score: 80 },
      ],
      0,
      MOCK_SPECIALTY,
    );
    expect(borderline.delta).toBe(-5);
    expect(borderline.band).toBe('BORDERLINE');

    const below = calculateAdmissionChance(
      [
        { subject: 'Математика', score: 65 },
        { subject: 'Информатика', score: 68 },
        { subject: 'Русский язык', score: 70 },
      ],
      2,
      MOCK_SPECIALTY,
    );
    expect(below.studentScore).toBe(205);
    expect(below.delta).toBe(-40);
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
    expect(result.recommendedSpecialtyIds).toEqual(['spec_09_03_01']);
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
