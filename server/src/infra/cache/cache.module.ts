import { Global, Inject, Logger, Module, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CACHE_STORE } from '../../common/constants/tokens';
import { CacheStore } from './cache.interface';
import { MemoryCacheStore } from './memory-cache.store';
import { RedisCacheStore } from './redis-cache.store';

/**
 * 缓存模块：按 REDIS_ENABLED 选择 Redis 或内存实现，业务侧只依赖 CacheStore 接口。
 */
@Global()
@Module({
  providers: [
    {
      provide: CACHE_STORE,
      useFactory: async (config: ConfigService): Promise<CacheStore> => {
        const enabled = config.get<boolean>('redis.enabled');
        if (!enabled) {
          return new MemoryCacheStore();
        }
        const store = new RedisCacheStore({
          host: config.getOrThrow<string>('redis.host'),
          port: config.getOrThrow<number>('redis.port'),
          password: config.get<string>('redis.password') ?? '',
          db: config.get<number>('redis.db') ?? 0,
          keyPrefix: config.get<string>('redis.keyPrefix') ?? '',
        });
        await store.connect();
        return store;
      },
      inject: [ConfigService],
    },
  ],
  exports: [CACHE_STORE],
})
export class CacheModule implements OnModuleDestroy {
  private readonly logger = new Logger(CacheModule.name);

  constructor(@Inject(CACHE_STORE) private readonly cache: CacheStore) {}

  async onModuleDestroy(): Promise<void> {
    await this.cache.close().catch((error: Error) => {
      this.logger.warn(`关闭缓存连接失败：${error.message}`);
    });
  }
}
