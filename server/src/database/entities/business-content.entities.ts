import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** 学习班级（C5 / Z7）：咨询师建班，内容学习按班级组织 */
@Entity('biz_learning_class')
export class BizLearningClass {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'class_id', type: 'varchar', length: 32 })
  classId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'title', type: 'varchar', length: 128 })
  title: string;

  @Column({ name: 'description', type: 'varchar', length: 512, nullable: true })
  description: string | null;

  @Column({ name: 'cover_url', type: 'varchar', length: 512, nullable: true })
  coverUrl: string | null;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32, nullable: true })
  counselorId: string | null;

  @Column({ name: 'start_at', type: 'datetime', nullable: true })
  startAt: Date | null;

  @Column({ name: 'end_at', type: 'datetime', nullable: true })
  endAt: Date | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'draft' })
  status: 'draft' | 'published' | 'closed';

  @Column({ name: 'sort', type: 'int', default: 0 })
  sort: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/**
 * 内容（C5 / O2）：文章/音频/视频，发布前过合规词检测（诊断词拦截），
 * 审核通过才可发布；risk_hits 留存命中词供审核台展示。
 */
@Entity('biz_content')
export class BizContent {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'content_id', type: 'varchar', length: 32 })
  contentId: string;

  @Column({ name: 'class_id', type: 'varchar', length: 32, nullable: true })
  classId: string | null;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: '' })
  tenantId: string;

  @Column({ name: 'title', type: 'varchar', length: 128 })
  title: string;

  @Column({ name: 'type', type: 'varchar', length: 16, default: 'article' })
  type: 'article' | 'audio' | 'video';

  @Column({ name: 'body', type: 'mediumtext', nullable: true })
  body: string | null;

  @Column({ name: 'media_url', type: 'varchar', length: 512, nullable: true })
  mediaUrl: string | null;

  @Column({ name: 'duration_sec', type: 'int', default: 0 })
  durationSec: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'draft' })
  status: 'draft' | 'pending' | 'approved' | 'rejected' | 'published' | 'offline';

  @Column({ name: 'risk_hits', type: 'json', nullable: true })
  riskHits: string[] | null;

  @Column({ name: 'author_id', type: 'varchar', length: 32, nullable: true })
  authorId: string | null;

  @Column({ name: 'reviewed_by', type: 'varchar', length: 32, nullable: true })
  reviewedBy: string | null;

  @Column({ name: 'reviewed_at', type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @Column({ name: 'review_remark', type: 'varchar', length: 512, nullable: true })
  reviewRemark: string | null;

  @Column({ name: 'published_at', type: 'datetime', nullable: true })
  publishedAt: Date | null;

  @Column({ name: 'view_count', type: 'int', default: 0 })
  viewCount: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'datetime', nullable: true })
  deletedAt: Date | null;
}

/** 学习进度（C5）：内容级进度，完成即写入 completed_at */
@Entity('biz_learning_progress')
export class BizLearningProgress {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'progress_id', type: 'varchar', length: 32 })
  progressId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'content_id', type: 'varchar', length: 32 })
  contentId: string;

  @Column({ name: 'class_id', type: 'varchar', length: 32, nullable: true })
  classId: string | null;

  @Column({ name: 'position_sec', type: 'int', default: 0 })
  positionSec: number;

  @Column({ name: 'percent', type: 'int', default: 0 })
  percent: number;

  @Column({ name: 'completed_at', type: 'datetime', nullable: true })
  completedAt: Date | null;

  @Column({ name: 'last_at', type: 'datetime' })
  lastAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}

export type MarketingStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'offline';

/**
 * 营销配置（P3 / P6）：创建人与审批人必须不同；
 * 提交审批 → 运营审批 → 通过后生效，支持限时/名额/首单/组合。
 */
@Entity('biz_marketing_config')
export class BizMarketingConfig {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'config_id', type: 'varchar', length: 32 })
  configId: string;

  @Column({ name: 'code', type: 'varchar', length: 32 })
  code: string;

  @Column({ name: 'name', type: 'varchar', length: 128 })
  name: string;

  @Column({ name: 'type', type: 'varchar', length: 16 })
  type: 'first_order' | 'limited_time' | 'quota' | 'bundle';

  @Column({ name: 'rules', type: 'json' })
  rules: Record<string, unknown>;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'draft' })
  status: MarketingStatus;

  @Column({ name: 'created_by', type: 'varchar', length: 32 })
  createdBy: string;

  @Column({ name: 'updated_by', type: 'varchar', length: 32, nullable: true })
  updatedBy: string | null;

  @Column({ name: 'submitted_at', type: 'datetime', nullable: true })
  submittedAt: Date | null;

  @Column({ name: 'reviewed_by', type: 'varchar', length: 32, nullable: true })
  reviewedBy: string | null;

  @Column({ name: 'reviewed_at', type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @Column({ name: 'review_remark', type: 'varchar', length: 512, nullable: true })
  reviewRemark: string | null;

  @Column({ name: 'start_at', type: 'datetime', nullable: true })
  startAt: Date | null;

  @Column({ name: 'end_at', type: 'datetime', nullable: true })
  endAt: Date | null;

  @Column({ name: 'version', type: 'int', default: 1 })
  version: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
