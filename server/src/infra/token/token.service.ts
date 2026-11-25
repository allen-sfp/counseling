import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import { CacheKeys } from '../../common/constants/cache-keys';
import { ErrorCode } from '../../common/constants/error-code';
import { CACHE_STORE } from '../../common/constants/tokens';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal, IdentityType, TokenPair } from '../../common/types/auth-principal';
import { CacheStore } from '../cache/cache.interface';

export interface IssueTokensInput {
  userId: string;
  tenantId: string;
  identity: IdentityType;
  roles: string[];
  permVer: number;
}

export interface RefreshSession {
  sub: string;
  tid: string;
  ident: IdentityType;
  roles: string[];
  permVer: number;
}

interface AccessPayload {
  sub: string;
  tid: string;
  ident: IdentityType;
  roles: string[];
  perm_ver: number;
  jti: string;
  typ: 'access';
  iat: number;
  exp: number;
}

/**
 * 令牌服务（技术方案 6.1）：
 * - access 2h（可配置）+ refresh 30d，refresh 存在缓存白名单里，登出/改权限可吊销；
 * - refresh 轮换：每次刷新作废旧 jti，防止重放；
 * - access 登出后进黑名单，剩余有效期内拒绝。
 */
@Injectable()
export class TokenService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly accessTtl: number;
  private readonly refreshTtl: number;

  constructor(
    private readonly jwt: JwtService,
    config: ConfigService,
    @Inject(CACHE_STORE) private readonly cache: CacheStore,
  ) {
    this.accessSecret = config.getOrThrow<string>('jwt.accessSecret');
    this.refreshSecret = config.getOrThrow<string>('jwt.refreshSecret');
    this.accessTtl = config.getOrThrow<number>('jwt.accessTtlSeconds');
    this.refreshTtl = config.getOrThrow<number>('jwt.refreshTtlSeconds');
  }

  async issueTokens(input: IssueTokensInput): Promise<TokenPair> {
    const accessJti = randomUUID();
    const refreshJti = randomUUID();

    const accessToken = await this.jwt.signAsync(
      {
        sub: input.userId,
        tid: input.tenantId,
        ident: input.identity,
        roles: input.roles,
        perm_ver: input.permVer,
        jti: accessJti,
        typ: 'access',
      },
      { secret: this.accessSecret, expiresIn: this.accessTtl },
    );

    const refreshToken = await this.jwt.signAsync(
      {
        sub: input.userId,
        tid: input.tenantId,
        ident: input.identity,
        jti: refreshJti,
        typ: 'refresh',
      },
      { secret: this.refreshSecret, expiresIn: this.refreshTtl },
    );

    const session: RefreshSession = {
      sub: input.userId,
      tid: input.tenantId,
      ident: input.identity,
      roles: input.roles,
      permVer: input.permVer,
    };
    await this.cache.set(CacheKeys.refreshToken(refreshJti), JSON.stringify(session), this.refreshTtl);

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.accessTtl,
    };
  }

  async verifyAccessToken(token: string): Promise<AuthPrincipal> {
    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(token, { secret: this.accessSecret });
    } catch (error) {
      throw this.mapTokenError(error);
    }

    if (payload.typ !== 'access') {
      throw new BusinessException(ErrorCode.TOKEN_INVALID, '令牌类型不正确');
    }

    return {
      sub: payload.sub,
      tid: payload.tid,
      ident: payload.ident,
      roles: payload.roles ?? [],
      jti: payload.jti,
      permVer: payload.perm_ver ?? 0,
      iat: payload.iat,
      exp: payload.exp,
    };
  }

  /** 仅校验并读取刷新会话（不旋转），用于刷新时同步最新角色与权限版本 */
  async peekRefreshSession(refreshToken: string): Promise<RefreshSession> {
    let payload: { jti: string; typ: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, { secret: this.refreshSecret });
    } catch (error) {
      throw this.mapTokenError(error);
    }
    if (payload.typ !== 'refresh') {
      throw new BusinessException(ErrorCode.TOKEN_INVALID, '令牌类型不正确');
    }
    const raw = await this.cache.get(CacheKeys.refreshToken(payload.jti));
    if (!raw) {
      throw new BusinessException(ErrorCode.TOKEN_INVALID, '刷新令牌已失效，请重新登录');
    }
    return JSON.parse(raw) as RefreshSession;
  }

  /** 刷新令牌轮换：旧 jti 立即失效，重放视为令牌被盗。overrides 用于刷新时同步最新角色与权限版本 */
  async rotateRefreshToken(
    refreshToken: string,
    overrides?: { roles?: string[]; permVer?: number },
  ): Promise<{ tokens: TokenPair; principal: AuthPrincipal }> {
    let payload: { sub: string; jti: string; typ: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, { secret: this.refreshSecret });
    } catch (error) {
      throw this.mapTokenError(error);
    }

    if (payload.typ !== 'refresh') {
      throw new BusinessException(ErrorCode.TOKEN_INVALID, '令牌类型不正确');
    }

    const sessionKey = CacheKeys.refreshToken(payload.jti);
    const raw = await this.cache.get(sessionKey);
    if (!raw) {
      throw new BusinessException(ErrorCode.TOKEN_INVALID, '刷新令牌已失效，请重新登录');
    }
    await this.cache.del(sessionKey);

    const session = JSON.parse(raw) as RefreshSession;
    const roles = overrides?.roles ?? session.roles;
    const permVer = overrides?.permVer ?? session.permVer;
    const tokens = await this.issueTokens({
      userId: session.sub,
      tenantId: session.tid,
      identity: session.ident,
      roles,
      permVer,
    });

    return {
      tokens,
      principal: {
        sub: session.sub,
        tid: session.tid,
        ident: session.ident,
        roles,
        jti: '',
        permVer,
      },
    };
  }

  /** 登出：access 进黑名单（保留剩余 TTL），refresh 从白名单移除 */
  async revoke(principal: AuthPrincipal, refreshToken?: string): Promise<void> {
    const ttl = (principal.exp ?? 0) - Math.floor(Date.now() / 1000);
    if (principal.jti && ttl > 0) {
      await this.cache.set(CacheKeys.accessBlacklist(principal.jti), '1', ttl);
    }
    if (refreshToken) {
      await this.revokeRefreshToken(refreshToken);
    }
  }

  async revokeRefreshToken(refreshToken: string): Promise<void> {
    try {
      const payload = await this.jwt.verifyAsync<{ jti: string }>(refreshToken, {
        secret: this.refreshSecret,
      });
      await this.cache.del(CacheKeys.refreshToken(payload.jti));
    } catch {
      // 令牌本身已失效，无需处理
    }
  }

  /** 账号停用：打标后守卫即时拒绝（A1-05），无需等待令牌过期 */
  async markUserDisabled(userId: string, ttlSeconds = this.refreshTtl): Promise<void> {
    await this.cache.set(CacheKeys.userDisabled(userId), '1', ttlSeconds);
  }

  async clearUserDisabled(userId: string): Promise<void> {
    await this.cache.del(CacheKeys.userDisabled(userId));
  }

  private mapTokenError(error: unknown): BusinessException {
    const name = (error as Error)?.name;
    if (name === 'TokenExpiredError') {
      return new BusinessException(ErrorCode.TOKEN_EXPIRED, '登录已过期，请重新登录');
    }
    return new BusinessException(ErrorCode.TOKEN_INVALID, '令牌无效');
  }
}
