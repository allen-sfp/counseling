import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode, ErrorCodeValue } from '../constants/error-code';

/**
 * 业务异常：携带统一错误码，由全局异常过滤器转成标准响应体。
 * 业务代码只抛 BusinessException，不直接拼 HttpException 文案。
 */
export class BusinessException extends HttpException {
  constructor(
    readonly code: ErrorCodeValue,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    readonly details?: Record<string, unknown>,
  ) {
    super({ code, message, details }, status);
  }

  static unauthorized(message = '未登录或登录已失效', details?: Record<string, unknown>) {
    return new BusinessException(ErrorCode.UNAUTHORIZED, message, HttpStatus.UNAUTHORIZED, details);
  }

  static forbidden(message = '无权限访问', details?: Record<string, unknown>) {
    return new BusinessException(ErrorCode.FORBIDDEN, message, HttpStatus.FORBIDDEN, details);
  }

  static notFound(message = '资源不存在', details?: Record<string, unknown>) {
    return new BusinessException(ErrorCode.BUSINESS_ERROR, message, HttpStatus.NOT_FOUND, details);
  }

  static badRequest(code: ErrorCodeValue, message: string, details?: Record<string, unknown>) {
    return new BusinessException(code, message, HttpStatus.BAD_REQUEST, details);
  }
}
