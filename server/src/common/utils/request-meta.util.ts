import { Request } from 'express';

export interface RequestMeta {
  ip: string | null;
  traceId: string | null;
}

/** 审计与安全事件需要的请求上下文（IP、traceId） */
export function getRequestMeta(req: Request & { traceId?: string }): RequestMeta {
  return {
    ip: req.ip ?? null,
    traceId: req.traceId ?? null,
  };
}
