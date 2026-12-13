import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import type { LlmToolDefinition } from '../../integrations/llm';
import { searchPlatformKnowledge } from './platform-knowledge';

export interface AiActionCard {
  type:
    | 'NAVIGATE'
    | 'TRIAL_RECOMMENDATION'
    | 'SPECIALTY_CARD'
    | 'ADMISSION_CHECK'
    | 'SALARY_OUTLOOK'
    | 'SKILL_PLAN'
    | 'DIAGNOSTIC_SUMMARY'
    | 'LEARNING_PROGRESS';
  title: string;
  route?: string;
  payload: Record<string, unknown>;
}

export interface ToolExecutionResult {
  toolName: string;
  ok: boolean;
  data: Record<string, unknown>;
  actions: AiActionCard[];
  durationMs: number;
}

const ALLOWED_APP_ROUTES: ReadonlyMap<string, string> = new Map([
  ['/home', 'Главная'],
  ['/diagnostics', 'Центр диагностики'],
  ['/diagnostics/results', 'Результаты диагностики'],
  ['/trials', 'Каталог профпроб'],
  ['/skills', 'Профиль навыков'],
  ['/specialties', 'Специальности ГУАП'],
  ['/matching', 'Подбор специальностей по интересам'],
  ['/admission/calculator', 'Калькулятор аттестата'],
  ['/admission/analytics', 'Аналитика приёма'],
  ['/admission/enrollment', 'Заявка на поступление'],
  ['/roadmap', 'Карьерный маршрут'],
  ['/career/market', 'Аналитика рынка труда'],
  ['/profile', 'Профиль и код доступа для родителя'],
  ['/achievements', 'Достижения и сертификаты'],
  ['/notifications', 'Уведомления'],
  ['/settings', 'Настройки'],
  ['/more', 'Все сервисы'],
  ['/ai', 'Чат с Нави'],
]);

const ALLOWED_DYNAMIC_ROUTE_PATTERNS: RegExp[] = [
  /^\/trials\/[a-f0-9-]{36}$/i,
  /^\/specialties\/[a-f0-9-]{36}$/i,
  /^\/assignments\/[a-f0-9-]{36}$/i,
];

export function isAllowedAppRoute(route: string): boolean {
  const trimmed = route.trim();
  if (!trimmed.startsWith('/')) return false;
  if (trimmed.includes('://') || trimmed.includes('..') || trimmed.includes('javascript:')) {
    return false;
  }
  if (ALLOWED_APP_ROUTES.has(trimmed)) return true;
  return ALLOWED_DYNAMIC_ROUTE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export const AI_TOOL_DEFINITIONS: LlmToolDefinition[] = [
  {
    name: 'navigate_to',
    description: 'Открыть разрешённый экран приложения Карьерный навигатор ГУАП.',
    parameters: {
      type: 'object',
      properties: {
        route: {
          type: 'string',
          description: 'Внутренний маршрут приложения, например /trials или /admission/calculator',
        },
        label: { type: 'string', description: 'Текст кнопки навигации' },
      },
      required: ['route'],
    },
  },
  {
    name: 'recommend_trials',
    description: 'Подобрать опубликованные профпробы и курсы ГУАП под профиль студента.',
    parameters: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Максимум рекомендаций (1-5)' },
        skillTag: { type: 'string', description: 'Необязательный фильтр по навыку' },
      },
    },
  },
  {
    name: 'explain_specialty',
    description: 'Получить подробное описание специальности ГУАП, экзамены и проходные баллы.',
    parameters: {
      type: 'object',
      properties: {
        specialtyId: { type: 'string' },
        query: { type: 'string', description: 'Код или часть названия специальности' },
      },
    },
  },
  {
    name: 'check_admission_chances',
    description:
      'Оценить шансы поступления в ГУАП по проходным баллам 9/11 класса (бюджет/платно).',
    parameters: {
      type: 'object',
      properties: {
        baseGrade: { type: 'string', enum: ['GRADE_9', 'GRADE_11'] },
        score: {
          type: 'number',
          description: 'Средний балл аттестата (3.00–5.00)',
        },
        specialtyId: { type: 'string' },
      },
    },
  },
  {
    name: 'get_salary_outlook',
    description:
      'Показать агрегированный обзор зарплат и востребованных направлений на рынке труда.',
    parameters: {
      type: 'object',
      properties: {
        specialtyCode: { type: 'string' },
      },
    },
  },
  {
    name: 'build_skill_plan',
    description:
      'Собрать персональный пошаговый план развития навыков на основе профиля и профпроб.',
    parameters: {
      type: 'object',
      properties: {
        targetSpecialtyId: { type: 'string' },
      },
    },
  },
  {
    name: 'get_diagnostic_summary',
    description: 'Получить сводку последних результатов профориентационной диагностики студента.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'get_learning_progress',
    description:
      'Получить текущий прогресс обучения, XP, уровень, стрик, сертификаты и этапы дорожной карты.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'search_platform_help',
    description:
      'Найти точную проверенную инструкцию по функциям платформы «Карьерный навигатор ГУАП»: как подключить родителя по коду, где калькулятор аттестата, профпробы, документы, настройки, учебная группа.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description:
            'Вопрос или тема по работе с платформой, например «подключить родителя» или «документы»',
        },
      },
      required: ['query'],
    },
  },
];

