import { Injectable } from '@nestjs/common';
import { LaborMarketService } from '../modules/labor-market/labor-market.service';
import { LaborMarketSyncJobPayload } from '../queue/queue.constants';

@Injectable()
export class LaborMarketProcessor {
  constructor(private readonly laborMarketService: LaborMarketService) {}

  async process(payload: LaborMarketSyncJobPayload) {
    return this.laborMarketService.syncSpecialtyMarketData(
      {
        region: payload.region,
        specialtyCode: payload.specialtyCode,
      },
      payload.triggeredByUserId ?? null,
      payload.correlationId ?? null,
    );
  }
}
