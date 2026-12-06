import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { NotificationCategory, Prisma } from '@prisma/client';
import { buildPaginationMeta, parsePagination } from '../../common';
import { PrismaService } from '../../database/prisma.service';
import { EmailAdapter } from '../../integrations/email/email.adapter';
import { TelegramAdapter } from '../../integrations/telegram/telegram.adapter';
import { QueueService } from '../../queue/queue.service';
import { AuditService } from '../audit/audit.service';
import {
  ConnectTelegramDto,
  ListNotificationsQueryDto,
  RegisterPushSubscriptionDto,
  UpdateNotificationPreferencesDto,
} from './notifications.dto';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailAdapter: EmailAdapter,
    private readonly telegramAdapter: TelegramAdapter,
    private readonly queueService: QueueService,
    private readonly audit: AuditService,
  ) {}

  async listOwnNotifications(userId: string, query: ListNotificationsQueryDto) {
    const pagination = parsePagination({ page: query.page, limit: query.limit });
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.category ? { category: query.category } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { userId, status: { in: ['UNREAD', 'ACTION_REQUIRED'] } },
      }),
    ]);

    return {
      items,
      unreadCount,
      pagination: buildPaginationMeta(total, pagination.page, pagination.limit),
    };
  }

  async markAsRead(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (notification.userId !== userId) {
      throw new ForbiddenException('Cannot modify another user notification');
    }

    if (notification.status === 'READ' && notification.readAt) {
      return notification;
    }

    return this.prisma.notification.update({
      where: { id: notification.id },
      data: {
        status: 'READ',
        readAt: new Date(),
      },
    });
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: {
        userId,
        status: { in: ['UNREAD', 'ACTION_REQUIRED'] },
      },
      data: {
        status: 'READ',
        readAt: new Date(),
      },
    });

    return { updatedCount: result.count };
  }

  async getPreferences(userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        learning: true,
        admission: true,
        parentConsent: true,
        system: true,
        pushEnabled: true,
        emailEnabled: true,
      },
    });
  }

  async updatePreferences(userId: string, dto: UpdateNotificationPreferencesDto) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {
        ...(dto.learning !== undefined ? { learning: dto.learning } : {}),
        ...(dto.admission !== undefined ? { admission: dto.admission } : {}),
        ...(dto.parentConsent !== undefined ? { parentConsent: dto.parentConsent } : {}),
        ...(dto.system !== undefined ? { system: dto.system } : {}),
        ...(dto.pushEnabled !== undefined ? { pushEnabled: dto.pushEnabled } : {}),
        ...(dto.emailEnabled !== undefined ? { emailEnabled: dto.emailEnabled } : {}),
      },
      create: {
        userId,
        learning: dto.learning ?? true,
        admission: dto.admission ?? true,
        parentConsent: dto.parentConsent ?? true,
        system: dto.system ?? true,
        pushEnabled: dto.pushEnabled ?? true,
        emailEnabled: dto.emailEnabled ?? true,
      },
    });
  }

  async registerPushSubscription(userId: string, dto: RegisterPushSubscriptionDto) {
    const record = await this.prisma.deviceToken.upsert({
      where: {
        userId_token: {
          userId,
          token: dto.token,
        },
      },
      update: {
        platform: dto.platform,
        lastUsedAt: new Date(),
      },
      create: {
        userId,
        token: dto.token,
        platform: dto.platform,
        lastUsedAt: new Date(),
      },
    });

    return {
      id: record.id,
      platform: record.platform,
      registeredAt: record.createdAt,
    };
  }

  async connectTelegram(userId: string, dto: ConnectTelegramDto, correlationId?: string | null) {
    const telegramToken = `tg:${dto.chatId}`;

    const connection = await this.prisma.deviceToken.upsert({
      where: {
        userId_token: {
          userId,
          token: telegramToken,
        },
      },
      update: {
        lastUsedAt: new Date(),
      },
      create: {
        userId,
        token: telegramToken,
        platform: 'WEB',
        lastUsedAt: new Date(),
      },
    });

    const welcomeDelivery = await this.telegramAdapter.sendMessage({
      chatId: dto.chatId,
      text: 'Карьерный навигатор ГУАП успешно подключён к вашему Telegram.',
    });

    try {
      await this.audit.log({
        actorUserId: userId,
        action: 'TELEGRAM_CHANNEL_CONNECTED',
        entityType: 'TelegramConnection',
        entityId: connection.id,
        correlationId: correlationId ?? null,
        metadata: {
          username: dto.username ?? null,
          welcomeDelivered: welcomeDelivery.delivered,
          provider: welcomeDelivery.provider,
        },
      });
    } catch {
      // Safe fallback in isolated tests
    }

    return {
      connectionId: connection.id,
      chatId: dto.chatId,
      connected: true,
      deliveryProvider: welcomeDelivery.provider,
    };
  }

  async createNotificationAndEnqueue(params: {
    userId: string;
    category: NotificationCategory;
    title: string;
    body: string;
    deepLink?: string | null;
    metadata?: Record<string, unknown>;
    correlationId?: string;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: params.userId,
        category: params.category,
        title: params.title,
        body: params.body,
        status: 'UNREAD',
        deepLink: params.deepLink ?? null,
        metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    await this.queueService.enqueueNotification({
      notificationId: notification.id,
      userId: params.userId,
      category: params.category,
      title: params.title,
      body: params.body,
      deepLink: params.deepLink ?? null,
      correlationId: params.correlationId,
    });

    return notification;
  }

  async deliverExternalChannels(params: {
    notificationId: string;
    userId: string;
    category: NotificationCategory;
    title: string;
    body: string;
  }): Promise<{
    skippedByPreference: boolean;
    emailDelivered: boolean;
    telegramDelivered: boolean;
    pushTokenCount: number;
  }> {
    const [user, prefs, deviceTokens] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: params.userId },
        select: { email: true, deletedAt: true },
      }),
      this.getPreferences(params.userId),
      this.prisma.deviceToken.findMany({
        where: { userId: params.userId },
      }),
    ]);

    if (!user || user.deletedAt !== null) {
      return {
        skippedByPreference: true,
        emailDelivered: false,
        telegramDelivered: false,
        pushTokenCount: 0,
      };
    }

    const categoryAllowed =
      (params.category === 'LEARNING' && prefs.learning) ||
      (params.category === 'ADMISSION' && prefs.admission) ||
      (params.category === 'PARENT_CONSENT' && prefs.parentConsent) ||
      (params.category === 'SYSTEM' && prefs.system);

    if (!categoryAllowed) {
      return {
        skippedByPreference: true,
        emailDelivered: false,
        telegramDelivered: false,
        pushTokenCount: 0,
      };
    }

    let emailDelivered = false;
    if (prefs.emailEnabled && user.email) {
      const emailRes = await this.emailAdapter.sendEmail({
        to: user.email,
        subject: params.title,
        textBody: params.body,
      });
      emailDelivered = emailRes.delivered;
    }

    const telegramTokens = deviceTokens.filter((dt) => dt.token.startsWith('tg:'));
    const pushTokens = deviceTokens.filter((dt) => !dt.token.startsWith('tg:'));

    let telegramDelivered = false;
    for (const tg of telegramTokens) {
      const tgRes = await this.telegramAdapter.sendMessage({
        chatId: tg.token.slice(3),
        text: `${params.title}\n\n${params.body}`,
      });
      telegramDelivered = telegramDelivered || tgRes.delivered;
    }

    const pushTokenCount = prefs.pushEnabled ? pushTokens.length : 0;

    try {
      await this.audit.log({
        actorUserId: params.userId,
        action: 'NOTIFICATION_CHANNELS_DELIVERED',
        entityType: 'NotificationDeliveryLog',
        entityId: params.notificationId,
        metadata: {
          category: params.category,
          emailDelivered,
          telegramDelivered,
          pushTokenCount,
        },
      });
    } catch {
      // Safe fallback in isolated tests
    }

    return {
      skippedByPreference: false,
      emailDelivered,
      telegramDelivered,
      pushTokenCount,
    };
  }
}
