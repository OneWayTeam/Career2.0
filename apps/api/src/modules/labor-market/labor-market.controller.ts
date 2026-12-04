import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
  Public,
  RequestWithUser,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../../common';
import {
  CareerOutlookQueryDto,
  careerOutlookQuerySchema,
  TriggerMarketSyncDto,
  triggerMarketSyncSchema,
} from './labor-market.dto';
import { LaborMarketService } from './labor-market.service';

@Controller('market')
export class LaborMarketController {
  constructor(private readonly laborMarketService: LaborMarketService) {}

  @Get('career-outlook')
  @Public()
  async getCareerOutlook(
    @Query(new ZodValidationPipe(careerOutlookQuerySchema)) query: CareerOutlookQueryDto,
  ) {
    return this.laborMarketService.getCareerOutlook(query);
  }

  @Post('sync')
  @UseGuards(RolesGuard)
  @Roles('PLATFORM_ADMIN')
  async triggerSync(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(triggerMarketSyncSchema)) dto: TriggerMarketSyncDto,
    @Req() req: RequestWithUser,
  ) {
    return this.laborMarketService.syncSpecialtyMarketData(dto, user.id, req.correlationId ?? null);
  }
}
