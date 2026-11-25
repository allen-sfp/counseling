import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizContent, BizLearningClass, BizLearningProgress } from '../../database/entities/business-content.entities';
import { AuditModule } from '../audit/audit.module';
import {
  ContentAdminController,
  ContentCounselorClassController,
  ContentCounselorController,
  LearningClientController,
} from './content.controller';
import { ContentService } from './content.service';

/**
 * 内容学习与审核（C5/O2）：班级、内容创作与合规提交、学习进度、审核台。
 */
@Module({
  imports: [TypeOrmModule.forFeature([BizLearningClass, BizContent, BizLearningProgress]), AuditModule],
  controllers: [
    LearningClientController,
    ContentCounselorClassController,
    ContentCounselorController,
    ContentAdminController,
  ],
  providers: [ContentService],
  exports: [ContentService],
})
export class ContentModule {}
