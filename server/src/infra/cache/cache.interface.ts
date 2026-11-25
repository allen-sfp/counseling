/**
 * 缓存抽象：登录锁定、验证码、令牌吊销等横切能力都依赖它。
 * Redis 与内存实现可切换（REDIS_ENABLED），保证单测与本地无 Redis 时仍可运行。
 */
export interface CacheStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  /** 原子自增；ttlSeconds 存在时同步刷新过期时间 */
  incr(key: string, ttlSeconds?: number): Promise<number>;
  /** 剩余秒数：>0 有效，-1 无过期，-2 不存在 */
  ttl(key: string): Promise<number>;
  exists(key: string): Promise<boolean>;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}
