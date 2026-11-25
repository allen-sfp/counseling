import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type OfferingStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'offline';

/** 咨询服务上架（Z7 / O1）：咨询师创建后进入平台审核，通过才对 C 端可见 */
@Entity('biz_service_offering')
export class BizServiceOffering {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'offering_id', type: 'varchar', length: 32 })
  offeringId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'title', type: 'varchar', length: 128 })
  title: string;

  @Column({ name: 'type', type: 'varchar', length: 16, default: 'single' })
  type: 'single' | 'package' | 'text';

  @Column({ name: 'duration_min', type: 'int', default: 50 })
  durationMin: number;

  @Column({ name: 'price_cent', type: 'int' })
  priceCent: number;

  @Column({ name: 'original_price_cent', type: 'int', nullable: true })
  originalPriceCent: number | null;

  @Column({ name: 'description', type: 'varchar', length: 1024, nullable: true })
  description: string | null;

  @Column({ name: 'cover_url', type: 'varchar', length: 512, nullable: true })
  coverUrl: string | null;

  @Column({ name: 'tags', type: 'json', nullable: true })
  tags: string[] | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'draft' })
  status: OfferingStatus;

  @Column({ name: 'review_remark', type: 'varchar', length: 512, nullable: true })
  reviewRemark: string | null;

  @Column({ name: 'reviewed_by', type: 'varchar', length: 32, nullable: true })
  reviewedBy: string | null;

  @Column({ name: 'reviewed_at', type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @Column({ name: 'sales_count', type: 'int', default: 0 })
  salesCount: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'datetime', nullable: true })
  deletedAt: Date | null;
}

/** SKU（P2）：免费测评 / 9.9 体验 / 29.9 标准 / 199 深度 / 3000 私人定制锚点 */
@Entity('biz_sku')
export class BizSku {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'sku_id', type: 'varchar', length: 32 })
  skuId: string;

  @Column({ name: 'code', type: 'varchar', length: 32 })
  code: string;

  @Column({ name: 'name', type: 'varchar', length: 128 })
  name: string;

  @Column({ name: 'type', type: 'varchar', length: 16 })
  type: 'assessment' | 'service' | 'membership' | 'goods';

  @Column({ name: 'ref_id', type: 'varchar', length: 32, nullable: true })
  refId: string | null;

  @Column({ name: 'level', type: 'varchar', length: 16, default: 'standard' })
  level: 'free' | 'trial' | 'standard' | 'premium' | 'anchor';

  @Column({ name: 'price_cent', type: 'int', default: 0 })
  priceCent: number;

  @Column({ name: 'original_price_cent', type: 'int', nullable: true })
  originalPriceCent: number | null;

  @Column({ name: 'description', type: 'varchar', length: 512, nullable: true })
  description: string | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'active' })
  status: 'active' | 'offline';

  @Column({ name: 'sort', type: 'int', default: 0 })
  sort: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'fulfilled'
  | 'refunding'
  | 'refunded'
  | 'cancelled'
  | 'closed';

/**
 * 订单（C3 / P2）：下单幂等键唯一；支付成功触发履约（测评解锁/预约确认/会员开通）；
 * 首单优惠与限时活动在创建时锁定价格。
 */
@Entity('biz_order')
export class BizOrder {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'order_id', type: 'varchar', length: 32 })
  orderId: string;

  @Column({ name: 'order_no', type: 'varchar', length: 32 })
  orderNo: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: '' })
  tenantId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32, nullable: true })
  counselorId: string | null;

  @Column({ name: 'sku_id', type: 'varchar', length: 32 })
  skuId: string;

  @Column({ name: 'sku_type', type: 'varchar', length: 16 })
  skuType: 'assessment' | 'service' | 'membership' | 'goods';

  @Column({ name: 'title', type: 'varchar', length: 128 })
  title: string;

  @Column({ name: 'amount_cent', type: 'int' })
  amountCent: number;

  @Column({ name: 'discount_cent', type: 'int', default: 0 })
  discountCent: number;

  @Column({ name: 'pay_amount_cent', type: 'int' })
  payAmountCent: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'pending_payment' })
  status: OrderStatus;

  /** 幂等键：客户端按钮重复提交只生成一单 */
  @Column({ name: 'idempotency_key', type: 'varchar', length: 64, nullable: true })
  idempotencyKey: string | null;

  @Column({ name: 'channel_id', type: 'varchar', length: 32, nullable: true })
  channelId: string | null;

  @Column({ name: 'marketing_code', type: 'varchar', length: 32, nullable: true })
  marketingCode: string | null;

  /** 履约对象：assessment(报告) / appointment(预约) / offering(服务) */
  @Column({ name: 'ref_type', type: 'varchar', length: 16, nullable: true })
  refType: string | null;

  @Column({ name: 'ref_id', type: 'varchar', length: 32, nullable: true })
  refId: string | null;

  @Column({ name: 'expire_at', type: 'datetime', nullable: true })
  expireAt: Date | null;

  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt: Date | null;

  @Column({ name: 'fulfilled_at', type: 'datetime', nullable: true })
  fulfilledAt: Date | null;

  @Column({ name: 'closed_at', type: 'datetime', nullable: true })
  closedAt: Date | null;

  @Column({ name: 'remark', type: 'varchar', length: 512, nullable: true })
  remark: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'datetime', nullable: true })
  deletedAt: Date | null;
}

