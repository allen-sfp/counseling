import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ErrorCode } from '../constants/error-code';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { REQUIRE_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
import { BusinessException } from '../exceptions/business.exception';
import { AuthPrincipal } from '../types/auth-principal';
import { getRequestMeta } from '../utils/request-meta.util';
import { AuditService } from '../../modules/audit/audit.service';
import { PermissionService } from '../../modules/permission/permission.service';

type GuardedRequest = Request & { user?: AuthPrincipal; traceId?: string };

/**
 * 权限守卫（A5-03）：在认证之后对后台接口逐次校验权限点。
 * - 未声明权限点的 /api/o/* 接口默认拒绝（A5-02）；
 * - 资源登记与装饰器不一致视为漂移，拒绝并审计（A5-06）；
 * - 敏感接口仅平台管理员可访问（A5-04），越权全部留痕（A5-05/A6-01）。
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionService: PermissionService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<GuardedRequest>();
    const path = (request.originalUrl ?? request.url).split('?')[0];
    if (!path.startsWith('/api/o/')) {
      return true;
    }

    const principal = request.user;
    if (!principal) {
      throw BusinessException.unauthorized('缺少访问令牌');
    }

    const meta = getRequestMeta(request);
    const declared =
      this.reflector.getAllAndOverride<string[]>(REQUIRE_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    const roles = await this.permissionService.getRoleCodes(
      principal.sub,
      principal.tid,
      principal.ident,
    );

    if (declared.length === 0) {
      await this.audit.record({
        actor: principal.sub,
        action: 'perm.api_undeclared',
        result: 'denied',
        tenantId: principal.tid,
        target: `${request.method} ${path}`,
        ...meta,
      });
      throw new BusinessException(ErrorCode.PERMISSION_DENIED, '接口未绑定权限点，拒绝访问', 403);
    }

    const granted = await this.permissionService.resolvePermissions(roles);
    if (!this.permissionService.hasAllPermissions(granted, declared)) {
      await this.audit.record({
        actor: principal.sub,
        action: 'perm.api_denied',
        result: 'denied',
        tenantId: principal.tid,
        target: `${request.method} ${path}`,
        after: { required: declared, roles },
        ...meta,
      });
      throw new BusinessException(ErrorCode.PERMISSION_DENIED, '无权限执行该操作', 403, {
        required: declared,
      });
    }

    const resource = await this.permissionService.findResource(request.method, path);
    if (resource && !declared.includes(resource.permCode)) {
      await this.audit.record({
        actor: principal.sub,
        action: 'perm.resource_drift',
        result: 'denied',
        tenantId: principal.tid,
        target: `${request.method} ${path}`,
        after: { registered: resource.permCode, declared },
        ...meta,
      });
      throw new BusinessException(ErrorCode.PERMISSION_DENIED, '接口资源登记与权限声明不一致，拒绝访问', 403);
    }

    if (resource?.riskLevel === 'sensitive' && !this.permissionService.isPlatformAdmin(roles)) {
      await this.audit.record({
        actor: principal.sub,
        action: 'perm.sensitive_denied',
        result: 'denied',
        tenantId: principal.tid,
        target: `${request.method} ${path}`,
        after: { roles },
        ...meta,
      });
      throw new BusinessException(ErrorCode.PERMISSION_DENIED, '敏感接口仅平台管理员可访问', 403);
    }

    return true;
  }
}
