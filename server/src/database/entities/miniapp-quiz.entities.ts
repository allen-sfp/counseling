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

/** 情绪日记（v0.8.0）：每用户每天一条，唯一索引幂等覆盖 */
@Entity('biz_emotion_journal')
export class BizEmotionJournal {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'journal_id', type: 'varchar', length: 32, unique: true })
  journalId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'journal_date', type: 'varchar', length: 10 })
  journalDate: string;

  @Column({ type: 'varchar', length: 16 })
  emotion: string;

  @Column({ type: 'tinyint', default: 1 })
  intensity: number;

  @Column({ type: 'text', nullable: true })
  content: string | null;

  @Column({ type: 'varchar', length: 255, default: '[]' })
  tags: string;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

// ==================== v1.0 趣味玩法与社交增长 ====================

/** 互测配对关系（initiator 发起，partner 可为游客；claim 后回填 partner_id） */
@Entity('biz_quiz_pairing')
export class BizQuizPairing {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'pairing_id', type: 'varchar', length: 32, unique: true })
  pairingId: string;

  @Column({ name: 'quiz_id', type: 'varchar', length: 64 })
  quizId: string;

  /** 玩法：type_match 好友互测 / perspective 换位思考（维度题 sum 方法） */
  @Column({ type: 'varchar', length: 24, default: 'type_match' })
  mode: 'type_match' | 'perspective';

  @Column({ name: 'initiator_id', type: 'varchar', length: 32 })
  initiatorId: string;

  @Column({ name: 'partner_id', type: 'varchar', length: 32, nullable: true })
  partnerId: string | null;

  @Column({ type: 'varchar', length: 48, unique: true })
  token: string;

  @Column({ type: 'varchar', length: 16, default: 'pending' })
  status: 'pending' | 'completed';

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 游客/好友答案（不依赖登录；role=self|partner） */
@Entity('biz_quiz_answer_guest')
export class BizQuizAnswerGuest {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'answer_id', type: 'varchar', length: 32, unique: true })
  answerId: string;

  @Column({ name: 'pairing_id', type: 'varchar', length: 32 })
  pairingId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32, nullable: true })
  userId: string | null;

  @Column({ type: 'varchar', length: 16 })
  role: 'self' | 'partner';

  @Column({ name: 'answers_json', type: 'json', comment: '题号 -> 选项 value（字符串）' })
  answersJson: Record<string, string>;

  @Column({ name: 'result_type', type: 'varchar', length: 64, nullable: true })
  resultType: string | null;

  @Column({ name: 'dimension_scores', type: 'json', nullable: true })
  dimensionScores: QuizDimension[] | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}

/** 互测对比报告（仅配对双方可见） */
@Entity('biz_pairing_report')
export class BizPairingReport {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'report_id', type: 'varchar', length: 32, unique: true })
  reportId: string;

  @Column({ name: 'pairing_id', type: 'varchar', length: 32 })
  pairingId: string;

  @Column({ type: 'varchar', length: 24 })
  mode: 'type_match' | 'perspective';

  @Column({ name: 'comparison_json', type: 'json', nullable: true })
  comparisonJson: Record<string, unknown> | null;

  @Column({ name: 'radar_json', type: 'json', nullable: true })
  radarJson: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}

/** 勋章定义（运营可配置，只作参与纪念） */
@Entity('biz_badge_def')
export class BizBadgeDef {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'badge_key', type: 'varchar', length: 64, unique: true })
  badgeKey: string;

  @Column({ type: 'varchar', length: 64 })
  name: string;

  @Column({ type: 'varchar', length: 16, nullable: true })
  emoji: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  category: string | null;

  @Column({ name: 'event_type', type: 'varchar', length: 48 })
  eventType: string;

  @Column({ name: 'need_count', type: 'int', default: 1 })
  needCount: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ type: 'int', default: 0 })
  sort: number;
}

/** 用户勋章（user_id + badge_key 唯一，幂等解锁） */
@Entity('biz_user_badge')
export class BizUserBadge {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'badge_key', type: 'varchar', length: 64 })
  badgeKey: string;

  @Column({ name: 'source_event', type: 'varchar', length: 64, nullable: true })
  sourceEvent: string | null;

  @Column({ name: 'unlocked_at', type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  unlockedAt: Date;
}
