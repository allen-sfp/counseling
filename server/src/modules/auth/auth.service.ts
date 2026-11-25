import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheKeys } from '../../common/constants/cache-keys';
import { ErrorCode } from '../../common/constants/error-code';
import { CACHE_STORE } from '../../common/constants/tokens';
import { BusinessException } from '../../common/exceptions/business.exception';
import { CryptoService } from '../../common/security/crypto.service';
import { AuthPrincipal, IdentityType, TokenPair } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { SysUser } from '../../database/entities/sys-user.entity';
import { CacheStore } from '../../infra/cache/cache.interface';
import { TokenService } from '../../infra/token/token.service';
import { AuditService } from '../audit/audit.service';
import { PermissionService } from '../permission/permission.service';
import { TenantService } from '../tenant/tenant.service';
import { UserService } from '../user/user.service';
import {
  AuthSessionDto,
  MeDto,
  RefreshResultDto,
  SmsCodeResultDto,
  UserView,
} from './dto/auth-response.dto';
import {
  BackendLoginDto,
  BindPhoneDto,
  LogoutDto,
  RefreshTokenDto,
  SendSmsCodeDto,
  SmsScene,
  WxLoginDto,
} from './dto/auth.dto';
import { SmsService } from './sms.service';
import { WechatClient } from './wechat.client';

export type BackendSystem = 'counselor' | 'admin';

/** 后台系统允许的身份态：运营系统同时容纳 admin 与 operator */
const SYSTEM_IDENTITIES: Record<BackendSystem, IdentityType[]> = {
  counselor: ['counselor'],
  admin: ['admin', 'operator'],
};

/**
 * 认证编排（C9 / Z6 / A1 / G-26~G-30）：
 * 登录入口、失败锁定、令牌签发与吊销都在这里，控制器只做参数与响应。
 */
@Injectable()
export class AuthService {
  private readonly maxFailures: number;
  private readonly lockSeconds: number;

  constructor(
    private readonly config: ConfigService,
    private readonly wechat: WechatClient,
    private readonly sms: SmsService,
    private readonly users: UserService,
    private readonly tenants: TenantService,
    private readonly tokens: TokenService,
    private readonly permissions: PermissionService,
    private readonly audit: AuditService,
    private readonly crypto: CryptoService,
    @Inject(CACHE_STORE) private readonly cache: CacheStore,
  ) {
    this.maxFailures = this.config.get<number>('login.maxFailures') ?? 5;
    this.lockSeconds = this.config.get<number>('login.lockSeconds') ?? 900;
  }

  /** C 端微信授权登录（C9）：首次登录建账号，已存在直接登录 */
  async clientLogin(dto: WxLoginDto, meta: RequestMeta): Promise<AuthSessionDto> {
    const session = await this.wechat.code2Session(dto.code);

    const { user, isNew } = await this.users.createClientUser({
      openid: session.openid,
      unionId: session.unionId,
      nickname: dto.nickname ?? null,
      avatarUrl: dto.avatarUrl ?? null,
    });

    this.assertActive(user);

    const tokens = await this.issueTokens(user.userId, '', 'client', []);

    await this.audit.record({
      actor: user.userId,
      action: isNew ? 'auth.wx_login_register' : 'auth.wx_login',
      result: 'success',
      after: { isNew, channelId: dto.channelId ?? null },
      ...meta,
    });

    return { tokens, user: await this.buildUserView(user.userId), isNewUser: isNew };
  }

  /** 发送短信验证码：登录 / 绑定手机号两个场景独立频控 */
  sendSms(scene: SmsScene, dto: SendSmsCodeDto): Promise<SmsCodeResultDto> {
    return this.sms.send(scene, dto.phone);
  }

  /** 绑定手机号（G-27/G-30）：校验验证码后一号一账号 */
  async bindPhone(userId: string, dto: BindPhoneDto, meta: RequestMeta): Promise<UserView> {
    await this.sms.verify('bind', dto.phone, dto.code);

    try {
      await this.users.bindPhone(userId, dto.phone);
    } catch (error) {
      if (error instanceof BusinessException && error.code === ErrorCode.PHONE_ALREADY_BOUND) {
        await this.audit.record({
          actor: userId,
          action: 'auth.bind_phone_conflict',
          result: 'denied',
          after: { phone: this.crypto.maskPhone(dto.phone) },
          ...meta,
        });
      }
      throw error;
    }

    await this.audit.record({
      actor: userId,
      action: 'auth.bind_phone',
      result: 'success',
      after: { phone: this.crypto.maskPhone(dto.phone) },
      ...meta,
    });

    return this.buildUserView(userId);
  }

