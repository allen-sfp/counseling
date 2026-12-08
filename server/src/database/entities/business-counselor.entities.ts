import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** G-03 资质状态机：草稿→待审核→通过/驳回→生效中→停用 */
export type CounselorStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'active' | 'suspended';

/**
 * 咨询师档案与资质（G-03 / Z6 / O1）：
 * 提交资料进入待审核；审核通过自动开通租户与账号（A1-03）；
 * 资质到期前 30 天提醒续期，到期未续自动停用展示。
 */
@Entity('biz_counselor')
export class BizCounselor {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  /** 外部咨询师租户；内部咨询师归属 platform */
  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'real_name', type: 'varchar', length: 32 })
  realName: string;

  @Column({ name: 'gender', type: 'varchar', length: 8, nullable: true })
  gender: string | null;

  @Column({ name: 'avatar_url', type: 'varchar', length: 512, nullable: true })
  avatarUrl: string | null;

  @Column({ name: 'phone_masked', type: 'varchar', length: 16, nullable: true })
  phoneMasked: string | null;

  @Column({ name: 'title', type: 'varchar', length: 64, nullable: true })
  title: string | null;

  @Column({ name: 'intro', type: 'text', nullable: true })
  intro: string | null;

  @Column({ name: 'years', type: 'int', default: 0 })
  years: number;

  /** 流派：精神分析 / CBT / 人本等 */
  @Column({ name: 'style', type: 'varchar', length: 128, nullable: true })
  style: string | null;

  @Column({ name: 'tags', type: 'json', nullable: true })
  tags: string[] | null;

  @Column({ name: 'cert_type', type: 'varchar', length: 32, nullable: true })
  certType: string | null;

  /** 证书编号加密存储，审核台仅管理员可解密查看 */
  @Column({ name: 'cert_no_enc', type: 'varbinary', length: 256, nullable: true, select: false })
  certNoEnc: Buffer | null;

  @Column({ name: 'cert_files', type: 'json', nullable: true })
  certFiles: string[] | null;

  @Column({ name: 'credential_no', type: 'varchar', length: 64, nullable: true })
  credentialNo: string | null;

  @Column({ name: 'credential_expire_at', type: 'datetime', nullable: true })
  credentialExpireAt: Date | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'draft' })
  status: CounselorStatus;

  @Column({ name: 'review_remark', type: 'varchar', length: 512, nullable: true })
  reviewRemark: string | null;

  @Column({ name: 'reviewed_by', type: 'varchar', length: 32, nullable: true })
  reviewedBy: string | null;

  @Column({ name: 'reviewed_at', type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @Column({ name: 'submitted_at', type: 'datetime', nullable: true })
  submittedAt: Date | null;

  @Column({ name: 'active_at', type: 'datetime', nullable: true })
  activeAt: Date | null;

  /** 评分 ×100（500 = 5.00） */
  @Column({ name: 'rating', type: 'int', default: 500 })
  rating: number;

  @Column({ name: 'order_count', type: 'int', default: 0 })
  orderCount: number;

  /** 首页推荐位仅展示生效中且已上架（C4） */
  @Column({ name: 'is_listed', type: 'tinyint', default: 0 })
  isListed: boolean;

  /**
   * 咨询师对接二维码（v0.7.7）：运营后台/迁移配置的工作微信二维码图片地址。
   * 仅在平台总开关开启、且该咨询师已书面授权（contactQrConsent=true）时才会下发 C 端。
   */
  @Column({ name: 'contact_qr_url', type: 'varchar', length: 512, nullable: true })
  contactQrUrl: string | null;

  /** 是否已取得咨询师书面授权，可公开展示其对接二维码 */
  @Column({ name: 'contact_qr_consent', type: 'tinyint', default: 0 })
  contactQrConsent: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'datetime', nullable: true })
  deletedAt: Date | null;
}

export type ClientRiskLevel = 'normal' | 'attention' | 'high';

/**
 * 来访者档案（C2 / Z2）：租户内隔离，仅归属咨询师可访问；
 * 笔记与紧急联系人加密落库，导出需审批。
 */
@Entity('biz_client_profile')
export class BizClientProfile {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'profile_id', type: 'varchar', length: 32 })
  profileId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'name', type: 'varchar', length: 32 })
  name: string;

  @Column({ name: 'gender', type: 'varchar', length: 8, nullable: true })
  gender: string | null;

  @Column({ name: 'birth_year', type: 'int', nullable: true })
  birthYear: number | null;

  @Column({ name: 'phone_masked', type: 'varchar', length: 16, nullable: true })
  phoneMasked: string | null;

  @Column({ name: 'source_channel_id', type: 'varchar', length: 32, nullable: true })
  sourceChannelId: string | null;

  @Column({ name: 'tags', type: 'json', nullable: true })
  tags: string[] | null;

  @Column({ name: 'main_issues', type: 'varchar', length: 512, nullable: true })
  mainIssues: string | null;

  @Column({ name: 'risk_level', type: 'varchar', length: 16, default: 'normal' })
  riskLevel: ClientRiskLevel;

  @Column({ name: 'emergency_contact_enc', type: 'varbinary', length: 256, nullable: true, select: false })
  emergencyContactEnc: Buffer | null;

  /** 咨询笔记：AES-256-GCM，敏感查看留痕 */
  @Column({ name: 'note_enc', type: 'varbinary', length: 4096, nullable: true, select: false })
  noteEnc: Buffer | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'active' })
  status: 'active' | 'archived';

  @Column({ name: 'last_contact_at', type: 'datetime', nullable: true })
  lastContactAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'datetime', nullable: true })
  deletedAt: Date | null;
}

/** 档案时间线事件（Z2）：笔记、测评、预约、订单、提醒统一时间轴 */
@Entity('biz_profile_event')
export class BizProfileEvent {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'event_id', type: 'varchar', length: 32 })
  eventId: string;

  @Column({ name: 'profile_id', type: 'varchar', length: 32 })
  profileId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'type', type: 'varchar', length: 32 })
  type: 'note' | 'assessment' | 'appointment' | 'order' | 'reminder' | 'system';

  @Column({ name: 'title', type: 'varchar', length: 128 })
  title: string;

  @Column({ name: 'content_enc', type: 'varbinary', length: 4096, nullable: true, select: false })
  contentEnc: Buffer | null;

  @Column({ name: 'ref_type', type: 'varchar', length: 32, nullable: true })
  refType: string | null;

  @Column({ name: 'ref_id', type: 'varchar', length: 32, nullable: true })
  refId: string | null;

  @Column({ name: 'occurred_at', type: 'datetime' })
  occurredAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}

/** 关怀提醒（Z2）：来访者回访、复测、节日关怀 */
@Entity('biz_care_reminder')
export class BizCareReminder {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'reminder_id', type: 'varchar', length: 32 })
  reminderId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'profile_id', type: 'varchar', length: 32 })
  profileId: string;

  @Column({ name: 'title', type: 'varchar', length: 128 })
  title: string;

  @Column({ name: 'content', type: 'varchar', length: 512 })
  content: string;

  @Column({ name: 'remind_at', type: 'datetime' })
  remindAt: Date;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'pending' })
  status: 'pending' | 'sent' | 'cancelled';

  @Column({ name: 'channels', type: 'json', nullable: true })
  channels: string[] | null;

  @Column({ name: 'sent_at', type: 'datetime', nullable: true })
  sentAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
