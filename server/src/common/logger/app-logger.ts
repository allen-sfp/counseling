import { Injectable, LoggerService } from '@nestjs/common';
import pino, { Logger } from 'pino';

/** 日志中必须脱敏的字段（技术方案 7.3：日志不落敏感原文） */
const REDACT_PATHS = [
  'phone',
  'phoneEnc',
  'password',
  'idCard',
  'accessToken',
  'refreshToken',
  'code',
  '*.phone',
  '*.password',
  '*.accessToken',
  '*.refreshToken',
  'req.headers.authorization',
  'req.headers.cookie',
];

export function createPinoLogger(level: string): Logger {
  return pino({
    level,
    redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    base: { service: 'seeksoul-server' },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

/**
 * Nest LoggerService 适配器：统一结构化 JSON 日志，
 * 带 context/traceId，便于 Loki/ELK 检索。
 */
@Injectable()
export class AppLogger implements LoggerService {
  constructor(private readonly logger: Logger) {}

  log(message: unknown, context?: string): void {
    this.logger.info({ context }, this.stringify(message));
  }

  error(message: unknown, stack?: string, context?: string): void {
    this.logger.error({ context, stack }, this.stringify(message));
  }

  warn(message: unknown, context?: string): void {
    this.logger.warn({ context }, this.stringify(message));
  }

  debug(message: unknown, context?: string): void {
    this.logger.debug({ context }, this.stringify(message));
  }

  verbose(message: unknown, context?: string): void {
    this.logger.trace({ context }, this.stringify(message));
  }

  private stringify(message: unknown): string {
    if (typeof message === 'string') {
      return message;
    }
    // Error 直接 JSON.stringify 会得到 {}，必须显式展开 name/message/stack
    if (message instanceof Error) {
      return JSON.stringify({
        name: message.name,
        message: message.message,
        stack: message.stack,
      });
    }
    try {
      return JSON.stringify(message);
    } catch {
      return String(message);
    }
  }
}
