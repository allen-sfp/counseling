import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateClassDto {
  @ApiProperty({ description: '班级标题' })
  @IsString()
  @Length(2, 128)
  title: string;

  @ApiPropertyOptional({ description: '班级简介' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  description?: string;

  @ApiPropertyOptional({ description: '封面图地址' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  coverUrl?: string;

  @ApiPropertyOptional({ description: '开班时间（ISO 字符串）' })
  @IsOptional()
  @IsString()
  @Length(0, 40)
  startAt?: string;

  @ApiPropertyOptional({ description: '结班时间（ISO 字符串）' })
  @IsOptional()
  @IsString()
  @Length(0, 40)
  endAt?: string;
}

export class UpdateClassDto {
  @ApiPropertyOptional({ description: '班级标题' })
  @IsOptional()
  @IsString()
  @Length(2, 128)
  title?: string;

  @ApiPropertyOptional({ description: '班级简介' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  description?: string;

  @ApiPropertyOptional({ description: '封面图地址' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  coverUrl?: string;

  @ApiPropertyOptional({ description: '开班时间（ISO 字符串）' })
  @IsOptional()
  @IsString()
  @Length(0, 40)
  startAt?: string;

  @ApiPropertyOptional({ description: '结班时间（ISO 字符串）' })
  @IsOptional()
  @IsString()
  @Length(0, 40)
  endAt?: string;

  @ApiPropertyOptional({ description: '排序', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sort?: number;
}

export class ListClassesQueryDto {
  @ApiPropertyOptional({ description: '状态', enum: ['draft', 'published', 'closed'] })
  @IsOptional()
  @IsIn(['draft', 'published', 'closed'])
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

export class CreateContentDto {
  @ApiPropertyOptional({ description: '所属班级 ID' })
  @IsOptional()
  @IsString()
  @Length(4, 32)
  classId?: string;

  @ApiProperty({ description: '内容标题' })
  @IsString()
  @Length(2, 128)
  title: string;

  @ApiPropertyOptional({ description: '内容类型', enum: ['article', 'audio', 'video'], default: 'article' })
  @IsOptional()
  @IsIn(['article', 'audio', 'video'])
  type?: 'article' | 'audio' | 'video';

  @ApiPropertyOptional({ description: '正文（文章类）' })
  @IsOptional()
  @IsString()
  @Length(0, 20000)
  body?: string;

  @ApiPropertyOptional({ description: '媒体地址（音视频类）' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  mediaUrl?: string;

  @ApiPropertyOptional({ description: '音视频时长（秒）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  durationSec?: number;
}

export class UpdateContentDto {
  @ApiPropertyOptional({ description: '所属班级 ID' })
  @IsOptional()
  @IsString()
  @Length(4, 32)
  classId?: string;

  @ApiPropertyOptional({ description: '内容标题' })
  @IsOptional()
  @IsString()
  @Length(2, 128)
  title?: string;

  @ApiPropertyOptional({ description: '内容类型', enum: ['article', 'audio', 'video'] })
  @IsOptional()
  @IsIn(['article', 'audio', 'video'])
  type?: 'article' | 'audio' | 'video';

  @ApiPropertyOptional({ description: '正文（文章类）' })
  @IsOptional()
  @IsString()
  @Length(0, 20000)
  body?: string;

  @ApiPropertyOptional({ description: '媒体地址（音视频类）' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  mediaUrl?: string;

  @ApiPropertyOptional({ description: '音视频时长（秒）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  durationSec?: number;
}

export class ListContentsQueryDto {
  @ApiPropertyOptional({ description: '状态', enum: ['draft', 'pending', 'approved', 'rejected', 'published', 'offline'] })
  @IsOptional()
  @IsIn(['draft', 'pending', 'approved', 'rejected', 'published', 'offline'])
  status?: string;

  @ApiPropertyOptional({ description: '类型', enum: ['article', 'audio', 'video'] })
  @IsOptional()
  @IsIn(['article', 'audio', 'video'])
  type?: string;

  @ApiPropertyOptional({ description: '班级 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  classId?: string;

  @ApiPropertyOptional({ description: '标题关键词' })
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

export class ApproveContentDto {
  @ApiPropertyOptional({ description: '审核备注' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  remark?: string;
}

export class RejectContentDto {
  @ApiProperty({ description: '驳回原因' })
  @IsString()
  @Length(2, 512)
  remark: string;
}

export class SaveProgressDto {
  @ApiProperty({ description: '播放位置（秒）' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  positionSec: number;

  @ApiProperty({ description: '学习进度（0-100，≥90 视为完成）' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  percent: number;
}
