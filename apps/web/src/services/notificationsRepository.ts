import { z } from 'zod';
import { apiClient } from './apiClient';
import { useAuthStore } from '@/store/authStore';

export const notificationCategorySchema = z.enum([
  'LEARNING',
  'ADMISSION',
  'PARENT_CONSENT',
  'SYSTEM',
]);
export type WebNotificationCategory = z.infer<typeof notificationCategorySchema>;

export const notificationStatusSchema = z.enum(['UNREAD', 'READ', 'ACTION_REQUIRED']);
export type WebNotificationStatus = z.infer<typeof notificationStatusSchema>;

export const notificationSchema = z.object({
  id: z.string(),
  category: notificationCategorySchema,
  status: notificationStatusSchema,
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
  readAt: z.string().nullable().optional(),
});
export type WebNotificationItem = z.infer<typeof notificationSchema>;

export const notificationsPaginationSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});
export type WebNotificationsPagination = z.infer<typeof notificationsPaginationSchema>;

export const notificationsListSchema = z.object({
  items: z.array(notificationSchema),
  unreadCount: z.number().int().nonnegative(),
  pagination: notificationsPaginationSchema.optional(),
});

export const notificationPreferencesSchema = z.object({
  learning: z.boolean(),
  admission: z.boolean(),
  parentConsent: z.boolean(),
  system: z.boolean(),
  pushEnabled: z.boolean(),
  emailEnabled: z.boolean(),
});
export type WebNotificationPreferences = z.infer<typeof notificationPreferencesSchema>;

const unreadSchema = z.object({ unreadCount: z.number().int().nonnegative() });

let mockNotifications: WebNotificationItem[] = [
  {
    id: 'mock-notif-1',
    category: 'LEARNING',
    status: 'UNREAD',
    title: 'Открыт доступ к новой профпробе',
    body: 'Методист Колледжа СПО ГУАП добавил практический урок по беспилотным системам.',
    createdAt: '2026-12-05T10:30:00.000Z',
    readAt: null,
  },
  {
    id: 'mock-notif-2',
    category: 'ADMISSION',
    status: 'UNREAD',
    title: 'Обновлены квоты приёма на 2026 год',
    body: 'Проверьте шансы поступления по среднему баллу аттестата в калькуляторе СПО.',
    createdAt: '2026-12-04T15:15:00.000Z',
    readAt: null,
  },
  {
    id: 'mock-notif-3',
    category: 'SYSTEM',
    status: 'READ',
    title: 'Профиль подключён к навигатору ГУАП',
    body: 'Добро пожаловать на единую платформу профориентации и приёма.',
    createdAt: '2026-12-03T09:00:00.000Z',
    readAt: '2026-12-03T09:05:00.000Z',
  },
];

let mockPreferences: WebNotificationPreferences = {
  learning: true,
  admission: true,
  parentConsent: true,
  system: true,
  pushEnabled: true,
  emailEnabled: true,
};

export function resetMockNotificationsState() {
  mockNotifications = [
    {
      id: 'mock-notif-1',
      category: 'LEARNING',
      status: 'UNREAD',
      title: 'Открыт доступ к новой профпробе',
      body: 'Методист Колледжа СПО ГУАП добавил практический урок по беспилотным системам.',
      createdAt: '2026-12-05T10:30:00.000Z',
      readAt: null,
    },
    {
      id: 'mock-notif-2',
      category: 'ADMISSION',
      status: 'UNREAD',
      title: 'Обновлены квоты приёма на 2026 год',
      body: 'Проверьте шансы поступления по среднему баллу аттестата в калькуляторе СПО.',
      createdAt: '2026-12-04T15:15:00.000Z',
      readAt: null,
    },
    {
      id: 'mock-notif-3',
      category: 'SYSTEM',
      status: 'READ',
      title: 'Профиль подключён к навигатору ГУАП',
      body: 'Добро пожаловать на единую платформу профориентации и приёма.',
      createdAt: '2026-12-03T09:00:00.000Z',
      readAt: '2026-12-03T09:05:00.000Z',
    },
  ];
  mockPreferences = {
    learning: true,
    admission: true,
    parentConsent: true,
    system: true,
    pushEnabled: true,
    emailEnabled: true,
  };
}

function isMockSession() {
  return useAuthStore.getState().session?.source === 'mock';
}

export const notificationsRepository = {
  async getUnreadCount(signal: AbortSignal) {
    if (isMockSession()) {
      return mockNotifications.filter((item) => item.status !== 'READ').length;
    }
    const { unreadCount } = await apiClient.request('/notifications', unreadSchema, {
      query: { limit: 1 },
      signal,
    });
    return unreadCount;
  },

  async listNotifications(params: { page?: number; limit?: number } = {}) {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    if (isMockSession()) {
      const start = (page - 1) * limit;
      const pagedItems = mockNotifications.slice(start, start + limit).map((item) => ({ ...item }));
      const total = mockNotifications.length;
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
      return {
        items: pagedItems,
        unreadCount: mockNotifications.filter((item) => item.status !== 'READ').length,
        pagination: { page, limit, total, totalPages },
      };
    }
    return apiClient.request('/notifications', notificationsListSchema, {
      query: {
        page,
        limit,
      },
    });
  },

  async markAsRead(id: string) {
    if (isMockSession()) {
      const now = new Date().toISOString();
      mockNotifications = mockNotifications.map((item) =>
        item.id === id ? { ...item, status: 'READ' as const, readAt: now } : item,
      );
      const updated = mockNotifications.find((item) => item.id === id);
      if (!updated) throw new Error('Уведомление не найдено');
      return { ...updated };
    }
    return apiClient.request(`/notifications/${encodeURIComponent(id)}/read`, notificationSchema, {
      method: 'PATCH',
      body: {},
    });
  },

  async markAllAsRead() {
    if (isMockSession()) {
      const now = new Date().toISOString();
      let updatedCount = 0;
      mockNotifications = mockNotifications.map((item) => {
        if (item.status !== 'READ') {
          updatedCount += 1;
          return { ...item, status: 'READ' as const, readAt: now };
        }
        return item;
      });
      return { updatedCount };
    }
    return apiClient.request(
      '/notifications/read-all',
      z.object({ updatedCount: z.number().int().nonnegative() }),
      { method: 'POST', body: {} },
    );
  },

  async getPreferences() {
    if (isMockSession()) {
      return { ...mockPreferences };
    }
    return apiClient.request('/notifications/preferences', notificationPreferencesSchema);
  },

  async updatePreferences(patch: Partial<WebNotificationPreferences>) {
    if (isMockSession()) {
      mockPreferences = { ...mockPreferences, ...patch };
      return { ...mockPreferences };
    }
    return apiClient.request('/notifications/preferences', notificationPreferencesSchema, {
      method: 'PATCH',
      body: patch,
    });
  },
};
