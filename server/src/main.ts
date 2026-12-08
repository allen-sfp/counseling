import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, CONFIG_SOURCE } from './app.module';
import { configureHttpApp } from './bootstrap/configure-http-app';
import { preflightDeploymentEnv } from './bootstrap/preflight';
import { ensureDatabaseExists } from './bootstrap/ensure-database';
import { AppLogger, createPinoLogger } from './common/logger/app-logger';

/** 是否运行在容器内（Docker 会创建 /.dockerenv） */
function inContainer(): boolean {
  try {
    return existsSync('/.dockerenv');
  } catch {
    return false;
  }
}

/**
 * 解析监听端口。
 *
 * 微信云托管只接受 **80**：探针是 `dial tcp <pod-ip>:80`，进程若监听别的端口，
 * 部署会直接报 `connection refused`（看起来像进程挂了，其实是端口没对上）。
 * 因此容器内 / 生产环境强制 80；确需自定义端口的其他托管环境可显式设置
 * `ALLOW_NON_80_PORT=true` 放行 PORT。
 */
function resolvePort(): number {
  const configured = Number(process.env.PORT);
  const hasCustom = Number.isFinite(configured) && configured > 0;
  const containerized = process.env.NODE_ENV === 'production' || inContainer();

  if (containerized) {
    if (hasCustom && configured !== 80) {
      if (process.env.ALLOW_NON_80_PORT === 'true') return configured;
      // eslint-disable-next-line no-console
      console.warn(
        `[bootstrap] 微信云托管只接受 80 端口，已忽略 PORT=${configured}（确需自定义请设置 ALLOW_NON_80_PORT=true）`,
      );
    }
    return 80;
  }
  return hasCustom ? configured : 3100;
}

async function bootstrap(): Promise<void> {
  // 必须在 NestFactory.create 之前：这里会拦截容器内使用回环地址的数据库配置，
  // 并在未配置 Redis 时把 REDIS_ENABLED 改写为 false（配置模块随后读取该变量）。
  preflightDeploymentEnv();

  // 首次部署（DB_AUTO_MIGRATE=true）时先确保业务库存在：云托管开通 MySQL 只建实例不建库，
  // 库不存在时 TypeORM 会报 Unknown database 并反复重启。建库幂等，建完才进入迁移建表。
  await ensureDatabaseExists();

  const env = process.env.NODE_ENV ?? 'development';
  const port = resolvePort();

  // 启动前把关键配置打到 stdout：云托管「部署版本失败」时，第一眼看这里就能区分
  // 是端口不对、还是数据库/Redis 连不上（连不上会导致进程退出，探针全部 refused）
  // eslint-disable-next-line no-console
  console.info(
    `[bootstrap] env=${env} port=${port} configSource=${CONFIG_SOURCE} ` +
      `db=${process.env.DB_HOST ?? '127.0.0.1'}:${process.env.DB_PORT ?? '13306'}/${process.env.DB_DATABASE ?? 'seeksoul'} ` +
      `migrate=${process.env.DB_AUTO_MIGRATE === 'true' ? 'on' : 'off'} ` +
      `redis=${
        process.env.REDIS_ENABLED === 'false'
          ? 'off(内存缓存)'
          : `${process.env.REDIS_HOST ?? '127.0.0.1'}:${process.env.REDIS_PORT ?? '6379'}`
      }`,
  );

  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });

  const config = app.get(ConfigService);
  const prefix = config.get<string>('apiPrefix') ?? 'api';

  const logger = new AppLogger(createPinoLogger(env === 'production' ? 'info' : 'debug'));
  app.useLogger(logger);
  app.enableShutdownHooks();

  configureHttpApp(app);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('拾光心理 seeksoul API')
    .setDescription(
      '三系统 + 共享底座接口契约（对应 PRD v0.5 / 技术方案 v1.0）。错误码分段：1xxxx 参数 / 2xxxx 认证授权 / 3xxxx 业务 / 4xxxx 限流 / 5xxxx 系统。',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup(
    `${prefix}/docs`,
    app,
    SwaggerModule.createDocument(app, swaggerConfig),
  );

  await app.listen(port, '0.0.0.0');

  logger.log(`seeksoul-server 启动完成 env=${env} port=${port} prefix=/${prefix}`, 'Bootstrap');
}

bootstrap().catch((error: unknown) => {
  // 启动失败（如数据库不可达、端口被占用）必须明确输出原因后退出，
  // 否则云托管只会看到探针 refused，无法判断根因。
  const detail = error instanceof Error ? error.stack ?? error.message : String(error);
  // eslint-disable-next-line no-console
  console.error(`[bootstrap] 启动失败: ${detail}`);
  // eslint-disable-next-line no-console
  console.error(
    '[bootstrap] 排查顺序：① 云托管「服务端口」是否填 80；② DB_HOST/DB_PORT 是否为云托管内网可访问的地址' +
      '（本地 docker-compose 的 127.0.0.1:13306 在容器里必然连不上）；③ DB 账号是否允许该来源访问；' +
      '④ REDIS_ENABLED=false 可先排除缓存依赖；⑤ 首次部署 DB_AUTO_MIGRATE=true 时迁移是否失败。',
  );
  console.error('[bootstrap] 进程立即退出（平台会重启容器）。以上 console.error 之后的日志即为根因，请优先看第一段。');

  // 必须显式退出：只设 process.exitCode 时，若 Redis 重连/定时器等句柄仍在，
  // Node 进程会「活着但不监听 80」，平台探针持续 refused → Back-off restarting failed container。
  // 延时 150ms 让日志刷新到云托管的日志采集管道后再退出。
  setTimeout(() => process.exit(1), 150);
});
