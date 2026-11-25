import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuditService } from '../audit/audit.service';
import { PermissionService } from './permission.service';

function makeService() {
  const service = new PermissionService(
    null as never,
    null as never,
    null as never,
    null as never,
    null as never,
    null as never,
    null as never,
    null as never,
    { record: jest.fn() } as unknown as AuditService,
  );
  return service;
}

describe('PermissionService 纯校验逻辑', () => {
  it('hasAllPermissions：空要求放行、通配放行、缺项拒绝', () => {
    const service = makeService();
    expect(service.hasAllPermissions([], [])).toBe(true);
    expect(service.hasAllPermissions([], ['system:role:manage'])).toBe(false);
    expect(service.hasAllPermissions(['*'], ['any:code'])).toBe(true);
    expect(
      service.hasAllPermissions(['system:role:manage', 'system:audit:view'], ['system:role:manage']),
    ).toBe(true);
    expect(
      service.hasAllPermissions(['system:role:manage'], ['system:role:manage', 'system:audit:view']),
    ).toBe(false);
  });

  it('assertScopeMatchesSystem（A2-06）：平台角色只能 all、咨询师角色只能 tenant', () => {
    const service = makeService();
    expect(() => service.assertScopeMatchesSystem('admin', 'all')).not.toThrow();
    expect(() => service.assertScopeMatchesSystem('counselor', 'tenant')).not.toThrow();
    expect(() => service.assertScopeMatchesSystem('admin', 'tenant')).toThrow(BusinessException);
    expect(() => service.assertScopeMatchesSystem('counselor', 'all')).toThrow(BusinessException);

    try {
      service.assertScopeMatchesSystem('admin', 'tenant');
    } catch (error) {
      expect((error as BusinessException).code).toBe(ErrorCode.DATA_SCOPE_MISMATCH);
    }
  });

  it('assertNoEscalation（A2-03）：平台管理员豁免，其余角色按现有权限比对', async () => {
    const service = makeService();
    await expect(
      service.assertNoEscalation(['platform_admin'], ['system:audit:view', 'system:sensitive:view']),
    ).resolves.toBeUndefined();

    jest.spyOn(service, 'resolvePermissions').mockResolvedValue(['system:role:manage']);
    await expect(
      service.assertNoEscalation(['operator'], ['system:role:manage']),
    ).resolves.toBeUndefined();

    await expect(
      service.assertNoEscalation(['operator'], ['system:role:manage', 'system:audit:view']),
    ).rejects.toMatchObject({ code: ErrorCode.PRIVILEGE_ESCALATION });
  });

  it('isPlatformAdmin 与 systemOf 身份映射', () => {
    const service = makeService();
    expect(service.isPlatformAdmin(['platform_admin'])).toBe(true);
    expect(service.isPlatformAdmin(['operator'])).toBe(false);
    expect(service.systemOf('admin')).toBe('admin');
    expect(service.systemOf('operator')).toBe('admin');
    expect(service.systemOf('counselor')).toBe('counselor');
    expect(service.systemOf('client')).toBeNull();
  });
});
