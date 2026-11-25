import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../../common/decorators/request-meta.decorator';
import { AuthPrincipal } from '../../../common/types/auth-principal';
import { RequestMeta } from '../../../common/utils/request-meta.util';
import { AuditService } from '../../audit/audit.service';
import { MenuDeniedDto } from '../dto/permission.dto';

@ApiTags('通用 · 安全上报')
@Controller('g/audit')
export class MenuAuditController {
  constructor(private readonly audit: AuditService) {}

  /** A4-04/A6-01：前端检测到菜单越权访问时上报，服务端留痕 */
  @Post('menu-denied')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '上报菜单越权访问（A4-04）' })
  async menuDenied(
    @Body() dto: MenuDeniedDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ): Promise<void> {
    await this.audit.record({
      actor: principal.sub,
      action: 'perm.menu_denied',
      result: 'denied',
      tenantId: principal.tid,
      target: dto.menuCode,
      after: { path: dto.path ?? null, identity: principal.ident },
      ...meta,
    });
  }
}
