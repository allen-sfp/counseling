import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ScaleScoringRule } from '../../database/entities/business-assessment.entities';

export class ListScalesQueryDto {
  @ApiPropertyOptional({ description: '分类：emotion/stress/relationship/career' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  category?: string;

  @ApiPropertyOptional({ description: '是否付费量表' })
  @IsOptional()
  @IsIn(['0', '1'])
  isPaid?: string;
}

export class StartAssessmentDto {
  @ApiProperty({ description: '量表 ID' })
  @IsString()
  @Length(4, 32)
  scaleId: string;

  @ApiPropertyOptional({ description: '渠道短码（落地页带入）' })
  @IsOptional()
  @IsString()
  @Length(4, 32)
  channelCode?: string;
}

export class SaveDraftDto {
  @ApiProperty({ description: '已答题目：questionId -> 选项 value（多选为数组）' })
  @IsObject()
  answers: Record<string, string | string[]>;

  @ApiPropertyOptional({ description: '已耗时（秒）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  durationSec?: number;
}

export class SubmitAssessmentDto extends SaveDraftDto {}

export class ListAssessmentsQueryDto {
  @ApiPropertyOptional({ description: '状态' })
  @IsOptional()
  @IsIn(['draft', 'submitted', 'scored', 'interrupted'])
  status?: 'draft' | 'submitted' | 'scored' | 'interrupted';

  @ApiPropertyOptional({ description: '量表 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  scaleId?: string;

  @ApiPropertyOptional({ description: '来访者档案 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  profileId?: string;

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

export class AssignAssessmentDto {
  @ApiProperty({ description: '量表 ID' })
  @IsString()
  @Length(4, 32)
  scaleId: string;

  @ApiPropertyOptional({ description: '来访者档案 ID（发放给已有来访者）' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  profileId?: string;

  @ApiPropertyOptional({ description: '有效期（天），默认 7' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  expiresInDays?: number;
}

export class InterpretReportDto {
  @ApiProperty({ description: '咨询师解读（回写报告，加密存储）' })
  @IsString()
  @Length(10, 2000)
  interpretation: string;
}

// ---------------- 量表管理（运营） ----------------

export class ScaleOptionDto {
  @ApiProperty({ description: '选项文案' })
  @IsString()
  @Length(1, 128)
  label: string;

  @ApiProperty({ description: '选项值' })
  @IsString()
  @Length(1, 16)
  value: string;

  @ApiProperty({ description: '计分分值' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10)
  score: number;
}

export class ScaleQuestionDto {
  @ApiProperty({ description: '题号（从 1 开始）' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  seq: number;

  @ApiProperty({ description: '题干' })
  @IsString()
  @Length(1, 512)
  title: string;

  @ApiPropertyOptional({ description: '题型', enum: ['single', 'multi'] })
  @IsOptional()
  @IsIn(['single', 'multi'])
  type?: 'single' | 'multi';

  @ApiProperty({ description: '选项与分值' })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => ScaleOptionDto)
  options: ScaleOptionDto[];

  @ApiPropertyOptional({ description: '维度' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  dimension?: string;

  @ApiPropertyOptional({ description: '是否反向计分' })
  @IsOptional()
  @IsBoolean()
  reverse?: boolean;

  @ApiPropertyOptional({ description: '是否必答', default: true })
  @IsOptional()
  @IsBoolean()
  required?: boolean;
}

export class UpsertScaleDto {
  @ApiProperty({ description: '量表编码（唯一）' })
  @IsString()
  @Length(2, 32)
  code: string;

  @ApiProperty({ description: '量表名称' })
  @IsString()
  @Length(2, 64)
  name: string;

  @ApiPropertyOptional({ description: '分类' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  category?: string;

  @ApiPropertyOptional({ description: '简介' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  description?: string;

  @ApiPropertyOptional({ description: '预计用时（分钟）', default: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  durationMin?: number;

  @ApiPropertyOptional({ description: '价格（分），0 为免费' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceCent?: number;

  @ApiPropertyOptional({ description: '是否付费报告（未解锁仅展示 50%）' })
  @IsOptional()
  @IsBoolean()
  isPaid?: boolean;

  @ApiPropertyOptional({ description: '计分规则（分档、高风险题号）' })
  @IsOptional()
  @IsObject()
  scoringRule?: ScaleScoringRule;

  @ApiPropertyOptional({ description: '题目列表（全量覆盖）' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ScaleQuestionDto)
  questions?: ScaleQuestionDto[];
}

export class ScaleStatusDto {
  @ApiProperty({ description: '目标状态', enum: ['draft', 'published', 'offline'] })
  @IsIn(['draft', 'published', 'offline'])
  status: 'draft' | 'published' | 'offline';
}
