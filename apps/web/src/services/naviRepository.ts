import type { AiChatMessage, AiChatThread, AiStructuredPlanItem } from '@career-nav/shared-types';
import { z } from 'zod';
import { env } from '@/config/env';
import { useAuthStore } from '@/store/authStore';
import { apiClient } from './apiClient';

const conversationSchema = z.object({
  id: z.string(),
  title: z.string(),
  lastMessagePreview: z.string().nullable().optional(),
  updatedAt: z.string(),
});
const messageSchema = z.object({
  id: z.string(),
  conversationId: z.string().optional(),
  threadId: z.string().optional(),
  sender: z.enum(['USER', 'ASSISTANT']),
  content: z.string(),
  status: z.enum(['SENT', 'GENERATING', 'ERROR']).optional(),
  createdAt: z.string(),
  latencyMs: z.number().optional(),
});
const conversationDetailSchema = conversationSchema.extend({ messages: z.array(messageSchema) });
const actionSchema = z.object({
  type: z.string(),
  title: z.string(),
  route: z.string().optional(),
  payload: z.record(z.unknown()).optional(),
});
const chatResponseSchema = z.object({
  conversationId: z.string(),
  userMessageId: z.string(),
  assistantMessageId: z.string(),
  reply: z.string(),
  actions: z.array(actionSchema).optional(),
  latencyMs: z.number().optional(),
});

function isMockSession() {
  const session = useAuthStore.getState().session;
  return session?.source === 'mock' || (!session && env.dataSource === 'mock');
}

let mockThreadId = 'mock-navi-thread';
let mockMessages: AiChatMessage[] = [
  {
    id: 'mock-navi-welcome',
    threadId: mockThreadId,
    sender: 'ASSISTANT',
    content:
      'Привет! Я Нави — консультант Колледжа ГУАП. Помогу выбрать специальность, оценить шансы по аттестату и составить следующий шаг.',
    status: 'SENT',
    createdAt: '2026-12-05T12:00:00.000Z',
  },
];

function mapThread(raw: z.infer<typeof conversationSchema>): AiChatThread {
  return {
    id: raw.id,
    studentId: 'current-student',
    title: raw.title,
    lastMessagePreview: raw.lastMessagePreview ?? '',
    updatedAt: raw.updatedAt,
  };
}
function mapMessage(raw: z.infer<typeof messageSchema>, fallbackThreadId: string): AiChatMessage {
  return {
    id: raw.id,
    threadId: raw.threadId ?? raw.conversationId ?? fallbackThreadId,
    sender: raw.sender,
    content: raw.content,
    status: raw.status ?? 'SENT',
    createdAt: raw.createdAt,
    latencyMs: raw.latencyMs,
  };
}
function mapRoute(route?: string): string | undefined {
  if (!route) return undefined;
  const routes: Record<string, string> = {
    '/home': '/student',
    '/diagnostics': '/student/diagnostics',
    '/diagnostics/results': '/student/diagnostics/results',
    '/trials': '/student/trials',
    '/specialties': '/student/specialties',
    '/admission/calculator': '/student/calculator',
    '/roadmap': '/student/roadmap',
    '/profile': '/student/profile',
    '/achievements': '/student/achievements',
    '/ai': '/student/navi',
  };
  return routes[route] ?? (route.startsWith('/student/') ? route : undefined);
}

export const naviRepository = {
  async loadLatest(
    signal?: AbortSignal,
  ): Promise<{ thread: AiChatThread | null; messages: AiChatMessage[] }> {
    if (isMockSession())
      return {
        thread: {
          id: mockThreadId,
          studentId: 'current-student',
          title: 'Диалог с Нави',
          lastMessagePreview: mockMessages.at(-1)?.content ?? '',
          updatedAt: mockMessages.at(-1)?.createdAt ?? new Date().toISOString(),
        },
        messages: [...mockMessages],
      };
    const threads = await apiClient.request('/ai/conversations', z.array(conversationSchema), {
      signal,
    });
    const latest = threads[0];
    if (!latest) return { thread: null, messages: [] };
    const detail = await apiClient.request(
      `/ai/conversations/${encodeURIComponent(latest.id)}`,
      conversationDetailSchema,
      { signal },
    );
    return {
      thread: mapThread(latest),
      messages: detail.messages.map((message) => mapMessage(message, latest.id)),
    };
  },
  async sendMessage(
    message: string,
    conversationId?: string,
  ): Promise<{ threadId: string; userMessage: AiChatMessage; assistantMessage: AiChatMessage }> {
    const createdAt = new Date().toISOString();
    if (isMockSession()) {
      const userMessage: AiChatMessage = {
        id: `mock-user-${Date.now()}`,
        threadId: mockThreadId,
        sender: 'USER',
        content: message,
        status: 'SENT',
        createdAt,
      };
      const assistantMessage: AiChatMessage = {
        id: `mock-assistant-${Date.now()}`,
        threadId: mockThreadId,
        sender: 'ASSISTANT',
        content:
          'Разберём это вместе. Начните с калькулятора аттестата, затем сравните специальности и сохраните подходящие направления.',
        structuredPlan: [
          {
            order: 1,
            title: 'Открыть калькулятор аттестата',
            timeframe: 'Сейчас',
            actionRoute: '/student/calculator',
          },
          {
            order: 2,
            title: 'Сравнить специальности СПО',
            timeframe: 'После расчёта',
            actionRoute: '/student/specialties',
          },
        ],
        status: 'SENT',
        latencyMs: 350,
        createdAt,
      };
      mockMessages = [...mockMessages, userMessage, assistantMessage];
      return { threadId: mockThreadId, userMessage, assistantMessage };
    }
    const response = await apiClient.request('/ai/chat', chatResponseSchema, {
      method: 'POST',
      body: { conversationId, message },
    });
    const plan: AiStructuredPlanItem[] = (response.actions ?? []).map((action, index) => ({
      order: index + 1,
      title: action.title,
      timeframe: index === 0 ? 'Сейчас' : 'Следующий шаг',
      actionRoute: mapRoute(action.route),
    }));
    return {
      threadId: response.conversationId,
      userMessage: {
        id: response.userMessageId,
        threadId: response.conversationId,
        sender: 'USER',
        content: message,
        status: 'SENT',
        createdAt,
      },
      assistantMessage: {
        id: response.assistantMessageId,
        threadId: response.conversationId,
        sender: 'ASSISTANT',
        content: response.reply,
        structuredPlan: plan,
        status: 'SENT',
        latencyMs: response.latencyMs,
        createdAt: new Date().toISOString(),
      },
    };
  },
  async clear(threadId?: string): Promise<void> {
    if (isMockSession()) {
      mockThreadId = `mock-navi-thread-${Date.now()}`;
      mockMessages = [];
      return;
    }
    if (threadId)
      await apiClient.request(`/ai/conversations/${encodeURIComponent(threadId)}`, z.unknown(), {
        method: 'DELETE',
      });
  },
};
