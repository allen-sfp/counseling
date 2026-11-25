import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSlotDto {
  @ApiProperty({ description: '开始时间（ISO 字符串）' })
  @IsString()
  startAt: string;

  @ApiPropertyOptional({ description: '结束时间（ISO 字符串）；与 durationMin 二选一' })
  @IsOptional()
  @IsString()
  endAt?: string;

  @ApiPropertyOptional({ description: '单次时长（分钟），默认 50' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(20)
  @Max(180)
  durationMin?: number;

  @ApiPropertyOptional({ description: '咨询方式', enum: ['video', 'voice', 'text'] })
  @IsOptional()
  @IsIn(['video', 'voice', 'text'])
  mode?: 'video' | 'voice' | 'text';

  @ApiPropertyOptional({ description: '容量，默认 1', enum: [1] })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1)
  capacity?: number;
}

export class BatchCreateSlotsDto {
  @ApiProperty({ description: '日期列表（YYYY-MM-DD），为每天生成时段' })
  @IsArray()
  @IsString({ each: true })
  dates: string[];

  @ApiProperty({ description: '每天开始时间（HH:mm）' })
  @IsString()
  @Length(4, 5)
  startTime: string;

  @ApiProperty({ description: '每天结束时间（HH:mm）' })
  @IsString()
  @Length(4, 5)
  endTime: string;

  @ApiPropertyOptional({ description: '单次时长（分钟），默认 50' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(20)
  @Max(180)
  durationMin?: number;

  @ApiPropertyOptional({ description: '咨询方式', enum: ['video', 'voice', 'text'] })
  @IsOptional()
  @IsIn(['video', 'voice', 'text'])
  mode?: 'video' | 'voice' | 'text';
}

export class ListSlotsQueryDto {
  @ApiPropertyOptional({ description: '咨询师 ID（C 端必填）' })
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

  @ApiPropertyOptional({ description: '仅看可预约' })
  @IsOptional()
  @IsIn(['0', '1'])
  onlyOpen?: string;
}

export class BookSlotDto {
  @ApiProperty({ description: '时段 ID' })
  @IsString()
  @Length(4, 32)
  slotId: string;

  @ApiProperty({ description: '幂等键' })
  @IsString()
  @Length(8, 64)
  idempotencyKey: string;
}

export class CancelAppointmentDto {
  @ApiProperty({ description: '取消原因' })
  @IsString()
  @Length(2, 256)
  reason: string;
}

export class CompleteAppointmentDto {
  @ApiProperty({ description: '结果', enum: ['completed', 'no_show'] })
  @IsIn(['completed', 'no_show'])
  result: 'completed' | 'no_show';

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @Length(0, 256)
  remark?: string;
}

export class ListAppointmentsQueryDto {
  @ApiPropertyOptional({ description: '状态' })
  @IsOptional()
  @IsIn(['pending', 'confirmed', 'completed', 'cancelled', 'no_show'])
  status?: string;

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
}
