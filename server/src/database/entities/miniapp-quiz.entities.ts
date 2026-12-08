import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** 吸睛角标 A/B 标题配置 */
export interface AbTitles {
  A?: string;
  B?: string;
}

/** 选项：文字题用 label/value/score；图片题存图片 URL 由前端按 correct 匹配 */
export interface QuizOption {
  label?: string;
  value?: string;
  score?: number;
  image?: string;
}

/** 单题答案 */
export interface QuizAnswer {
  option?: string;
  score?: number;
  durationMs?: number;
}

/** 维度分 */
export interface QuizDimension {
  key: string;
  label: string;
  score: number;
  max?: number;
}

/** 测试/内容定义（T-06/T-28/T-29/T-31） */
@Entity('biz_quiz')
export class BizQuiz {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'quiz_id', type: 'varchar', length: 64 })
  quizId: string;

  @Column({ type: 'varchar', length: 128 })
  name: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  category: string | null;

  @Column({ type: 'enum', enum: ['fun_text', 'fun_image', 'scale'] })
  kind: 'fun_text' | 'fun_image' | 'scale';

  @Column({ name: 'question_count', type: 'int', default: 0 })
  questionCount: number;

  @Column({ name: 'estimated_minutes', type: 'int', default: 0 })
  estimatedMinutes: number;

  @Column({ name: 'cover_url', type: 'varchar', length: 512, nullable: true })
  coverUrl: string | null;

  /** 趣味文字题计分规则（服务端权威，不下发前端） */
  @Column({ name: 'scoring_rule', type: 'json', nullable: true })
  scoringRule: Record<string, unknown> | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  metric: string | null;

  @Column({ name: 'tested_count', type: 'int', default: 0 })
  testedCount: number;

  @Column({ name: 'ab_titles', type: 'json', nullable: true })
  abTitles: AbTitles | null;

  @Column({ type: 'enum', enum: ['online', 'offline'], default: 'online' })
  status: 'online' | 'offline';

  @Column({ type: 'int', default: 0 })
  sort: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;

  @Column({ name: 'deleted_at', type: 'datetime', nullable: true })
  deletedAt: Date | null;
}

/** 题目（文字/图片统一，T-11/T-69） */
@Entity('biz_quiz_question')
export class BizQuizQuestion {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'quiz_id', type: 'varchar', length: 64 })
  quizId: string;

  @Column({ type: 'int' })
  no: number;

  @Column({ type: 'enum', enum: ['scenario', 'likert', 'image'] })
  type: 'scenario' | 'likert' | 'image';

  @Column({ type: 'varchar', length: 512, nullable: true })
  text: string | null;

  @Column({ name: 'stem_image', type: 'varchar', length: 512, nullable: true })
  stemImage: string | null;

  @Column({ name: 'option_images', type: 'json', nullable: true })
  optionImages: string[] | null;

  @Column({ type: 'json', nullable: true })
  options: QuizOption[] | null;

  @Column({ type: 'varchar', length: 8, nullable: true })
  correct: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  dimension: string | null;

  @Column({ type: 'tinyint', default: 0 })
  reverse: boolean;

  @Column({ type: 'varchar', length: 512, nullable: true })
  explanation: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 答题会话（T-07～T-10/T-27） */
@Entity('biz_quiz_session')
export class BizQuizSession {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'session_id', type: 'varchar', length: 64 })
  sessionId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32, nullable: true })
  userId: string | null;

  @Column({ name: 'device_id', type: 'varchar', length: 64, nullable: true })
  deviceId: string | null;

  @Column({ name: 'quiz_id', type: 'varchar', length: 64 })
  quizId: string;

  @Column({ type: 'enum', enum: ['fun_text', 'fun_image', 'scale'], nullable: true })
  kind: 'fun_text' | 'fun_image' | 'scale' | null;

  @Column({ type: 'enum', enum: ['ongoing', 'completed', 'interrupted', 'expired'], default: 'ongoing' })
  status: 'ongoing' | 'completed' | 'interrupted' | 'expired';

  @Column({ name: 'current_no', type: 'int', default: 0 })
  currentNo: number;

  @Column({ type: 'json', nullable: true })
  answers: Record<string, QuizAnswer> | null;

  @Column({ name: 'started_at', type: 'datetime', nullable: true })
  startedAt: Date | null;

  @Column({ name: 'submitted_at', type: 'datetime', nullable: true })
  submittedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 测评结果（T-13～T-16/T-50/T-59） */
@Entity('biz_quiz_result')
export class BizQuizResult {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'report_id', type: 'varchar', length: 64 })
  reportId: string;

  @Column({ name: 'session_id', type: 'varchar', length: 64 })
  sessionId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32, nullable: true })
  userId: string | null;

  @Column({ name: 'quiz_id', type: 'varchar', length: 64 })
  quizId: string;

  @Column({ type: 'int', nullable: true })
  total: number | null;

  @Column({ name: 'total_max', type: 'int', nullable: true })
  totalMax: number | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  level: string | null;

  @Column({ name: 'result_type', type: 'varchar', length: 64, nullable: true })
  resultType: string | null;

  /** 趣味题结果中文标签（提交时按 typeLabels 固化，避免刷新后丢失） */
  @Column({ name: 'result_label', type: 'varchar', length: 128, nullable: true })
  resultLabel: string | null;

  @Column({ type: 'json', nullable: true })
  dimensions: QuizDimension[] | null;

  @Column({ name: 'risk_level', type: 'enum', enum: ['low', 'medium', 'high'], nullable: true })
  riskLevel: 'low' | 'medium' | 'high' | null;

  @Column({ name: 'unlock_status', type: 'enum', enum: ['basic', 'quota', 'paid'], default: 'basic' })
  unlockStatus: 'basic' | 'quota' | 'paid';

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}

/** 每周免费额度（T-49～T-54） */
@Entity('biz_quota')
export class BizQuota {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'user_key', type: 'varchar', length: 64 })
  userKey: string;

  @Column({ name: 'week_key', type: 'varchar', length: 16 })
  weekKey: string;

  @Column({ type: 'int', default: 3 })
  total: number;

  @Column({ type: 'int', default: 0 })
  used: number;

  @Column({ name: 'reward_used', type: 'int', default: 0 })
  rewardUsed: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 高风险事件审计（G-23/T-27/T-53，不存答案内容） */
@Entity('biz_risk_event')
export class BizRiskEvent {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'session_id', type: 'varchar', length: 64 })
  sessionId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32, nullable: true })
  userId: string | null;

  @Column({ name: 'quiz_id', type: 'varchar', length: 64, nullable: true })
  quizId: string | null;

  @Column({ name: 'trigger_rule', type: 'varchar', length: 128, nullable: true })
  triggerRule: string | null;

  @Column({ type: 'enum', enum: ['medium', 'high'], default: 'high' })
  level: 'medium' | 'high';

  @Column({ type: 'varchar', length: 64, nullable: true })
  action: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}

/** 每日一问打卡（v0.7.5）：每个用户每天一条，记录所选题号用于连续天数统计 */
@Entity('biz_daily_checkin')
export class BizDailyCheckin {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'checkin_id', type: 'varchar', length: 32, unique: true })
  checkinId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'check_date', type: 'varchar', length: 10 })
  checkDate: string;

  @Column({ name: 'question_id', type: 'varchar', length: 16 })
  questionId: string;

  @Column({ name: 'option_index', type: 'tinyint', default: 0 })
  optionIndex: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}
