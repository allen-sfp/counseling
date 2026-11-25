import { join } from 'path';
import { existsSync } from 'fs';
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

  // 图片脑力测静态资源（T-11）：mock 阶段由本地目录提供，生产应替换为 CDN/COS。
  // seed 落库路径形如「图片测评题库/01_图形序列/SEQ-001_stem.png」，挂载根为其上级 quiz_images。
  const imageDir = join(process.cwd(), 'src/database/seeds/data/quiz_images');
  if (existsSync(imageDir)) {
    app.useStaticAssets(imageDir, { prefix: `/${prefix}/static/quiz-images/` });
  }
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
