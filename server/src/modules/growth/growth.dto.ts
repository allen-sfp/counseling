import { Type } from 'class-transformer';
import { IsIn, IsInt, IsObject, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChannelStatus, ChannelType } from '../../database/entities/business-growth.entities';

export class ListChannelsQueryDto {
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

  @ApiPropertyOptional({ description: '渠道类型' })
  @IsOptional()
  @IsIn(['xhs', 'douyin', 'wechat', 'other'])
  type?: ChannelType;

  @ApiPropertyOptional({ description: '状态' })
  @IsOptional()
  @IsIn(['active', 'paused'])
  status?: ChannelStatus;

  @ApiPropertyOptional({ description: '名称或短码关键字' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  keyword?: string;
}

export class CreateChannelDto {
  @ApiProperty({ description: '渠道名称' })
  @IsString()
  @Length(1, 128)
  name: string;

  @ApiPropertyOptional({ description: '渠道类型', enum: ['xhs', 'douyin', 'wechat', 'other'] })
  @IsOptional()
  @IsIn(['xhs', 'douyin', 'wechat', 'other'])
  type?: ChannelType;

  @ApiPropertyOptional({ description: '关联笔记 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  noteId?: string;

  @ApiPropertyOptional({ description: '关联账号 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  accountId?: string;

  @ApiPropertyOptional({ description: '落地类型', enum: ['assessment', 'landing', 'service'] })
  @IsOptional()
  @IsIn(['assessment', 'landing', 'service'])
  landingType?: 'assessment' | 'landing' | 'service';

  @ApiPropertyOptional({ description: '落地对象 ID（量表/服务）' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  landingRef?: string;

  @ApiPropertyOptional({ description: 'UTM 参数' })
  @IsOptional()
  @IsObject()
  utm?: Record<string, string>;

  @ApiPropertyOptional({ description: '渠道成本（分）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  costCent?: number;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @Length(0, 256)
  remark?: string;
}

export class UpdateChannelDto {
  @ApiPropertyOptional({ description: '渠道名称' })
  @IsOptional()
  @IsString()
  @Length(1, 128)
  name?: string;

  @ApiPropertyOptional({ description: '状态' })
  @IsOptional()
  @IsIn(['active', 'paused'])
  status?: ChannelStatus;

  @ApiPropertyOptional({ description: '渠道成本（分）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  costCent?: number;

  @ApiPropertyOptional({ description: '落地类型' })
  @IsOptional()
  @IsIn(['assessment', 'landing', 'service'])
  landingType?: 'assessment' | 'landing' | 'service';

  @ApiPropertyOptional({ description: '落地对象 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  landingRef?: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @Length(0, 256)
  remark?: string;
}

export class ResolveAttributionDto {
  @ApiProperty({ description: '落地页渠道短码' })
  @IsString()
  @Length(4, 32)
  code: string;
}

export class TrackEventDto {
  @ApiPropertyOptional({ description: '客户端事件 ID（幂等）' })
  @IsOptional()
  @IsString()
  @Length(4, 48)
  eventId?: string;

  @ApiProperty({ description: '事件名，如 page_view / assessment_start / pay_click' })
  @IsString()
  @Length(1, 64)
  eventName: string;

  @ApiPropertyOptional({ description: '渠道短码' })
  @IsOptional()
  @IsString()
  @Length(4, 32)
  channelCode?: string;

  @ApiPropertyOptional({ description: '页面路径' })
  @IsOptional()
  @IsString()
  @Length(0, 128)
  page?: string;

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

  @ApiPropertyOptional({ description: '附加属性' })
  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;
}
