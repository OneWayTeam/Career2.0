import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

interface MemoryCacheEntry {
  raw: string;
  expiresAt: number | null;
}

@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private readonly memoryStore = new Map<string, MemoryCacheEntry>();
  private redisClient: Redis | null = null;
  private redisAvailable = false;

  constructor() {
    this.initRedisClient();
  }

  private initRedisClient(): void {
    const isTestEnv = process.env.NODE_ENV === 'test';
    const redisUrl = process.env.REDIS_URL;

    if (isTestEnv || !redisUrl) {
      this.redisAvailable = false;
      return;
    }

    try {
      const client = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        connectTimeout: 2500,
        retryStrategy: (times: number) => {
          if (times > 2) {
            return null;
          }
          return Math.min(times * 250, 1000);
        },
      });

      client.on('ready', () => {
        this.redisAvailable = true;
      });

      client.on('end', () => {
        this.redisAvailable = false;
      });

      client.on('error', (err: Error) => {
        if (this.redisAvailable) {
          this.logger.warn(`Redis connection degraded, using in-memory fallback: ${err.message}`);
        }
        this.redisAvailable = false;
      });

      this.redisClient = client;
      void client.connect().catch(() => {
        this.redisAvailable = false;
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Redis init error';
      this.logger.warn(`Failed to initialize Redis client, falling back to memory: ${message}`);
      this.redisAvailable = false;
      this.redisClient = null;
    }
  }

  isRedisConnected(): boolean {
    return this.redisAvailable && this.redisClient !== null;
  }

  async get<T>(key: string): Promise<T | null> {
    if (this.isRedisConnected() && this.redisClient) {
      try {
        const raw = await this.redisClient.get(key);
        if (raw !== null) {
          return JSON.parse(raw) as T;
        }
        return null;
      } catch {
        this.redisAvailable = false;
      }
    }

    return this.getFromMemory<T>(key);
  }

  async set<T>(key: string, value: T, ttlSeconds = 300): Promise<void> {
    const serialized = JSON.stringify(value);
    this.setInMemory(key, serialized, ttlSeconds);

    if (this.isRedisConnected() && this.redisClient) {
      try {
        if (ttlSeconds > 0) {
          await this.redisClient.set(key, serialized, 'EX', ttlSeconds);
        } else {
          await this.redisClient.set(key, serialized);
        }
      } catch {
        this.redisAvailable = false;
      }
    }
  }

  async del(key: string): Promise<void> {
    this.memoryStore.delete(key);

    if (this.isRedisConnected() && this.redisClient) {
      try {
        await this.redisClient.del(key);
      } catch {
        this.redisAvailable = false;
      }
    }
  }

  async delByPrefix(prefix: string): Promise<number> {
    let deleted = 0;
    for (const key of this.memoryStore.keys()) {
      if (key.startsWith(prefix)) {
        this.memoryStore.delete(key);
        deleted += 1;
      }
    }

    if (this.isRedisConnected() && this.redisClient) {
      try {
        const keys = await this.redisClient.keys(`${prefix}*`);
        if (keys.length > 0) {
          deleted = Math.max(deleted, await this.redisClient.del(...keys));
        }
      } catch {
        this.redisAvailable = false;
      }
    }

    return deleted;
  }

  async getOrSet<T>(key: string, factory: () => Promise<T>, ttlSeconds = 300): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const computed = await factory();
    await this.set(key, computed, ttlSeconds);
    return computed;
  }

  private getFromMemory<T>(key: string): T | null {
    const entry = this.memoryStore.get(key);
    if (!entry) {
      return null;
    }

    if (entry.expiresAt !== null && Date.now() >= entry.expiresAt) {
      this.memoryStore.delete(key);
      return null;
    }

    try {
      return JSON.parse(entry.raw) as T;
    } catch {
      this.memoryStore.delete(key);
      return null;
    }
  }

  private setInMemory(key: string, serialized: string, ttlSeconds: number): void {
    const expiresAt = ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null;
    this.memoryStore.set(key, { raw: serialized, expiresAt });
  }

  async onModuleDestroy(): Promise<void> {
    this.memoryStore.clear();
    if (this.redisClient) {
      try {
        await this.redisClient.quit();
      } catch {
        this.redisClient.disconnect();
      } finally {
        this.redisClient = null;
        this.redisAvailable = false;
      }
    }
  }
}
