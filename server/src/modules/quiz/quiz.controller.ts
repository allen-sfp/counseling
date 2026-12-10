import { existsSync, readFileSync } from 'fs';
import { extname, join, sep } from 'path';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { resolveQuizImageDir } from '../../common/utils/quiz-image-dir';
import {
  AnswerDto,
  DailyCheckinDto,
  EmotionJournalSaveDto,
  QuizListQueryDto,
  RewardQuotaDto,
  StartSessionDto,
  UnlockByQuotaDto,
} from './quiz.dto';
import { GuideService } from './guide.service';
import { QuotaService } from './quota.service';
import { QuizService } from './quiz.service';

/** 主体合规模式下发的能力开关（前端据此收敛个人主体下的预约/付费/入驻入口） */
export interface RuntimeFeatures {
  mode: 'personal' | 'business';
  /** 咨询师预约（列表详情保留展示，但预约动作关闭） */
  booking: boolean;
  /** 一切付费/价格展示 */
  payment: boolean;
  /** 咨询师入驻申请入口 */
  onboarding: boolean;
  /** 咨询师详情页对接二维码（总开关；具体咨询师仍需已书面授权且配置了二维码） */
  contactQr: boolean;
  /** v0.9 流量主广告总开关（需 UV≥500 且已开通流量主，默认关） */
  adsEnabled: boolean;
  /** 各广告位 ID；为空表示该形式未配置，前端不得创建实例 */
  adRewardedId: string;
  adBannerId: string;
  adInterstitialId: string;
  /** v0.9 虚拟支付开关：仅 business 主体且已开通虚拟支付商户号才可能为 true */
  virtualPayEnabled: boolean;
}

@ApiTags('小程序 · 测试广场（T-01～T-05/T-39～T-44/T-63～T-66）')
@Controller('q')
export class QuizCatalogController {
  constructor(
    private readonly quiz: QuizService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Get('runtime')
  @ApiOperation({ summary: '主体合规模式能力开关（个人主体瘦身版 / 企业完整版）' })
  runtime(): RuntimeFeatures {
    const mode = this.config.get<'personal' | 'business'>('compliance.mode') ?? 'personal';
    const business = mode === 'business';
    // v0.9 广告：总开关开 AND 至少配了一个广告位 ID 才下发（避免前端拿到空 ID 创建实例报错）
    const adsConfigured = this.config.get<{ enabled: boolean; rewardedId: string; bannerId: string; interstitialId: string }>('ads');
    const adsEnabled = !!adsConfigured?.enabled && !!(
      adsConfigured.rewardedId || adsConfigured.bannerId || adsConfigured.interstitialId
    );
    // v0.9 虚拟支付：个人主体强制关闭，即使 env 误开也不下发（合规硬闸）
    const virtualPayEnabled = business && (this.config.get<boolean>('virtualPay.enabled') ?? false);

    return {
      mode,
      booking: business,
      payment: business,
      onboarding: business,
      contactQr: this.config.get<boolean>('compliance.contactQr') ?? false,
      adsEnabled,
      adRewardedId: adsEnabled ? adsConfigured.rewardedId ?? '' : '',
      adBannerId: adsEnabled ? adsConfigured.bannerId ?? '' : '',
      adInterstitialId: adsEnabled ? adsConfigured.interstitialId ?? '' : '',
      virtualPayEnabled,
    };
  }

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

  @Public()
  @Get('catalog')
  @ApiOperation({ summary: '分类页 v0.6：趣味8分类 + 专业5人群' })
  catalog() {
    return this.quiz.catalog();
  }

  /**
   * 图片题资源内网通道（v0.7.18）。
   * 小程序体验版/正式版走 wx.cloud.callContainer，image 组件无法直接加载内网响应，
   * 故由此接口返回 base64，前端拼 data URI 显示。
   * 路径相对 seeds/data/quiz_images，严格拒绝越权字符。
   */
  @Public()
  @Get('quiz-image')
  @ApiOperation({ summary: '图片题资源 base64（callContainer 内网通道专用）' })
  quizImage(@Query('path') path: string): { mime: string; data: string } {
    if (!path || path.includes('..') || path.includes('\0') || path.startsWith('/')) {
      throw new BadRequestException('invalid image path');
    }
    const root = resolveQuizImageDir();
    const file = join(root, path);
    if (!file.startsWith(root + sep) || !existsSync(file)) {
      throw new NotFoundException('image not found');
    }
    const ext = extname(file).toLowerCase();
    const mime =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { mime, data: readFileSync(file).toString('base64') };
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

  @Get('daily')
  @ApiOperation({ summary: 'v0.7.5 今日一问详情（题目+打卡态+连续天数+回应）' })
  daily(@CurrentUser() principal: AuthPrincipal) {
    return this.quiz.dailyDetail(principal);
  }

  @Post('daily/checkin')
  @ApiOperation({ summary: 'v0.7.5 每日一问打卡（幂等，返回连续天数）' })
  dailyCheckin(@Body() dto: DailyCheckinDto, @CurrentUser() principal: AuthPrincipal) {
    return this.quiz.dailyCheckin(dto, principal);
  }

  @Get('journal/today')
  @ApiOperation({ summary: 'v0.8.0 情绪日记今日数据（日记+每日一问合并）' })
  journalToday(@CurrentUser() principal: AuthPrincipal) {
    return this.quiz.journalToday(principal);
  }

  @Post('journal/save')
  @ApiOperation({ summary: 'v0.8.0 保存今日情绪日记（幂等覆盖，命中危机词走 G-23）' })
  journalSave(@Body() dto: EmotionJournalSaveDto, @CurrentUser() principal: AuthPrincipal) {
    return this.quiz.journalSave(dto, principal);
  }

  @Get('journal/history')
  @ApiOperation({ summary: 'v0.8.0 情绪日记历史（供日历回看）' })
  journalHistory(@Query('days') days: string, @CurrentUser() principal: AuthPrincipal) {
    return this.quiz.journalHistory(principal, days ? Number(days) : 30);
  }

  @Get('journal/insight')
  @ApiOperation({ summary: 'v0.8.0 情绪洞察（近 N 天分布，只描述不诊断）' })
  journalInsight(@Query('days') days: string, @CurrentUser() principal: AuthPrincipal) {
    return this.quiz.journalInsight(principal, days ? Number(days) : 7);
  }

  @Get('reports')
  @ApiOperation({ summary: 'v0.6.6 最近测评列表（当前用户真实历史）' })
  myReports(@Query('limit') limit: string, @CurrentUser() principal: AuthPrincipal) {
    return this.quiz.myReports(principal, limit ? Number(limit) : 20);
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
