import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureHttpApp } from './bootstrap/configure-http-app';
import { AppLogger, createPinoLogger } from './common/logger/app-logger';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });

  const config = app.get(ConfigService);
  const env = config.get<string>('env') ?? 'development';
  // 生产（微信云托管）容器固定监听 80；开发默认 3100，均可用 PORT 覆盖
  const port = config.get<number>('port') ?? (env === 'production' ? 80 : 3100);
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
  // 启动失败（如端口占用、数据库不可达）必须明确输出原因后退出
  const detail = error instanceof Error ? error.stack ?? error.message : String(error);
  // eslint-disable-next-line no-console
  console.error(`[bootstrap] 启动失败: ${detail}`);
  process.exitCode = 1;
});
