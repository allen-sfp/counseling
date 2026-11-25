import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BizAssessment,
  BizAssessmentAssignment,
  BizReport,
  BizScale,
  BizScaleQuestion,
} from '../../database/entities/business-assessment.entities';
import { BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizAttribution } from '../../database/entities/business-growth.entities';
import { AuditModule } from '../audit/audit.module';
import { GrowthModule } from '../growth/growth.module';
import {
  AssessmentController,
  CounselorAssessmentController,
  CounselorReportController,
  ReportController,
  ReportShareController,
  ScaleAdminController,
  ScaleCatalogController,
} from './assessment.controller';
import { AssessmentService } from './assessment.service';

/**
 * 量表与测评（C1/Z3/P1）：量表库、答题计分、高风险中断、报告解锁与解读。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      BizScale,
      BizScaleQuestion,
      BizAssessment,
      BizAssessmentAssignment,
      BizReport,
      BizAttribution,
      BizCounselor,
    ]),
    AuditModule,
    GrowthModule,
  ],
  controllers: [
    ScaleCatalogController,
    AssessmentController,
    ReportController,
    ReportShareController,
    CounselorAssessmentController,
    CounselorReportController,
    ScaleAdminController,
  ],
  providers: [AssessmentService],
  exports: [AssessmentService],
})
export class AssessmentModule {}
