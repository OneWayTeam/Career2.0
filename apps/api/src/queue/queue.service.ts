import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../database/prisma.service';
import {
  ALL_QUEUE_NAMES,
  buildIdempotentJobId,
  DlqJobEnvelope,
  DlqQueueName,
  getDlqName,
  QUEUE_CONFIGS,
  QUEUE_NAMES,
  QueueDefinitionConfig,
  QueueName,
  QueuePayloadMap,
} from './queue.constants';

export type BackgroundJobLifecycleStatus =
  'ENQUEUED' | 'DEDUPLICATED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'MOVED_TO_DLQ';

export interface BackgroundJobLogEntry {
  jobId: string;
  queueName: string;
  status: BackgroundJobLifecycleStatus;
  attemptsMade: number;
  maxAttempts: number;
  timeoutMs: number;
  dlqName: DlqQueueName;
  isOfflineFallback: boolean;
  errorMessage?: string;
  recordedAt: string;
}

export interface EnqueueResult {
  jobId: string;
  queueName: QueueName;
  dlqName: DlqQueueName;
  deduplicated: boolean;
  attempts: number;
  backoffDelayMs: number;
  timeoutMs: number;
  dispatchedToRedis: boolean;
}

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly queues = new Map<string, Queue>();
  private readonly inMemoryJobIds = new Set<string>();
  private readonly lifecycleHistory: BackgroundJobLogEntry[] = [];
  private redisEnabled: boolean;

  constructor(private readonly prisma: PrismaService) {
    this.redisEnabled = process.env.NODE_ENV !== 'test' && Boolean(process.env.REDIS_URL);
  }

  getQueueConfig(queueName: QueueName): QueueDefinitionConfig {
    return QUEUE_CONFIGS[queueName];
  }

  getSupportedQueues(): readonly QueueName[] {
    return ALL_QUEUE_NAMES;
  }

  getLifecycleHistory(): readonly BackgroundJobLogEntry[] {
    return this.lifecycleHistory;
  }

  async enqueue<K extends QueueName>(
    queueName: K,
    payload: QueuePayloadMap[K],
    customJobId?: string,
  ): Promise<EnqueueResult> {
    const config = QUEUE_CONFIGS[queueName];
    const jobId = (customJobId ?? buildIdempotentJobId(queueName, payload)).replace(/:/g, '__');

    if (this.inMemoryJobIds.has(jobId)) {
      await this.recordJobLifecycle({
        jobId,
        queueName,
        status: 'DEDUPLICATED',
        attemptsMade: 0,
        maxAttempts: config.attempts,
        timeoutMs: config.timeoutMs,
        dlqName: config.dlqName,
        isOfflineFallback: !this.redisEnabled,
      });

      return {
        jobId,
        queueName,
        dlqName: config.dlqName,
        deduplicated: true,
        attempts: config.attempts,
        backoffDelayMs: config.backoffDelayMs,
        timeoutMs: config.timeoutMs,
        dispatchedToRedis: false,
      };
    }

    let dispatchedToRedis = false;

    if (this.redisEnabled) {
      try {
        const bullQueue = this.getOrCreateBullQueue(queueName);
        await bullQueue.add(queueName, payload, {
          jobId,
          attempts: config.attempts,
          backoff: {
            type: 'exponential',
            delay: config.backoffDelayMs,
          },
          removeOnComplete: { count: config.removeOnCompleteCount },
          removeOnFail: { count: config.removeOnFailCount },
        });
        dispatchedToRedis = true;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'BullMQ connection error';
        this.logger.warn(
          `Redis unavailable while enqueueing ${queueName} (${jobId}); degrading gracefully: ${message}`,
        );
        this.redisEnabled = false;
      }
    }

    this.inMemoryJobIds.add(jobId);

    await this.recordJobLifecycle({
      jobId,
      queueName,
      status: 'ENQUEUED',
      attemptsMade: 0,
      maxAttempts: config.attempts,
      timeoutMs: config.timeoutMs,
      dlqName: config.dlqName,
      isOfflineFallback: !dispatchedToRedis,
    });

    return {
      jobId,
      queueName,
      dlqName: config.dlqName,
      deduplicated: false,
      attempts: config.attempts,
      backoffDelayMs: config.backoffDelayMs,
      timeoutMs: config.timeoutMs,
      dispatchedToRedis,
    };
  }

  async enqueueAiGrading(
    payload: QueuePayloadMap[typeof QUEUE_NAMES.AI_GRADING],
  ): Promise<EnqueueResult> {
    return this.enqueue(QUEUE_NAMES.AI_GRADING, payload);
  }

  async enqueueNotification(
    payload: QueuePayloadMap[typeof QUEUE_NAMES.NOTIFICATIONS],
  ): Promise<EnqueueResult> {
    return this.enqueue(QUEUE_NAMES.NOTIFICATIONS, payload);
  }

  async enqueueLaborMarketSync(
    payload: QueuePayloadMap[typeof QUEUE_NAMES.LABOR_MARKET_SYNC],
  ): Promise<EnqueueResult> {
    return this.enqueue(QUEUE_NAMES.LABOR_MARKET_SYNC, payload);
  }

  async enqueueRecommendations(
    payload: QueuePayloadMap[typeof QUEUE_NAMES.RECOMMENDATIONS],
  ): Promise<EnqueueResult> {
    return this.enqueue(QUEUE_NAMES.RECOMMENDATIONS, payload);
  }

  async enqueueCertificate(
    payload: QueuePayloadMap[typeof QUEUE_NAMES.CERTIFICATES],
  ): Promise<EnqueueResult> {
    return this.enqueue(QUEUE_NAMES.CERTIFICATES, payload);
  }

  async enqueueFileProcessing(
    payload: QueuePayloadMap[typeof QUEUE_NAMES.FILE_PROCESSING],
  ): Promise<EnqueueResult> {
    return this.enqueue(QUEUE_NAMES.FILE_PROCESSING, payload);
  }

  async moveToDlq<K extends QueueName>(
    queueName: K,
    originalJobId: string,
    payload: QueuePayloadMap[K],
    attemptsMade: number,
    failedReason: string,
  ): Promise<{ dlqName: DlqQueueName; dlqJobId: string }> {
    const config = QUEUE_CONFIGS[queueName];
    const dlqName = getDlqName(queueName);
    const dlqJobId = `dlq__${originalJobId.replace(/:/g, '__')}`;

    const envelope: DlqJobEnvelope<K> = {
      originalQueue: queueName,
      originalJobId,
      payload,
      attemptsMade,
      failedReason,
      failedAt: new Date().toISOString(),
    };

    if (this.redisEnabled) {
      try {
        const dlq = this.getOrCreateBullQueue(dlqName);
        await dlq.add(dlqName, envelope, {
          jobId: dlqJobId,
          attempts: 1,
          removeOnComplete: false,
          removeOnFail: false,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'DLQ write failed';
        this.logger.warn(`Failed to push ${originalJobId} to ${dlqName}: ${message}`);
      }
    }

    await this.recordJobLifecycle({
      jobId: originalJobId,
      queueName,
      status: 'MOVED_TO_DLQ',
      attemptsMade,
      maxAttempts: config.attempts,
      timeoutMs: config.timeoutMs,
      dlqName,
      isOfflineFallback: !this.redisEnabled,
      errorMessage: failedReason,
    });

    return { dlqName, dlqJobId };
  }

  async recordJobLifecycle(entry: Omit<BackgroundJobLogEntry, 'recordedAt'>): Promise<void> {
    const fullEntry: BackgroundJobLogEntry = {
      ...entry,
      recordedAt: new Date().toISOString(),
    };
    this.lifecycleHistory.push(fullEntry);
    if (this.lifecycleHistory.length > 500) {
      this.lifecycleHistory.shift();
    }

    const prismaRecord = this.prisma as unknown as {
      auditLog?: { create?: (args: Prisma.AuditLogCreateArgs) => Promise<unknown> };
    };

    if (typeof prismaRecord?.auditLog?.create === 'function') {
      try {
        await prismaRecord.auditLog.create({
          data: {
            action: `BACKGROUND_JOB_${entry.status}`,
            targetType: 'BackgroundJobLog',
            targetId: entry.jobId,
            severity:
              entry.status === 'MOVED_TO_DLQ' || entry.status === 'FAILED' ? 'WARNING' : 'INFO',
            metadata: {
              queueName: entry.queueName,
              dlqName: entry.dlqName,
              status: entry.status,
              attemptsMade: entry.attemptsMade,
              maxAttempts: entry.maxAttempts,
              timeoutMs: entry.timeoutMs,
              isOfflineFallback: entry.isOfflineFallback,
              errorMessage: entry.errorMessage ?? null,
            } as Prisma.InputJsonValue,
          },
        });
      } catch {
        // Degrade gracefully when DB is offline in isolated unit tests
      }
    }
  }

  private getOrCreateBullQueue(name: string): Queue {
    const existing = this.queues.get(name);
    if (existing) {
      return existing;
    }

    const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
    const parsed = new URL(redisUrl);
    const dbIndex =
      parsed.pathname && parsed.pathname.length > 1
        ? Number.parseInt(parsed.pathname.slice(1), 10) || 0
        : 0;

    const queue = new Queue(name, {
      connection: {
        host: parsed.hostname || 'localhost',
        port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
        password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
        username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
        db: dbIndex,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        lazyConnect: true,
      },
    });

    queue.on('error', () => {
      this.redisEnabled = false;
    });

    this.queues.set(name, queue);
    return queue;
  }

  async onModuleDestroy(): Promise<void> {
    const closing: Array<Promise<void>> = [];
    for (const queue of this.queues.values()) {
      closing.push(
        queue.close().catch(() => {
          // Ignore teardown errors when Redis was offline
        }),
      );
    }
    await Promise.all(closing);
    this.queues.clear();
  }
}
