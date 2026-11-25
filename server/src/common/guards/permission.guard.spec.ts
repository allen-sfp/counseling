import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { REQUIRE_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
import { ErrorCode } from '../constants/error-code';
import { AuditService } from '../../modules/audit/audit.service';
import { PermissionService } from '../../modules/permission/permission.service';
import { PermissionGuard } from './permission.guard';

interface CaseOptions {
  isPublic?: boolean;
  declared?: string[];
  path?: string;
  roles?: string[];
  permissions?: string[];
  resource?: { permCode: string; riskLevel: 'normal' | 'sensitive' } | null;
}

function makeContext(options: CaseOptions) {
  const request = {
    originalUrl: options.path ?? '/api/o/roles',
    url: options.path ?? '/api/o/roles',
    method: 'GET',
    ip: '127.0.0.1',
    traceId: 'trace-1',
    user: {
      sub: 'u_admin',
      tid: '',
      ident: 'operator',
      roles: options.roles ?? ['operator'],
      jti: 'j1',
      permVer: 1,
    },
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => class {},
  } as unknown as ExecutionContext;
  return { context, request };
}

function makeGuard(options: CaseOptions) {
  const reflector = {
    getAllAndOverride: jest.fn((key: string) => {
      if (key === IS_PUBLIC_KEY) {
        return options.isPublic ?? false;
      }
      if (key === REQUIRE_PERMISSIONS_KEY) {
        return options.declared ?? [];
      }
      return undefined;
    }),
  } as unknown as Reflector;

  const permissionService = {
    getRoleCodes: jest.fn().mockResolvedValue(options.roles ?? ['operator']),
    resolvePermissions: jest.fn().mockResolvedValue(options.permissions ?? []),
    hasAllPermissions: (granted: string[], required: string[]) =>
      required.every((code) => granted.includes(code)),
    findResource: jest.fn().mockResolvedValue(options.resource ?? null),
    isPlatformAdmin: (roles: string[]) => roles.includes('platform_admin'),
  } as unknown as PermissionService;

  const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
  return { guard: new PermissionGuard(reflector, permissionService, audit), audit, permissionService };
}

describe('PermissionGuard（A5-02/03/04 + 越权审计）', () => {
  it('@Public 与非后台接口直接放行', async () => {
    const publicGuard = makeGuard({ isPublic: true }).guard;
    await expect(publicGuard.canActivate(makeContext({}).context)).resolves.toBe(true);

    const otherApi = makeGuard({ path: '/api/z/clients' }).guard;
    await expect(otherApi.canActivate(makeContext({ path: '/api/z/clients' }).context)).resolves.toBe(true);
  });

  it('未声明权限点的 /api/o/* 接口默认拒绝并审计（A5-02）', async () => {
    const { guard, audit } = makeGuard({ declared: [] });
    await expect(guard.canActivate(makeContext({}).context)).rejects.toMatchObject({
      code: ErrorCode.PERMISSION_DENIED,
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'perm.api_undeclared', result: 'denied' }),
    );
  });

  it('权限点不足返回 403 并留痕（A5-03/A5-05）', async () => {
    const { guard, audit } = makeGuard({
      declared: ['system:role:manage'],
      permissions: ['order:view'],
    });
    await expect(guard.canActivate(makeContext({}).context)).rejects.toMatchObject({
      code: ErrorCode.PERMISSION_DENIED,
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'perm.api_denied', result: 'denied' }),
    );
  });

  it('资源登记与声明漂移时拒绝（A5-06）', async () => {
    const { guard, audit } = makeGuard({
      declared: ['system:role:manage'],
      permissions: ['system:role:manage'],
      resource: { permCode: 'system:user:manage', riskLevel: 'normal' },
    });
    await expect(guard.canActivate(makeContext({}).context)).rejects.toBeDefined();
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'perm.resource_drift', result: 'denied' }),
    );
  });

  it('敏感资源仅平台管理员可访问（A5-04）', async () => {
    const denied = makeGuard({
      declared: ['system:audit:view'],
      permissions: ['system:audit:view'],
      roles: ['operator'],
      resource: { permCode: 'system:audit:view', riskLevel: 'sensitive' },
    });
    await expect(denied.guard.canActivate(makeContext({}).context)).rejects.toMatchObject({
      code: ErrorCode.PERMISSION_DENIED,
    });
    expect(denied.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'perm.sensitive_denied', result: 'denied' }),
    );

    const allowed = makeGuard({
      declared: ['system:audit:view'],
      permissions: ['system:audit:view'],
      roles: ['platform_admin'],
      resource: { permCode: 'system:audit:view', riskLevel: 'sensitive' },
    });
    await expect(allowed.guard.canActivate(makeContext({}).context)).resolves.toBe(true);
  });

  it('权限满足且资源一致时放行', async () => {
    const { guard, audit } = makeGuard({
      declared: ['system:role:manage'],
      permissions: ['system:role:manage'],
      resource: { permCode: 'system:role:manage', riskLevel: 'normal' },
    });
    await expect(guard.canActivate(makeContext({}).context)).resolves.toBe(true);
    expect(audit.record).not.toHaveBeenCalled();
  });
});
