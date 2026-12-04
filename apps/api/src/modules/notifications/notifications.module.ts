import { Module } from '@nestjs/common';
import { EmailAdapter } from '../../integrations/email/email.adapter';
import { TelegramAdapter } from '../../integrations/telegram/telegram.adapter';
import { QueueModule } from '../../queue/queue.module';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [QueueModule],
  controllers: [NotificationsController],
  providers: [EmailAdapter, TelegramAdapter, NotificationsService],
  exports: [EmailAdapter, TelegramAdapter, NotificationsService],
})
export class NotificationsModule {}
