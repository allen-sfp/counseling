import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionGuard } from './common/guards/permission.guard';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { SecurityModule } from './common/security/security.module';
import configuration from './config/configuration';
import { envValidationSchema } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { CacheModule } from './infra/cache/cache.module';
import { TokenModule } from './infra/token/token.module';
import { AiModule } from './modules/ai/ai.module';
import { AuditModule } from './modules/audit/audit.module';
import { AssessmentModule } from './modules/assessment/assessment.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClientModule } from './modules/client/client.module';
import { ContentModule } from './modules/content/content.module';
import { CounselorModule } from './modules/counselor/counselor.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { GrowthModule } from './modules/growth/growth.module';
import { HealthModule } from './modules/health/health.module';
import { ImModule } from './modules/im/im.module';
import { MarketingModule } from './modules/marketing/marketing.module';
import { OrderModule } from './modules/order/order.module';
import { PermissionModule } from './modules/permission/permission.module';
import { QuizModule } from './modules/quiz/quiz.module';
import { ScheduleModule } from './modules/schedule/schedule.module';
import { SettlementModule } from './modules/settlement/settlement.module';
import { SharedModule } from './modules/shared/shared.module';
import { TenantModule } from './modules/tenant/tenant.module';
import { UserModule } from './modules/user/user.module';
import { XhsModule } from './modules/xhs/xhs.module';
import { FeedbackModule } from './modules/feedback/feedback.module';
import { FavoriteModule } from './modules/favorite/favorite.module';

/**
 * 配置来源隔离（方案 A）：
 * - 本地 development / test：只读取 server/.env.local，不读取 .env，避免两套文件并存导致来源不明；
 * - 生产 production / 云托管：ignoreEnvFile=true，完全由控制台环境变量注入，镜像内不带任何环境文件。
 * 路径按 __dirname 解析，src 与 dist 阶段都指向 server/.env.local，且不依赖启动 cwd。
 */
const isProduction = process.env.NODE_ENV === 'production';
const localEnvFile = resolve(__dirname, '../.env.local');

/** 供启动日志明确标注配置来源，避免"本地文件被带上云"却看不出来 */
export const CONFIG_SOURCE = isProduction
  ? 'cloud-env'
  : existsSync(localEnvFile)
    ? 'local-file'
    : 'process-env';

/**
 * 应用根模块：模块化单体（技术方案 3.2）。
 * 认证、响应包装、异常出口注册为全局能力，业务模块不重复实现。
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      ignoreEnvFile: isProduction,
      envFilePath: [localEnvFile],
      load: [configuration],
      validationSchema: envValidationSchema,
      validationOptions: { abortEarly: false, allowUnknown: true },
    }),
    DatabaseModule,
    CacheModule,
    SecurityModule,
    TokenModule,
    SharedModule,
    AuditModule,
    UserModule,
    TenantModule,
    PermissionModule,
    AuthModule,
    GrowthModule,
    CounselorModule,
    AssessmentModule,
    QuizModule,
    ClientModule,
    OrderModule,
    SettlementModule,
    ScheduleModule,
    ImModule,
    AiModule,
    ContentModule,
    MarketingModule,
    XhsModule,
    FeedbackModule,
    FavoriteModule,
    DashboardModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
