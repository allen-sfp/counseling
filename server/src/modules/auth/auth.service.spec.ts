import { ConfigService } from '@nestjs/config';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { CryptoService } from '../../common/security/crypto.service';
import { MemoryCacheStore } from '../../infra/cache/memory-cache.store';
import { TokenService } from '../../infra/token/token.service';
import { AuditService } from '../audit/audit.service';
import { PermissionService } from '../permission/permission.service';
import { TenantService } from '../tenant/tenant.service';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
import { SmsService } from './sms.service';
import { WechatClient } from './wechat.client';

const configValues: Record<string, unknown> = {
  'jwt.accessSecret': 'test_access_secret_1234567890',
  'jwt.refreshSecret': 'test_refresh_secret_1234567890',
  'jwt.accessTtlSeconds': 7200,
  'jwt.refreshTtlSeconds': 2592000,
  'login.maxFailures': 5,
  'login.lockSeconds': 900,
};

const phone = '13800138000';

function makeService() {
  const cache = new MemoryCacheStore();
  const config = {
    getOrThrow: (key: string) => configValues[key],
    get: (key: string) => configValues[key],
  } as unknown as ConfigService;

  const crypto = new CryptoService('dev-32-bytes-encryption-key-0001', 'dev_hash_secret_change_me');
  const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
  const users = {
    findByPhone: jest.fn().mockResolvedValue({
      userId: 'u_admin',
      status: 'active',
      nickname: '管理员',
      avatarUrl: null,
    }),
    findById: jest.fn().mockResolvedValue({
      userId: 'u_admin',
      status: 'active',
      nickname: '管理员',
      avatarUrl: null,
      phoneHash: 'x',
    }),
    listIdentities: jest.fn().mockResolvedValue([
      { identityType: 'admin', tenantId: '' },
    ]),
    getMaskedPhone: jest.fn().mockResolvedValue('138****8000'),
    touchIdentityLogin: jest.fn().mockResolvedValue(undefined),
    bindPhone: jest.fn().mockResolvedValue({}),
  } as unknown as UserService;
  const tenants = { assertActive: jest.fn().mockResolvedValue({}) } as unknown as TenantService;
  const sms = {
    verify: jest.fn().mockResolvedValue(undefined),
    send: jest.fn().mockResolvedValue({ ttlSeconds: 300, devCode: '123456' }),
  } as unknown as SmsService;
  const wechat = {
    code2Session: jest.fn().mockResolvedValue({ openid: 'mock_demo', unionId: null, sessionKey: null }),
  } as unknown as WechatClient;
  const tokens = new TokenService(new (require('@nestjs/jwt').JwtService)(), config, cache);
  const permissions = {
    ensureDefaultRole: jest.fn().mockResolvedValue(['platform_admin']),
    getRoleCodes: jest.fn().mockResolvedValue(['platform_admin']),
    resolvePermissions: jest.fn().mockResolvedValue([]),
    currentVersion: jest.fn().mockResolvedValue(1),
    systemOf: jest.fn().mockReturnValue('admin'),
    menusFor: jest.fn().mockResolvedValue([]),
  } as unknown as PermissionService;

  const service = new AuthService(
    config,
    wechat,
    sms,
    users,
    tenants,
    tokens,
    permissions,
    audit,
    crypto,
    cache,
  );
  return { service, cache, audit, users, sms, tenants };
}

const meta = { ip: '127.0.0.1', traceId: 'trace-1' };

describe('AuthService', () => {
  it('后台登录成功：签发令牌并记录审计', async () => {
    const { service, audit } = makeService();

    const result = await service.backendLogin('admin', { phone, code: '123456' }, meta);

    expect(result.tokens.accessToken).toBeTruthy();
    expect(result.user.userId).toBe('u_admin');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'auth.admin_login', result: 'success' }),
    );
  });

  it('连续 5 次验证码错误后锁定，第 6 次即使验证码正确也拒绝（A1-07）', async () => {
    const { service, sms } = makeService();
    (sms.verify as jest.Mock).mockRejectedValue(
      new BusinessException(ErrorCode.SMS_CODE_INVALID, '验证码不正确'),
    );

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await expect(
        service.backendLogin('admin', { phone, code: '000000' }, meta),
      ).rejects.toMatchObject({
        code: attempt === 5 ? ErrorCode.ACCOUNT_LOCKED : ErrorCode.SMS_CODE_INVALID,
      });
    }

    (sms.verify as jest.Mock).mockResolvedValue(undefined);
    await expect(
      service.backendLogin('admin', { phone, code: '123456' }, meta),
    ).rejects.toMatchObject({ code: ErrorCode.ACCOUNT_LOCKED });
  });

  it('账号不存在时返回 USER_NOT_FOUND，不签发令牌', async () => {
    const { service, users } = makeService();
    (users.findByPhone as jest.Mock).mockResolvedValue(null);

    await expect(
      service.backendLogin('admin', { phone, code: '123456' }, meta),
    ).rejects.toMatchObject({ code: ErrorCode.USER_NOT_FOUND });
  });

  it('咨询师身份不存在时拒绝登录（无本系统权限）', async () => {
    const { service, users } = makeService();
    (users.listIdentities as jest.Mock).mockResolvedValue([{ identityType: 'client', tenantId: '' }]);

    await expect(
      service.backendLogin('counselor', { phone, code: '123456' }, meta),
    ).rejects.toMatchObject({ code: ErrorCode.FORBIDDEN });
  });

  it('手机号已被占用时拒绝绑定并留痕（G-30）', async () => {
    const { service, users, audit } = makeService();
    (users.bindPhone as jest.Mock).mockRejectedValue(
      new BusinessException(ErrorCode.PHONE_ALREADY_BOUND, '该手机号已绑定其他账号'),
    );

    await expect(
      service.bindPhone('u_new', { phone, code: '123456' }, meta),
    ).rejects.toMatchObject({ code: ErrorCode.PHONE_ALREADY_BOUND });

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'auth.bind_phone_conflict', result: 'denied' }),
    );
  });
});
