import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** 受控接口资源（A5）：后台接口必须绑定操作级权限点后前端方可调用 */
@Entity('sys_resource')
export class SysResource {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'resource_code', type: 'varchar', length: 96 })
  resourceCode: string;

  @Column({ name: 'method', type: 'varchar', length: 8 })
  method: string;

  @Column({ name: 'path', type: 'varchar', length: 160 })
  path: string;

  @Column({ name: 'service', type: 'varchar', length: 32, default: 'seeksoul-server' })
  service: string;

  @Column({ name: 'risk_level', type: 'varchar', length: 16, default: 'normal' })
  riskLevel: 'normal' | 'sensitive';

  @Column({ name: 'perm_code', type: 'varchar', length: 96 })
  permCode: string;

  @Column({ name: 'description', type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'enabled' })
  status: 'enabled' | 'disabled';

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