@Injectable()
export class AiToolsService {
  constructor(private readonly prisma: PrismaService) {}

  getToolDefinitions(): LlmToolDefinition[] {
    return AI_TOOL_DEFINITIONS;
  }

  async executeTool(params: {
    toolName: string;
    args: Record<string, unknown>;
    studentId: string;
    messageId?: string;
  }): Promise<ToolExecutionResult> {
    const startedAt = Date.now();
    let result: Omit<ToolExecutionResult, 'durationMs'>;

    try {
      switch (params.toolName) {
        case 'navigate_to':
          result = this.handleNavigateTo(params.args);
          break;
        case 'recommend_trials':
          result = await this.handleRecommendTrials(params.studentId, params.args);
          break;
        case 'explain_specialty':
          result = await this.handleExplainSpecialty(params.args);
          break;
        case 'check_admission_chances':
          result = await this.handleCheckAdmissionChances(params.studentId, params.args);
          break;
        case 'get_salary_outlook':
          result = await this.handleGetSalaryOutlook(params.args);
          break;
        case 'build_skill_plan':
          result = await this.handleBuildSkillPlan(params.studentId, params.args);
          break;
        case 'get_diagnostic_summary':
          result = await this.handleGetDiagnosticSummary(params.studentId);
          break;
        case 'get_learning_progress':
          result = await this.handleGetLearningProgress(params.studentId);
          break;
        case 'search_platform_help':
          result = this.handleSearchPlatformHelp(params.args);
          break;
        default:
          result = {
            toolName: params.toolName,
            ok: false,
            data: { error: `Unknown tool: ${params.toolName}` },
            actions: [],
          };
      }
    } catch (error) {
      result = {
        toolName: params.toolName,
        ok: false,
        data: { error: error instanceof Error ? error.message : 'Tool execution error' },
        actions: [],
      };
    }

    const durationMs = Date.now() - startedAt;

    if (params.messageId) {
      await this.prisma.aiToolCall.create({
        data: {
          messageId: params.messageId,
          toolName: params.toolName,
          argumentsJson: params.args as Prisma.InputJsonValue,
          resultSummary: result.data as Prisma.InputJsonValue,
          durationMs,
          isError: !result.ok,
        },
      });
    }

    return { ...result, durationMs };
  }

  private handleNavigateTo(args: Record<string, unknown>): Omit<ToolExecutionResult, 'durationMs'> {
    const route = typeof args.route === 'string' ? args.route.trim() : '';
    if (!isAllowedAppRoute(route)) {
      return {
        toolName: 'navigate_to',
        ok: false,
        data: {
          error: 'Requested route is not in the allowed application route allowlist',
          rejectedRoute: route,
        },
        actions: [],
      };
    }

    const label =
      typeof args.label === 'string' && args.label.trim().length > 0
        ? args.label.trim().slice(0, 80)
        : (ALLOWED_APP_ROUTES.get(route) ?? 'Открыть раздел');

    return {
      toolName: 'navigate_to',
      ok: true,
      data: { route, label },
      actions: [
        {
          type: 'NAVIGATE',
          title: label,
          route,
          payload: { route },
        },
      ],
    };
  }

