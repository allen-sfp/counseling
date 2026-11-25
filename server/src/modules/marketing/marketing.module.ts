import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizMarketingConfig } from '../../database/entities/business-content.entities';
import { AuditModule } from '../audit/audit.module';
import { MarketingAdminController, MarketingClientController } from './marketing.controller';
import { MarketingService } from './marketing.service';

/**
 * 营销配置独立审批流（P3/P6）：创建人≠审批人、合规拦截、生效窗口。
 */
@Module({
  imports: [TypeOrmModule.forFeature([BizMarketingConfig]), AuditModule],
  controllers: [MarketingAdminController, MarketingClientController],
  providers: [MarketingService],
  exports: [MarketingService],
})
export class MarketingModule {}
