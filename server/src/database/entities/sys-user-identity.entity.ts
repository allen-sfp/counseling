import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { IdentityType } from '../../common/types/auth-principal';

/**
 * 用户多身份映射（G-28）：同一 user_id 可同时是来访者与咨询师。
 *
 * 注意：tenant_id 用空串而非 NULL 表示平台级身份。
 * MySQL 唯一索引对 NULL 不做去重，用 NULL 会导致同一账号重复插入平台身份。
 */
@Entity('sys_user_identity')
export class SysUserIdentity {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'identity_type', type: 'varchar', length: 24 })
  identityType: IdentityType;

  /** 咨询师身份所属租户；平台级身份（admin/operator）为空串 */
  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: '' })
  tenantId: string;

  /** 咨询师身份关联的 counselor_id（G-28） */
  @Column({ name: 'counselor_id', type: 'varchar', length: 32, nullable: true })
  counselorId: string | null;

  @Column({ name: 'last_login_at', type: 'datetime', nullable: true })
  lastLoginAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
