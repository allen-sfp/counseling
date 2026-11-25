import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { PermissionSystem } from './sys-role.entity';

/** 权限点（A3）：menu 控制菜单可见，action 控制按钮/接口 */
@Entity('sys_permission')
export class SysPermission {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'perm_code', type: 'varchar', length: 96 })
  permCode: string;

  @Column({ name: 'name', type: 'varchar', length: 64 })
  name: string;

  @Column({ name: 'level', type: 'varchar', length: 16 })
  level: 'menu' | 'action';

  @Column({ name: 'system', type: 'varchar', length: 16 })
  system: PermissionSystem;

  @Column({ name: 'description', type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ name: 'built_in', type: 'tinyint', default: 0 })
  builtIn: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