  private async handleRecommendTrials(
    studentId: string,
    args: Record<string, unknown>,
  ): Promise<Omit<ToolExecutionResult, 'durationMs'>> {
    const limit =
      typeof args.limit === 'number' && args.limit >= 1 && args.limit <= 5
        ? Math.floor(args.limit)
        : 3;
    const skillTag = typeof args.skillTag === 'string' ? args.skillTag.trim().toLowerCase() : null;

    const completedEnrollments = await this.prisma.courseEnrollment.findMany({
      where: { studentId, status: 'COMPLETED' },
      select: { courseId: true },
    });
    const completedIds = completedEnrollments.map((e) => e.courseId);

    const courses = await this.prisma.course.findMany({
      where: {
        status: 'PUBLISHED',
        deletedAt: null,
        ...(completedIds.length > 0 ? { id: { notIn: completedIds } } : {}),
      },
      orderBy: [{ isProTrial: 'desc' }, { publishedAt: 'desc' }],
      take: 15,
      select: {
        id: true,
        title: true,
        shortDescription: true,
        level: true,
        durationHours: true,
        isProTrial: true,
        skillTags: true,
      },
    });

    const filtered = skillTag
      ? courses.filter((c) => JSON.stringify(c.skillTags).toLowerCase().includes(skillTag))
      : courses;
    const selected = (filtered.length > 0 ? filtered : courses).slice(0, limit);

    const items = selected.map((c) => ({
      id: c.id,
      title: c.title,
      shortDescription: c.shortDescription,
      level: c.level,
      durationHours: Number(c.durationHours),
      isProTrial: c.isProTrial,
      route: `/trials/${c.id}`,
    }));

    return {
      toolName: 'recommend_trials',
      ok: true,
      data: { count: items.length, trials: items },
      actions: items.map((item) => ({
        type: 'TRIAL_RECOMMENDATION',
        title: item.title,
        route: item.route,
        payload: item,
      })),
    };
  }

