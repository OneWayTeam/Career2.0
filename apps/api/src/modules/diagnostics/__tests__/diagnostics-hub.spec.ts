import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../../database/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import type { GamificationService } from '../../gamification/gamification.service';
import { LearningService } from '../../learning/learning.service';
import { DiagnosticsService } from '../diagnostics.service';

describe('DiagnosticsService — Hub & Skills endpoints (1.3)', () => {
  const createService = (prismaOverrides: Record<string, unknown>) => {
    const prisma = prismaOverrides as unknown as PrismaService;
    const gamification = {
      awardXpInTransaction: jest.fn(),
    } as unknown as GamificationService;
    return new DiagnosticsService(prisma, gamification);
  };

  it('returns active diagnostic with primarySkill and numeric option weights', async () => {
    const service = createService({
      diagnostic: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'diag-1',
          slug: 'guap-career-diagnostic',
          title: 'Диагностика ГУАП',
          description: 'Описание',
          methodologySummary: 'Методика',
          estimatedMinutes: 10,
          version: '2.2',
          questions: [
            {
              id: 'q-1',
              diagnosticId: 'diag-1',
              orderIndex: 1,
              category: 'CORE',
              type: 'SINGLE',
              prompt: 'Что вам ближе?',
              caseContext: null,
              scaleMin: null,
              scaleMax: null,
              scaleMinLabel: null,
              scaleMaxLabel: null,
              primarySkill: {
                id: 'sk-1',
                code: 'PROG',
                name: 'Программирование и разработка ПО',
                kind: 'HARD',
                category: 'ИТ и разработка',
              },
              options: [
                {
                  id: 'opt-1',
                  orderIndex: 1,
                  label: 'Писать код',
                  description: null,
                  weights: [
                    {
                      weight: '10.00',
                      skill: {
                        id: 'sk-1',
                        code: 'PROG',
                        name: 'Программирование и разработка ПО',
                        kind: 'HARD',
                        category: 'ИТ и разработка',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        }),
      },
    });

    const active = await service.getActiveDiagnostic();
    expect(active.diagnostic.questionCount).toBe(1);
    expect(active.questions[0]?.options[0]?.weights[0]).toEqual({
      skillCode: 'PROG',
      skillName: 'Программирование и разработка ПО',
      weight: 10,
    });
  });

  it('throws NotFoundException from getActiveDiagnostic when no active diagnostic exists', async () => {
    const service = createService({
      diagnostic: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(service.getActiveDiagnostic()).rejects.toThrow(NotFoundException);
  });

  it('returns current in-progress attempt or null without creating a new attempt', async () => {
    const mockAttempt = {
      id: 'att-1',
      diagnosticId: 'diag-1',
      studentId: 'stu-1',
      status: 'IN_PROGRESS',
      answers: [{ questionId: 'q-1', selectedOptionIds: ['opt-1'], scaleValue: null }],
    };

    const service = createService({
      diagnostic: { findFirst: jest.fn().mockResolvedValue({ id: 'diag-1' }) },
      diagnosticAttempt: {
        findFirst: jest.fn().mockResolvedValueOnce(mockAttempt).mockResolvedValueOnce(null),
      },
    });

    expect(await service.getCurrentAttempt('stu-1')).toEqual(mockAttempt);
    expect(await service.getCurrentAttempt('stu-1')).toBeNull();
  });

  it('enriches student skill profile with matching GUAP SPO specialty tags', async () => {
    const service = createService({
      studentSkillProfile: {
        findUnique: jest.fn().mockResolvedValue({
          studentId: 'stu-1',
          lastResultId: 'res-1',
          updatedAt: new Date('2026-12-09T10:00:00.000Z'),
          dominantTracks: ['ИТ и разработка'],
          hardSkills: [
            {
              skillId: 'sk-1',
              code: 'PROG',
              name: 'Программирование и разработка ПО',
              category: 'ИТ и разработка',
              score: 88,
            },
          ],
          softSkills: [
            {
              skillId: 'sk-2',
              code: 'TEAMWORK',
              name: 'Командное взаимодействие',
              category: 'Гибкие навыки',
              score: 76,
              levelLabel: 'Высокий',
            },
          ],
        }),
      },
      diagnosticResult: { findFirst: jest.fn().mockResolvedValue(null) },
      specialty: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'spec-1',
            code: '09.02.07',
            title: 'Информационные системы и программирование',
            keySkills: ['PROG', 'ALGO'],
          },
        ]),
      },
    });

    const profile = await service.getStudentSkillProfile('stu-1');
    expect(profile.hasProfile).toBe(true);
    expect(profile.hardSkills[0]?.specialtyTags).toEqual([
      { code: '09.02.07', title: 'Информационные системы и программирование' },
    ]);
    expect(profile.softSkills[0]?.levelLabel).toBe('Высокий');
  });

  it('returns deliveryFormat and specialties from LearningService.listTrials', async () => {
    const prisma = {
      course: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'trial-1',
            organizationId: 'org-1',
            organization: {
              id: 'org-1',
              shortName: 'ГУАП',
              fullName: 'Колледж ГУАП',
              city: 'Санкт-Петербург',
            },
            title: 'Очная профпроба на киберполигоне',
            shortDescription: 'Практика по ИБ',
            level: 'BEGINNER',
            durationHours: 4,
            skillTags: ['CYBERSEC'],
            deliveryFormat: 'OFFLINE',
            hasCertificate: true,
            isProTrial: true,
            publishedAt: new Date('2026-12-01T10:00:00.000Z'),
            _count: { lessons: 3 },
            courseSpecialties: [
              {
                specialty: {
                  id: 'spec-10',
                  code: '10.02.05',
                  title: 'Обеспечение информационной безопасности АС',
                  level: 'SPO',
                },
              },
            ],
          },
        ]),
      },
    } as unknown as PrismaService;

    const learning = new LearningService(
      prisma,
      { log: jest.fn() } as unknown as AuditService,
      { awardXpInTransaction: jest.fn() } as unknown as GamificationService,
    );

    const response = await learning.listTrials({});
    expect(response.data[0]?.deliveryFormat).toBe('OFFLINE');
    expect(response.data[0]?.specialties).toEqual([
      {
        id: 'spec-10',
        code: '10.02.05',
        title: 'Обеспечение информационной безопасности АС',
        level: 'SPO',
      },
    ]);
  });
});
