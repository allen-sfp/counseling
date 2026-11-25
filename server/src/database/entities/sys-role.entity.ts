import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export type DataScope = 'all' | 'tenant';
export type PermissionSystem = 'admin' | 'counselor';

/** 角色（A2）：data_scope 决定数据可见范围，built_in 预置角色不可删除 */
@Entity('sys_role')
export class SysRole {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'role_code', type: 'varchar', length: 64 })
  roleCode: string;

  @Column({ name: 'name', type: 'varchar', length: 64 })
  name: string;

  @Column({ name: 'data_scope', type: 'varchar', length: 16, default: 'tenant' })
  dataScope: DataScope;

  @Column({ name: 'system', type: 'varchar', length: 16, default: 'admin' })
  system: PermissionSystem;

  @Column({ name: 'built_in', type: 'tinyint', default: 0 })
  builtIn: number;

  @Column({ name: 'description', type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'enabled' })
  status: 'enabled' | 'disabled';

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
