import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { CacheKeys } from '../constants/cache-keys';
import { ErrorCode } from '../constants/error-code';
import { CACHE_STORE } from '../constants/tokens';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { BusinessException } from '../exceptions/business.exception';
import { AuthPrincipal } from '../types/auth-principal';
import { CacheStore } from '../../infra/cache/cache.interface';
import { TokenService } from '../../infra/token/token.service';

/**
 * 全局认证守卫（默认拒绝）：
 * @Public 显式放行；校验签名、类型、黑名单、账号停用标记。
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokenService: TokenService,
    @Inject(CACHE_STORE) private readonly cache: CacheStore,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthPrincipal }>();
    const token = this.extractToken(request);
    if (!token) {
      throw BusinessException.unauthorized('缺少访问令牌');
    }

    const principal = await this.tokenService.verifyAccessToken(token);

    if (await this.cache.exists(CacheKeys.accessBlacklist(principal.jti))) {
      throw BusinessException.unauthorized('登录状态已失效，请重新登录');
    }

    if (await this.cache.exists(CacheKeys.userDisabled(principal.sub))) {
      throw new BusinessException(ErrorCode.ACCOUNT_DISABLED, '账号已停用');
    }

    request.user = principal;
    return true;
  }

  private extractToken(request: Request): string | null {
    const header = request.headers.authorization;
    if (!header) {
      return null;
    }
    const [scheme, token] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      return null;
    }
    return token;
  }
}
