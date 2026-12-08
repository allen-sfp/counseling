import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BizQuiz,
  BizQuizQuestion,
  BizQuizSession,
  BizQuizResult,
  BizQuota,
  BizRiskEvent,
  BizDailyCheckin,
} from '../../database/entities/miniapp-quiz.entities';
import { BizScale, BizScaleQuestion } from '../../database/entities/business-assessment.entities';
import { BizOrder, BizPayment } from '../../database/entities/business-order.entities';
import {
  QuotaController,
  QuizAnswerController,
  QuizCatalogController,
} from './quiz.controller';
import { QuizPayController } from './quiz-pay.controller';
import { GuideService } from './guide.service';
import { QuotaService } from './quota.service';
import { QuizPayService } from './quiz-pay.service';
import { QuizService } from './quiz.service';

/**
 * 测试小程序测评核心（产品设计 v1.4 / 技术方案 §7 T-01～T-70）：
 * - QuizService：会话/答题/计分/报告/列表/首页
 * - QuotaService：每周 3 次免费额度（行锁幂等）
 * - GuideService：专业量表引导页三段内容
 * 复用 G 底座的 auth/jwt/租户拦截/统一响应，不重复实现。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      BizQuiz,
      BizQuizQuestion,
      BizQuizSession,
      BizQuizResult,
      BizQuota,
      BizRiskEvent,
      BizDailyCheckin,
      BizScale,
      BizScaleQuestion,
      BizOrder,
      BizPayment,
    ]),
  ],
  controllers: [
    QuizCatalogController,
    QuizAnswerController,
    QuotaController,
    QuizPayController,
  ],
  providers: [QuizService, QuotaService, GuideService, QuizPayService],
  exports: [QuizService, QuotaService, GuideService, QuizPayService],
})
export class QuizModule {}
