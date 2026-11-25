import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditResult, SysAuditLog } from '../../database/entities/sys-audit-log.entity';
import { AuditLogQueryDto } from './dto/permission.dto';

export interface AuditLogView {
  id: string;
  tenantId: string;
  actor: string;
  action: string;
  target: string | null;
  result: AuditResult;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
  traceId: string | null;
  createdAt: Date;
}

export interface AuditLogPage {
  items: AuditLogView[];
  total: number;
  page: number;
  pageSize: number;
}

const EXPORT_LIMIT = 5000;

/**
 * 审计查询（A6）：append-only 数据只读不可改（A6-04）；
 * 导出为敏感操作，接口由 PermissionGuard 限定仅平台管理员。
 */
@Injectable()
export class AuditQueryService {
  constructor(@InjectRepository(SysAuditLog) private readonly logs: Repository<SysAuditLog>) {}

  async list(query: AuditLogQueryDto): Promise<AuditLogPage> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const qb = this.buildQuery(query);
    const [rows, total] = await qb
      .orderBy('log.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return { items: rows.map((row) => this.toView(row)), total, page, pageSize };
  }

  /** 导出 CSV（最多 5000 条），带 BOM 便于 Excel 识别中文 */
  async exportCsv(query: AuditLogQueryDto): Promise<{ filename: string; content: string }> {
    const rows = await this.buildQuery(query)
      .orderBy('log.createdAt', 'DESC')
      .take(EXPORT_LIMIT)
      .getMany();

    const header = ['id', 'createdAt', 'tenantId', 'actor', 'action', 'target', 'result', 'ip', 'traceId', 'before', 'after'];
    const lines = [header.join(',')];
    for (const row of rows) {
      lines.push(
        [
          row.id,
          row.createdAt.toISOString(),
          row.tenantId,
          row.actor,
          row.action,
          row.target ?? '',
          row.result,
          row.ip ?? '',
          row.traceId ?? '',
          row.beforeValue ? JSON.stringify(row.beforeValue) : '',
          row.afterValue ? JSON.stringify(row.afterValue) : '',
        ]
          .map((cell) => this.csvCell(cell))
          .join(','),
      );
    }
    const date = new Date().toISOString().slice(0, 10);
    return { filename: `audit-logs-${date}.csv`, content: `\uFEFF${lines.join('\n')}` };
  }

  private buildQuery(query: AuditLogQueryDto) {
    const qb = this.logs.createQueryBuilder('log');
    if (query.action) {
      qb.andWhere('log.action LIKE :action', { action: `${query.action}%` });
    }
    if (query.actor) {
      qb.andWhere('log.actor = :actor', { actor: query.actor });
    }
    if (query.result) {
      qb.andWhere('log.result = :result', { result: query.result });
    }
    if (query.from) {
      qb.andWhere('log.createdAt >= :from', { from: new Date(query.from) });
    }
    if (query.to) {
      qb.andWhere('log.createdAt <= :to', { to: new Date(query.to) });
    }
    return qb;
  }

  private toView(row: SysAuditLog): AuditLogView {
    return {
      id: row.id,
      tenantId: row.tenantId,
      actor: row.actor,
      action: row.action,
      target: row.target,
      result: row.result,
      before: row.beforeValue,
      after: row.afterValue,
      ip: row.ip,
      traceId: row.traceId,
      createdAt: row.createdAt,
    };
  }

  private csvCell(value: string): string {
    const escaped = value.replace(/"/g, '""');
    return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
  }
}
