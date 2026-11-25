import {
  IsBoolean,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 报告买断下单（T-55）：前端只传 reportId + 幂等键，金额一律服务端按 SKU 锁定（分）。
 */
export class CreateReportOrderDto {
  @ApiProperty({ description: '要买断的完整报告ID（qr_ 前缀）' })
  @IsString()
  @Length(8, 64)
  reportId: string;

  @ApiProperty({ description: '幂等键（前端生成的 uuid，防重复下单）' })
  @IsString()
  @Length(8, 64)
  idempotencyKey: string;
}

/** mock 模拟支付确认：仅标注成功/失败，由服务端回调逻辑履约（真实对接时由微信回调替代） */
export class MockPayConfirmDto {
  @ApiProperty({ description: '商户订单号 outTradeNo' })
  @IsString()
  @Length(4, 64)
  outTradeNo: string;

  @ApiProperty({ description: '是否支付成功（失败不扣款不解锁）' })
  @IsBoolean()
  success: boolean;

  @ApiPropertyOptional({ description: '第三方交易号（mock 可省略）' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  transactionId?: string;
}

/** 查询订单状态（T-57 前端轮询） */
export class OrderQueryDto {
  @ApiProperty({ description: '商户订单号 outTradeNo 或订单号 orderNo' })
  @IsString()
  @Length(4, 64)
  no: string;
}

/** 退款：异常重复扣款原路退回（T-62，小程序侧 mock） */
export class RefundReportOrderDto {
  @ApiProperty({ description: '商户订单号 outTradeNo' })
  @IsString()
  @Length(4, 64)
  outTradeNo: string;

  @ApiProperty({ description: '退款原因' })
  @IsString()
  @Length(2, 256)
  reason: string;
}
