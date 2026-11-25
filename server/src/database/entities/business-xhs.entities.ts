import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** 小红书关键词库（X1）：搜索量/竞争度/意图，支撑选题 */
@Entity('biz_xhs_keyword')
export class BizXhsKeyword {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'keyword_id', type: 'varchar', length: 32 })
  keywordId: string;

  @Column({ name: 'word', type: 'varchar', length: 64 })
  word: string;

  @Column({ name: 'category', type: 'varchar', length: 32, nullable: true })
  category: string | null;

  @Column({ name: 'search_volume', type: 'int', default: 0 })
  searchVolume: number;

  @Column({ name: 'competition', type: 'varchar', length: 16, default: 'medium' })
  competition: 'low' | 'medium' | 'high';

  @Column({ name: 'intent', type: 'varchar', length: 16, nullable: true })
  intent: 'informational' | 'commercial' | 'emotional' | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'active' })
  status: 'active' | 'archived';

  @Column({ name: 'note', type: 'varchar', length: 256, nullable: true })
  note: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 选题（X1）：关键词组合 + 角度 + 目标人群 + 痛点 */
@Entity('biz_xhs_topic')
export class BizXhsTopic {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'topic_id', type: 'varchar', length: 32 })
  topicId: string;

  @Column({ name: 'title', type: 'varchar', length: 128 })
  title: string;

  @Column({ name: 'keyword_ids', type: 'json', nullable: true })
  keywordIds: string[] | null;

  @Column({ name: 'angle', type: 'varchar', length: 64, nullable: true })
  angle: string | null;

  @Column({ name: 'audience', type: 'varchar', length: 128, nullable: true })
  audience: string | null;

  @Column({ name: 'pain_points', type: 'varchar', length: 512, nullable: true })
  painPoints: string | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'draft' })
  status: 'draft' | 'ready' | 'used';

  @Column({ name: 'score', type: 'int', default: 0 })
  score: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 账号矩阵（X3）：多账号人设/健康度/日更上限，防关联封控 */
@Entity('biz_xhs_account')
export class BizXhsAccount {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'account_id', type: 'varchar', length: 32 })
  accountId: string;

  @Column({ name: 'nickname', type: 'varchar', length: 64 })
  nickname: string;

  @Column({ name: 'xhs_user_id', type: 'varchar', length: 64, nullable: true })
  xhsUserId: string | null;

  @Column({ name: 'persona', type: 'varchar', length: 64, nullable: true })
  persona: string | null;

  @Column({ name: 'category', type: 'varchar', length: 32, nullable: true })
  category: string | null;

  @Column({ name: 'follower_count', type: 'int', default: 0 })
  followerCount: number;

  @Column({ name: 'note_count', type: 'int', default: 0 })
  noteCount: number;

  @Column({ name: 'health_score', type: 'int', default: 100 })
  healthScore: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'active' })
  status: 'active' | 'paused' | 'banned';

  @Column({ name: 'daily_limit', type: 'int', default: 3 })
  dailyLimit: number;

  @Column({ name: 'last_publish_at', type: 'datetime', nullable: true })
  lastPublishAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

export type XhsNoteStatus =
  | 'draft'
  | 'ai_draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'published'
  | 'platform_rejected';

/**
 * 笔记（X2）：AI 草稿 → 人工编辑 → 合规审核（诊断词拦截）→ 发布并生成渠道码；
 * 发布后回填浏览/赞藏/私信/线索数据用于 ROI（X5）。
 */
@Entity('biz_xhs_note')
export class BizXhsNote {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'note_id', type: 'varchar', length: 32 })
  noteId: string;

  @Column({ name: 'title', type: 'varchar', length: 128 })
  title: string;

  @Column({ name: 'body', type: 'mediumtext', nullable: true })
  body: string | null;

  @Column({ name: 'topic_id', type: 'varchar', length: 32, nullable: true })
  topicId: string | null;

  @Column({ name: 'account_id', type: 'varchar', length: 32, nullable: true })
  accountId: string | null;

  @Column({ name: 'keyword_ids', type: 'json', nullable: true })
  keywordIds: string[] | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'draft' })
  status: XhsNoteStatus;

  @Column({ name: 'risk_hits', type: 'json', nullable: true })
  riskHits: string[] | null;

  @Column({ name: 'channel_id', type: 'varchar', length: 32, nullable: true })
  channelId: string | null;

  @Column({ name: 'channel_code', type: 'varchar', length: 32, nullable: true })
  channelCode: string | null;

  @Column({ name: 'published_at', type: 'datetime', nullable: true })
  publishedAt: Date | null;

  @Column({ name: 'review_remark', type: 'varchar', length: 512, nullable: true })
  reviewRemark: string | null;

  @Column({ name: 'views', type: 'int', default: 0 })
  views: number;

  @Column({ name: 'likes', type: 'int', default: 0 })
  likes: number;

  @Column({ name: 'comments', type: 'int', default: 0 })
  comments: number;

  @Column({ name: 'collects', type: 'int', default: 0 })
  collects: number;

  @Column({ name: 'dms', type: 'int', default: 0 })
  dms: number;

  @Column({ name: 'leads', type: 'int', default: 0 })
  leads: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 话术库（X4）：开场/报价/异议处理/收口，按转化率排序复用 */
@Entity('biz_xhs_script')
export class BizXhsScript {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'script_id', type: 'varchar', length: 32 })
  scriptId: string;

  @Column({ name: 'scene', type: 'varchar', length: 32 })
  scene: 'greeting' | 'quote' | 'objection' | 'close';

  @Column({ name: 'title', type: 'varchar', length: 64 })
  title: string;

  @Column({ name: 'content', type: 'varchar', length: 1024 })
  content: string;

  @Column({ name: 'tags', type: 'json', nullable: true })
  tags: string[] | null;

  @Column({ name: 'use_count', type: 'int', default: 0 })
  useCount: number;

  /** 转化率 ×100（30 = 30%） */
  @Column({ name: 'conversion_rate', type: 'int', default: 0 })
  conversionRate: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'active' })
  status: 'active' | 'archived';

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
