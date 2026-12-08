import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** 创建答题会话 */
export class StartSessionDto {
  @ApiProperty({ description: '测评业务ID（quizId 或量表 code，如 PHQ9 / brain_quick / EMO_WEATHER）' })
  @IsString()
  @Length(2, 64)
  quizId: string;

  @ApiPropertyOptional({ description: '测评类型；不传则服务端按 quizId 自动识别' })
  @IsOptional()
  @IsIn(['fun_text', 'fun_image', 'scale'])
  kind?: 'fun_text' | 'fun_image' | 'scale';

  @ApiPropertyOptional({ description: '游客设备号（未登录时用）' })
  @IsOptional()
  @IsString()
  @Length(8, 64)
  deviceId?: string;
}

/** 单题作答 */
export class AnswerDto {
  @ApiProperty({ description: '题号（从 1 开始）' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  no: number;

  @ApiProperty({ description: '选项：文字题用 value（如 0/1/A），图片题用字母 A-D' })
  @IsString()
  @Length(1, 16)
  option: string;

  @ApiPropertyOptional({ description: '本题作答耗时（毫秒）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(3_600_000)
  durationMs?: number;
}

/** 量表明细查询 */
export class QuizListQueryDto {
  @ApiPropertyOptional({ description: '分类' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  category?: string;

  @ApiPropertyOptional({ description: '类型' })
  @IsOptional()
  @IsIn(['fun_text', 'fun_image', 'scale'])
  kind?: 'fun_text' | 'fun_image' | 'scale';

  @ApiPropertyOptional({ description: 'AB 分组（A/B），影响标题下发' })
  @IsOptional()
  @IsIn(['A', 'B'])
  ab?: 'A' | 'B';
}

/** 用额度解锁报告 */
export class UnlockByQuotaDto {
  @ApiProperty({ description: '报告ID（qr_ 前缀）' })
  @IsString()
  @Length(8, 64)
  reportId: string;
}

/** 看视频/分享补额度（服务端校验凭证，前端声明不可信） */
export class RewardQuotaDto {
  @ApiProperty({ description: '激励视频完整播放凭证 / 分享回执' })
  @IsString()
  @Length(4, 256)
  receipt: string;

  @ApiProperty({ description: '奖励类型', enum: ['video', 'share'] })
  @IsIn(['video', 'share'])
  type: 'video' | 'share';
}

/** 批量提交（兼容一次性提交，断点续答仍走单题接口） */
export class SubmitSessionDto {
  @ApiPropertyOptional({ description: '一次性提交时的答案集 {no: {option, durationMs}}' })
  @IsOptional()
  @IsObject()
  answers?: Record<string, { option: string; durationMs?: number }>;
}

/** 每日一问打卡（v0.7.5） */
export class DailyCheckinDto {
  @ApiProperty({ description: '今日题目ID（服务端校验是否为当日题，防过期提交）' })
  @IsString()
  @Length(2, 16)
  questionId: string;

  @ApiProperty({ description: '所选选项序号 0-3', minimum: 0, maximum: 3 })
  @IsInt()
  @Min(0)
  @Max(3)
  optionIndex: number;
}
