/**
 * 微信云托管内网通道（v0.7.18）。
 *
 * 小程序体验版/正式版不配服务器域名，改用 wx.cloud.callContainer 走微信内网私有协议：
 *   · 不消耗公网流量、天然免疫 DDoS / DNS 劫持
 *   · 无需买域名、备案、配 request/downloadFile 白名单
 *   · 后端可从 header 直接拿到 openid（本项目的 JWT 体系继续沿用，不依赖该能力）
 *
 * 官方约束：单次请求 ≤100KiB、返回 ≤1000KiB、超时 ≤15s，基础库 ≥2.23.0。
 */
import { API_ENDPOINT, CLOUD_API_PREFIX } from '../config/api-endpoint';

interface CloudContainerResult {
  data: unknown;
  statusCode?: number;
  errMsg?: string;
  callID?: string;
}

interface CloudContainerApi {
  init: (options?: { env?: string }) => void;
  callContainer: (options: {
    config: { env: string };
    path: string;
    method: string;
    data?: unknown;
    header?: Record<string, string>;
    dataType?: string;
    timeout?: number;
  }) => Promise<CloudContainerResult>;
}

function cloudApi(): CloudContainerApi {
  return (wx as unknown as { cloud: CloudContainerApi }).cloud;
}

let initialized = false;

/** 幂等初始化，App.onLaunch 也会调；这里兜底防止页面直接进入时未初始化。 */
export function initCloudContainer(): void {
  if (initialized) return;
  // #ifdef MP-WEIXIN
  cloudApi().init();
  initialized = true;
  // #endif
}

export interface ContainerResponse<T> {
  statusCode: number;
  body: T | null;
}

/**
 * 通过内网通道发请求，返回结构与 uni.request 对齐，供 http.ts 复用同一套解包逻辑。
 */
export async function callContainer<T>(
  url: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  data?: Record<string, unknown>,
  header?: Record<string, string>,
): Promise<ContainerResponse<T>> {
  // #ifdef MP-WEIXIN
  initCloudContainer();
  const context = {
    env: API_ENDPOINT.cloudEnv,
    service: API_ENDPOINT.cloudService,
    path: `${CLOUD_API_PREFIX}${url}`,
  };
  let res: CloudContainerResult;
  try {
    res = await cloudApi().callContainer({
      config: { env: API_ENDPOINT.cloudEnv },
      path: `${CLOUD_API_PREFIX}${url}`,
      method,
      data,
      header: {
        'X-WX-SERVICE': API_ENDPOINT.cloudService,
        'content-type': 'application/json',
        ...(header ?? {}),
      },
      dataType: 'json',
    });
  } catch (error) {
    // 真实失败原因（env/service 不存在、Cloud API 未启用、超时等）此前被上层吞掉，
    // 这里显式打印，避免只能看到笼统的「网络异常」而无法定位。
    const detail = error instanceof Error ? error.message : String(error);
    console.error('[callContainer] 调用失败', { ...context, detail });
    throw error;
  }
  // 部分失败场景是 resolve 一个带 errMsg(:fail) 的对象而非 reject
  const errMsg = res?.errMsg ?? '';
  if (errMsg && /fail/i.test(errMsg)) {
    console.error('[callContainer] 返回失败', { ...context, errMsg });
    throw new Error(errMsg);
  }
  return {
    statusCode: res.statusCode ?? 200,
    body: (res.data ?? null) as T | null,
  };
  // #endif
  // #ifndef MP-WEIXIN
  throw new Error('callContainer 仅支持微信小程序端');
  // #endif
}
