import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthPrincipal } from '../types/auth-principal';

/**
 * 取当前登录主体：@CurrentUser() user: AuthPrincipal 或 @CurrentUser('sub') userId: string
 */
export const CurrentUser = createParamDecorator(
  (field: keyof AuthPrincipal | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthPrincipal }>();
    const principal = request.user;
    if (!principal) {
      return undefined;
    }
    return field ? principal[field] : principal;
  },
);
