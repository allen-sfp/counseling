import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateImSessionDto {
  @ApiProperty({ description: '咨询师 ID' })
  @IsString()
  @Length(4, 32)
  counselorId: string;

  @ApiPropertyOptional({ description: '关联订单 ID（服务履约会话）' })
  @IsOptional()
  @IsString()
  @Length(4, 32)
  orderId?: string;
}

export class CreateCounselorImSessionDto {
  @ApiProperty({ description: '来访者用户 ID' })
  @IsString()
  @Length(4, 32)
  userId: string;
}

export class SendImMessageDto {
  @ApiPropertyOptional({ description: '消息类型', enum: ['text', 'image'], default: 'text' })
  @IsOptional()
  @IsIn(['text', 'image'])
  type?: 'text' | 'image';

  @ApiProperty({ description: '消息内容（服务端加密存储；命中危机词标记高风险）' })
  @IsString()
  @Length(1, 2000)
  content: string;
}

export class ListImMessagesQueryDto {
  @ApiPropertyOptional({ description: '游标：只取该时间之前的消息（ISO 字符串）' })
  @IsOptional()
  @IsString()
  @Length(0, 40)
  before?: string;

  @ApiPropertyOptional({ description: '每页数量', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class ListImSessionsQueryDto {
  @ApiPropertyOptional({ description: '会话状态', enum: ['active', 'closed'] })
  @IsOptional()
  @IsIn(['active', 'closed'])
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

export class RiskMessagesQueryDto {
  @ApiPropertyOptional({ description: '咨询师 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  counselorId?: string;

  @ApiPropertyOptional({ description: '开始日期（YYYY-MM-DD）' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  from?: string;

  @ApiPropertyOptional({ description: '结束日期（YYYY-MM-DD）' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  to?: string;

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
