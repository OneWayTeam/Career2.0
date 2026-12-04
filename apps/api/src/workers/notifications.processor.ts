import { Injectable } from '@nestjs/common';
import { NotificationsService } from '../modules/notifications/notifications.service';
import { NotificationJobPayload } from '../queue/queue.constants';

@Injectable()
export class NotificationsProcessor {
  constructor(private readonly notificationsService: NotificationsService) {}

  async process(payload: NotificationJobPayload) {
    return this.notificationsService.deliverExternalChannels({
      notificationId: payload.notificationId,
      userId: payload.userId,
      category: payload.category,
      title: payload.title,
      body: payload.body,
    });
  }
}
