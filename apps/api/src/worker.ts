import 'reflect-metadata';
import { Logger, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Job, Worker } from 'bullmq';
import { CacheModule } from './cache/cache.module';
import { PrismaModule } from './database/prisma.module';
import { PrismaService } from './database/prisma.service';
import { AuditModule } from './modules/audit/audit.module';
import {
  ALL_QUEUE_NAMES,
  QUEUE_CONFIGS,
  QUEUE_NAMES,
  QueueName,
  QueuePayloadMap,
} from './queue/queue.constants';
import { QueueModule } from './queue/queue.module';
import { QueueService } from './queue/queue.service';
import { AiGradingProcessor } from './workers/ai-grading.processor';
import { CertificatesProcessor } from './workers/certificates.processor';
import { FileProcessingProcessor } from './workers/file-processing.processor';
import { LaborMarketProcessor } from './workers/labor-market.processor';
import { NotificationsProcessor } from './workers/notifications.processor';
import { RecommendationsProcessor } from './workers/recommendations.processor';
import { WorkersModule } from './workers/workers.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    PrismaModule,
    AuditModule,
    CacheModule,
    QueueModule,
    WorkersModule,
  ],
})
export class WorkerBootstrapModule {}

function parseRedisConnectionOptions(redisUrl: string) {
  const parsed = new URL(redisUrl);
  const dbIndex =
    parsed.pathname && parsed.pathname.length > 1
      ? Number.parseInt(parsed.pathname.slice(1), 10) || 0
      : 0;

  return {
    host: parsed.hostname || 'localhost',
    port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
    username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
    db: dbIndex,
    maxRetriesPerRequest: null,
  };
}

function withJobTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Worker job "${label}" timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error: unknown) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

async function restoreQueuedAiGrading(prisma: PrismaService, queue: QueueService) {
  const startedAt = new Date();
  let lastId: string | undefined;
  for (;;) {
    const jobs = await prisma.aiGradingJob.findMany({
      where: {
        status: 'QUEUED',
        createdAt: { lt: startedAt },
        submission: { status: 'AI_PENDING' },
        id: lastId ? { gt: lastId } : undefined,
      },
      orderBy: { id: 'asc' },
      take: 100,
      select: {
        id: true,
        submissionId: true,
        rubricId: true,
        submission: { select: { assignmentId: true, studentId: true, attemptNumber: true } },
      },
    });
    const lastJob = jobs.at(-1);
    if (!lastJob) return;
    for (const job of jobs) {
      const result = await queue.enqueueAiGrading({
        submissionId: job.submissionId,
        rubricId: job.rubricId,
        ...job.submission,
      });
      if (!result.dispatchedToRedis && !result.deduplicated) {
        throw new Error('Redis unavailable while restoring queued AI grading');
      }
    }
    lastId = lastJob.id;
  }
}

