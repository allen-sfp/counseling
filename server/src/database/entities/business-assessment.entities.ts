import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** 计分规则：维度累加 + 分档，前端只读展示，服务端唯一事实来源 */
export interface ScaleScoringRule {
  /** 选项分值映射：key=选项 value，value=得分 */
  optionScores?: Record<string, number>;
  /** 维度归集：dimension -> 计入总分(true/false) */
  dimensions?: string[];
  /** 分档：min/max 闭区间 + 名称 + 建议 */
  bands?: { min: number; max: number; label: string; suggestion: string }[];
  /** 高风险题目序号：命中后硬中断（G-22） */
  riskQuestionSeqs?: number[];
}

/**
 * 量表（C1 / P1）：预置标准量表 + 计分规则，
 * 免费量表完整展示，付费量表报告仅展示 50% 并提示解锁（P1）。
 */
@Entity('biz_scale')
export class BizScale {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'scale_id', type: 'varchar', length: 32 })
  scaleId: string;

  @Column({ name: 'code', type: 'varchar', length: 32 })
  code: string;

  @Column({ name: 'name', type: 'varchar', length: 64 })
  name: string;

  @Column({ name: 'category', type: 'varchar', length: 32, default: 'emotion' })
  category: string;

  @Column({ name: 'description', type: 'varchar', length: 512, nullable: true })
  description: string | null;

  @Column({ name: 'question_count', type: 'int', default: 0 })
  questionCount: number;

  @Column({ name: 'duration_min', type: 'int', default: 5 })
  durationMin: number;

  @Column({ name: 'scoring_rule', type: 'json', nullable: true })
  scoringRule: ScaleScoringRule | null;

  @Column({ name: 'price_cent', type: 'int', default: 0 })
  priceCent: number;

  @Column({ name: 'is_paid', type: 'tinyint', default: 0 })
  isPaid: boolean;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'published' })
  status: 'draft' | 'published' | 'offline';

  @Column({ name: 'sort', type: 'int', default: 0 })
  sort: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 量表题目：单选用 options[{label,value,score}] */
@Entity('biz_scale_question')
export class BizScaleQuestion {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'question_id', type: 'varchar', length: 32 })
  questionId: string;

  @Column({ name: 'scale_id', type: 'varchar', length: 32 })
  scaleId: string;

  @Column({ name: 'seq', type: 'int' })
  seq: number;

  @Column({ name: 'title', type: 'varchar', length: 512 })
  title: string;

  @Column({ name: 'type', type: 'varchar', length: 16, default: 'single' })
  type: 'single' | 'multi';

  @Column({ name: 'options', type: 'json' })
  options: { label: string; value: string; score: number }[];

  @Column({ name: 'dimension', type: 'varchar', length: 32, nullable: true })
  dimension: string | null;

  @Column({ name: 'reverse', type: 'tinyint', default: 0 })
  reverse: boolean;

  @Column({ name: 'required', type: 'tinyint', default: 1 })
  required: boolean;
}

export type AssessmentStatus = 'draft' | 'submitted' | 'scored' | 'interrupted';

/**
 * 测评实例（C1 / Z3）：草稿 7 天有效；高风险题命中立即中断并给出危机干预建议；
 * 提交后 3 秒内完成计分并生成报告。
 */
@Entity('biz_assessment')
export class BizAssessment {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'assessment_id', type: 'varchar', length: 32 })
  assessmentId: string;

  @Column({ name: 'scale_id', type: 'varchar', length: 32 })
  scaleId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'profile_id', type: 'varchar', length: 32, nullable: true })
  profileId: string | null;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32, nullable: true })
  counselorId: string | null;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: '' })
  tenantId: string;

  @Column({ name: 'channel_id', type: 'varchar', length: 32, nullable: true })
  channelId: string | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'draft' })
  status: AssessmentStatus;

  @Column({ name: 'answers', type: 'json', nullable: true })
  answers: Record<string, string | string[]> | null;

  @Column({ name: 'score', type: 'int', nullable: true })
  score: number | null;

  @Column({ name: 'dimensions', type: 'json', nullable: true })
  dimensions: Record<string, number> | null;

  @Column({ name: 'band', type: 'varchar', length: 32, nullable: true })
  band: string | null;

  @Column({ name: 'risk_flag', type: 'varchar', length: 16, default: 'none' })
  riskFlag: 'none' | 'low' | 'high';

  @Column({ name: 'risk_hit_word', type: 'varchar', length: 128, nullable: true })
  riskHitWord: string | null;

  @Column({ name: 'draft_expire_at', type: 'datetime', nullable: true })
  draftExpireAt: Date | null;

  @Column({ name: 'submitted_at', type: 'datetime', nullable: true })
  submittedAt: Date | null;

  @Column({ name: 'duration_sec', type: 'int', nullable: true })
  durationSec: number | null;

  @Column({ name: 'unlocked', type: 'tinyint', default: 0 })
  unlocked: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 测评发放（Z3）：咨询师生成专属链接，来访者凭 token 进入 */
@Entity('biz_assessment_assignment')
export class BizAssessmentAssignment {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'assignment_id', type: 'varchar', length: 32 })
  assignmentId: string;

  @Column({ name: 'assessment_id', type: 'varchar', length: 32, nullable: true })
  assessmentId: string | null;

  /** 发放的量表：打开链接时才创建测评实例 */
  @Column({ name: 'scale_id', type: 'varchar', length: 32, default: '' })
  scaleId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'profile_id', type: 'varchar', length: 32, nullable: true })
  profileId: string | null;

  @Column({ name: 'token', type: 'varchar', length: 64 })
  token: string;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'pending' })
  status: 'pending' | 'viewed' | 'submitted' | 'expired';

  @Column({ name: 'expires_at', type: 'datetime', nullable: true })
  expiresAt: Date | null;

  @Column({ name: 'viewed_at', type: 'datetime', nullable: true })
  viewedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}

/**
 * 测评报告（C1 / Z3 / P1）：结论 + 分档 + 建议（加密），
 * 付费报告 50% 内容需解锁；咨询师可回写解读并生成分享链接。
 */
@Entity('biz_report')
export class BizReport {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'report_id', type: 'varchar', length: 32 })
  reportId: string;

  @Column({ name: 'assessment_id', type: 'varchar', length: 32 })
  assessmentId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'summary', type: 'varchar', length: 512 })
  summary: string;

  @Column({ name: 'bands', type: 'json', nullable: true })
  bands: { label: string; score: number }[] | null;

  @Column({ name: 'suggestions_enc', type: 'varbinary', length: 4096, nullable: true, select: false })
  suggestionsEnc: Buffer | null;

  @Column({ name: 'interpretation_enc', type: 'varbinary', length: 4096, nullable: true, select: false })
  interpretationEnc: Buffer | null;

  @Column({ name: 'interpreted_by', type: 'varchar', length: 32, nullable: true })
  interpretedBy: string | null;

  @Column({ name: 'interpreted_at', type: 'datetime', nullable: true })
  interpretedAt: Date | null;

  @Column({ name: 'risk_level', type: 'varchar', length: 16, default: 'none' })
  riskLevel: 'none' | 'low' | 'high';

  @Column({ name: 'share_token', type: 'varchar', length: 64, nullable: true })
  shareToken: string | null;

  @Column({ name: 'view_count', type: 'int', default: 0 })
  viewCount: number;

  @Column({ name: 'unlocked', type: 'tinyint', default: 0 })
  unlocked: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
