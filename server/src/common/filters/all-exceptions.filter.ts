import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ErrorCode } from '../constants/error-code';
import { BusinessException } from '../exceptions/business.exception';

interface ErrorPayload {
  code: number;
  message: string;
  details?: unknown;
}

const STATUS_TO_CODE: Record<number, number> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.VALIDATION_FAILED,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ErrorCode.PERMISSION_DENIED,
  [HttpStatus.NOT_FOUND]: ErrorCode.BUSINESS_ERROR,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.RATE_LIMITED,
};

/**
 * 全局异常出口：任何异常都转为 { code, message, data, traceId, timestamp }，
 * 且对外不泄漏堆栈与内部实现（技术方案 7.3 日志脱敏）。
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { traceId?: string }>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const payload = this.resolvePayload(exception);

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        { traceId: request.traceId, path: request.url, msg: payload.message },
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(status).json({
      code: payload.code,
      message: payload.message,
      data: null,
      traceId: request.traceId ?? null,
      timestamp: Math.floor(Date.now() / 1000),
    });
  }

  private resolvePayload(exception: unknown): ErrorPayload {
    if (exception instanceof BusinessException) {
      const body = exception.getResponse() as ErrorPayload;
      return { code: body.code, message: body.message, details: body.details };
    }

    if (exception instanceof HttpException) {
      const response = exception.getResponse();
      const status = exception.getStatus();

      if (typeof response === 'string') {
        return { code: STATUS_TO_CODE[status] ?? ErrorCode.BUSINESS_ERROR, message: response };
      }

      const body = response as { message?: string | string[]; error?: string; code?: number };
      const message = Array.isArray(body.message)
        ? body.message.join('；')
        : (body.message ?? body.error ?? '请求失败');

      return {
        code: typeof body.code === 'number' ? body.code : (STATUS_TO_CODE[status] ?? ErrorCode.BUSINESS_ERROR),
        message,
      };
    }

    return { code: ErrorCode.INTERNAL_ERROR, message: '服务器内部错误' };
  }
}
