/**
 * C 端请求层（uni.request）：统一响应解包、业务码判定、401 单次刷新重放。
 * H5 走 vite 代理 /api → 本地 3100；小程序端上线时改为正式域名。
 */
export interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T;
  traceId: string | null;
  timestamp: number;
}

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

const TOKENS_KEY = 'seeksoul.customer.tokens';
/**
 * H5 由 vite 代理 /api；微信小程序不支持相对路径，需完整服务地址。
 * 本地联调：开发者工具勾选「不校验合法域名」；真机调试换成电脑局域网 IP；
 * 上线时替换为已配置 request 合法域名的 HTTPS 域名。
 */
let BASE_URL = '/api';
// #ifdef MP-WEIXIN
BASE_URL = 'http://127.0.0.1:3100/api';
// #endif

export class ApiError extends Error {
  constructor(
    public readonly code: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function loadTokens(): StoredTokens | null {
  try {
    const raw = uni.getStorageSync(TOKENS_KEY) as string;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTokens;
    return parsed.accessToken && parsed.refreshToken ? parsed : null;
  } catch {
    return null;
  }
}

export function saveTokens(tokens: StoredTokens): void {
  uni.setStorageSync(TOKENS_KEY, JSON.stringify(tokens));
}

export function clearTokens(): void {
  uni.removeStorageSync(TOKENS_KEY);
}

/**
 * 自动登录回调（由 quiz-auth 在启动时注册）。
 * mock 环境下 token 失效时可静默重新登录并重放请求，避免打断用户流程。
 * 用回调注入而非直接 import，规避 http <-> quiz-auth 循环依赖。
 */
let autoLogin: (() => Promise<boolean>) | null = null;
export function setAutoLogin(fn: () => Promise<boolean>): void {
  autoLogin = fn;
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface RequestOptions {
  url: string;
  method?: HttpMethod;
  data?: Record<string, unknown>;
  /** 是否携带 access token，默认 true */
  auth?: boolean;
  /** 静默请求：失败不弹 toast（埋点、进度上报等） */
  silent?: boolean;
}

interface RawResult<T> {
  statusCode: number;
  body: ApiEnvelope<T> | null;
}

async function send<T>(options: RequestOptions): Promise<RawResult<T>> {
  // 需要鉴权的请求：若本地无 token，先等待自动登录完成（避免预热未完成时 401）
  if (options.auth !== false && !loadTokens() && autoLogin) {
    await autoLogin();
  }
  const tokens = loadTokens();
  const header: Record<string, string> = {};
  if (options.auth !== false && tokens) {
    header.Authorization = `Bearer ${tokens.accessToken}`;
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_URL}${options.url}`,
      method: options.method ?? 'GET',
      data: options.data,
      header,
      success: (response) => {
        resolve({
          statusCode: response.statusCode,
          body: (response.data ?? null) as ApiEnvelope<T> | null,
        });
      },
      fail: () => reject(new ApiError(50000, '网络异常，请稍后重试')),
    });
  });
}

async function refreshTokens(): Promise<boolean> {
  const tokens = loadTokens();
  if (!tokens) return false;
  try {
    const result = await send<{ tokens: StoredTokens }>({
      url: '/g/auth/refresh',
      method: 'POST',
      data: { refreshToken: tokens.refreshToken },
      auth: false,
    });
    if (!result.body || result.body.code !== 0) return false;
    saveTokens(result.body.data.tokens);
    return true;
  } catch {
    return false;
  }
}

export async function request<T>(options: RequestOptions): Promise<T> {
  try {
    let result = await send<T>(options);

    if (result.statusCode === 401 && options.auth !== false) {
      // 401 恢复策略：先刷新令牌；失败则在 mock 环境自动重新登录；都不行才跳登录页
      let recovered = await refreshTokens();
      if (!recovered && autoLogin) {
        clearTokens();
        recovered = await autoLogin();
      }
      if (recovered) {
        result = await send<T>(options);
      } else {
        clearTokens();
        uni.reLaunch({ url: '/pages/quiz/t01' });
        throw new ApiError(20001, '登录已过期，请重新登录');
      }
    }

    if (!result.body || result.body.code !== 0) {
      throw new ApiError(result.body?.code ?? 50000, result.body?.message ?? '请求失败');
    }
    return result.body.data;
  } catch (error) {
    const normalized =
      error instanceof ApiError ? error : new ApiError(50000, '网络异常，请稍后重试');
    if (!options.silent) {
      uni.showToast({ title: normalized.message, icon: 'none' });
    }
    throw normalized;
  }
}
