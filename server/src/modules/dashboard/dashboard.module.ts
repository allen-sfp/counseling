import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizAssessment, BizReport } from '../../database/entities/business-assessment.entities';
import { BizClientProfile, BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizChannel } from '../../database/entities/business-growth.entities';
import { BizAppointment, BizImSession } from '../../database/entities/business-schedule.entities';
import { BizOrder, BizSettlement } from '../../database/entities/business-order.entities';
import { BizXhsNote } from '../../database/entities/business-xhs.entities';
import { GrowthModule } from '../growth/growth.module';
import { CounselorWorkbenchController, DashboardAdminController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

/**
 * 数据看板（O4）与咨询师工作台（Z1）聚合：
 * 复用增长归因口径，只做读侧聚合，不写业务数据。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      BizXhsNote,
      BizChannel,
      BizCounselor,
      BizClientProfile,
      BizAppointment,
      BizImSession,
      BizOrder,
      BizSettlement,
      BizAssessment,
      BizReport,
    ]),
    GrowthModule,
  ],
  controllers: [DashboardAdminController, CounselorWorkbenchController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashboardModule {}
