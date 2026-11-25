import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { TraceIdMiddleware } from '../common/middleware/trace-id.middleware';

/**
 * HTTP 层统一装配：main.ts 与 e2e 共用同一套中间件/管道/权限前缀，
 * 避免测试环境与运行时行为分叉（traceId、校验规则等）。
 */
export function configureHttpApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService);
  const prefix = config.get<string>('apiPrefix') ?? 'api';

  // 链路追踪 + 代理场景下的真实客户端 IP（审计需要）
  const traceIdMiddleware = new TraceIdMiddleware();
  app.use(traceIdMiddleware.use.bind(traceIdMiddleware));
  app.set('trust proxy', true);

  app.setGlobalPrefix(prefix);
  app.enableCors({
    origin: true,
    credentials: true,
    exposedHeaders: ['x-trace-id'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidUnknownValues: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
}
