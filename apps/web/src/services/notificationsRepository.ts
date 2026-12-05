import { z } from 'zod';
import { apiClient } from './apiClient';

const unreadSchema = z.object({ unreadCount: z.number().int().nonnegative() });

export const notificationsRepository = {
  async getUnreadCount(signal: AbortSignal) {
    const { unreadCount } = await apiClient.request('/notifications', unreadSchema, {
      query: { limit: 1 },
      signal,
    });
    return unreadCount;
  },
};
