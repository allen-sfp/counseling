import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

const TYPES = ['problem', 'suggestion', 'other'] as const;
const STATUSES = ['pending', 'resolved', 'ignored'] as const;

export class FeedbackCreateDto {
  @ApiProperty({ description: '反馈类型', enum: TYPES })
  @IsIn(TYPES)
  type: string;

  @ApiProperty({ description: '反馈内容（5-500 字）' })
  @IsString()
  @Length(5, 500)
  content: string;

  @ApiPropertyOptional({ description: '可选联系方式（仅用于回复本次反馈）' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  contact?: string;
}

export class FeedbackListQueryDto {
  @ApiPropertyOptional({ description: '按状态筛选', enum: STATUSES })
  @IsOptional()
  @IsIn(STATUSES)
  status?: string;

  @ApiPropertyOptional({ description: '页码，从 1 开始', minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ description: '每页条数，最大 50', minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}

export class FeedbackStatusDto {
  @ApiProperty({ description: '处理状态', enum: STATUSES })
  @IsIn(STATUSES)
  status: string;
}
