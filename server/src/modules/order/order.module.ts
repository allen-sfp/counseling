import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizAttribution } from '../../database/entities/business-growth.entities';
import {
  BizOrder,
  BizPayment,
  BizRefund,
  BizServiceOffering,
  BizSku,
} from '../../database/entities/business-order.entities';
import { BizAppointment, BizScheduleSlot } from '../../database/entities/business-schedule.entities';
import { AssessmentModule } from '../assessment/assessment.module';
import { AuditModule } from '../audit/audit.module';
import { GrowthModule } from '../growth/growth.module';
import { MarketingModule } from '../marketing/marketing.module';
import { OrderAdminController, OrderClientController, PayCallbackController } from './order.controller';
import { OrderService } from './order.service';

/**
 * 交易（C3/P2/O3）：SKU、下单幂等、支付回调、履约权益、退款审批。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      BizOrder,
      BizSku,
      BizPayment,
      BizRefund,
      BizServiceOffering,
      BizAppointment,
      BizScheduleSlot,
      BizCounselor,
      BizAttribution,
    ]),
    AuditModule,
    AssessmentModule,
    GrowthModule,
    MarketingModule,
  ],
  controllers: [OrderClientController, PayCallbackController, OrderAdminController],
  providers: [OrderService],
  exports: [OrderService],
})
export class OrderModule {}
