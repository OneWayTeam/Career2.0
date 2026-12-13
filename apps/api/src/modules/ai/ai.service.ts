import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { LlmProviderRegistry, type LlmMessage, type LlmProviderCode } from '../../integrations/llm';
import type { ChatRequestDto, CreateConversationDto } from './ai.dto';
import { AiPromptService } from './ai-prompt.service';
import { AiSafetyService } from './ai-safety.service';
import { AiToolsService, type AiActionCard } from './ai-tools.service';
import { sanitizeRussianAssistantReply } from './platform-knowledge';
import { StudentContextBuilder, stripSensitivePiiText } from './student-context.builder';

export interface AiChatResponse {
  conversationId: string;
  userMessageId: string;
  assistantMessageId: string;
  reply: string;
  actions: AiActionCard[];
  blocked: boolean;
  provider: LlmProviderCode;
  model: string;
  isMock: boolean;
  latencyMs: number;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface AiStreamEvent {
  type: 'meta' | 'delta' | 'actions' | 'done' | 'error';
  data: Record<string, unknown>;
}

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly llmRegistry: LlmProviderRegistry,
    private readonly contextBuilder: StudentContextBuilder,
    private readonly safetyService: AiSafetyService,
    private readonly promptService: AiPromptService,
    private readonly toolsService: AiToolsService,
  ) {}

  async listConversations(studentId: string) {
    return this.prisma.aiConversation.findMany({
      where: { studentId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        lastMessagePreview: true,
        messageCount: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async createConversation(studentId: string, dto: CreateConversationDto) {
    const title = dto.title?.trim() || 'Новый диалог с Нави';
    return this.prisma.aiConversation.create({
      data: {
        studentId,
        title,
      },
      select: {
        id: true,
        title: true,
        lastMessagePreview: true,
        messageCount: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async getConversation(studentId: string, conversationId: string) {
    const conversation = await this.prisma.aiConversation.findFirst({
      where: { id: conversationId, deletedAt: null },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
          include: {
            toolCalls: {
              select: {
                id: true,
                toolName: true,
                durationMs: true,
                isError: true,
              },
            },
          },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('AI conversation not found');
    }

    if (conversation.studentId !== studentId) {
      throw new ForbiddenException('Access to this AI conversation is denied');
    }

    return conversation;
  }

  async deleteConversation(studentId: string, conversationId: string) {
    const conversation = await this.prisma.aiConversation.findFirst({
      where: { id: conversationId, deletedAt: null },
      select: { id: true, studentId: true },
    });

    if (!conversation) {
      throw new NotFoundException('AI conversation not found');
    }

    if (conversation.studentId !== studentId) {
      throw new ForbiddenException('Access to this AI conversation is denied');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.aiMessage.deleteMany({ where: { conversationId } });
      await tx.aiConversation.update({
        where: { id: conversationId },
        data: {
          deletedAt: new Date(),
          messageCount: 0,
          lastMessagePreview: null,
        },
      });
    });

    return { deleted: true, conversationId };
  }

  private async resolveOrCreateConversation(
    studentId: string,
    conversationId: string | undefined,
    firstMessage: string,
  ): Promise<string> {
    if (conversationId) {
      const existing = await this.prisma.aiConversation.findFirst({
        where: { id: conversationId, deletedAt: null },
        select: { id: true, studentId: true },
      });
      if (!existing) {
        throw new NotFoundException('AI conversation not found');
      }
      if (existing.studentId !== studentId) {
        throw new ForbiddenException('Access to this AI conversation is denied');
      }
      return existing.id;
    }

    const title = stripSensitivePiiText(firstMessage).slice(0, 80) || 'Диалог с Нави';
    const created = await this.prisma.aiConversation.create({
      data: {
        studentId,
        title,
      },
      select: { id: true },
    });
    return created.id;
  }

  async chat(
    studentId: string,
    dto: ChatRequestDto,
    correlationId?: string,
  ): Promise<AiChatResponse> {
    const startedAt = Date.now();
    const conversationId = await this.resolveOrCreateConversation(
      studentId,
      dto.conversationId,
      dto.message,
    );

    const context = await this.contextBuilder.buildContext(studentId, conversationId);

    const safety = await this.safetyService.checkInput({
      userId: studentId,
      conversationId,
      text: dto.message,
      isMinor: context.isMinor,
    });

    const userMsg = await this.prisma.aiMessage.create({
      data: {
        conversationId,
        sender: 'USER',
        content: dto.message,
        status: 'SENT',
      },
      select: { id: true },
    });

    if (!safety.allowed) {
      const refusal = safety.refusalMessage ?? 'Запрос отклонён правилами безопасности.';
      const assistantMsg = await this.prisma.aiMessage.create({
        data: {
          conversationId,
          sender: 'ASSISTANT',
          content: refusal,
          status: 'SENT',
          provider: 'safety_guard',
          model: 'policy-v1',
          latencyMs: Date.now() - startedAt,
        },
        select: { id: true },
      });

      await this.prisma.aiConversation.update({
        where: { id: conversationId },
        data: {
          messageCount: { increment: 2 },
          lastMessagePreview: refusal.slice(0, 280),
        },
      });

      return {
        conversationId,
        userMessageId: userMsg.id,
        assistantMessageId: assistantMsg.id,
        reply: refusal,
        actions: [],
        blocked: true,
        provider: 'mock',
        model: 'safety-guard',
        isMock: true,
        latencyMs: Date.now() - startedAt,
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      };
    }

    const budget = await this.safetyService.checkDailyBudget(studentId);
    if (!budget.allowed) {
      throw new HttpException(
        {
          code: 'AI_DAILY_QUOTA_EXCEEDED',
          message: 'Дневной лимит обращений к ИИ-навигатору исчерпан. Попробуй завтра.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const { systemPrompt, modelConfig } = await this.promptService.composeNaviSystemPrompt(
      context.isMinor,
    );
    const contextPrompt = this.contextBuilder.formatContextForPrompt(context);

    const llmMessages: LlmMessage[] = [
      { role: 'system', content: `${systemPrompt}\n\n${contextPrompt}` },
      ...context.recentMessages.map((m) => ({
        role: (m.sender === 'USER' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.content,
      })),
      { role: 'user', content: stripSensitivePiiText(dto.message) },
    ];

    const tools = this.toolsService.getToolDefinitions();
    let completion = await this.llmRegistry.completeWithFallback(
      {
        messages: llmMessages,
        tools,
        temperature: modelConfig.temperature ?? 0.4,
        maxTokens: modelConfig.maxTokens ?? 1024,
        model: modelConfig.model,
      },
      dto.preferredProvider,
    );

    const actions: AiActionCard[] = [];
    const executedTools: Array<{
      toolName: string;
      args: Record<string, unknown>;
      data: Record<string, unknown>;
      durationMs: number;
      ok: boolean;
    }> = [];

    if (completion.toolCalls.length > 0) {
      llmMessages.push({
        role: 'assistant',
        content: completion.text,
        toolCalls: completion.toolCalls,
      });

      for (const tc of completion.toolCalls) {
        const toolResult = await this.toolsService.executeTool({
          toolName: tc.name,
          args: tc.arguments,
          studentId,
        });
        actions.push(...toolResult.actions);
        executedTools.push({
          toolName: tc.name,
          args: tc.arguments,
          data: toolResult.data,
          durationMs: toolResult.durationMs,
          ok: toolResult.ok,
        });

        llmMessages.push({
          role: 'tool',
          name: tc.name,
          toolCallId: tc.id,
          content: JSON.stringify(toolResult.data),
        });
      }

      llmMessages.push({
        role: 'system',
        content:
          'Данные инструментов получены выше. Дай финальный структурированный ответ пользователю строго на русском языке, используя полученные цифры и факты. Если сравниваешь показатели (навыки, баллы, зарплаты) — добавь блок ```chart с {"type":"bar","title":"...","items":[{"label":"...","value":...}]}. Не вызывай инструменты повторно.',
      });

      const secondPass = await this.llmRegistry.completeWithFallback(
        {
          messages: llmMessages,
          temperature: modelConfig.temperature ?? 0.3,
          maxTokens: modelConfig.maxTokens ?? 950,
          model: modelConfig.model,
        },
        dto.preferredProvider,
      );

      completion = {
        ...secondPass,
        usage: {
          promptTokens: completion.usage.promptTokens + secondPass.usage.promptTokens,
          completionTokens: completion.usage.completionTokens + secondPass.usage.completionTokens,
          totalTokens: completion.usage.totalTokens + secondPass.usage.totalTokens,
          estimatedCostUsd: Number(
            (completion.usage.estimatedCostUsd + secondPass.usage.estimatedCostUsd).toFixed(6),
          ),
        },
        latencyMs: completion.latencyMs + secondPass.latencyMs,
      };
    }

    const sanitizedReply = sanitizeRussianAssistantReply(completion.text);
    const replyText =
      sanitizedReply || 'Я подготовил для тебя рекомендации — посмотри карточки действий ниже.';

    const assistantMsg = await this.prisma.aiMessage.create({
      data: {
        conversationId,
        sender: 'ASSISTANT',
        content: replyText,
        structuredPlan:
          actions.length > 0 ? ({ actions } as unknown as Prisma.InputJsonValue) : undefined,
        status: 'SENT',
        provider: completion.provider,
        model: completion.model,
        latencyMs: completion.latencyMs,
      },
      select: { id: true },
    });

    if (executedTools.length > 0) {
      await this.prisma.aiToolCall.createMany({
        data: executedTools.map((t) => ({
          messageId: assistantMsg.id,
          toolName: t.toolName,
          argumentsJson: t.args as Prisma.InputJsonValue,
          resultSummary: t.data as Prisma.InputJsonValue,
          durationMs: t.durationMs,
          isError: !t.ok,
        })),
      });
    }

    await Promise.all([
      this.prisma.aiConversation.update({
        where: { id: conversationId },
        data: {
          messageCount: { increment: 2 },
          lastMessagePreview: replyText.slice(0, 280),
        },
      }),
      this.prisma.aiUsageLog.create({
        data: {
          userId: studentId,
          purpose: 'NAVI_CHAT',
          provider: completion.provider,
          model: completion.model,
          promptTokens: completion.usage.promptTokens,
          completionTokens: completion.usage.completionTokens,
          totalTokens: completion.usage.totalTokens,
          estimatedCostUsd: completion.usage.estimatedCostUsd,
          latencyMs: completion.latencyMs,
          status: 'SUCCESS',
          correlationId: correlationId ?? null,
        },
      }),
    ]);

    return {
      conversationId,
      userMessageId: userMsg.id,
      assistantMessageId: assistantMsg.id,
      reply: replyText,
      actions,
      blocked: false,
      provider: completion.provider,
      model: completion.model,
      isMock: completion.isMock,
      latencyMs: Date.now() - startedAt,
      usage: {
        promptTokens: completion.usage.promptTokens,
        completionTokens: completion.usage.completionTokens,
        totalTokens: completion.usage.totalTokens,
      },
    };
  }

  async *streamChat(
    studentId: string,
    dto: ChatRequestDto,
    correlationId?: string,
  ): AsyncGenerator<AiStreamEvent, void, unknown> {
    const result = await this.chat(studentId, dto, correlationId);

    yield {
      type: 'meta',
      data: {
        conversationId: result.conversationId,
        provider: result.provider,
        model: result.model,
        isMock: result.isMock,
        blocked: result.blocked,
      },
    };

    const chunks = result.reply.split(/(\s+)/);
    for (const chunk of chunks) {
      if (chunk) {
        yield {
          type: 'delta',
          data: { delta: chunk },
        };
      }
    }

    if (result.actions.length > 0) {
      yield {
        type: 'actions',
        data: { actions: result.actions },
      };
    }

    yield {
      type: 'done',
      data: {
        conversationId: result.conversationId,
        assistantMessageId: result.assistantMessageId,
        usage: result.usage,
        latencyMs: result.latencyMs,
      },
    };
  }

  async getSkillPlan(studentId: string) {
    const result = await this.toolsService.executeTool({
      toolName: 'build_skill_plan',
      args: {},
      studentId,
    });
    return {
      plan: result.data,
      actions: result.actions,
    };
  }

  async getUsage(userId: string) {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const [todayAgg, totalAgg, recentLogs] = await Promise.all([
      this.prisma.aiUsageLog.aggregate({
        where: { userId, createdAt: { gte: startOfDay } },
        _count: { id: true },
        _sum: { promptTokens: true, completionTokens: true, totalTokens: true },
      }),
      this.prisma.aiUsageLog.aggregate({
        where: { userId },
        _count: { id: true },
        _sum: { promptTokens: true, completionTokens: true, totalTokens: true },
      }),
      this.prisma.aiUsageLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          purpose: true,
          provider: true,
          model: true,
          totalTokens: true,
          latencyMs: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      today: {
        requests: todayAgg._count.id,
        promptTokens: todayAgg._sum.promptTokens ?? 0,
        completionTokens: todayAgg._sum.completionTokens ?? 0,
        totalTokens: todayAgg._sum.totalTokens ?? 0,
      },
      allTime: {
        requests: totalAgg._count.id,
        promptTokens: totalAgg._sum.promptTokens ?? 0,
        completionTokens: totalAgg._sum.completionTokens ?? 0,
        totalTokens: totalAgg._sum.totalTokens ?? 0,
      },
      recentLogs,
    };
  }

  async getMemory(studentId: string) {
    return this.prisma.aiUserMemory.findMany({
      where: { studentId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        memoryKey: true,
        memoryValue: true,
        confidence: true,
        sourceConversationId: true,
        updatedAt: true,
      },
    });
  }

  async deleteMemory(studentId: string, factId: string) {
    if (!factId) {
      throw new BadRequestException('Memory fact ID is required');
    }

    const fact = await this.prisma.aiUserMemory.findUnique({
      where: { id: factId },
      select: { id: true, studentId: true },
    });

    if (!fact) {
      throw new NotFoundException('Memory fact not found');
    }

    if (fact.studentId !== studentId) {
      throw new ForbiddenException('Access to this memory fact is denied');
    }

    await this.prisma.aiUserMemory.delete({ where: { id: factId } });
    return { deleted: true, factId };
  }
}
