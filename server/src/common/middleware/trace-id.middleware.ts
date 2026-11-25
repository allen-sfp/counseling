import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'crypto';

export const TRACE_ID_HEADER = 'x-trace-id';

/**
 * 链路追踪：请求进入即分配 traceId，贯穿日志与响应（技术方案 9.4）。
 * 上游已带 x-trace-id 时复用，保证跨服务串联。
 */
@Injectable()
export class TraceIdMiddleware implements NestMiddleware {
  use(req: Request & { traceId?: string }, res: Response, next: NextFunction): void {
    const incoming = req.headers[TRACE_ID_HEADER];
    const traceId = typeof incoming === 'string' && incoming.length > 0 ? incoming : randomUUID();

    req.traceId = traceId;
    res.setHeader(TRACE_ID_HEADER, traceId);
    next();
  }
}
