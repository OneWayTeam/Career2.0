import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
  RequestWithUser,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../../common';
import {
  ConnectTelegramDto,
  connectTelegramSchema,
  ListNotificationsQueryDto,
  listNotificationsQuerySchema,
  RegisterPushSubscriptionDto,
  registerPushSubscriptionSchema,
  UpdateNotificationPreferencesDto,
  updateNotificationPreferencesSchema,
} from './notifications.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(RolesGuard)
@Roles('STUDENT', 'PARENT', 'ORG_MEMBER', 'PLATFORM_ADMIN')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async listNotifications(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listNotificationsQuerySchema)) query: ListNotificationsQueryDto,
  ) {
    return this.notificationsService.listOwnNotifications(user.id, query);
  }

  @Patch(':id/read')
  async markAsRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notificationsService.markAsRead(user.id, id);
  }

  @Post('read-all')
  async markAllAsRead(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.markAllAsRead(user.id);
  }

  @Get('preferences')
  async getPreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.getPreferences(user.id);
  }

  @Patch('preferences')
  async updatePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateNotificationPreferencesSchema))
    dto: UpdateNotificationPreferencesDto,
  ) {
    return this.notificationsService.updatePreferences(user.id, dto);
  }

  @Post('push-subscriptions')
  async registerPushSubscription(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(registerPushSubscriptionSchema)) dto: RegisterPushSubscriptionDto,
  ) {
    return this.notificationsService.registerPushSubscription(user.id, dto);
  }

  @Post('telegram/connect')
  async connectTelegram(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(connectTelegramSchema)) dto: ConnectTelegramDto,
    @Req() req: RequestWithUser,
  ) {
    return this.notificationsService.connectTelegram(user.id, dto, req.correlationId ?? null);
  }
}