/** 支付流水（C3）：mock_wechat 适配器，回调幂等 */
@Entity('biz_payment')
export class BizPayment {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'payment_id', type: 'varchar', length: 32 })
  paymentId: string;

  @Column({ name: 'order_id', type: 'varchar', length: 32 })
  orderId: string;

  @Column({ name: 'order_no', type: 'varchar', length: 32 })
  orderNo: string;

  @Column({ name: 'provider', type: 'varchar', length: 16, default: 'mock_wechat' })
  provider: string;

  @Column({ name: 'out_trade_no', type: 'varchar', length: 64 })
  outTradeNo: string;

  @Column({ name: 'transaction_id', type: 'varchar', length: 64, nullable: true })
  transactionId: string | null;

  @Column({ name: 'amount_cent', type: 'int' })
  amountCent: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'pending' })
  status: 'pending' | 'success' | 'failed' | 'refunded';

  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt: Date | null;

  @Column({ name: 'raw', type: 'json', nullable: true })
  raw: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 退款申请（O3）：售后期内可申请，审批通过发起分账回退，失败 3 次转人工 */
@Entity('biz_refund')
export class BizRefund {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'refund_id', type: 'varchar', length: 32 })
  refundId: string;

  @Column({ name: 'refund_no', type: 'varchar', length: 32 })
  refundNo: string;

  @Column({ name: 'order_id', type: 'varchar', length: 32 })
  orderId: string;

  @Column({ name: 'order_no', type: 'varchar', length: 32 })
  orderNo: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: '' })
  tenantId: string;

  @Column({ name: 'amount_cent', type: 'int' })
  amountCent: number;

  @Column({ name: 'reason', type: 'varchar', length: 512 })
  reason: string;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'pending' })
  status: 'pending' | 'approved' | 'rejected' | 'processing' | 'success' | 'failed' | 'manual';

  @Column({ name: 'applicant_role', type: 'varchar', length: 16, default: 'client' })
  applicantRole: 'client' | 'counselor' | 'operator';

  @Column({ name: 'reviewed_by', type: 'varchar', length: 32, nullable: true })
  reviewedBy: string | null;

  @Column({ name: 'reviewed_at', type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @Column({ name: 'review_remark', type: 'varchar', length: 512, nullable: true })
  reviewRemark: string | null;

  @Column({ name: 'retry_count', type: 'int', default: 0 })
  retryCount: number;

  @Column({ name: 'provider_refund_id', type: 'varchar', length: 64, nullable: true })
  providerRefundId: string | null;

  @Column({ name: 'refunded_at', type: 'datetime', nullable: true })
  refundedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 分账结算单（G5）：按周期归集已履约订单，平台抽成后可提现 */
@Entity('biz_settlement')
export class BizSettlement {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'settlement_id', type: 'varchar', length: 32 })
  settlementId: string;

  @Column({ name: 'settlement_no', type: 'varchar', length: 32 })
  settlementNo: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'period_start', type: 'datetime' })
  periodStart: Date;

  @Column({ name: 'period_end', type: 'datetime' })
  periodEnd: Date;

  @Column({ name: 'order_count', type: 'int', default: 0 })
  orderCount: number;

  @Column({ name: 'gross_amount_cent', type: 'int', default: 0 })
  grossAmountCent: number;

  @Column({ name: 'platform_fee_cent', type: 'int', default: 0 })
  platformFeeCent: number;

  @Column({ name: 'counselor_amount_cent', type: 'int', default: 0 })
  counselorAmountCent: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'pending' })
  status: 'pending' | 'confirmed' | 'paid';

  @Column({ name: 'confirmed_at', type: 'datetime', nullable: true })
  confirmedAt: Date | null;

  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt: Date | null;

  @Column({ name: 'remark', type: 'varchar', length: 256, nullable: true })
  remark: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** 提现申请（Z5）：满门槛可提，平台审批后打款 */
@Entity('biz_withdrawal')
export class BizWithdrawal {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'withdrawal_id', type: 'varchar', length: 32 })
  withdrawalId: string;

  @Column({ name: 'withdrawal_no', type: 'varchar', length: 32 })
  withdrawalNo: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'amount_cent', type: 'int' })
  amountCent: number;

  @Column({ name: 'fee_cent', type: 'int', default: 0 })
  feeCent: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'pending' })
  status: 'pending' | 'approved' | 'paid' | 'rejected';

  @Column({ name: 'bank_account_enc', type: 'varbinary', length: 512, nullable: true, select: false })
  bankAccountEnc: Buffer | null;

  @Column({ name: 'reviewer_id', type: 'varchar', length: 32, nullable: true })
  reviewerId: string | null;

  @Column({ name: 'reviewed_at', type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @Column({ name: 'remark', type: 'varchar', length: 256, nullable: true })
  remark: string | null;

  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
