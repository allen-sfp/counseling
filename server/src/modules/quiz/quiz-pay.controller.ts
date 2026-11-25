import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { PayCallbackDto } from '../order/order.dto';
import {
  CreateReportOrderDto,
  MockPayConfirmDto,
  RefundReportOrderDto,
} from './quiz-pay.dto';
import { QuizPayService } from './quiz-pay.service';

/**
 * 报告买断支付（T-55～T-62），沿用 G 底座支付规范路径。
 * 当前 provider=mock_wechat：下单返回模拟收银台参数，确认走 mock 回调；
 * 真实微信支付对接时替换 settle 的验签来源即可，前端路径不变。
 */
@ApiTags('底座 · 报告买断支付（mock_wechat / T-55～T-62）')
@ApiBearerAuth()
@Controller('g/payments')
export class QuizPayController {
  constructor(private readonly pay: QuizPayService) {}

  @Post('order')
  @ApiOperation({ summary: '创建报告买断订单（金额服务端锁定，幂等）' })
  create(@Body() dto: CreateReportOrderDto, @CurrentUser() principal: AuthPrincipal) {
    return this.pay.createOrder(dto, principal);
  }

  @Get('order/:no')
  @ApiOperation({ summary: '查询订单状态（T-57 前端轮询）' })
  query(@Param('no') no: string, @CurrentUser() principal: AuthPrincipal) {
    return this.pay.queryOrder(no, principal);
  }

  @Public()
  @Post('notify')
  @ApiOperation({ summary: '支付回调（验金额 + 幂等 + 履约，真实对接时校验微信签名）' })
  notify(@Body() dto: PayCallbackDto) {
    return this.pay.settle({
      outTradeNo: dto.outTradeNo,
      success: dto.success,
      amountCent: dto.amountCent,
      transactionId: dto.transactionId,
    });
  }

  @Post('mock/confirm')
  @ApiOperation({ summary: '模拟支付确认（mock 阶段前端直接调用，替代微信回调）' })
  mockConfirm(@Body() dto: MockPayConfirmDto) {
    return this.pay.settle({
      outTradeNo: dto.outTradeNo,
      success: dto.success,
      transactionId: dto.transactionId,
    });
  }

  @Post('refund')
  @ApiOperation({ summary: '异常重复扣款原路退款（T-62）' })
  refund(@Body() dto: RefundReportOrderDto, @CurrentUser() principal: AuthPrincipal) {
    return this.pay.refund(dto, principal);
  }
}