export async function bootstrapWorkers(): Promise<void> {
  const logger = new Logger('WorkerRuntime');
  const appContext = await NestFactory.createApplicationContext(WorkerBootstrapModule);
  appContext.enableShutdownHooks();

  const queueService = appContext.get(QueueService);
  const aiGradingProcessor = appContext.get(AiGradingProcessor);
  const notificationsProcessor = appContext.get(NotificationsProcessor);
  const laborMarketProcessor = appContext.get(LaborMarketProcessor);
  const recommendationsProcessor = appContext.get(RecommendationsProcessor);
  const certificatesProcessor = appContext.get(CertificatesProcessor);
  const fileProcessingProcessor = appContext.get(FileProcessingProcessor);

  const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
  const connection = parseRedisConnectionOptions(redisUrl);
  const activeWorkers: Worker[] = [];

  const dispatchJob = async <K extends QueueName>(
    queueName: K,
    data: QueuePayloadMap[K],
  ): Promise<unknown> => {
    const targetQueue: QueueName = queueName;
    switch (targetQueue) {
      case QUEUE_NAMES.AI_GRADING:
        return aiGradingProcessor.process(data as QueuePayloadMap[typeof QUEUE_NAMES.AI_GRADING]);
      case QUEUE_NAMES.NOTIFICATIONS:
        return notificationsProcessor.process(
          data as QueuePayloadMap[typeof QUEUE_NAMES.NOTIFICATIONS],
        );
      case QUEUE_NAMES.LABOR_MARKET_SYNC:
        return laborMarketProcessor.process(
          data as QueuePayloadMap[typeof QUEUE_NAMES.LABOR_MARKET_SYNC],
        );
      case QUEUE_NAMES.RECOMMENDATIONS:
        return recommendationsProcessor.process(
          data as QueuePayloadMap[typeof QUEUE_NAMES.RECOMMENDATIONS],
        );
      case QUEUE_NAMES.CERTIFICATES:
        return certificatesProcessor.process(
          data as QueuePayloadMap[typeof QUEUE_NAMES.CERTIFICATES],
        );
      case QUEUE_NAMES.FILE_PROCESSING:
        return fileProcessingProcessor.process(
          data as QueuePayloadMap[typeof QUEUE_NAMES.FILE_PROCESSING],
        );
    }
  };

  for (const queueName of ALL_QUEUE_NAMES) {
    const config = QUEUE_CONFIGS[queueName];
    const worker = new Worker(
      queueName,
      async (job: Job) => {
        const jobId = String(job.id ?? queueName);
        await queueService.recordJobLifecycle({
          jobId,
          queueName,
          status: 'PROCESSING',
          attemptsMade: job.attemptsMade + 1,
          maxAttempts: config.attempts,
          timeoutMs: config.timeoutMs,
          dlqName: config.dlqName,
          isOfflineFallback: false,
        });

        return withJobTimeout(
          dispatchJob(queueName, job.data as QueuePayloadMap[typeof queueName]),
          config.timeoutMs,
          `${queueName}:${jobId}`,
        );
      },
      {
        connection,
        concurrency: config.concurrency,
      },
    );

    worker.on('completed', (job: Job) => {
      void queueService.recordJobLifecycle({
        jobId: String(job.id ?? queueName),
        queueName,
        status: 'COMPLETED',
        attemptsMade: job.attemptsMade,
        maxAttempts: config.attempts,
        timeoutMs: config.timeoutMs,
        dlqName: config.dlqName,
        isOfflineFallback: false,
      });
    });

    worker.on('failed', (job: Job | undefined, error: Error) => {
      if (!job) return;
      const jobId = String(job.id ?? queueName);
      const maxAttempts = job.opts.attempts ?? config.attempts;

      if (job.attemptsMade >= maxAttempts) {
        void queueService.moveToDlq(
          queueName,
          jobId,
          job.data as QueuePayloadMap[typeof queueName],
          job.attemptsMade,
          error.message,
        );
      } else {
        void queueService.recordJobLifecycle({
          jobId,
          queueName,
          status: 'FAILED',
          attemptsMade: job.attemptsMade,
          maxAttempts,
          timeoutMs: config.timeoutMs,
          dlqName: config.dlqName,
          isOfflineFallback: false,
          errorMessage: error.message,
        });
      }
    });

    activeWorkers.push(worker);
  }

  logger.log(
    `Career Navigator BullMQ Worker started for ${activeWorkers.length} queues: ${ALL_QUEUE_NAMES.join(', ')}`,
  );

  const shutdown = async (signal: string) => {
    logger.log(`Received ${signal}, shutting down BullMQ workers gracefully...`);
    await Promise.all(activeWorkers.map((w) => w.close()));
    await appContext.close();
    process.exit(0);
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));

  void restoreQueuedAiGrading(appContext.get(PrismaService), queueService).catch((error: unknown) =>
    logger.error('Failed to restore queued AI grading', error),
  );
}

if (require.main === module) {
  void bootstrapWorkers();
}
