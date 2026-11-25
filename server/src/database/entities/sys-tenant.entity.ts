import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export type TenantStatus = 'active' | 'suspended' | 'closed';

/**
 * 租户（G-01）：每个外部咨询师一个租户；自营业务归 platform 租户。
 */
@Entity('sys_tenant')
export class SysTenant {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32 })
  tenantId: string;

  /** 租户归属人（咨询师 user_id） */
  @Column({ name: 'owner_user_id', type: 'varchar', length: 32 })
  ownerUserId: string;

  @Column({ name: 'name', type: 'varchar', length: 64 })
  name: string;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'active' })
  status: TenantStatus;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
