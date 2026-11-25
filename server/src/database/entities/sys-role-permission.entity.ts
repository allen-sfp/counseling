import { Column, Entity, PrimaryColumn } from 'typeorm';

/** 角色-权限点关联（A2/A3）：以业务码关联，便于代码内预置清单幂等同步 */
@Entity('sys_role_permission')
export class SysRolePermission {
  @PrimaryColumn({ name: 'role_code', type: 'varchar', length: 64 })
  roleCode: string;

  @PrimaryColumn({ name: 'perm_code', type: 'varchar', length: 96 })
  permCode: string;

  @Column({ name: 'created_at', type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;
}
