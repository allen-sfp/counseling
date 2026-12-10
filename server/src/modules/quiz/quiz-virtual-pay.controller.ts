import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { VirtualPayNotifyDto, VirtualPayOrderDto } from './quiz-virtual-pay.dto';
import { QuizVirtualPayService } from './quiz-virtual-pay.service';

/**
 * v0.9 虚拟支付预留（报告深度解读解锁）。
 *
 * 独立路径 /g/virtual-pay，与现有 /g/payments（普通支付 mock）完全隔离，避免混用违规。
 * 所有接口受 virtualPay.enabled + business 主体硬闸控制，个人主体调用直接 403。
 */
@ApiTags('底座 · 虚拟支付预留（企业/个体户专属，默认关闭）')
@ApiBearerAuth()
@Controller('g/virtual-pay')
export class QuizVirtualPayController {
  constructor(private readonly pay: QuizVirtualPayService) {}

  @Post('order')
  @ApiOperation({ summary: '创建报告深度解读解锁订单（预留，需开通虚拟支付）' })
  create(@Body() dto: VirtualPayOrderDto, @CurrentUser() principal: AuthPrincipal) {
    return this.pay.createOrder(dto, principal);
  }

  @Get('order/:no')
  @ApiOperation({ summary: '查询订单状态（前端轮询兜底）' })
  query(@Param('no') no: string, @CurrentUser() principal: AuthPrincipal) {
    return this.pay.queryOrder(no, principal);
  }

  @Public()
  @Post('notify')
  @ApiOperation({ summary: '虚拟支付发货回调（预留；接入真实商户号后需校验微信签名）' })
  notify(@Body() dto: VirtualPayNotifyDto) {
    return this.pay.deliver(dto);
  }
}
