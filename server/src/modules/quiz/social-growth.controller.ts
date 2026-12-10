import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { PairingAnswerDto, PairingClaimDto, PairingCreateDto } from './quiz.dto';
import { SocialGrowthService } from './social-growth.service';

@ApiTags('小程序 · 好友互测与换位思考（v1.0）')
@Controller('q/pairing')
export class PairingController {
  constructor(private readonly social: SocialGrowthService) {}

  @Post('create')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'P-01 发起互测，返回分享 token 与路径' })
  create(@Body() dto: PairingCreateDto, @CurrentUser() principal: AuthPrincipal) {
    return this.social.createPairing(dto.quizId, dto.mode, principal);
  }

  @Public()
  @Get('detail')
  @ApiOperation({ summary: 'P-02 游客打开分享卡拉题目（无需登录）' })
  detail(@Query('token') token: string) {
    return this.social.pairingDetail(token);
  }

  @Public()
  @Post('answer')
  @ApiOperation({ summary: 'P-02/P-07 游客提交答案（危机词硬中断）' })
  answer(@Body() dto: PairingAnswerDto, @CurrentUser() principal?: AuthPrincipal) {
    return this.social.submitAnswer(dto.token, dto.role, dto.answers, principal);
  }

  @Post('claim')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'P-03 登录后把游客答案归属到账号' })
  claim(@Body() dto: PairingClaimDto, @CurrentUser() principal: AuthPrincipal) {
    return this.social.claimAnswer(dto.token, dto.role, principal);
  }

  @Get('report/:reportId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'P-04 对比报告（仅配对双方可见，第三方 403）' })
  report(@Param('reportId') reportId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.social.getReport(reportId, principal);
  }
}

@ApiTags('小程序 · 图鉴勋章（v1.0）')
@ApiBearerAuth()
@Controller('q/badges')
export class BadgeController {
  constructor(private readonly social: SocialGrowthService) {}

  @Get()
  @ApiOperation({ summary: 'B-02 图鉴列表（已解锁/未解锁 + 收集进度）' })
  list(@CurrentUser() principal: AuthPrincipal) {
    return this.social.listBadges(principal);
  }
}
