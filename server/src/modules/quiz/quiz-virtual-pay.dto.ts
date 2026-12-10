import { IsEnum, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * v0.9 虚拟支付预留（报告深度解读解锁）。
 *
 * 注意：小程序虚拟商品必须走 wx.requestVirtualPayment + 服务端虚拟支付 API，
 * 不能复用普通微信支付（wx.requestPayment）。个人主体无权限，全部接口由开关硬闸。
 */

/** 下单：前端只传 reportId + 幂等键；金额/商品由服务端锁定 */
export class VirtualPayOrderDto {
  @ApiProperty({ description: '要解锁完整解读的报告ID（qr_ 前缀）' })
  @IsString()
  @Length(8, 64)
  reportId: string;

  @ApiProperty({ description: '幂等键（前端生成，防重复下单）' })
  @IsString()
  @Length(8, 64)
  idempotencyKey: string;
}

/** 发货回调：微信虚拟支付推送（前端不可伪造，接入真实商户号后需校验签名） */
export class VirtualPayNotifyDto {
  @ApiProperty({ description: '商户订单号 outTradeNo' })
  @IsString()
  @Length(4, 64)
  outTradeNo: string;

  @ApiProperty({ description: '支付状态：success=已支付' })
  @IsEnum(['success', 'failed', 'refunded'])
  status: 'success' | 'failed' | 'refunded';

  @ApiPropertyOptional({ description: '平台侧订单号（iOS 为 Apple 支付凭证号）' })
  @IsOptional()
  @IsString()
  @Length(0, 128)
  platformOrderId?: string;

  @ApiPropertyOptional({ description: '金额（分），服务端会与订单金额校验' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  amountCent?: number;
}
