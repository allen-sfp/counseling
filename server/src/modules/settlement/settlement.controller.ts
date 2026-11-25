import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  CreateWithdrawalDto,
  GenerateSettlementDto,
  ListSettlementsQueryDto,
  ListWithdrawalsQueryDto,
  ReconcileExportQueryDto,
  WithdrawalReviewDto,
} from './settlement.dto';
import { SettlementService } from './settlement.service';

@ApiTags('咨询师端 · 结算与提现（Z5/G5）')
@ApiBearerAuth()
@Controller('z')
export class SettlementCounselorController {
  constructor(private readonly settlement: SettlementService) {}

  @Get('settlements')
  @ApiOperation({ summary: '我的结算单与可提现余额' })
  mine(@CurrentUser() principal: AuthPrincipal) {
    return this.settlement.counselorSettlements(principal);
  }

  @Get('withdrawals')
  @ApiOperation({ summary: '我的提现记录' })
  withdrawals(@CurrentUser() principal: AuthPrincipal) {
    return this.settlement.myWithdrawals(principal);
  }

  @Post('withdrawals')
  @ApiOperation({ summary: '发起提现（满 100 元可提）' })
  create(
    @Body() dto: CreateWithdrawalDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.settlement.createWithdrawal(dto, principal, meta);
  }
}

@ApiTags('运营系统 · 分账结算（G5）')
@Controller('o')
export class SettlementAdminController {
  constructor(private readonly settlement: SettlementService) {}

  @Get('settlements')
  @RequirePermissions('settlement:manage')
  @ApiOperation({ summary: '结算单列表' })
  list(@Query() query: ListSettlementsQueryDto) {
    return this.settlement.adminList(query);
  }

  @Get('settlements/export')
  @RequirePermissions('settlement:manage')
  @ApiOperation({ summary: '对账导出（CSV 文本）' })
  export(@Query() query: ReconcileExportQueryDto) {
    return this.settlement.reconcileExport(query);
  }

  @Post('settlements/generate')
  @RequirePermissions('settlement:manage')
  @ApiOperation({ summary: '按账期生成结算单（同账期幂等）' })
  generate(
    @Body() dto: GenerateSettlementDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.settlement.generate(dto.periodStart, dto.periodEnd, operator, meta);
  }

  @Post('settlements/:settlementId/confirm')
  @RequirePermissions('settlement:manage')
  @ApiOperation({ summary: '确认结算单' })
  confirm(
    @Param('settlementId') settlementId: string,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.settlement.confirm(settlementId, operator, meta);
  }

  @Post('settlements/:settlementId/paid')
  @RequirePermissions('settlement:manage')
  @ApiOperation({ summary: '标记结算打款完成' })
  paid(
    @Param('settlementId') settlementId: string,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.settlement.markPaid(settlementId, operator, meta);
  }

  @Get('withdrawals')
  @RequirePermissions('settlement:manage')
  @ApiOperation({ summary: '提现申请列表' })
  withdrawals(@Query() query: ListWithdrawalsQueryDto) {
    return this.settlement.adminWithdrawals(query);
  }

  @Post('withdrawals/:withdrawalId/approve')
  @RequirePermissions('settlement:manage')
  @ApiOperation({ summary: '提现审批通过' })
  approve(
    @Param('withdrawalId') withdrawalId: string,
    @Body() dto: WithdrawalReviewDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.settlement.reviewWithdrawal(withdrawalId, 'approve', dto, operator, meta);
  }

  @Post('withdrawals/:withdrawalId/reject')
  @RequirePermissions('settlement:manage')
  @ApiOperation({ summary: '提现驳回' })
  reject(
    @Param('withdrawalId') withdrawalId: string,
    @Body() dto: WithdrawalReviewDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.settlement.reviewWithdrawal(withdrawalId, 'reject', dto, operator, meta);
  }

  @Post('withdrawals/:withdrawalId/paid')
  @RequirePermissions('settlement:manage')
  @ApiOperation({ summary: '提现打款完成' })
  withdrawalPaid(
    @Param('withdrawalId') withdrawalId: string,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.settlement.markWithdrawalPaid(withdrawalId, operator, meta);
  }
}
