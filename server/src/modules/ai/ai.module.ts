import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizRiskEvent } from '../../database/entities/miniapp-quiz.entities';
import { AuditModule } from '../audit/audit.module';
import { AiController } from './ai.controller';
import { AiSafetyService } from './ai-safety';
import { AiService } from './ai.service';

/**
 * AI 助手模块：
 * - ComplianceService / NotificationService 由全局 SharedModule 提供；
 * - 高风险线索复用 biz_risk_event，不新增表；
 * - 会话上下文不落库。
 */
@Module({
  imports: [TypeOrmModule.forFeature([BizRiskEvent]), AuditModule],
  controllers: [AiController],
  providers: [AiSafetyService, AiService],
  exports: [AiService],
})
export class AiModule {}
