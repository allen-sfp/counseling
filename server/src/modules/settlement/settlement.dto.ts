import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GenerateSettlementDto {
  @ApiProperty({ description: '账期开始日期（YYYY-MM-DD）' })
  @IsString()
  @Length(8, 32)
  periodStart: string;

  @ApiProperty({ description: '账期结束日期（YYYY-MM-DD）' })
  @IsString()
  @Length(8, 32)
  periodEnd: string;
}

export class ListSettlementsQueryDto {
  @ApiPropertyOptional({ description: '状态', enum: ['pending', 'confirmed', 'paid'] })
  @IsOptional()
  @IsIn(['pending', 'confirmed', 'paid'])
  status?: string;

  @ApiPropertyOptional({ description: '咨询师 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  counselorId?: string;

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

export class CreateWithdrawalDto {
  @ApiProperty({ description: '提现金额（分），不低于 100 元' })
  @Type(() => Number)
  @IsInt()
  @Min(10000)
  amountCent: number;

  @ApiProperty({ description: '收款账户（加密存储）' })
  @IsString()
  @Length(4, 128)
  bankAccount: string;
}

export class ListWithdrawalsQueryDto {
  @ApiPropertyOptional({ description: '状态', enum: ['pending', 'approved', 'paid', 'rejected'] })
  @IsOptional()
  @IsIn(['pending', 'approved', 'paid', 'rejected'])
  status?: string;

  @ApiPropertyOptional({ description: '咨询师 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  counselorId?: string;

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

export class WithdrawalReviewDto {
  @ApiPropertyOptional({ description: '审批意见' })
  @IsOptional()
  @IsString()
  @Length(0, 256)
  remark?: string;
}

export class ReconcileExportQueryDto {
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
}
