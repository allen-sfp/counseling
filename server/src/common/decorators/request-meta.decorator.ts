import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { getRequestMeta, RequestMeta } from '../utils/request-meta.util';

/** 注入审计所需的请求上下文（IP / traceId） */
export const RequestMetaParam = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestMeta =>
    getRequestMeta(ctx.switchToHttp().getRequest<Request & { traceId?: string }>()),
);
