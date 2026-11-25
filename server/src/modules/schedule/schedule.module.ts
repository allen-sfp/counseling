import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizClientProfile, BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizServiceOffering } from '../../database/entities/business-order.entities';
import { BizAppointment, BizScheduleSlot } from '../../database/entities/business-schedule.entities';
import { AuditModule } from '../audit/audit.module';
import { OrderModule } from '../order/order.module';
import {
  ClientAppointmentController,
  ClientSlotController,
  CounselorAppointmentController,
  CounselorScheduleController,
} from './schedule.controller';
import { ScheduleService } from './schedule.service';

/**
 * 排班与预约（G6/Z4）：时段冲突、批量排班、预约下单、取消释放与通知。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([BizScheduleSlot, BizAppointment, BizCounselor, BizServiceOffering, BizClientProfile]),
    AuditModule,
    OrderModule,
  ],
  controllers: [
    CounselorScheduleController,
    CounselorAppointmentController,
    ClientSlotController,
    ClientAppointmentController,
  ],
  providers: [ScheduleService],
  exports: [ScheduleService],
})
export class ScheduleModule {}
