import { ApiError, type AiAssistantRepository } from '@career-nav/api-contracts';
import type { AiChatMessage, AiChatThread, AiStructuredPlanItem } from '@career-nav/shared-types';
import { aiPromptSchema, type AiPromptInput } from '@career-nav/shared-validation';
import { getActiveStudentId, getMockDb, nextMockId } from './seedData';

function cloneMessage(msg: AiChatMessage): AiChatMessage {
  return {
    ...msg,
    structuredPlan: msg.structuredPlan?.map((item) => ({ ...item })),
  };
}

function buildContextualNaviResponse(
  prompt: string,
  studentId: string,
): { content: string; plan: AiStructuredPlanItem[] } {
  const db = getMockDb();
  const profile = db.studentProfiles[studentId];
  const latestDiag = [...db.diagnosticResults].reverse().find((r) => r.studentId === studentId);
  const lower = prompt.toLowerCase();

  const rawScore = profile?.gpaOrExamScore;
  const normalizedGpa =
    rawScore && rawScore > 0
      ? rawScore <= 5
        ? rawScore
        : Math.min(5, Math.max(3.4, 3.4 + ((rawScore - 170) / 110) * 1.4))
      : 4.65;
  const scoreHint = `${normalizedGpa.toFixed(2)} по аттестату`;
  const dominantHint = latestDiag?.skillProfile.dominantTracks[0] ?? 'Алгоритмы и программирование';

  if (
    lower.includes('аттестат') ||
    lower.includes('спо') ||
    lower.includes('колледж') ||
    lower.includes('балл') ||
    lower.includes('поступ')
  ) {
    return {
      content: `С учётом вашего среднего балла (${scoreHint}) и ведущей компетенции «${dominantHint}» оптимальная стратегия для Колледжа ГУАП (СПО, 3.00–5.00) — выбрать 3 приоритетные специальности: **09.02.07 «Информационные системы и программирование»** (бюджет 4.68 / контракт 3.85), **10.02.05 «Обеспечение информационной безопасности АС»** (4.62 / 3.80) и **15.02.10 «Мехатроника и робототехника»** (4.48 / 3.70). При равенстве среднего балла учитывается аттестат с отличием (+0.05).`,
      plan: [
        {
          order: 1,
          title: 'Рассчитать шансы на бюджет и контракт по среднему баллу аттестата',
          timeframe: 'Сегодня (10 мин)',
          actionRoute: 'AdmissionCalculator',
        },
        {
          order: 2,
          title: 'Сравнить специальности Колледжа ГУАП (09.02.07, 10.02.05, 15.02.10)',
          timeframe: 'На этой неделе',
          actionRoute: 'Specialties',
        },
        {
          order: 3,
          title: 'Получить сертификат профильной профпробы Колледжа ГУАП для портфолио',
          timeframe: 'В течение 2 недель',
          actionRoute: 'Trials',
        },
      ],
    };
  }

  if (
    lower.includes('стажир') ||
    lower.includes('ваканс') ||
    lower.includes('работ') ||
    lower.includes('геоскан')
  ) {
    return {
      content: `Индустриальные партнёры ГУАП (АО «Геоскан», НПП «Радар ммс», Группа ЦРТ, Яндекс) активно открывают стажировки с гибким графиком от 20 часов в неделю. Для отклика на витрине вакансий важно иметь подтверждённый статус абитуриента/студента и хотя бы 1–2 завершённые практические пробы.`,
      plan: [
        {
          order: 1,
          title: 'Завершить практическое задание профпробы с проверкой преподавателя',
          timeframe: 'До конца недели',
          actionRoute: 'Trials',
        },
        {
          order: 2,
          title: 'Проверить статус подтверждения поступления',
          timeframe: 'За 5 минут',
          actionRoute: 'AdmissionAnalytics',
        },
        {
          order: 3,
          title: 'Сохранить подходящие стажировки в избранное и изучить стек требований',
          timeframe: 'В любое время',
          actionRoute: 'Vacancies',
        },
      ],
    };
  }

  return {
    content: `Я проанализировал ваш профиль в Карьерном навигаторе ГУАП (ведущий трек — «${dominantHint}»). Рекомендую закрепить теорию на короткой практической профпробе кафедры ГУАП, чтобы увидеть реальные задачи специальности ещё до начала семестра.`,
    plan: [
      {
        order: 1,
        title: 'Обновить карту навыков или изучить разбор диагностики',
        timeframe: '15 минут',
        actionRoute: 'DiagnosticResults',
      },
      {
        order: 2,
        title: 'Пройти рекомендованную профпробу по вашему ведущему треку',
        timeframe: '3–5 часов',
        actionRoute: 'Trials',
      },
      {
        order: 3,
        title: 'Сверить прогресс в личной траектории развития',
        timeframe: 'Регулярно',
        actionRoute: 'Roadmap',
      },
    ],
  };
}

export const mockAiAssistantRepository: AiAssistantRepository = {
  async listThreads(): Promise<AiChatThread[]> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    return db.aiThreads
      .filter((t) => t.studentId === studentId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((t) => ({ ...t }));
  },

  async getThreadMessages(threadId: string): Promise<AiChatMessage[]> {
    const db = getMockDb();
    const thread = db.aiThreads.find((t) => t.id === threadId);
    if (!thread) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Диалог с ассистентом «Нави» не найден',
        statusCode: 404,
      });
    }

    return db.aiMessages
      .filter((m) => m.threadId === threadId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(cloneMessage);
  },

  async sendMessage(input: AiPromptInput): Promise<{
    thread: AiChatThread;
    userMessage: AiChatMessage;
    assistantMessage: AiChatMessage;
  }> {
    const parsed = aiPromptSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Введите вопрос для ассистента «Нави»',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const studentId = getActiveStudentId();
    const userCreatedAt = new Date().toISOString();
    const assistantCreatedAt = new Date(Date.now() + 1).toISOString();

    let thread = parsed.data.threadId
      ? db.aiThreads.find((t) => t.id === parsed.data.threadId)
      : undefined;

    if (!thread) {
      const shortTitle =
        parsed.data.prompt.length > 52
          ? `${parsed.data.prompt.slice(0, 52).trim()}…`
          : parsed.data.prompt;
      thread = {
        id: nextMockId('thread'),
        studentId,
        title: shortTitle,
        lastMessagePreview: '',
        updatedAt: assistantCreatedAt,
      };
      db.aiThreads.unshift(thread);
    }

    const userMessage: AiChatMessage = {
      id: nextMockId('aimsg'),
      threadId: thread.id,
      sender: 'USER',
      content: parsed.data.prompt,
      status: 'SENT',
      createdAt: userCreatedAt,
    };

    const generated = buildContextualNaviResponse(parsed.data.prompt, studentId);
    const assistantMessage: AiChatMessage = {
      id: nextMockId('aimsg'),
      threadId: thread.id,
      sender: 'ASSISTANT',
      content: generated.content,
      structuredPlan: generated.plan,
      status: 'SENT',
      latencyMs: 520,
      createdAt: assistantCreatedAt,
    };

    db.aiMessages.push(userMessage, assistantMessage);
    thread.lastMessagePreview = generated.content.slice(0, 110);
    thread.updatedAt = assistantCreatedAt;

    return {
      thread: { ...thread },
      userMessage: cloneMessage(userMessage),
      assistantMessage: cloneMessage(assistantMessage),
    };
  },
};
