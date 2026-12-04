import {
  ApiError,
  type NotificationsRepository,
  type PaginatedResult,
  type PaginationParams,
} from '@career-nav/api-contracts';
import type { AppNotification, NotificationChannelPreferences } from '@career-nav/shared-types';
import { DEMO_IDS, getMockDb, paginateItems } from './seedData';

function getEffectiveNotificationUserId(): string {
  const db = getMockDb();
  return db.currentUserId ?? DEMO_IDS.STUDENT_ARTEM;
}

export const mockNotificationsRepository: NotificationsRepository = {
  async listNotifications(params: PaginationParams): Promise<PaginatedResult<AppNotification>> {
    const db = getMockDb();
    const userId = getEffectiveNotificationUserId();

    const items = db.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((n) => ({ ...n }));

    return paginateItems(
      items,
      params,
      (item, q) => item.title.toLowerCase().includes(q) || item.body.toLowerCase().includes(q),
    );
  },

  async markAsRead(notificationId: string): Promise<AppNotification> {
    const db = getMockDb();
    const notification = db.notifications.find((n) => n.id === notificationId);
    if (!notification) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Уведомление не найдено',
        statusCode: 404,
      });
    }

    notification.status = 'READ';
    return { ...notification };
  },

  async markAllAsRead(): Promise<void> {
    const db = getMockDb();
    const userId = getEffectiveNotificationUserId();
    for (const item of db.notifications) {
      if (item.userId === userId) {
        item.status = 'READ';
      }
    }
  },

  async getChannelPreferences(): Promise<NotificationChannelPreferences> {
    const db = getMockDb();
    const userId = getEffectiveNotificationUserId();
    const existing = db.notificationPrefsByUserId[userId];
    if (existing) {
      return { ...existing };
    }
    const defaults: NotificationChannelPreferences = {
      learning: true,
      admission: true,
      parentConsent: true,
      system: true,
      pushEnabled: true,
      emailEnabled: true,
    };
    db.notificationPrefsByUserId[userId] = defaults;
    return { ...defaults };
  },

  async updateChannelPreferences(
    prefs: NotificationChannelPreferences,
  ): Promise<NotificationChannelPreferences> {
    const db = getMockDb();
    const userId = getEffectiveNotificationUserId();
    db.notificationPrefsByUserId[userId] = { ...prefs };
    return { ...prefs };
  },

  async registerDeviceToken(token: string, platform: 'ios' | 'android'): Promise<void> {
    const trimmed = token.trim();
    if (!trimmed) {
      return;
    }
    const db = getMockDb();
    const userId = getEffectiveNotificationUserId();
    const existing = db.deviceTokens.find((d) => d.userId === userId && d.token === trimmed);
    if (existing) {
      existing.platform = platform;
      existing.registeredAt = new Date().toISOString();
      return;
    }
    db.deviceTokens.push({
      userId,
      token: trimmed,
      platform,
      registeredAt: new Date().toISOString(),
    });
  },
};
