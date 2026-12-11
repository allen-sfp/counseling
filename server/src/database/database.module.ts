import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BizAssessment,
  BizAssessmentAssignment,
  BizReport,
  BizScale,
  BizScaleQuestion,
} from './entities/business-assessment.entities';
import { BizContent, BizLearningClass, BizLearningProgress, BizMarketingConfig } from './entities/business-content.entities';
import { BizCareReminder, BizClientProfile, BizCounselor, BizProfileEvent } from './entities/business-counselor.entities';
import { BizAttribution, BizChannel, BizEventLog, BizNotification } from './entities/business-growth.entities';
import {
  BizOrder,
  BizPayment,
  BizRefund,
  BizServiceOffering,
  BizSettlement,
  BizSku,
  BizWithdrawal,
} from './entities/business-order.entities';
import { BizAppointment, BizImMessage, BizImSession, BizScheduleSlot } from './entities/business-schedule.entities';
import {
  BizXhsAccount,
  BizXhsKeyword,
  BizXhsNote,
  BizXhsScript,
  BizXhsTopic,
} from './entities/business-xhs.entities';
import { SysAuditLog } from './entities/sys-audit-log.entity';
import { SysMenu } from './entities/sys-menu.entity';
import { SysPermission } from './entities/sys-permission.entity';
import { SysResource } from './entities/sys-resource.entity';
import { SysRolePermission } from './entities/sys-role-permission.entity';
import { SysRole } from './entities/sys-role.entity';
import { SysTenant } from './entities/sys-tenant.entity';
import { SysUserIdentity } from './entities/sys-user-identity.entity';
import { SysUserRole } from './entities/sys-user-role.entity';
import { SysUser } from './entities/sys-user.entity';
import {
  BizQuiz,
  BizQuizQuestion,
  BizQuizSession,
  BizQuizResult,
  BizQuota,
  BizRiskEvent,
  BizDailyCheckin,
  BizEmotionJournal,
  BizQuizPairing,
  BizQuizAnswerGuest,
  BizPairingReport,
  BizBadgeDef,
  BizUserBadge,
} from './entities/miniapp-quiz.entities';
import { BizUserFeedback } from './entities/business-feedback.entity';
import { BizUserFavorite } from './entities/business-favorite.entity';

export const ENTITIES = [
  SysUser,
  SysTenant,
  SysUserIdentity,
  SysAuditLog,
  SysRole,
  SysPermission,
  SysRolePermission,
  SysUserRole,
  SysMenu,
  SysResource,
  BizCounselor,
  BizClientProfile,
  BizProfileEvent,
  BizCareReminder,
  BizScale,
  BizScaleQuestion,
  BizAssessment,
  BizAssessmentAssignment,
  BizReport,
  BizChannel,
  BizAttribution,
  BizEventLog,
  BizNotification,
  BizServiceOffering,
  BizSku,
  BizOrder,
  BizPayment,
  BizRefund,
  BizSettlement,
  BizWithdrawal,
  BizScheduleSlot,
  BizAppointment,
  BizImSession,
  BizImMessage,
  BizLearningClass,
  BizContent,
  BizLearningProgress,
  BizMarketingConfig,
  BizXhsKeyword,
  BizXhsTopic,
  BizXhsAccount,
  BizXhsNote,
  BizXhsScript,
  BizQuiz,
  BizQuizQuestion,
  BizQuizSession,
  BizQuizResult,
  BizQuota,
  BizRiskEvent,
  BizDailyCheckin,
  BizEmotionJournal,
  BizQuizPairing,
  BizQuizAnswerGuest,
  BizPairingReport,
  BizBadgeDef,
  BizUserBadge,
  BizUserFeedback,
  BizUserFavorite,
];

/**
 * 数据库连接：迁移驱动，synchronize 永久关闭（技术方案 4.1）。
 * 字符集 utf8mb4、时区 +08:00，金额/计数在业务层用整型分处理。
 */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql' as const,
        host: config.getOrThrow<string>('database.host'),
        port: config.getOrThrow<number>('database.port'),
        username: config.getOrThrow<string>('database.username'),
        password: config.getOrThrow<string>('database.password'),
        database: config.getOrThrow<string>('database.database'),
        entities: ENTITIES,
        migrations: [`${__dirname}/migrations/*{.ts,.js}`],
        synchronize: false,
        // 默认不自动迁移；DB_AUTO_MIGRATE=true 时在容器启动阶段执行 pending 迁移
        // （云托管数据库仅内网可达，本地跑不了 migration:run，首次部署靠这个建表）
        migrationsRun: config.get<boolean>('database.autoMigrate') ?? false,
        charset: 'utf8mb4',
        timezone: '+08:00',
        logging: config.get<boolean>('database.logging') ? ['query', 'error'] : ['error'],
        // 云托管探针只等几十秒：数据库不可达时快速失败并打印原因，比长时间重试更有用
        retryAttempts: 3,
        retryDelay: 1000,
        extra: { connectionLimit: 10, connectTimeout: 8000 },
      }),
    }),
  ],
})
export class DatabaseModule {}
