import { Module } from '@nestjs/common';
import { CacheModule } from '../cache/cache.module';
import { LaborMarketModule } from '../modules/labor-market/labor-market.module';
import { NotificationsModule } from '../modules/notifications/notifications.module';
import { QueueModule } from '../queue/queue.module';
import { StorageModule } from '../storage/storage.module';
import { AiGradingProcessor } from './ai-grading.processor';
import { CertificatesProcessor } from './certificates.processor';
import { FileProcessingProcessor } from './file-processing.processor';
import { LaborMarketProcessor } from './labor-market.processor';
import { NotificationsProcessor } from './notifications.processor';
import { RecommendationsProcessor } from './recommendations.processor';

@Module({
  imports: [CacheModule, QueueModule, StorageModule, LaborMarketModule, NotificationsModule],
  providers: [
    AiGradingProcessor,
    NotificationsProcessor,
    LaborMarketProcessor,
    RecommendationsProcessor,
    CertificatesProcessor,
    FileProcessingProcessor,
  ],
  exports: [
    AiGradingProcessor,
    NotificationsProcessor,
    LaborMarketProcessor,
    RecommendationsProcessor,
    CertificatesProcessor,
    FileProcessingProcessor,
  ],
})
export class WorkersModule {}
