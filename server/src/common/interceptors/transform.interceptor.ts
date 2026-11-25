import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { Request } from 'express';
import { ErrorCode } from '../constants/error-code';

export interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T;
  traceId: string | null;
  timestamp: number;
}

/**
 * 统一成功响应包装（技术方案 5.1）。控制器只返回业务数据。
 */
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiEnvelope<T> | T> {
  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiEnvelope<T> | T> {
    const request = context.switchToHttp().getRequest<Request & { traceId?: string }>();

    return next.handle().pipe(
      map((data) => ({
        code: ErrorCode.OK,
        message: 'ok',
        data,
        traceId: request.traceId ?? null,
        timestamp: Math.floor(Date.now() / 1000),
      })),
    );
  }
}
