import { CacheStore } from './cache.interface';

interface Entry {
  value: string;
  expiresAt: number | null;
}

/**
 * 进程内缓存：开发/测试环境的 Redis 替身。
 * 仅单实例有效，生产必须使用 Redis（技术方案 1.1）。
 */
export class MemoryCacheStore implements CacheStore {
  private readonly store = new Map<string, Entry>();

  async get(key: string): Promise<string | null> {
    const entry = this.read(key);
    return entry ? entry.value : null;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    this.store.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async incr(key: string, ttlSeconds?: number): Promise<number> {
    const current = this.read(key);
    const next = (current ? Number(current.value) : 0) + 1;
    this.store.set(key, {
      value: String(next),
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : (current?.expiresAt ?? null),
    });
    return next;
  }

  async ttl(key: string): Promise<number> {
    const entry = this.read(key);
    if (!entry) {
      return -2;
    }
    if (entry.expiresAt === null) {
      return -1;
    }
    return Math.max(1, Math.ceil((entry.expiresAt - Date.now()) / 1000));
  }

  async exists(key: string): Promise<boolean> {
    return this.read(key) !== null;
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async close(): Promise<void> {
    this.store.clear();
  }

  private read(key: string): Entry | null {
    const entry = this.store.get(key);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry;
  }
}
