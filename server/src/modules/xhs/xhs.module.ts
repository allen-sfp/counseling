import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BizXhsAccount,
  BizXhsKeyword,
  BizXhsNote,
  BizXhsScript,
  BizXhsTopic,
} from '../../database/entities/business-xhs.entities';
import { AuditModule } from '../audit/audit.module';
import { GrowthModule } from '../growth/growth.module';
import { XhsAdminController } from './xhs.controller';
import { XhsService } from './xhs.service';

/**
 * 小红书引流（X1-X5）：关键词/选题/笔记合规审核/账号矩阵/话术/数据回填。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([BizXhsKeyword, BizXhsTopic, BizXhsAccount, BizXhsNote, BizXhsScript]),
    AuditModule,
    GrowthModule,
  ],
  controllers: [XhsAdminController],
  providers: [XhsService],
  exports: [XhsService],
})
export class XhsModule {}
