import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import {
  AnswerDto,
  QuizListQueryDto,
  RewardQuotaDto,
  StartSessionDto,
  UnlockByQuotaDto,
} from './quiz.dto';
import { GuideService } from './guide.service';
import { QuotaService } from './quota.service';
import { QuizService } from './quiz.service';

@ApiTags('小程序 · 测试广场（T-01～T-05/T-39～T-44/T-63～T-66）')
@Controller('q')
export class QuizCatalogController {
  constructor(private readonly quiz: QuizService) {}

  @Public()
  @Get('home')
  @ApiOperation({ summary: '首页信息流（主推/热榜/图片测/专业引导）' })
  home() {
    return this.quiz.home();
  }

  @Public()
  @Get('quizzes')
  @ApiOperation({ summary: '测试列表（分类/类型/AB标题）' })
  list(@Query() query: QuizListQueryDto) {
    return this.quiz.list(query);
  }
}

@ApiTags('小程序 · 测评作答（T-06～T-18/T-67～T-70）')
@ApiBearerAuth()
@Controller('q')
export class QuizAnswerController {
  constructor(
    private readonly quiz: QuizService,
    private readonly guideSvc: GuideService,
  ) {}

  @Post('sessions')
  @ApiOperation({ summary: '创建答题会话（服务端下发题目，不含答案）' })
  start(@Body() dto: StartSessionDto, @CurrentUser() principal: AuthPrincipal) {
    return this.quiz.start(dto, principal);
  }

  @Get('sessions/:sid')
  @ApiOperation({ summary: '恢复会话（断点续答）' })
  resume(@Param('sid') sid: string, @CurrentUser() principal: AuthPrincipal) {
    return this.quiz.resume(sid, principal);
  }

  @Post('sessions/:sid/answers')
  @ApiOperation({ summary: '单题作答（风险题命中即时硬中断）' })
  answer(
    @Param('sid') sid: string,
    @Body() dto: AnswerDto,
    @CurrentUser() principal: AuthPrincipal,
  ) {
    return this.quiz.answer(sid, dto, principal);
  }

  @Post('sessions/:sid/submit')
  @ApiOperation({ summary: '提交计分并生成报告（默认概览锁定）' })
  submit(@Param('sid') sid: string, @CurrentUser() principal: AuthPrincipal) {
    return this.quiz.submit(sid, principal);
  }

  @Public()
  @Get('scales/:scaleId/guide')
  @ApiOperation({ summary: '量表引导页三段内容（介绍/理论/须知）' })
  guide(@Param('scaleId') scaleId: string) {
    return this.guideSvc.get(scaleId);
  }

  @Get('reports/:reportId')
  @ApiOperation({ summary: '报告详情（未解锁仅概览）' })
  report(@Param('reportId') reportId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.quiz.report(reportId, principal);
  }
}

@ApiTags('小程序 · 每周免费额度（T-49～T-54）')
@ApiBearerAuth()
@Controller('q/quota')
export class QuotaController {
  constructor(private readonly quota: QuotaService) {}

  @Get()
  @ApiOperation({ summary: '查询本周剩余额度' })
  get(@CurrentUser() principal: AuthPrincipal) {
    return this.quota.get(principal);
  }

  @Post('unlock')
  @ApiOperation({ summary: '用额度解锁报告（幂等）' })
  unlock(@Body() dto: UnlockByQuotaDto, @CurrentUser() principal: AuthPrincipal) {
    return this.quota.unlock(dto.reportId, principal);
  }

  @Post('reward')
  @ApiOperation({ summary: '看视频/分享补充额度' })
  reward(@Body() dto: RewardQuotaDto, @CurrentUser() principal: AuthPrincipal) {
    return this.quota.reward(dto, principal);
  }
}
