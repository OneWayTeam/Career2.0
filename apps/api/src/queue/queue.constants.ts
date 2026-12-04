import type { NotificationCategory } from '@prisma/client';
import { sha256Hash } from '../common';

export const QUEUE_NAMES = {
  AI_GRADING: 'ai-grading',
  NOTIFICATIONS: 'notifications',
  LABOR_MARKET_SYNC: 'labor-market-sync',
  RECOMMENDATIONS: 'recommendations',
  CERTIFICATES: 'certificates',
  FILE_PROCESSING: 'file-processing',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const ALL_QUEUE_NAMES: readonly QueueName[] = [
  QUEUE_NAMES.AI_GRADING,
  QUEUE_NAMES.NOTIFICATIONS,
  QUEUE_NAMES.LABOR_MARKET_SYNC,
  QUEUE_NAMES.RECOMMENDATIONS,
  QUEUE_NAMES.CERTIFICATES,
  QUEUE_NAMES.FILE_PROCESSING,
] as const;

export type DlqQueueName = `${QueueName}-dlq`;

export function getDlqName(queueName: QueueName): DlqQueueName {
  return `${queueName}-dlq`;
}

export interface AiGradingJobPayload {
  submissionId: string;
  assignmentId: string;
  rubricId: string;
  studentId: string;
  attemptNumber?: number;
  correlationId?: string;
}

export interface NotificationJobPayload {
  notificationId: string;
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  deepLink?: string | null;
  channels?: Array<'EMAIL' | 'TELEGRAM' | 'PUSH'>;
  correlationId?: string;
}

export interface LaborMarketSyncJobPayload {
  region: string;
  specialtyCode?: string;
  dateBucket?: string;
  triggeredByUserId?: string;
  correlationId?: string;
}

export interface RecommendationsJobPayload {
  studentId: string;
  triggerSource: 'DIAGNOSTIC_COMPLETED' | 'PROFILE_UPDATED' | 'TRIAL_COMPLETED' | 'MANUAL';
  sourceEntityId?: string;
  correlationId?: string;
}

export interface CertificateJobPayload {
  certificateId: string;
  enrollmentId: string;
  studentId: string;
  courseId: string;
  organizationId: string;
  correlationId?: string;
}

export interface FileProcessingJobPayload {
  fileId: string;
  ownerUserId: string;
  bucket: string;
  objectKey: string;
  mimeType: string;
  expectedSha256?: string | null;
  correlationId?: string;
}

export interface QueuePayloadMap {
  [QUEUE_NAMES.AI_GRADING]: AiGradingJobPayload;
  [QUEUE_NAMES.NOTIFICATIONS]: NotificationJobPayload;
  [QUEUE_NAMES.LABOR_MARKET_SYNC]: LaborMarketSyncJobPayload;
  [QUEUE_NAMES.RECOMMENDATIONS]: RecommendationsJobPayload;
  [QUEUE_NAMES.CERTIFICATES]: CertificateJobPayload;
  [QUEUE_NAMES.FILE_PROCESSING]: FileProcessingJobPayload;
}

export interface DlqJobEnvelope<K extends QueueName = QueueName> {
  originalQueue: K;
  originalJobId: string;
  payload: QueuePayloadMap[K];
  attemptsMade: number;
  failedReason: string;
  failedAt: string;
}

export interface QueueDefinitionConfig {
  name: QueueName;
  dlqName: DlqQueueName;
  attempts: number;
  backoffDelayMs: number;
  timeoutMs: number;
  concurrency: number;
  removeOnCompleteCount: number;
  removeOnFailCount: number;
}

export const QUEUE_CONFIGS: Readonly<Record<QueueName, QueueDefinitionConfig>> = {
  [QUEUE_NAMES.AI_GRADING]: {
    name: QUEUE_NAMES.AI_GRADING,
    dlqName: getDlqName(QUEUE_NAMES.AI_GRADING),
    attempts: 3,
    backoffDelayMs: 2000,
    timeoutMs: 45_000,
    concurrency: 4,
    removeOnCompleteCount: 500,
    removeOnFailCount: 1000,
  },
  [QUEUE_NAMES.NOTIFICATIONS]: {
    name: QUEUE_NAMES.NOTIFICATIONS,
    dlqName: getDlqName(QUEUE_NAMES.NOTIFICATIONS),
    attempts: 3,
    backoffDelayMs: 1500,
    timeoutMs: 15_000,
    concurrency: 10,
    removeOnCompleteCount: 1000,
    removeOnFailCount: 1000,
  },
  [QUEUE_NAMES.LABOR_MARKET_SYNC]: {
    name: QUEUE_NAMES.LABOR_MARKET_SYNC,
    dlqName: getDlqName(QUEUE_NAMES.LABOR_MARKET_SYNC),
    attempts: 3,
    backoffDelayMs: 5000,
    timeoutMs: 60_000,
    concurrency: 2,
    removeOnCompleteCount: 200,
    removeOnFailCount: 500,
  },
  [QUEUE_NAMES.RECOMMENDATIONS]: {
    name: QUEUE_NAMES.RECOMMENDATIONS,
    dlqName: getDlqName(QUEUE_NAMES.RECOMMENDATIONS),
    attempts: 3,
    backoffDelayMs: 1500,
    timeoutMs: 20_000,
    concurrency: 6,
    removeOnCompleteCount: 500,
    removeOnFailCount: 500,
  },
  [QUEUE_NAMES.CERTIFICATES]: {
    name: QUEUE_NAMES.CERTIFICATES,
    dlqName: getDlqName(QUEUE_NAMES.CERTIFICATES),
    attempts: 3,
    backoffDelayMs: 2500,
    timeoutMs: 30_000,
    concurrency: 3,
    removeOnCompleteCount: 500,
    removeOnFailCount: 1000,
  },
  [QUEUE_NAMES.FILE_PROCESSING]: {
    name: QUEUE_NAMES.FILE_PROCESSING,
    dlqName: getDlqName(QUEUE_NAMES.FILE_PROCESSING),
    attempts: 3,
    backoffDelayMs: 1500,
    timeoutMs: 25_000,
    concurrency: 5,
    removeOnCompleteCount: 500,
    removeOnFailCount: 1000,
  },
};

/**
 * Builds a deterministic, BullMQ-v5-compliant idempotent job ID (no colons ':').
 * Identical logical business events always map to the exact same jobId.
 */
export function buildIdempotentJobId<K extends QueueName>(
  queueName: K,
  payload: QueuePayloadMap[K],
): string {
  let naturalKey: string;
  const targetQueue: QueueName = queueName;

  switch (targetQueue) {
    case QUEUE_NAMES.AI_GRADING: {
      const p = payload as AiGradingJobPayload;
      naturalKey = `sub-${p.submissionId}-rubric-${p.rubricId}-att-${p.attemptNumber ?? 1}`;
      break;
    }
    case QUEUE_NAMES.NOTIFICATIONS: {
      const p = payload as NotificationJobPayload;
      const channelKey = p.channels ? [...p.channels].sort().join(',') : 'ALL';
      naturalKey = `notif-${p.notificationId}-user-${p.userId}-ch-${channelKey}`;
      break;
    }
    case QUEUE_NAMES.LABOR_MARKET_SYNC: {
      const p = payload as LaborMarketSyncJobPayload;
      const bucket = p.dateBucket ?? new Date().toISOString().slice(0, 13);
      naturalKey = `market-${p.region.toLowerCase()}-${p.specialtyCode ?? 'all'}-${bucket}`;
      break;
    }
    case QUEUE_NAMES.RECOMMENDATIONS: {
      const p = payload as RecommendationsJobPayload;
      naturalKey = `rec-${p.studentId}-${p.triggerSource}-${p.sourceEntityId ?? 'latest'}`;
      break;
    }
    case QUEUE_NAMES.CERTIFICATES: {
      const p = payload as CertificateJobPayload;
      naturalKey = `cert-${p.certificateId}-enr-${p.enrollmentId}`;
      break;
    }
    case QUEUE_NAMES.FILE_PROCESSING: {
      const p = payload as FileProcessingJobPayload;
      naturalKey = `file-${p.fileId}-${p.bucket}-${p.objectKey}`;
      break;
    }
  }

  const digest = sha256Hash(`${queueName}::${naturalKey}`).slice(0, 24);
  const safePrefix = queueName.replace(/[^a-z0-9-]/gi, '-');
  return `${safePrefix}__${digest}`;
}
