import Redis from 'ioredis';
import { Logger } from '@nestjs/common';
import { CacheStore } from './cache.interface';

export interface RedisOptions {
  host: string;
  port: number;
  password: string;
  db: number;
  keyPrefix: string;
}

/**
 * Redis 缓存实现：会话、验证码、幂等键、限流计数（技术方案 1.1）。
 * 连接异常只降级记录，不让错误事件冒泡导致进程退出。
 */
export class RedisCacheStore implements CacheStore {
  private readonly logger = new Logger(RedisCacheStore.name);
  private readonly client: Redis;

  constructor(options: RedisOptions) {
    this.client = new Redis({
      host: options.host,
      port: options.port,
      password: options.password || undefined,
      db: options.db,
      keyPrefix: options.keyPrefix,
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });

    this.client.on('error', (error: Error) => {
      this.logger.warn(`Redis 连接异常：${error.message}`);
    });
    this.client.on('ready', () => {
      this.logger.log('Redis 已连接');
    });
  }

  async connect(): Promise<void> {
    if (this.client.status === 'wait') {
      await this.client.connect().catch((error: Error) => {
        this.logger.warn(`Redis 首次连接失败：${error.message}`);
      });
    }
  }

  get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.set(key, value, 'EX', ttlSeconds);
      return;
    }
    await this.client.set(key, value);
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async incr(key: string, ttlSeconds?: number): Promise<number> {
    const value = await this.client.incr(key);
    if (ttlSeconds) {
      await this.client.expire(key, ttlSeconds);
    }
    return value;
  }

  ttl(key: string): Promise<number> {
    return this.client.ttl(key);
  }

  async exists(key: string): Promise<boolean> {
    const count = await this.client.exists(key);
    return count > 0;
  }

  async ping(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.client.quit().catch(() => undefined);
  }
}