  private async handleExplainSpecialty(
    args: Record<string, unknown>,
  ): Promise<Omit<ToolExecutionResult, 'durationMs'>> {
    const specialtyId = typeof args.specialtyId === 'string' ? args.specialtyId.trim() : undefined;
    const query = typeof args.query === 'string' ? args.query.trim() : undefined;

    const specialty = specialtyId
      ? await this.prisma.specialty.findFirst({
          where: { id: specialtyId, isActive: true, deletedAt: null },
          include: {
            passingScores: { orderBy: { year: 'desc' }, take: 6 },
          },
        })
      : await this.prisma.specialty.findFirst({
          where: {
            isActive: true,
            deletedAt: null,
            ...(query
              ? {
                  OR: [
                    { code: { contains: query, mode: 'insensitive' } },
                    { title: { contains: query, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          include: {
            passingScores: { orderBy: { year: 'desc' }, take: 6 },
          },
        });

    if (!specialty) {
      return {
        toolName: 'explain_specialty',
        ok: false,
        data: { error: 'Специальность не найдена в каталоге ГУАП' },
        actions: [],
      };
    }

    const summary = {
      id: specialty.id,
      code: specialty.code,
      title: specialty.title,
      level: specialty.level,
      instituteName: specialty.instituteName,
      durationYears: Number(specialty.durationYears),
      requiredExams: specialty.requiredExams,
      keySkills: specialty.keySkills,
      averageJuniorSalaryRub: specialty.averageJuniorSalaryRub,
      passingScores: specialty.passingScores.map((ps) => ({
        year: ps.year,
        baseGrade: ps.baseGrade,
        fundingType: ps.fundingType,
        studyForm: ps.studyForm,
        passingScore: Number(ps.passingScore),
        placesCount: ps.placesCount,
      })),
    };

    return {
      toolName: 'explain_specialty',
      ok: true,
      data: summary,
      actions: [
        {
          type: 'SPECIALTY_CARD',
          title: `${specialty.code} ${specialty.title}`,
          route: `/specialties/${specialty.id}`,
          payload: summary,
        },
      ],
    };
  }

  private async handleCheckAdmissionChances(
    studentId: string,
    args: Record<string, unknown>,
  ): Promise<Omit<ToolExecutionResult, 'durationMs'>> {
    const profile = await this.prisma.studentProfile.findUnique({
      where: { userId: studentId },
      select: { educationStage: true, gpaOrExamScore: true },
    });

    const baseGrade =
      args.baseGrade === 'GRADE_9' || args.baseGrade === 'GRADE_11'
        ? args.baseGrade
        : profile?.educationStage === 'SCHOOL_9'
          ? 'GRADE_9'
          : 'GRADE_11';

    const studentScore =
      typeof args.score === 'number' && Number.isFinite(args.score)
        ? args.score
        : profile
          ? Number(profile.gpaOrExamScore)
          : 0;

    const specialtyId = typeof args.specialtyId === 'string' ? args.specialtyId : undefined;

    const scores = await this.prisma.specialtyPassingScore.findMany({
      where: {
        baseGrade,
        ...(specialtyId ? { specialtyId } : {}),
        specialty: { isActive: true, deletedAt: null },
      },
      orderBy: [{ year: 'desc' }, { passingScore: 'asc' }],
      take: 8,
      include: {
        specialty: {
          select: { id: true, code: true, title: true, level: true },
        },
      },
    });

    const evaluations = scores.map((ps) => {
      const cutoff = Number(ps.passingScore);
      const diff = Number((studentScore - cutoff).toFixed(2));
      const chance =
        studentScore <= 0 ? 'UNKNOWN' : diff >= 0 ? 'HIGH' : diff >= -0.3 ? 'MEDIUM' : 'LOW';
      return {
        specialtyId: ps.specialty.id,
        code: ps.specialty.code,
        title: ps.specialty.title,
        year: ps.year,
        baseGrade: ps.baseGrade,
        fundingType: ps.fundingType,
        passingScore: cutoff,
        studentScore,
        diff,
        chance,
      };
    });

    return {
      toolName: 'check_admission_chances',
      ok: true,
      data: { baseGrade, studentScore, evaluations },
      actions: [
        {
          type: 'ADMISSION_CHECK',
          title: 'Калькулятор поступления ГУАП',
          route: '/admission/calculator',
          payload: { baseGrade, studentScore, count: evaluations.length },
        },
      ],
    };
  }

  private async handleGetSalaryOutlook(
    args: Record<string, unknown>,
  ): Promise<Omit<ToolExecutionResult, 'durationMs'>> {
    const specialtyCode =
      typeof args.specialtyCode === 'string' ? args.specialtyCode.trim() : undefined;

    const [snapshot, specialties] = await Promise.all([
      this.prisma.marketAnalyticsSnapshot.findFirst({
        orderBy: { snapshotDate: 'desc' },
      }),
      this.prisma.specialty.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          ...(specialtyCode ? { code: { contains: specialtyCode, mode: 'insensitive' } } : {}),
        },
        orderBy: { averageJuniorSalaryRub: 'desc' },
        take: 5,
        select: {
          id: true,
          code: true,
          title: true,
          averageJuniorSalaryRub: true,
        },
      }),
    ]);

    const data = {
      region: snapshot?.region ?? 'Санкт-Петербург',
      snapshotDate: snapshot?.snapshotDate.toISOString().slice(0, 10) ?? null,
      topDemandTracks: snapshot?.topDemandTracks ?? [],
      specialtiesSalaryRub: specialties,
    };

    return {
      toolName: 'get_salary_outlook',
      ok: true,
      data,
      actions: [
        {
          type: 'SALARY_OUTLOOK',
          title: 'Аналитика рынка труда',
          route: '/career/market',
          payload: data,
        },
      ],
    };
  }

  private async handleBuildSkillPlan(
    studentId: string,
    args: Record<string, unknown>,
  ): Promise<Omit<ToolExecutionResult, 'durationMs'>> {
    const [skillProfile, roadmap, recommendedCourses] = await Promise.all([
      this.prisma.studentSkillProfile.findUnique({ where: { studentId } }),
      this.prisma.careerRoadmap.findUnique({
        where: { studentId },
        include: { steps: { orderBy: { orderIndex: 'asc' }, take: 5 } },
      }),
      this.prisma.course.findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        orderBy: [{ isProTrial: 'desc' }, { publishedAt: 'desc' }],
        take: 3,
        select: { id: true, title: true, durationHours: true, skillTags: true },
      }),
    ]);

    const targetSpecialtyId =
      typeof args.targetSpecialtyId === 'string'
        ? args.targetSpecialtyId
        : (roadmap?.currentGoalSpecialtyId ?? undefined);

    const targetSpecialty = targetSpecialtyId
      ? await this.prisma.specialty.findFirst({
          where: { id: targetSpecialtyId, deletedAt: null },
          select: { id: true, code: true, title: true, keySkills: true },
        })
      : null;

    const steps = [
      {
        week: 1,
        title: 'Закрепление базового профиля навыков',
        action: skillProfile
          ? 'Разобрать сильные и развиваемые компетенции из последней диагностики'
          : 'Пройти полную профориентационную диагностику ГУАП',
        route: skillProfile ? '/diagnostics/results' : '/diagnostics',
      },
      ...recommendedCourses.map((course, idx) => ({
        week: idx + 2,
        title: `Пройти профпробу «${course.title}»`,
        action: `Выполнить практическое задание (${Number(course.durationHours)} ч.)`,
        route: `/trials/${course.id}`,
      })),
    ];

    const plan = {
      targetSpecialty,
      dominantTracks: skillProfile?.dominantTracks ?? [],
      steps,
    };

    return {
      toolName: 'build_skill_plan',
      ok: true,
      data: plan,
      actions: [
        {
          type: 'SKILL_PLAN',
          title: 'Персональный план развития навыков',
          route: '/roadmap',
          payload: plan,
        },
      ],
    };
  }

  private async handleGetDiagnosticSummary(
    studentId: string,
  ): Promise<Omit<ToolExecutionResult, 'durationMs'>> {
    const [latest, skillProfile] = await Promise.all([
      this.prisma.diagnosticResult.findFirst({
        where: { studentId },
        orderBy: { calculatedAt: 'desc' },
      }),
      this.prisma.studentSkillProfile.findUnique({ where: { studentId } }),
    ]);

    if (!latest) {
      return {
        toolName: 'get_diagnostic_summary',
        ok: true,
        data: { hasResult: false, message: 'Студент ещё не завершил диагностику' },
        actions: [
          {
            type: 'NAVIGATE',
            title: 'Пройти диагностику',
            route: '/diagnostics',
            payload: { route: '/diagnostics' },
          },
        ],
      };
    }

    const summary = {
      hasResult: true,
      resultId: latest.id,
      summary: latest.summary,
      dominantTracks: latest.dominantTracks,
      hardSkills: skillProfile?.hardSkills ?? [],
      softSkills: skillProfile?.softSkills ?? [],
      calculatedAt: latest.calculatedAt.toISOString(),
    };

    return {
      toolName: 'get_diagnostic_summary',
      ok: true,
      data: summary,
      actions: [
        {
          type: 'DIAGNOSTIC_SUMMARY',
          title: 'Результаты диагностики',
          route: '/diagnostics/results',
          payload: summary,
        },
      ],
    };
  }

  private async handleGetLearningProgress(
    studentId: string,
  ): Promise<Omit<ToolExecutionResult, 'durationMs'>> {
    const [profile, streak, enrollments, certificatesCount, roadmap] = await Promise.all([
      this.prisma.studentProfile.findUnique({
        where: { userId: studentId },
        select: { xp: true, level: true, enrollmentStatus: true },
      }),
      this.prisma.studentStreak.findUnique({ where: { studentId } }),
      this.prisma.courseEnrollment.findMany({
        where: { studentId },
        select: { status: true, progressPercent: true },
      }),
      this.prisma.certificate.count({ where: { studentId } }),
      this.prisma.careerRoadmap.findUnique({
        where: { studentId },
        select: { currentGoalTitle: true, completionPercent: true },
      }),
    ]);

    const data = {
      xp: profile?.xp ?? 0,
      level: profile?.level ?? 1,
      enrollmentStatus: profile?.enrollmentStatus ?? 'NOT_APPLIED',
      currentStreakDays: streak?.currentStreakDays ?? 0,
      longestStreakDays: streak?.longestStreakDays ?? 0,
      coursesInProgress: enrollments.filter((e) => e.status === 'IN_PROGRESS').length,
      coursesCompleted: enrollments.filter((e) => e.status === 'COMPLETED').length,
      certificatesCount,
      roadmapGoal: roadmap?.currentGoalTitle ?? null,
      roadmapCompletionPercent: roadmap?.completionPercent ?? 0,
    };

    return {
      toolName: 'get_learning_progress',
      ok: true,
      data,
      actions: [
        {
          type: 'LEARNING_PROGRESS',
          title: 'Мой прогресс и траектория',
          route: '/roadmap',
          payload: data,
        },
      ],
    };
  }

  private handleSearchPlatformHelp(
    args: Record<string, unknown>,
  ): Omit<ToolExecutionResult, 'durationMs'> {
    const query = typeof args.query === 'string' ? args.query.trim() : '';
    const matches = searchPlatformKnowledge(query);
    return {
      toolName: 'search_platform_help',
      ok: true,
      data: {
        query,
        found: matches.length,
        articles: matches.map((entry) => ({
          id: entry.id,
          title: entry.title,
          route: entry.route,
          steps: entry.steps,
          notes: entry.notes ?? null,
        })),
      },
      actions: matches.slice(0, 2).map((entry) => ({
        type: 'NAVIGATE' as const,
        title: ALLOWED_APP_ROUTES.get(entry.route) ?? entry.title,
        route: entry.route,
        payload: { route: entry.route, helpId: entry.id },
      })),
    };
  }
}
