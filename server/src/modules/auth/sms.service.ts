import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomInt } from 'crypto';
import { CacheKeys } from '../../common/constants/cache-keys';
import { ErrorCode } from '../../common/constants/error-code';
import { CACHE_STORE } from '../../common/constants/tokens';
import { BusinessException } from '../../common/exceptions/business.exception';
import { CacheStore } from '../../infra/cache/cache.interface';
import { SmsCodeResultDto } from './dto/auth-response.dto';
import { SmsScene } from './dto/auth.dto';

/**
 * 短信验证码：频控 + 有效期 + 一次性消费。
 * SMS_MOCK=true 时只落日志不发短信；SMS_EXPOSE_CODE=true 时随响应返回验证码（仅开发/测试）。
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly ttl: number;
  private readonly interval: number;
  private readonly mock: boolean;
  private readonly exposeCode: boolean;

  constructor(
    config: ConfigService,
    @Inject(CACHE_STORE) private readonly cache: CacheStore,
  ) {
    this.ttl = config.get<number>('sms.codeTtlSeconds') ?? 300;
    this.interval = config.get<number>('sms.sendIntervalSeconds') ?? 60;
    this.mock = config.get<boolean>('sms.mock') ?? true;
    this.exposeCode = config.get<boolean>('sms.exposeCode') ?? false;
  }

  async send(scene: SmsScene, phone: string): Promise<SmsCodeResultDto> {
    const intervalKey = CacheKeys.smsInterval(scene, phone);
    const remain = await this.cache.ttl(intervalKey);
    if (remain > 0) {
      throw new BusinessException(ErrorCode.RATE_LIMITED, `发送过于频繁，请 ${remain} 秒后重试`, 429, {
        retryAfterSeconds: remain,
      });
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    await this.cache.set(CacheKeys.smsCode(scene, phone), code, this.ttl);
    await this.cache.set(intervalKey, '1', this.interval);

    if (this.mock) {
      this.logger.log(`[MOCK] 短信验证码 scene=${scene} phone=${phone.slice(0, 3)}**** code=${code}`);
    } else {
      // TODO(二期): 接入短信供应商（阿里云/腾讯云），失败时清除频控键以便重试
      throw new BusinessException(ErrorCode.SERVICE_UNAVAILABLE, '短信通道未配置', 503);
    }

    return {
      ttlSeconds: this.ttl,
      ...(this.exposeCode ? { devCode: code } : {}),
    };
  }

  /** 校验并消费验证码：成功后立即失效，避免重放 */
  async verify(scene: SmsScene, phone: string, code: string): Promise<void> {
    const key = CacheKeys.smsCode(scene, phone);
    const saved = await this.cache.get(key);
    if (!saved) {
      throw new BusinessException(ErrorCode.SMS_CODE_EXPIRED, '验证码已过期，请重新获取', 400);
    }
    if (saved !== code) {
      throw new BusinessException(ErrorCode.SMS_CODE_INVALID, '验证码不正确', 400);
    }
    await this.cache.del(key);
  }
}
