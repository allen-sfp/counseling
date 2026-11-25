import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ListClientsQueryDto {
  @ApiPropertyOptional({ description: '姓名/手机号/主要议题关键字' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  keyword?: string;

  @ApiPropertyOptional({ description: '风险等级', enum: ['normal', 'attention', 'high'] })
  @IsOptional()
  @IsIn(['normal', 'attention', 'high'])
  riskLevel?: 'normal' | 'attention' | 'high';

  @ApiPropertyOptional({ description: '状态', enum: ['active', 'archived'] })
  @IsOptional()
  @IsIn(['active', 'archived'])
  status?: 'active' | 'archived';

  @ApiPropertyOptional({ description: '标签' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  tag?: string;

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
  @Max(100)
  pageSize?: number;
}

export class CreateClientDto {
  @ApiProperty({ description: '来访者称呼' })
  @IsString()
  @Length(1, 32)
  name: string;

  @ApiPropertyOptional({ description: '绑定 C 端用户 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  userId?: string;

  @ApiPropertyOptional({ description: '性别', enum: ['male', 'female', 'other'] })
  @IsOptional()
  @IsIn(['male', 'female', 'other'])
  gender?: string;

  @ApiPropertyOptional({ description: '出生年份' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1920)
  @Max(2020)
  birthYear?: number;

  @ApiPropertyOptional({ description: '手机号（脱敏存储）' })
  @IsOptional()
  @IsString()
  @Length(6, 20)
  phone?: string;

  @ApiPropertyOptional({ description: '标签' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: '主要议题' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  mainIssues?: string;

  @ApiPropertyOptional({ description: '风险等级', enum: ['normal', 'attention', 'high'] })
  @IsOptional()
  @IsIn(['normal', 'attention', 'high'])
  riskLevel?: 'normal' | 'attention' | 'high';

  @ApiPropertyOptional({ description: '紧急联系人（加密存储）' })
  @IsOptional()
  @IsString()
  @Length(0, 128)
  emergencyContact?: string;

  @ApiPropertyOptional({ description: '初始咨询笔记（加密存储）' })
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  note?: string;

  @ApiPropertyOptional({ description: '来源渠道 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  sourceChannelId?: string;
}

export class UpdateClientDto {
  @ApiPropertyOptional({ description: '来访者称呼' })
  @IsOptional()
  @IsString()
  @Length(1, 32)
  name?: string;

  @ApiPropertyOptional({ description: '性别' })
  @IsOptional()
  @IsIn(['male', 'female', 'other'])
  gender?: string;

  @ApiPropertyOptional({ description: '出生年份' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1920)
  @Max(2020)
  birthYear?: number;

  @ApiPropertyOptional({ description: '手机号（脱敏存储）' })
  @IsOptional()
  @IsString()
  @Length(6, 20)
  phone?: string;

  @ApiPropertyOptional({ description: '标签（全量覆盖）' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: '主要议题' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  mainIssues?: string;

  @ApiPropertyOptional({ description: '风险等级' })
  @IsOptional()
  @IsIn(['normal', 'attention', 'high'])
  riskLevel?: 'normal' | 'attention' | 'high';

  @ApiPropertyOptional({ description: '紧急联系人（加密存储）' })
  @IsOptional()
  @IsString()
  @Length(0, 128)
  emergencyContact?: string;

  @ApiPropertyOptional({ description: '咨询笔记（加密存储，覆盖）' })
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  note?: string;
}

export class AddTimelineDto {
  @ApiProperty({ description: '事件类型', enum: ['note', 'assessment', 'appointment', 'order', 'reminder', 'system'] })
  @IsIn(['note', 'assessment', 'appointment', 'order', 'reminder', 'system'])
  type: 'note' | 'assessment' | 'appointment' | 'order' | 'reminder' | 'system';

  @ApiProperty({ description: '标题' })
  @IsString()
  @Length(1, 128)
  title: string;

  @ApiPropertyOptional({ description: '内容（加密存储）' })
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  content?: string;

  @ApiPropertyOptional({ description: '关联对象类型' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  refType?: string;

  @ApiPropertyOptional({ description: '关联对象 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  refId?: string;

  @ApiPropertyOptional({ description: '发生时间（默认当前）' })
  @IsOptional()
  @IsString()
  occurredAt?: string;
}

export class CreateReminderDto {
  @ApiProperty({ description: '来访者档案 ID' })
  @IsString()
  @Length(4, 32)
  profileId: string;

  @ApiProperty({ description: '提醒标题' })
  @IsString()
  @Length(1, 128)
  title: string;

  @ApiProperty({ description: '提醒内容' })
  @IsString()
  @Length(1, 512)
  content: string;

  @ApiProperty({ description: '提醒时间（ISO 字符串）' })
  @IsString()
  remindAt: string;

  @ApiPropertyOptional({ description: '提醒渠道', enum: ['inbox', 'sms', 'wechat'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  channels?: string[];
}

export class ListRemindersQueryDto {
  @ApiPropertyOptional({ description: '状态', enum: ['pending', 'sent', 'cancelled'] })
  @IsOptional()
  @IsIn(['pending', 'sent', 'cancelled'])
  status?: 'pending' | 'sent' | 'cancelled';

  @ApiPropertyOptional({ description: '来访者档案 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  profileId?: string;
}
