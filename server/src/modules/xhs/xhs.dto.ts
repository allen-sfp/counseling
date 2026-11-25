import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// ---------------- 关键词（X1） ----------------

export class CreateKeywordDto {
  @ApiProperty({ description: '关键词' })
  @IsString()
  @Length(1, 64)
  word: string;

  @ApiPropertyOptional({ description: '分类（如 情绪/亲密关系/职场）' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  category?: string;

  @ApiPropertyOptional({ description: '月搜索量' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  searchVolume?: number;

  @ApiPropertyOptional({ description: '竞争度', enum: ['low', 'medium', 'high'] })
  @IsOptional()
  @IsIn(['low', 'medium', 'high'])
  competition?: 'low' | 'medium' | 'high';

  @ApiPropertyOptional({ description: '搜索意图', enum: ['informational', 'commercial', 'emotional'] })
  @IsOptional()
  @IsIn(['informational', 'commercial', 'emotional'])
  intent?: 'informational' | 'commercial' | 'emotional';

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @Length(0, 256)
  note?: string;
}

export class UpdateKeywordDto {
  @ApiPropertyOptional({ description: '关键词' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  word?: string;

  @ApiPropertyOptional({ description: '分类' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  category?: string;

  @ApiPropertyOptional({ description: '月搜索量' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  searchVolume?: number;

  @ApiPropertyOptional({ description: '竞争度', enum: ['low', 'medium', 'high'] })
  @IsOptional()
  @IsIn(['low', 'medium', 'high'])
  competition?: 'low' | 'medium' | 'high';

  @ApiPropertyOptional({ description: '搜索意图', enum: ['informational', 'commercial', 'emotional'] })
  @IsOptional()
  @IsIn(['informational', 'commercial', 'emotional'])
  intent?: 'informational' | 'commercial' | 'emotional';

  @ApiPropertyOptional({ description: '状态', enum: ['active', 'archived'] })
  @IsOptional()
  @IsIn(['active', 'archived'])
  status?: 'active' | 'archived';

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @Length(0, 256)
  note?: string;
}

export class ListKeywordsQueryDto {
  @ApiPropertyOptional({ description: '关键词搜索' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  keyword?: string;

  @ApiPropertyOptional({ description: '分类' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  category?: string;

  @ApiPropertyOptional({ description: '竞争度', enum: ['low', 'medium', 'high'] })
  @IsOptional()
  @IsIn(['low', 'medium', 'high'])
  competition?: string;

  @ApiPropertyOptional({ description: '状态', enum: ['active', 'archived'] })
  @IsOptional()
  @IsIn(['active', 'archived'])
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

// ---------------- 选题（X1） ----------------

export class CreateTopicDto {
  @ApiProperty({ description: '选题标题' })
  @IsString()
  @Length(2, 128)
  title: string;

  @ApiPropertyOptional({ description: '关联关键词 ID', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywordIds?: string[];

  @ApiPropertyOptional({ description: '切入角度' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  angle?: string;

  @ApiPropertyOptional({ description: '目标人群' })
  @IsOptional()
  @IsString()
  @Length(0, 128)
  audience?: string;

  @ApiPropertyOptional({ description: '痛点' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  painPoints?: string;

  @ApiPropertyOptional({ description: '选题评分（0-100）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  score?: number;
}

export class UpdateTopicDto {
  @ApiPropertyOptional({ description: '选题标题' })
  @IsOptional()
  @IsString()
  @Length(2, 128)
  title?: string;

  @ApiPropertyOptional({ description: '关联关键词 ID', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywordIds?: string[];

  @ApiPropertyOptional({ description: '切入角度' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  angle?: string;

  @ApiPropertyOptional({ description: '目标人群' })
  @IsOptional()
  @IsString()
  @Length(0, 128)
  audience?: string;

  @ApiPropertyOptional({ description: '痛点' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  painPoints?: string;

  @ApiPropertyOptional({ description: '状态', enum: ['draft', 'ready', 'used'] })
  @IsOptional()
  @IsIn(['draft', 'ready', 'used'])
  status?: 'draft' | 'ready' | 'used';

  @ApiPropertyOptional({ description: '选题评分（0-100）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  score?: number;
}

export class ListTopicsQueryDto {
  @ApiPropertyOptional({ description: '状态', enum: ['draft', 'ready', 'used'] })
  @IsOptional()
  @IsIn(['draft', 'ready', 'used'])
  status?: string;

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

export class GenerateNoteDto {
  @ApiPropertyOptional({ description: '发布账号 ID' })
  @IsOptional()
  @IsString()
  @Length(4, 32)
  accountId?: string;

  @ApiPropertyOptional({ description: '语气风格（如 温柔专业/过来人）' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  tone?: string;
}

// ---------------- 笔记（X2/X5） ----------------

export class CreateNoteDto {
  @ApiProperty({ description: '笔记标题' })
  @IsString()
  @Length(2, 128)
  title: string;

  @ApiPropertyOptional({ description: '正文' })
  @IsOptional()
  @IsString()
  @Length(0, 20000)
  body?: string;

  @ApiPropertyOptional({ description: '关联选题 ID' })
  @IsOptional()
  @IsString()
  @Length(4, 32)
  topicId?: string;

  @ApiPropertyOptional({ description: '发布账号 ID' })
  @IsOptional()
  @IsString()
  @Length(4, 32)
  accountId?: string;

  @ApiPropertyOptional({ description: '关联关键词 ID', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywordIds?: string[];
}

export class UpdateNoteDto {
  @ApiPropertyOptional({ description: '笔记标题' })
  @IsOptional()
  @IsString()
  @Length(2, 128)
  title?: string;

  @ApiPropertyOptional({ description: '正文' })
  @IsOptional()
  @IsString()
  @Length(0, 20000)
  body?: string;

  @ApiPropertyOptional({ description: '关联选题 ID' })
  @IsOptional()
  @IsString()
  @Length(4, 32)
  topicId?: string;

  @ApiPropertyOptional({ description: '发布账号 ID' })
  @IsOptional()
  @IsString()
  @Length(4, 32)
  accountId?: string;

  @ApiPropertyOptional({ description: '关联关键词 ID', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywordIds?: string[];
}

export class ListNotesQueryDto {
  @ApiPropertyOptional({
    description: '状态',
    enum: ['draft', 'ai_draft', 'pending_review', 'approved', 'rejected', 'published', 'platform_rejected'],
  })
  @IsOptional()
  @IsIn(['draft', 'ai_draft', 'pending_review', 'approved', 'rejected', 'published', 'platform_rejected'])
  status?: string;

  @ApiPropertyOptional({ description: '账号 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  accountId?: string;

  @ApiPropertyOptional({ description: '选题 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  topicId?: string;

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

export class ReviewNoteDto {
  @ApiProperty({ description: '审核动作', enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  action: 'approve' | 'reject';

  @ApiPropertyOptional({ description: '审核备注/驳回原因' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  remark?: string;
}

export class PublishNoteDto {
  @ApiPropertyOptional({ description: '落地类型', enum: ['assessment', 'landing', 'service'], default: 'landing' })
  @IsOptional()
  @IsIn(['assessment', 'landing', 'service'])
  landingType?: 'assessment' | 'landing' | 'service';

  @ApiPropertyOptional({ description: '落地对象（测评/服务 ID）' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  landingRef?: string;
}

export class NoteMetricsDto {
  @ApiPropertyOptional({ description: '浏览量' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  views?: number;

  @ApiPropertyOptional({ description: '点赞' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  likes?: number;

  @ApiPropertyOptional({ description: '评论' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  comments?: number;

  @ApiPropertyOptional({ description: '收藏' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  collects?: number;

  @ApiPropertyOptional({ description: '私信数' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  dms?: number;

  @ApiPropertyOptional({ description: '线索数' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  leads?: number;
}

// ---------------- 账号矩阵（X3） ----------------

export class CreateAccountDto {
  @ApiProperty({ description: '账号昵称' })
  @IsString()
  @Length(1, 64)
  nickname: string;

  @ApiPropertyOptional({ description: '小红书号' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  xhsUserId?: string;

  @ApiPropertyOptional({ description: '人设' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  persona?: string;

  @ApiPropertyOptional({ description: '赛道分类' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  category?: string;

  @ApiPropertyOptional({ description: '日更上限', default: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  dailyLimit?: number;
}

export class UpdateAccountDto {
  @ApiPropertyOptional({ description: '账号昵称' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  nickname?: string;

  @ApiPropertyOptional({ description: '小红书号' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  xhsUserId?: string;

  @ApiPropertyOptional({ description: '人设' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  persona?: string;

  @ApiPropertyOptional({ description: '赛道分类' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  category?: string;

  @ApiPropertyOptional({ description: '状态', enum: ['active', 'paused', 'banned'] })
  @IsOptional()
  @IsIn(['active', 'paused', 'banned'])
  status?: 'active' | 'paused' | 'banned';

  @ApiPropertyOptional({ description: '日更上限' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  dailyLimit?: number;

  @ApiPropertyOptional({ description: '粉丝数' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  followerCount?: number;

  @ApiPropertyOptional({ description: '账号健康度（0-100）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  healthScore?: number;
}

export class ListAccountsQueryDto {
  @ApiPropertyOptional({ description: '状态', enum: ['active', 'paused', 'banned'] })
  @IsOptional()
  @IsIn(['active', 'paused', 'banned'])
  status?: string;

  @ApiPropertyOptional({ description: '昵称关键词' })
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

// ---------------- 话术库（X4） ----------------

export class CreateScriptDto {
  @ApiProperty({ description: '场景', enum: ['greeting', 'quote', 'objection', 'close'] })
  @IsIn(['greeting', 'quote', 'objection', 'close'])
  scene: 'greeting' | 'quote' | 'objection' | 'close';

  @ApiProperty({ description: '话术标题' })
  @IsString()
  @Length(1, 64)
  title: string;

  @ApiProperty({ description: '话术内容' })
  @IsString()
  @Length(1, 1024)
  content: string;

  @ApiPropertyOptional({ description: '标签', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class UpdateScriptDto {
  @ApiPropertyOptional({ description: '场景', enum: ['greeting', 'quote', 'objection', 'close'] })
  @IsOptional()
  @IsIn(['greeting', 'quote', 'objection', 'close'])
  scene?: 'greeting' | 'quote' | 'objection' | 'close';

  @ApiPropertyOptional({ description: '话术标题' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  title?: string;

  @ApiPropertyOptional({ description: '话术内容' })
  @IsOptional()
  @IsString()
  @Length(1, 1024)
  content?: string;

  @ApiPropertyOptional({ description: '标签', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: '状态', enum: ['active', 'archived'] })
  @IsOptional()
  @IsIn(['active', 'archived'])
  status?: 'active' | 'archived';

  @ApiPropertyOptional({ description: '转化率 ×100（30 = 30%）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  conversionRate?: number;

  @ApiPropertyOptional({ description: '使用次数' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  useCount?: number;
}

export class ListScriptsQueryDto {
  @ApiPropertyOptional({ description: '场景', enum: ['greeting', 'quote', 'objection', 'close'] })
  @IsOptional()
  @IsIn(['greeting', 'quote', 'objection', 'close'])
  scene?: string;

  @ApiPropertyOptional({ description: '状态', enum: ['active', 'archived'] })
  @IsOptional()
  @IsIn(['active', 'archived'])
  status?: string;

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
