import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type AuditResult = 'success' | 'denied' | 'failed';

/**
 * 审计日志（A6）：append-only，只插入不更新不删除（技术方案 7.5）。
 * 覆盖登录、越权、敏感数据访问、配置变更等。
 */
@Entity('sys_audit_log')
export class SysAuditLog {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: '' })
  tenantId: string;

  /** 操作者 user_id；游客/系统任务用 system */
  @Column({ name: 'actor', type: 'varchar', length: 64 })
  actor: string;

  @Column({ name: 'action', type: 'varchar', length: 64 })
  action: string;

  @Column({ name: 'target', type: 'varchar', length: 128, nullable: true })
  target: string | null;

  @Column({ name: 'result', type: 'varchar', length: 16 })
  result: AuditResult;

  @Column({ name: 'before_value', type: 'json', nullable: true })
  beforeValue: Record<string, unknown> | null;

  @Column({ name: 'after_value', type: 'json', nullable: true })
  afterValue: Record<string, unknown> | null;

  @Column({ name: 'ip', type: 'varchar', length: 64, nullable: true })
  ip: string | null;

  @Column({ name: 'trace_id', type: 'varchar', length: 64, nullable: true })
  traceId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}
