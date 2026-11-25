import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateOrderDto {
  @ApiPropertyOptional({ description: 'SKU ID（测评/会员等平台商品）' })
  @IsOptional()
  @IsString()
  @Length(2, 32)
  skuId?: string;

  @ApiPropertyOptional({ description: '咨询服务 ID（预约或购买咨询师服务）' })
  @IsOptional()
  @IsString()
  @Length(2, 32)
  offeringId?: string;

  @ApiPropertyOptional({ description: '测评报告 ID（付费报告解锁）' })
  @IsOptional()
  @IsString()
  @Length(2, 32)
  reportId?: string;

  @ApiPropertyOptional({ description: '渠道短码' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  channelCode?: string;

  @ApiPropertyOptional({ description: '营销活动编码' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  marketingCode?: string;

  @ApiProperty({ description: '幂等键（按钮重复点击只生成一单）' })
  @IsString()
  @Length(8, 64)
  idempotencyKey: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @Length(0, 256)
  remark?: string;
}

export class PayCallbackDto {
  @ApiProperty({ description: '商户订单号（支付流水中的 out_trade_no）' })
  @IsString()
  @Length(4, 64)
  outTradeNo: string;

  @ApiPropertyOptional({ description: '第三方交易号' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  transactionId?: string;

  @ApiProperty({ description: '实付金额（分）' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  amountCent: number;

  @ApiProperty({ description: '支付是否成功' })
  @IsBoolean()
  success: boolean;

  @ApiPropertyOptional({ description: '原始回调报文' })
  @IsOptional()
  @IsObject()
  raw?: Record<string, unknown>;
}

export class RefundApplyDto {
  @ApiProperty({ description: '退款原因' })
  @IsString()
  @Length(4, 512)
  reason: string;
}

export class RefundReviewDto {
  @ApiPropertyOptional({ description: '审批意见' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  remark?: string;
}

export class ListOrdersQueryDto {
  @ApiPropertyOptional({ description: '订单状态' })
  @IsOptional()
  @IsIn(['pending_payment', 'paid', 'fulfilled', 'refunding', 'refunded', 'cancelled', 'closed'])
  status?: string;

  @ApiPropertyOptional({ description: '订单号 / 用户 ID / 标题关键字' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  keyword?: string;

  @ApiPropertyOptional({ description: '开始日期（YYYY-MM-DD）' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  startDate?: string;

  @ApiPropertyOptional({ description: '结束日期（YYYY-MM-DD）' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  endDate?: string;

  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ description: '每页数量', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}

export class ListRefundsQueryDto {
  @ApiPropertyOptional({ description: '退款状态' })
  @IsOptional()
  @IsIn(['pending', 'approved', 'rejected', 'processing', 'success', 'failed', 'manual'])
  status?: string;

  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ description: '每页数量', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}
