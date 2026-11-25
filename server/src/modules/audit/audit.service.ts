import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditResult, SysAuditLog } from '../../database/entities/sys-audit-log.entity';

export interface AuditRecordInput {
  actor: string;
  action: string;
  result: AuditResult;
  tenantId?: string;
  target?: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ip?: string | null;
  traceId?: string | null;
}

/**
 * 审计留痕（A6）：失败只记录告警，不阻断主流程——
 * 审计不可用不应导致用户无法登录，但必须可观测。
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectRepository(SysAuditLog) private readonly logs: Repository<SysAuditLog>) {}

  async record(input: AuditRecordInput): Promise<void> {
    try {
      await this.logs.save(
        this.logs.create({
          actor: input.actor,
          action: input.action,
          target: input.target ?? null,
          result: input.result,
          tenantId: input.tenantId ?? '',
          beforeValue: input.before ?? null,
          afterValue: input.after ?? null,
          ip: input.ip ?? null,
          traceId: input.traceId ?? null,
        }),
      );
    } catch (error) {
      this.logger.warn(`审计写入失败 action=${input.action} actor=${input.actor}：${(error as Error).message}`);
    }
  }
}
