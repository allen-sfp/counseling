import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../../common/types/auth-principal';
import { RequestMeta } from '../../../common/utils/request-meta.util';
import { AuditService } from '../../audit/audit.service';
import { AuditLogPage, AuditQueryService } from '../audit-query.service';
import { AuditLogQueryDto } from '../dto/permission.dto';

@ApiTags('运营系统 · 审计日志（A6）')
@Controller('o/audit-logs')
export class AuditController {
  constructor(
    private readonly auditQueryService: AuditQueryService,
    private readonly audit: AuditService,
  ) {}

  /** A6-04：导出为敏感操作，仅平台管理员（资源 risk_level=sensitive 兜底） */
  @Get('export')
  @RequirePermissions('system:audit:export')
  @ApiOperation({ summary: '导出审计日志 CSV（仅平台管理员）' })
  async export(
    @Query() query: AuditLogQueryDto,
    @Res() res: Response,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ): Promise<void> {
    const { filename, content } = await this.auditQueryService.exportCsv(query);
    await this.audit.record({
      actor: operator.sub,
      action: 'audit.exported',
      result: 'success',
      tenantId: operator.tid,
      target: filename,
      after: { filters: query, rows: content.split('\n').length - 1 },
      ...meta,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(content);
  }

  @Get()
  @RequirePermissions('system:audit:view')
  @ApiOperation({ summary: '审计日志查询（仅平台管理员）' })
  list(@Query() query: AuditLogQueryDto): Promise<AuditLogPage> {
    return this.auditQueryService.list(query);
  }
}
