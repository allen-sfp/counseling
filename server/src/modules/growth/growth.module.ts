import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizAssessment } from '../../database/entities/business-assessment.entities';
import { BizAttribution, BizChannel, BizEventLog, BizNotification } from '../../database/entities/business-growth.entities';
import { BizOrder } from '../../database/entities/business-order.entities';
import { AuditModule } from '../audit/audit.module';
import {
  AttributionAdminController,
  ChannelController,
  GrowthGatewayController,
  NotificationController,
} from './growth.controller';
import { GrowthService } from './growth.service';

/**
 * 增长底座（G-08 / G-33 / P4 / O4 / C6）：渠道码、首触归因、埋点、通知。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([BizChannel, BizAttribution, BizEventLog, BizNotification, BizAssessment, BizOrder]),
    AuditModule,
  ],
  controllers: [ChannelController, AttributionAdminController, GrowthGatewayController, NotificationController],
  providers: [GrowthService],
  exports: [GrowthService],
})
export class GrowthModule {}
