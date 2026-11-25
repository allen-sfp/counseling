import { Type } from 'class-transformer';
import { IsIn, IsInt, IsObject, IsOptional, IsString, Length, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMarketingConfigDto {
  @ApiPropertyOptional({ description: '配置编码（唯一，不传自动生成）' })
  @IsOptional()
  @IsString()
  @Length(2, 32)
  code?: string;

  @ApiProperty({ description: '配置名称' })
  @IsString()
  @Length(2, 128)
  name: string;

  @ApiProperty({
    description: '类型：first_order 首单 / limited_time 限时 / quota 名额 / bundle 组合',
    enum: ['first_order', 'limited_time', 'quota', 'bundle'],
  })
  @IsIn(['first_order', 'limited_time', 'quota', 'bundle'])
  type: 'first_order' | 'limited_time' | 'quota' | 'bundle';

  @ApiProperty({ description: '规则（discountCent/discountRate/minAmountCent 等）', type: Object })
  @IsObject()
  rules: Record<string, unknown>;

  @ApiPropertyOptional({ description: '生效开始时间（ISO 字符串）' })
  @IsOptional()
  @IsString()
  @Length(0, 40)
  startAt?: string;

  @ApiPropertyOptional({ description: '生效结束时间（ISO 字符串）' })
  @IsOptional()
  @IsString()
  @Length(0, 40)
  endAt?: string;
}

export class UpdateMarketingConfigDto {
  @ApiPropertyOptional({ description: '配置名称' })
  @IsOptional()
  @IsString()
  @Length(2, 128)
  name?: string;

  @ApiPropertyOptional({
    description: '类型',
    enum: ['first_order', 'limited_time', 'quota', 'bundle'],
  })
  @IsOptional()
  @IsIn(['first_order', 'limited_time', 'quota', 'bundle'])
  type?: 'first_order' | 'limited_time' | 'quota' | 'bundle';

  @ApiPropertyOptional({ description: '规则', type: Object })
  @IsOptional()
  @IsObject()
  rules?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '生效开始时间（ISO 字符串）' })
  @IsOptional()
  @IsString()
  @Length(0, 40)
  startAt?: string;

  @ApiPropertyOptional({ description: '生效结束时间（ISO 字符串）' })
  @IsOptional()
  @IsString()
  @Length(0, 40)
  endAt?: string;
}

export class ListMarketingConfigsQueryDto {
  @ApiPropertyOptional({
    description: '状态',
    enum: ['draft', 'pending_approval', 'approved', 'rejected', 'active', 'offline'],
  })
  @IsOptional()
  @IsIn(['draft', 'pending_approval', 'approved', 'rejected', 'active', 'offline'])
  status?: string;

  @ApiPropertyOptional({ description: '类型', enum: ['first_order', 'limited_time', 'quota', 'bundle'] })
  @IsOptional()
  @IsIn(['first_order', 'limited_time', 'quota', 'bundle'])
  type?: string;

  @ApiPropertyOptional({ description: '名称关键词' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  keyword?: string;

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

export class ApproveMarketingDto {
  @ApiPropertyOptional({ description: '审批备注' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  remark?: string;
}

export class RejectMarketingDto {
  @ApiProperty({ description: '驳回原因' })
  @IsString()
  @Length(2, 512)
  remark: string;
}
