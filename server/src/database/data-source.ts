import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';
import { DataSource } from 'typeorm';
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

// CLI（typeorm-ts-node-commonjs）与 seed 脚本共用此 DataSource。
// 方案 A：只有本地开发/测试才读取 server/.env.local；生产环境（含云托管）只读进程环境变量。
// __dirname 在 src/database 与 dist/database 下都对应 ../../.env.local，且不依赖启动 cwd。
if (process.env.NODE_ENV !== 'production') {
  loadEnv({ path: resolve(__dirname, '../../.env.local') });
}

export default new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 13306),
  username: process.env.DB_USERNAME ?? 'root',
  password: process.env.DB_PASSWORD ?? 'seeksoul_dev_root',
  database: process.env.DB_DATABASE ?? 'seeksoul',
  entities: [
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
  ],
  migrations: [resolve(__dirname, 'migrations/*{.ts,.js}')],
  synchronize: false,
  charset: 'utf8mb4',
  timezone: '+08:00',
  logging: process.env.DB_LOGGING === 'true' ? ['query', 'error'] : ['error'],
});
