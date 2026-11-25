import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { MemoryCacheStore } from '../cache/memory-cache.store';
import { TokenService } from './token.service';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code';
import { CacheKeys } from '../../common/constants/cache-keys';

const configValues: Record<string, unknown> = {
  'jwt.accessSecret': 'test_access_secret_1234567890',
  'jwt.refreshSecret': 'test_refresh_secret_1234567890',
  'jwt.accessTtlSeconds': 7200,
  'jwt.refreshTtlSeconds': 2592000,
};

describe('TokenService', () => {
  let service: TokenService;
  let cache: MemoryCacheStore;

  beforeEach(() => {
    cache = new MemoryCacheStore();
    const config = {
      getOrThrow: (key: string) => configValues[key],
    } as unknown as ConfigService;
    service = new TokenService(new JwtService(), config, cache);
  });

  it('签发后可校验，载荷包含身份态与租户', async () => {
    const tokens = await service.issueTokens({
      userId: 'u_test',
      tenantId: 't_demo',
      identity: 'counselor',
      roles: ['counselor'],
      permVer: 1,
    });

    const principal = await service.verifyAccessToken(tokens.accessToken);
    expect(principal.sub).toBe('u_test');
    expect(principal.tid).toBe('t_demo');
    expect(principal.ident).toBe('counselor');
    expect(principal.exp! > principal.iat!).toBe(true);
  });

  it('refresh 只能使用一次（轮换防重放）', async () => {
    const tokens = await service.issueTokens({
      userId: 'u_test',
      tenantId: '',
      identity: 'client',
      roles: ['client'],
      permVer: 1,
    });

    const rotated = await service.rotateRefreshToken(tokens.refreshToken);
    expect(rotated.tokens.refreshToken).not.toBe(tokens.refreshToken);

    await expect(service.rotateRefreshToken(tokens.refreshToken)).rejects.toMatchObject({
      code: ErrorCode.TOKEN_INVALID,
    });
  });

  it('登出后 access 进入黑名单（守卫据此拒绝）', async () => {
    const tokens = await service.issueTokens({
      userId: 'u_test',
      tenantId: '',
      identity: 'client',
      roles: ['client'],
      permVer: 1,
    });
    const principal = await service.verifyAccessToken(tokens.accessToken);

    await service.revoke(principal, tokens.refreshToken);

    expect(await cache.exists(CacheKeys.accessBlacklist(principal.jti))).toBe(true);
    await expect(service.rotateRefreshToken(tokens.refreshToken)).rejects.toMatchObject({
      code: ErrorCode.TOKEN_INVALID,
    });
  });

  it('篡改令牌被拒绝', async () => {
    await expect(service.verifyAccessToken('not-a-jwt')).rejects.toBeInstanceOf(BusinessException);
  });
});
