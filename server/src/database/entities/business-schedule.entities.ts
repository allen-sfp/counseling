import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/**
 * 排班时段（G6 / Z4）：50 分钟标准时长，时段冲突拒绝；取消预约自动释放并通知。
 */
@Entity('biz_schedule_slot')
export class BizScheduleSlot {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'slot_id', type: 'varchar', length: 32 })
  slotId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'start_at', type: 'datetime' })
  startAt: Date;

  @Column({ name: 'end_at', type: 'datetime' })
  endAt: Date;

  @Column({ name: 'duration_min', type: 'int', default: 50 })
  durationMin: number;

  @Column({ name: 'mode', type: 'varchar', length: 16, default: 'video' })
  mode: 'video' | 'voice' | 'text';

  @Column({ name: 'capacity', type: 'int', default: 1 })
  capacity: number;

  @Column({ name: 'booked', type: 'int', default: 0 })
  booked: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'open' })
  status: 'open' | 'closed' | 'full';

  @Column({ name: 'release_notified_at', type: 'datetime', nullable: true })
  releaseNotifiedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show';

/** 预约（G6 / Z4）：订单支付后进入待确认，咨询师确认后锁定时段 */
@Entity('biz_appointment')
export class BizAppointment {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'appointment_id', type: 'varchar', length: 32 })
  appointmentId: string;

  @Column({ name: 'order_id', type: 'varchar', length: 32, nullable: true })
  orderId: string | null;

  @Column({ name: 'slot_id', type: 'varchar', length: 32 })
  slotId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'start_at', type: 'datetime' })
  startAt: Date;

  @Column({ name: 'end_at', type: 'datetime' })
  endAt: Date;

  @Column({ name: 'mode', type: 'varchar', length: 16, default: 'video' })
  mode: 'video' | 'voice' | 'text';

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'pending' })
  status: AppointmentStatus;

  @Column({ name: 'cancel_reason', type: 'varchar', length: 256, nullable: true })
  cancelReason: string | null;

  @Column({ name: 'canceled_by', type: 'varchar', length: 32, nullable: true })
  canceledBy: string | null;

  @Column({ name: 'released_at', type: 'datetime', nullable: true })
  releasedAt: Date | null;

  @Column({ name: 'room_id', type: 'varchar', length: 64, nullable: true })
  roomId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** IM 会话（C6 / Z8）：咨询师与来访者一对一，按订单建立 */
@Entity('biz_im_session')
export class BizImSession {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'session_id', type: 'varchar', length: 32 })
  sessionId: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  @Column({ name: 'counselor_id', type: 'varchar', length: 32 })
  counselorId: string;

  @Column({ name: 'client_user_id', type: 'varchar', length: 32 })
  clientUserId: string;

  @Column({ name: 'order_id', type: 'varchar', length: 32, nullable: true })
  orderId: string | null;

  @Column({ name: 'last_message_at', type: 'datetime', nullable: true })
  lastMessageAt: Date | null;

  @Column({ name: 'unread_counselor', type: 'int', default: 0 })
  unreadCounselor: number;

  @Column({ name: 'unread_client', type: 'int', default: 0 })
  unreadClient: number;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'active' })
  status: 'active' | 'closed';

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}

/** IM 消息（C6 / Z8）：内容加密；发送前过合规词检测，命中危机词标记高风险 */
@Entity('biz_im_message')
export class BizImMessage {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'message_id', type: 'varchar', length: 32 })
  messageId: string;

  @Column({ name: 'session_id', type: 'varchar', length: 32 })
  sessionId: string;

  @Column({ name: 'sender_id', type: 'varchar', length: 32 })
  senderId: string;

  @Column({ name: 'sender_role', type: 'varchar', length: 16 })
  senderRole: 'client' | 'counselor' | 'system';

  @Column({ name: 'type', type: 'varchar', length: 16, default: 'text' })
  type: 'text' | 'image' | 'system';

  @Column({ name: 'content_enc', type: 'varbinary', length: 8192, nullable: true, select: false })
  contentEnc: Buffer | null;

  @Column({ name: 'risk_flag', type: 'json', nullable: true })
  riskFlag: { level: 'none' | 'high'; hits: string[] } | null;

  @Column({ name: 'read_at', type: 'datetime', nullable: true })
  readAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}
