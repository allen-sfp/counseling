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

/** v1.0 发起互测（mode=perspective 为换位思考维度雷达） */
export class PairingCreateDto {
  @ApiProperty({ description: '测评业务ID（趣味图鉴 / 维度自评）' })
  @IsString()
  @Length(2, 64)
  quizId: string;

  @ApiProperty({ description: '玩法：type_match 好友互测 / perspective 换位思考' })
  @IsIn(['type_match', 'perspective'])
  mode: 'type_match' | 'perspective';
}

/** v1.0 提交互测答案（游客可答，无需登录） */
export class PairingAnswerDto {
  @ApiProperty({ description: '分享令牌' })
  @IsString()
  @Length(8, 48)
  token: string;

  @ApiProperty({ description: '角色：self 发起人本人 / partner 好友' })
  @IsIn(['self', 'partner'])
  role: 'self' | 'partner';

  @ApiProperty({ description: '答案：题号 -> 选项 value（维度题为 1~5 分字符串）', type: Object })
  @IsObject()
  answers: Record<string, string>;

  @ApiPropertyOptional({ description: '游客设备号（claim 时用）' })
  @IsOptional()
  @IsString()
  @Length(8, 64)
  deviceId?: string;
}

/** v1.0 登录后把游客答案归属到账号 */
export class PairingClaimDto {
  @ApiProperty({ description: '分享令牌' })
  @IsString()
  @Length(8, 48)
  token: string;

  @ApiProperty({ description: '角色' })
  @IsIn(['self', 'partner'])
  role: 'self' | 'partner';

  @ApiPropertyOptional({ description: '游客设备号' })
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

  @ApiProperty({
    description:
      '选项：文字题用 value（量表为 1~5 短值；type_match 趣味题是类型 key，可达 20 字符，如 logic_deconstructor），图片题用字母 A-D',
  })
  @IsString()
  // 上限须覆盖趣味题库最长的 type key（logic_deconstructor=19），否则 class-validator
  // 会在进入 service 前直接返回 400，表现为「点某个选项没反应」。
  @Length(1, 64)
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

/** v0.8.0 情绪日记保存：每用户每天一条，重复保存覆盖 */
export class EmotionJournalSaveDto {
  @ApiProperty({ description: '情绪 key（如 happy/calm/anxious 等 8 类）' })
  @IsString()
  @Length(1, 16)
  emotion: string;

  @ApiProperty({ description: '强度 1-5', minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  intensity: number;

  @ApiPropertyOptional({ description: '一句话记录（可空）' })
  @IsOptional()
  @IsString()
  @Length(0, 500)
  content?: string;

  @ApiPropertyOptional({ description: '标签数组（最多 6 个）' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
