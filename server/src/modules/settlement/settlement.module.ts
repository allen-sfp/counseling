import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizSettlement, BizWithdrawal } from '../../database/entities/business-order.entities';
import { AuditModule } from '../audit/audit.module';
import { OrderModule } from '../order/order.module';
import { SettlementAdminController, SettlementCounselorController } from './settlement.controller';
import { SettlementService } from './settlement.service';

/**
 * 分账结算与提现（G5/Z5）：结算单、提现门槛、对账导出。
 */
@Module({
  imports: [TypeOrmModule.forFeature([BizSettlement, BizWithdrawal, BizCounselor]), AuditModule, OrderModule],
  controllers: [SettlementCounselorController, SettlementAdminController],
  providers: [SettlementService],
  exports: [SettlementService],
})
export class SettlementModule {}
