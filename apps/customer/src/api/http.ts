import { resolveApiBase, useCloudContainer } from '../config/api-endpoint';
import { callContainer } from './cloud-container';

/**
 * C 端请求层：统一响应解包、业务码判定、401 单次刷新重放。
 * 传输层按环境分流（v0.7.18）：
 *   · H5 走 vite 代理 /api
 *   · 小程序开发版走本地 3100（uni.request）
 *   · 小程序体验版/正式版走微信云托管内网（callContainer），无需服务器域名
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
/** 端点解析见 config/api-endpoint.ts（云托管容器端口 80）。 */
const BASE_URL = resolveApiBase();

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
    const bad = (v: unknown) => !v || v === 'undefined' || v === 'null';
    if (bad(parsed.accessToken) || bad(parsed.refreshToken)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * 读取 JWT payload 中的 exp（秒）。
 * 微信小程序运行时没有 atob/btoa，这里手写 base64url 解码，零依赖。
 * 仅用于读取 exp，payload 字段均由后端签发且为 ASCII。
 */
function readJwtExp(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const src = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = src + '='.repeat((4 - (src.length % 4)) % 4);
    let binary = '';
    for (let i = 0; i < padded.length; i += 4) {
      const a = alphabet.indexOf(padded[i]);
      const b = alphabet.indexOf(padded[i + 1]);
      const c = alphabet.indexOf(padded[i + 2]);
      const d = alphabet.indexOf(padded[i + 3]);
      if (a < 0 || b < 0) return null;
      const n = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
      binary += String.fromCharCode((n >>> 16) & 0xff);
      if (c >= 0) binary += String.fromCharCode((n >>> 8) & 0xff);
      if (d >= 0) binary += String.fromCharCode(n & 0xff);
    }
    const payload = JSON.parse(binary) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

/**
 * access token 是否仍可用。留 30s 缓冲，避免临界过期请求。
 * 注意：这里只判断不过期，不校验签名——签名由服务端负责。
 */
export function isAccessTokenUsable(token: string): boolean {
  const exp = readJwtExp(token);
  return exp !== null && exp * 1000 > Date.now() + 30_000;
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
  const needAuth = options.auth !== false;
  let tokens = loadTokens();
  // 本地预检：过期/损坏的 access token 不再发出请求。
  // 否则后端返回 HTTP 400 + code 20003（令牌无效），前端虽能自动重登重放成功，
  // 但开发者工具 Network 仍会留下一条 400 Bad Request。
  // 注意不清 storage：保留 refreshToken，让刷新令牌兜底链路仍可用。
  if (needAuth && tokens && !isAccessTokenUsable(tokens.accessToken)) {
    tokens = null;
  }
  // 无可用 token 时先等待自动登录，避免预热未完成时的 401 / 400
  if (needAuth && !tokens && autoLogin) {
    await autoLogin();
    tokens = loadTokens();
  }
  const header: Record<string, string> = {};
  if (needAuth && tokens) {
    header.Authorization = `Bearer ${tokens.accessToken}`;
  }

  // v0.7.18：体验版/正式版走微信内网，不配服务器域名、不走公网
  // send 本身是 async，直接 await 即可；不要在此处用 resolve/reject（那是下方 new Promise 回调的局部参数）
  if (useCloudContainer()) {
    try {
      const res = await callContainer<T>(options.url, options.method ?? 'GET', options.data, header);
      return { statusCode: res.statusCode, body: res.body as ApiEnvelope<T> | null };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error('[http] 内网请求失败', { url: options.url, detail });
      throw new ApiError(50000, '网络异常，请稍后重试');
    }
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

/**
 * 认证失败判定：不只看 HTTP 401。
 * 后端对「无效 token」返回 HTTP 400 + code 20003（令牌无效），
 * 对「过期 token」返回 code 20002，对「未携带」返回 20001/401。
 * send() 已在发请求前做 exp 预检，正常情况下不会走到这里；
 * 此分支作为兜底，覆盖服务端主动吊销、密钥轮换等本地无法预判的情况。
 */
function isAuthFailure(result: RawResult<unknown>): boolean {
  if (result.statusCode === 401) return true;
  const code = result.body?.code;
  return code === 20001 || code === 20002 || code === 20003;
}

export async function request<T>(options: RequestOptions): Promise<T> {
  try {
    let result = await send<T>(options);
    // 只允许自动恢复一次，避免服务端持续拒绝时无限重登/重放
    let recoveredOnce = false;

    while (isAuthFailure(result) && options.auth !== false && !recoveredOnce) {
      recoveredOnce = true;
      // 恢复策略：mock 环境优先清掉坏 token 直接重新登录（成本极低、最可靠）；
      // 没有自动登录能力时才退回刷新令牌。
      let recovered = false;
      if (autoLogin) {
        clearTokens();
        recovered = await autoLogin();
      }
      if (!recovered) {
        recovered = await refreshTokens();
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