  /** 咨询师 / 运营后台登录（Z6、A1-07）：验证码 + 失败锁定 */
  async backendLogin(
    system: BackendSystem,
    dto: BackendLoginDto,
    meta: RequestMeta,
  ): Promise<AuthSessionDto> {
    await this.assertNotLocked(system, dto.phone);

    try {
      await this.sms.verify('login', dto.phone, dto.code);
    } catch (error) {
      await this.recordLoginFailure(system, dto.phone, meta);
      throw error;
    }

    const user = await this.users.findByPhone(dto.phone);
    if (!user) {
      throw new BusinessException(
        ErrorCode.USER_NOT_FOUND,
        '该手机号未开通后台账号，请联系管理员',
        404,
      );
    }
    this.assertActive(user);

    const identity = await this.resolveBackendIdentity(user.userId, system);
    if (!identity) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '该账号没有本系统访问权限', 403);
    }
    if (identity.tenantId) {
      await this.tenants.assertActive(identity.tenantId);
    }

    await this.cache.del(CacheKeys.loginFail(system, dto.phone));
    await this.users.touchIdentityLogin(user.userId, identity.identityType, identity.tenantId);

    // A1-02/A1-03：登录即解析当前角色，无角色时按身份授予默认预置角色
    const roles = await this.permissions.ensureDefaultRole(
      user.userId,
      identity.tenantId,
      identity.identityType,
    );
    const tokens = await this.issueTokens(
      user.userId,
      identity.tenantId,
      identity.identityType,
      roles,
    );

    await this.audit.record({
      actor: user.userId,
      action: `auth.${system}_login`,
      result: 'success',
      tenantId: identity.tenantId,
      ...meta,
    });

    return { tokens, user: await this.buildUserView(user.userId), isNewUser: false };
  }

  /** 刷新令牌（轮换）：旧 refresh 立即失效；角色与权限版本同步为最新值（A4-05） */
  async refresh(dto: RefreshTokenDto): Promise<RefreshResultDto> {
    const session = await this.tokens.peekRefreshSession(dto.refreshToken);
    const user = await this.users.findById(session.sub);
    if (!user || user.status !== 'active') {
      throw new BusinessException(ErrorCode.ACCOUNT_DISABLED, '账号已停用', 403);
    }

    const roles = await this.permissions.getRoleCodes(session.sub, session.tid, session.ident);
    const permVer = await this.permissions.currentVersion();
    const { tokens } = await this.tokens.rotateRefreshToken(dto.refreshToken, { roles, permVer });

    return { tokens };
  }

  /** 登出：access 进黑名单 + refresh 吊销 */
  async logout(principal: AuthPrincipal, dto: LogoutDto, meta: RequestMeta): Promise<void> {
    await this.tokens.revoke(principal, dto.refreshToken);
    await this.audit.record({
      actor: principal.sub,
      action: 'auth.logout',
      result: 'success',
      tenantId: principal.tid,
      ...meta,
    });
  }

  /** 当前账号信息与权限点（A4-03 菜单渲染的数据源） */
  async me(principal: AuthPrincipal): Promise<MeDto> {
    const view = await this.buildUserView(principal.sub);
    const roles = await this.permissions.getRoleCodes(principal.sub, principal.tid, principal.ident);
    const permissions = await this.permissions.resolvePermissions(roles);
    const system = this.permissions.systemOf(principal.ident);
    const menus = system ? await this.permissions.menusFor(permissions, system) : [];
    return {
      ...view,
      roles,
      permVer: await this.permissions.currentVersion(),
      permissions,
      menus,
    };
  }

  private async issueTokens(
    userId: string,
    tenantId: string,
    identity: IdentityType,
    roles: string[],
  ): Promise<TokenPair> {
    return this.tokens.issueTokens({
      userId,
      tenantId,
      identity,
      roles,
      permVer: await this.permissions.currentVersion(),
    });
  }

  private async resolveBackendIdentity(
    userId: string,
    system: BackendSystem,
  ): Promise<{ identityType: IdentityType; tenantId: string } | null> {
    const identities = await this.users.listIdentities(userId);
    for (const candidate of SYSTEM_IDENTITIES[system]) {
      const matched = identities.find((item) => item.identityType === candidate);
      if (matched) {
        return { identityType: matched.identityType, tenantId: matched.tenantId };
      }
    }
    return null;
  }

  private async assertNotLocked(system: BackendSystem, phone: string): Promise<void> {
    const remain = await this.cache.ttl(CacheKeys.loginLock(system, phone));
    if (remain > 0) {
      throw new BusinessException(
        ErrorCode.ACCOUNT_LOCKED,
        `登录失败次数过多，请 ${Math.ceil(remain / 60)} 分钟后再试`,
        423,
        { retryAfterSeconds: remain },
      );
    }
  }

  /** 失败计数达到阈值即锁定（A1-07），并写审计 */
  private async recordLoginFailure(
    system: BackendSystem,
    phone: string,
    meta: RequestMeta,
  ): Promise<void> {
    const failKey = CacheKeys.loginFail(system, phone);
    const failures = await this.cache.incr(failKey, this.lockSeconds);
    const masked = this.crypto.maskPhone(phone);

    if (failures >= this.maxFailures) {
      await this.cache.set(CacheKeys.loginLock(system, phone), '1', this.lockSeconds);
      await this.cache.del(failKey);
      await this.audit.record({
        actor: `phone:${masked}`,
        action: 'auth.login_locked',
        result: 'denied',
        after: { system, failures },
        ...meta,
      });
      throw new BusinessException(
        ErrorCode.ACCOUNT_LOCKED,
        `连续 ${this.maxFailures} 次登录失败，账号已锁定 ${Math.ceil(this.lockSeconds / 60)} 分钟`,
        423,
        { retryAfterSeconds: this.lockSeconds },
      );
    }

    await this.audit.record({
      actor: `phone:${masked}`,
      action: 'auth.login_failed',
      result: 'failed',
      after: { system, failures },
      ...meta,
    });
  }

  private assertActive(user: SysUser): void {
    if (user.status !== 'active') {
      throw new BusinessException(ErrorCode.ACCOUNT_DISABLED, '账号已停用', 403);
    }
  }

  private async buildUserView(userId: string): Promise<UserView> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new BusinessException(ErrorCode.USER_NOT_FOUND, '用户不存在', 404);
    }

    const identities = await this.users.listIdentities(userId);

    return {
      userId: user.userId,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      phoneMasked: await this.users.getMaskedPhone(userId),
      status: user.status,
      createdAt: user.createdAt,
      identities: identities.map((item) => ({
        identityType: item.identityType,
        tenantId: item.tenantId,
      })),
    };
  }
}
