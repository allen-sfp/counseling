import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { PermissionSystem } from './sys-role.entity';

/** 菜单（A4）：必须绑定菜单级权限点，未绑定的菜单对任何角色不可见 */
@Entity('sys_menu')
export class SysMenu {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'menu_code', type: 'varchar', length: 96 })
  menuCode: string;

  @Column({ name: 'name', type: 'varchar', length: 64 })
  name: string;

  @Column({ name: 'path', type: 'varchar', length: 128 })
  path: string;

  @Column({ name: 'icon', type: 'varchar', length: 64, nullable: true })
  icon: string | null;

  @Column({ name: 'sort', type: 'int', default: 0 })
  sort: number;

  @Column({ name: 'parent_code', type: 'varchar', length: 96, nullable: true })
  parentCode: string | null;

  @Column({ name: 'system', type: 'varchar', length: 16 })
  system: PermissionSystem;

  @Column({ name: 'perm_code', type: 'varchar', length: 96 })
  permCode: string;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'enabled' })
  status: 'enabled' | 'disabled';

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
