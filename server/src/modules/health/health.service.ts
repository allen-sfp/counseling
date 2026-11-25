import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { CACHE_STORE } from '../../common/constants/tokens';
import { CacheStore } from '../../infra/cache/cache.interface';

export type DependencyStatus = 'up' | 'down';

export interface HealthReport {
  status: 'ok' | 'degraded';
  env: string;
  uptimeSeconds: number;
  checks: {
    database: DependencyStatus;
    cache: DependencyStatus;
  };
}

/**
 * 健康检查：区分 liveness（进程存活）与依赖可用性。
 * 依赖不可用时返回 503，供 Nginx/编排层摘流量（技术方案 9.4）。
 */
@Injectable()
export class HealthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    @Inject(CACHE_STORE) private readonly cache: CacheStore,
  ) {}

  async check(): Promise<HealthReport> {
    const [database, cacheReady] = await Promise.all([this.checkDatabase(), this.cache.ping()]);
    const cache: DependencyStatus = cacheReady ? 'up' : 'down';

    return {
      status: database === 'up' && cache === 'up' ? 'ok' : 'degraded',
      env: this.config.get<string>('env') ?? 'development',
      uptimeSeconds: Math.floor(process.uptime()),
      checks: { database, cache },
    };
  }

  private async checkDatabase(): Promise<DependencyStatus> {
    try {
      await this.dataSource.query('SELECT 1');
      return 'up';
    } catch {
      return 'down';
    }
  }
}
