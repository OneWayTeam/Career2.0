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
const actionSchema = z.object({
  type: z.string(),
  title: z.string(),
  route: z.string().optional(),
  payload: z.record(z.unknown()).optional(),
});
const messageSchema = z.object({
  id: z.string(),
  conversationId: z.string().optional(),
  threadId: z.string().optional(),
  sender: z.enum(['USER', 'ASSISTANT', 'SYSTEM']),
  content: z.string(),
  structuredPlan: z.unknown().optional(),
  status: z.enum(['SENT', 'GENERATING', 'ERROR']).optional(),
  createdAt: z.string(),
  latencyMs: z.number().nullable().optional(),
});
const conversationDetailSchema = conversationSchema.extend({ messages: z.array(messageSchema) });
const chatResponseSchema = z.object({
  conversationId: z.string(),
  userMessageId: z.string(),
  assistantMessageId: z.string(),
  reply: z.string(),
  actions: z.array(actionSchema).optional(),
  latencyMs: z.number().optional(),
});

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAVI_CHAT_TIMEOUT_MS = 60_000;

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
function mapActionSubtitle(action: z.infer<typeof actionSchema>, index: number): string {
  switch (action.type) {
    case 'TRIAL_RECOMMENDATION':
      return 'Онлайн-профпроба';
    case 'SPECIALTY_CARD':
      return 'Специальность Колледжа ГУАП';
    case 'ADMISSION_CHECK':
      return 'Расчёт шансов по аттестату';
    case 'SALARY_OUTLOOK':
      return 'Рынок труда и зарплаты';
    case 'SKILL_PLAN':
      return 'План развития навыков';
    case 'DIAGNOSTIC_SUMMARY':
      return 'Результаты диагностики';
    case 'LEARNING_PROGRESS':
      return 'Карьерный маршрут';
    case 'NAVIGATE':
      return 'Быстрый переход';
    default:
      return index === 0 ? 'Сейчас' : 'Следующий шаг';
  }
}

function mapActionsToPlan(actions: Array<z.infer<typeof actionSchema>>): AiStructuredPlanItem[] {
  const seen = new Set<string>();
  const plan: AiStructuredPlanItem[] = [];
  actions.forEach((action, index) => {
    const mappedRoute = mapRoute(action.route);
    const dedupeKey = `${mappedRoute ?? ''}|${action.title}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    plan.push({
      order: plan.length + 1,
      title: action.title,
      timeframe: mapActionSubtitle(action, index),
      actionRoute: mappedRoute,
    });
  });
  return plan;
}

function extractPersistedPlan(raw: unknown): AiStructuredPlanItem[] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const actionsWrap = z.object({ actions: z.array(actionSchema) }).safeParse(raw);
  if (actionsWrap.success && actionsWrap.data.actions.length > 0) {
    return mapActionsToPlan(actionsWrap.data.actions);
  }
  return undefined;
}

function mapMessage(raw: z.infer<typeof messageSchema>, fallbackThreadId: string): AiChatMessage {
  return {
    id: raw.id,
    threadId: raw.threadId ?? raw.conversationId ?? fallbackThreadId,
    sender: raw.sender === 'USER' ? 'USER' : 'ASSISTANT',
    content: raw.content,
    structuredPlan: extractPersistedPlan(raw.structuredPlan),
    status: raw.status ?? 'SENT',
    createdAt: raw.createdAt,
    latencyMs: raw.latencyMs ?? undefined,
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
    '/admission/analytics': '/student/admission-analytics',
    '/matching': '/student/matching',
    '/skills': '/student/skills',
    '/roadmap': '/student/roadmap',
    '/profile': '/student/profile',
    '/achievements': '/student/achievements',
    '/notifications': '/student/notifications',
    '/settings': '/student/settings',
    '/more': '/student/more',
    '/ai': '/student/navi',
  };
  if (routes[route]) return routes[route];
  if (route.startsWith('/trials/')) return `/student${route}`;
  if (route.startsWith('/specialties/')) return `/student${route}`;
  return route.startsWith('/student/') ? route : undefined;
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
    const safeConversationId =
      conversationId && UUID_PATTERN.test(conversationId) ? conversationId : undefined;
    const response = await apiClient.request('/ai/chat', chatResponseSchema, {
      method: 'POST',
      body: { conversationId: safeConversationId, message },
      timeoutMs: NAVI_CHAT_TIMEOUT_MS,
    });
    const plan = mapActionsToPlan(response.actions ?? []);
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
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const ids = new Set<string>();
    if (threadId && uuidPattern.test(threadId)) {
      ids.add(threadId);
    }
    try {
      const threads = await apiClient.request('/ai/conversations', z.array(conversationSchema));
      for (const thread of threads) {
        if (uuidPattern.test(thread.id)) ids.add(thread.id);
      }
    } catch {
      if (ids.size === 0) throw new Error('Не удалось получить список диалогов для очистки.');
    }
    await Promise.all(
      [...ids].map(async (id) => {
        try {
          await apiClient.request(`/ai/conversations/${encodeURIComponent(id)}`, z.unknown(), {
            method: 'DELETE',
          });
        } catch (error) {
          if (
            error &&
            typeof error === 'object' &&
            'statusCode' in error &&
            error.statusCode === 404
          ) {
            return;
          }
          throw error;
        }
      }),
    );
  },
};
