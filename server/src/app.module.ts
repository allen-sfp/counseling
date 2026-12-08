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

/**
 * 应用根模块：模块化单体（技术方案 3.2）。
 * 认证、响应包装、异常出口注册为全局能力，业务模块不重复实现。
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env.local', '.env'],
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
