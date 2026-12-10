import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** 用户反馈（C 端提交、运营端查看处理） */
@Entity('biz_user_feedback')
export class BizUserFeedback {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'feedback_id', type: 'varchar', length: 32 })
  feedbackId: string;

  /** 提交用户；游客提交时为 null */
  @Column({ name: 'user_id', type: 'varchar', length: 32, nullable: true })
  userId: string | null;

  /** problem | suggestion | other */
  @Column({ type: 'varchar', length: 16 })
  type: string;

  @Column({ type: 'varchar', length: 500 })
  content: string;

  /** 可选联系方式，仅用于回复本次反馈 */
  @Column({ type: 'varchar', length: 64, nullable: true })
  contact: string | null;

  /** pending | resolved | ignored */
  @Column({ type: 'varchar', length: 16, default: 'pending' })
  status: string;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
