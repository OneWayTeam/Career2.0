import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError } from '@career-nav/api-contracts';
import { apiClient, generateIdempotencyKey } from './apiClient';

const OFFLINE_QUEUE_STORAGE_KEY = '@career-nav/offline-mutation-queue-v1';

export type OfflineMutationMethod = 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface OfflineMutation {
  idempotencyKey: string;
  method: OfflineMutationMethod;
  path: string;
  body?: unknown;
  createdAt: string;
  attempts: number;
}

export interface EnqueueOfflineMutationInput {
  method: OfflineMutationMethod;
  path: string;
  body?: unknown;
  idempotencyKey?: string;
}

export interface FlushOfflineQueueResult {
  flushed: number;
  remaining: number;
  failed: number;
}

let memoryQueueFallback: OfflineMutation[] = [];

async function readQueue(): Promise<OfflineMutation[]> {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_QUEUE_STORAGE_KEY);
    if (!raw) {
      return [...memoryQueueFallback];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    const items = parsed as OfflineMutation[];
    memoryQueueFallback = items;
    return [...items];
  } catch {
    return [...memoryQueueFallback];
  }
}

async function writeQueue(items: OfflineMutation[]): Promise<void> {
  memoryQueueFallback = [...items];
  try {
    await AsyncStorage.setItem(OFFLINE_QUEUE_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Fallback preserved in memoryQueueFallback
  }
}

/**
 * Enqueues an offline mutation with idempotency key deduplication.
 * If a mutation with the same `idempotencyKey` is already queued, it is not duplicated.
 */
export async function enqueueOfflineMutation(
  input: EnqueueOfflineMutationInput,
): Promise<OfflineMutation> {
  const queue = await readQueue();
  const idempotencyKey = input.idempotencyKey ?? generateIdempotencyKey('offline');

  const existing = queue.find((item) => item.idempotencyKey === idempotencyKey);
  if (existing) {
    return existing;
  }

  const entry: OfflineMutation = {
    idempotencyKey,
    method: input.method,
    path: input.path,
    body: input.body,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };

  queue.push(entry);
  await writeQueue(queue);
  return entry;
}

export async function getOfflineQueue(): Promise<OfflineMutation[]> {
  return readQueue();
}

export async function getOfflineQueueLength(): Promise<number> {
  const queue = await readQueue();
  return queue.length;
}

export async function clearOfflineQueue(): Promise<void> {
  memoryQueueFallback = [];
  try {
    await AsyncStorage.removeItem(OFFLINE_QUEUE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

/**
 * Flushes persisted offline mutations in FIFO order.
 * Preserves each item's `Idempotency-Key` so retried mutations never duplicate server operations.
 */
export async function flushOfflineQueue(
  executor?: (mutation: OfflineMutation) => Promise<unknown>,
): Promise<FlushOfflineQueueResult> {
  const queue = await readQueue();
  if (queue.length === 0) {
    return { flushed: 0, remaining: 0, failed: 0 };
  }

  const runMutation =
    executor ??
    ((mutation: OfflineMutation) =>
      apiClient.request({
        method: mutation.method,
        path: mutation.path,
        body: mutation.body,
        idempotencyKey: mutation.idempotencyKey,
      }));

  const remainingItems: OfflineMutation[] = [];
  let flushed = 0;
  let failed = 0;
  let stopDueToOffline = false;

  for (const item of queue) {
    if (stopDueToOffline) {
      remainingItems.push(item);
      continue;
    }

    try {
      await runMutation(item);
      flushed += 1;
    } catch (error) {
      const isRetryableNetwork =
        error instanceof ApiError
          ? error.code === 'NETWORK_OFFLINE' || error.statusCode === 0 || error.retryable
          : true;

      if (isRetryableNetwork) {
        remainingItems.push({ ...item, attempts: item.attempts + 1 });
        stopDueToOffline = true;
      } else {
        // Non-retryable 4xx error — drop from queue so it doesn't block subsequent mutations
        failed += 1;
      }
    }
  }

  await writeQueue(remainingItems);
  return {
    flushed,
    remaining: remainingItems.length,
    failed,
  };
}
