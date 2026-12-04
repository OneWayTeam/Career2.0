import { Module } from '@nestjs/common';
import { CacheModule } from '../../cache/cache.module';
import { HhAdapter } from '../../integrations/hh/hh.adapter';
import { LaborMarketController } from './labor-market.controller';
import { LaborMarketService } from './labor-market.service';

@Module({
  imports: [CacheModule],
  controllers: [LaborMarketController],
  providers: [HhAdapter, LaborMarketService],
  exports: [HhAdapter, LaborMarketService],
})
export class LaborMarketModule {}
