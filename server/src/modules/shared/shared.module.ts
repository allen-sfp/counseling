import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComplianceService } from '../../common/compliance/compliance.service';
import { BizAssessment } from '../../database/entities/business-assessment.entities';
import { BizCareReminder, BizCounselor, BizProfileEvent } from '../../database/entities/business-counselor.entities';
import { BizMarketingConfig } from '../../database/entities/business-content.entities';
import { BizNotification } from '../../database/entities/business-growth.entities';
import { BizOrder } from '../../database/entities/business-order.entities';
import { BizAppointment } from '../../database/entities/business-schedule.entities';
import { CounselorResolver } from './counselor-resolver.service';
import { CronService } from './cron.service';
import { NotificationService } from './notification.service';
import { TimelineService } from './timeline.service';

/**
 * 业务共享能力（全局）：合规检测、站内通知、时间线、咨询师上下文、定时任务。
 * 各业务模块直接注入，无需重复 import。
 */
@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      BizNotification,
      BizProfileEvent,
      BizCounselor,
      BizAssessment,
      BizCareReminder,
      BizOrder,
      BizAppointment,
      BizMarketingConfig,
    ]),
  ],
  providers: [ComplianceService, NotificationService, TimelineService, CounselorResolver, CronService],
  exports: [ComplianceService, NotificationService, TimelineService, CounselorResolver, CronService],
})
export class SharedModule {}
