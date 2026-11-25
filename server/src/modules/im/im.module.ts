import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizClientProfile, BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizOrder } from '../../database/entities/business-order.entities';
import { BizImMessage, BizImSession } from '../../database/entities/business-schedule.entities';
import { AuditModule } from '../audit/audit.module';
import { ImAdminController, ImClientController, ImCounselorController } from './im.controller';
import { ImService } from './im.service';

/**
 * IM 消息（C6/Z8）：会话、未读回执、消息加密、危机词预警。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([BizImSession, BizImMessage, BizCounselor, BizClientProfile, BizOrder]),
    AuditModule,
  ],
  controllers: [ImClientController, ImCounselorController, ImAdminController],
  providers: [ImService],
  exports: [ImService],
})
export class ImModule {}
