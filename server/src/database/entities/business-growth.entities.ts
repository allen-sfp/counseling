import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export type ChannelType = 'xhs' | 'douyin' | 'wechat' | 'other';
export type ChannelStatus = 'active' | 'paused';

/**
 * 渠道码（G-08 / X2 / X5）：每条引流笔记/活动生成唯一短码，
 * 落地页与注册、测评、下单链路全程透传，用于首触归因与 ROI 核算。
 */
@Entity('biz_channel')
export class BizChannel {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'channel_id', type: 'varchar', length: 32 })
  channelId: string;

  /** 短码：落地链接参数 ?ch=CODE，全局唯一 */
  @Column({ name: 'code', type: 'varchar', length: 32 })
  code: string;

  @Column({ name: 'name', type: 'varchar', length: 128 })
  name: string;

  @Column({ name: 'type', type: 'varchar', length: 16, default: 'other' })
  type: ChannelType;

  @Column({ name: 'note_id', type: 'varchar', length: 32, nullable: true })
  noteId: string | null;

  @Column({ name: 'account_id', type: 'varchar', length: 32, nullable: true })
  accountId: string | null;

  /** 落地类型：assessment=测评页 / landing=首页 / service=服务详情 */
  @Column({ name: 'landing_type', type: 'varchar', length: 16, default: 'landing' })
  landingType: 'assessment' | 'landing' | 'service';

  @Column({ name: 'landing_ref', type: 'varchar', length: 32, nullable: true })
  landingRef: string | null;

  @Column({ name: 'utm', type: 'json', nullable: true })
  utm: Record<string, string> | null;

  @Column({ name: 'click_count', type: 'int', default: 0 })
  clickCount: number;

  @Column({ name: 'register_count', type: 'int', default: 0 })
  registerCount: number;

  @Column({ name: 'assessment_count', type: 'int', default: 0 })
  assessmentCount: number;

  @Column({ name: 'order_count', type: 'int', default: 0 })
  orderCount: number;

  @Column({ name: 'pay_amount_cent', type: 'int', default: 0 })
  payAmountCent: number;

  /** 渠道投入成本（分），用于 ROI = (产值-成本)/成本 */
  @Column({ name: 'cost_cent', type: 'int', default: 0 })
  costCent: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'active' })
  status: ChannelStatus;

  @Column({ name: 'remark', type: 'varchar', length: 256, nullable: true })
  remark: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

export type AttributionStatus = 'registered' | 'assessed' | 'ordered' | 'paid';

/**
 * 首触归因（G-08 / P4）：渠道 × 用户唯一，
 * 首触后只补全后续节点，不覆盖首触来源，保证 ROI 不重复计功。
 */
@Entity('biz_attribution')
export class BizAttribution {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'attribution_id', type: 'varchar', length: 32 })
  attributionId: string;

  @Column({ name: 'channel_id', type: 'varchar', length: 32 })
  channelId: string;

  @Column({ name: 'code', type: 'varchar', length: 32 })
  code: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'first_touch_at', type: 'datetime' })
  firstTouchAt: Date;

  @Column({ name: 'register_at', type: 'datetime', nullable: true })
  registerAt: Date | null;

  @Column({ name: 'assessment_id', type: 'varchar', length: 32, nullable: true })
  assessmentId: string | null;

  @Column({ name: 'order_id', type: 'varchar', length: 32, nullable: true })
  orderId: string | null;

  @Column({ name: 'pay_amount_cent', type: 'int', default: 0 })
  payAmountCent: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'registered' })
  status: AttributionStatus;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/**
 * 埋点事件日志（G-33 / P4）：event_id 幂等，事件名 + 用户 + 渠道 + 链路 trace。
 * 只插入不更新，供漏斗与归因看板聚合。
 */
@Entity('biz_event_log')
export class BizEventLog {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'event_id', type: 'varchar', length: 48 })
  eventId: string;

  @Column({ name: 'event_name', type: 'varchar', length: 64 })
  eventName: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32, nullable: true })
  userId: string | null;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: '' })
  tenantId: string;

  @Column({ name: 'channel_id', type: 'varchar', length: 32, nullable: true })
  channelId: string | null;

  @Column({ name: 'trace_id', type: 'varchar', length: 64, nullable: true })
  traceId: string | null;

  @Column({ name: 'page', type: 'varchar', length: 128, nullable: true })
  page: string | null;

  @Column({ name: 'ref_type', type: 'varchar', length: 32, nullable: true })
  refType: string | null;

  @Column({ name: 'ref_id', type: 'varchar', length: 32, nullable: true })
  refId: string | null;

  @Column({ name: 'payload', type: 'json', nullable: true })
  payload: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}

/** 站内通知（C6/Z8 跨端）：支付成功、报告生成、预约提醒、审核结果等 */
@Entity('biz_notification')
export class BizNotification {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'notification_id', type: 'varchar', length: 32 })
  notificationId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: '' })
  tenantId: string;

  @Column({ name: 'type', type: 'varchar', length: 32 })
  type: string;

  @Column({ name: 'title', type: 'varchar', length: 128 })
  title: string;

  @Column({ name: 'content', type: 'varchar', length: 512 })
  content: string;

  @Column({ name: 'ref_type', type: 'varchar', length: 32, nullable: true })
  refType: string | null;

  @Column({ name: 'ref_id', type: 'varchar', length: 32, nullable: true })
  refId: string | null;

  @Column({ name: 'read_at', type: 'datetime', nullable: true })
  readAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}
