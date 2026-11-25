import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';

export interface WxSession {
  openid: string;
  unionId: string | null;
  sessionKey: string | null;
}

interface JsCode2SessionResponse {
  openid?: string;
  unionid?: string;
  session_key?: string;
  errcode?: number;
  errmsg?: string;
}

/**
 * 微信登录客户端（C9）：
 * - WX_MOCK=true 时不请求微信，用 code 派生稳定 openid，便于本地与自动化测试；
 * - 生产通过 jscode2session 换取 openid，5s 超时，失败转登录失败错误码。
 */
@Injectable()
export class WechatClient {
  private readonly logger = new Logger(WechatClient.name);

  constructor(private readonly config: ConfigService) {}

  async code2Session(code: string): Promise<WxSession> {
    if (this.config.get<boolean>('wx.mock')) {
      return { openid: `mock_${code}`, unionId: null, sessionKey: null };
    }

    const appId = this.config.getOrThrow<string>('wx.appId');
    const appSecret = this.config.getOrThrow<string>('wx.appSecret');

    const url = new URL('https://api.weixin.qq.com/sns/jscode2session');
    url.searchParams.set('appid', appId);
    url.searchParams.set('secret', appSecret);
    url.searchParams.set('js_code', code);
    url.searchParams.set('grant_type', 'authorization_code');

    let data: JsCode2SessionResponse;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      data = (await response.json()) as JsCode2SessionResponse;
    } catch (error) {
      this.logger.error(`微信 jscode2session 请求失败：${(error as Error).message}`);
      throw new BusinessException(ErrorCode.SERVICE_UNAVAILABLE, '微信登录服务暂不可用，请稍后重试', 503);
    }

    if (data.errcode || !data.openid) {
      throw new BusinessException(
        ErrorCode.CREDENTIALS_INVALID,
        `微信登录失败：${data.errmsg ?? '无效的 code'}`,
        401,
      );
    }

    return {
      openid: data.openid,
      unionId: data.unionid ?? null,
      sessionKey: data.session_key ?? null,
    };
  }
}
