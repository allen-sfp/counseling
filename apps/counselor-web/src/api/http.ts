import axios, { type AxiosError, type AxiosRequestConfig } from 'axios';
import { ElMessage } from 'element-plus';

/** 统一响应体（与后端 TransformInterceptor 对齐） */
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

const TOKENS_KEY = 'seeksoul.counselor.tokens';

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
    const raw = localStorage.getItem(TOKENS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTokens;
    return parsed.accessToken && parsed.refreshToken ? parsed : null;
  } catch {
    return null;
  }
}

export function saveTokens(tokens: StoredTokens): void {
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
}

export function clearTokens(): void {
  localStorage.removeItem(TOKENS_KEY);
}

export const http = axios.create({ baseURL: '/api', timeout: 15_000 });

http.interceptors.request.use((config) => {
  const tokens = loadTokens();
  if (tokens) {
    config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  return config;
});

let refreshing: Promise<boolean> | null = null;

/** 刷新令牌：并发 401 时共享同一次刷新，避免轮换互相作废 */
async function refreshTokens(): Promise<boolean> {
  const tokens = loadTokens();
  if (!tokens) return false;
  try {
    const response = await axios.post<ApiEnvelope<{ tokens: StoredTokens }>>(
      '/api/g/auth/refresh',
      { refreshToken: tokens.refreshToken },
    );
    if (response.data.code !== 0) return false;
    saveTokens(response.data.data.tokens);
    return true;
  } catch {
    return false;
  }
}

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiEnvelope<unknown>>) => {
    const config = error.config as (AxiosRequestConfig & { _retried?: boolean }) | undefined;
    const isUnauthorized = error.response?.status === 401;

    if (isUnauthorized && config && !config._retried && !config.url?.includes('/auth/refresh')) {
      config._retried = true;
      refreshing = refreshing ?? refreshTokens().finally(() => (refreshing = null));
      const refreshed = await refreshing;
      if (refreshed) return http.request(config);

      clearTokens();
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  },
);

function normalizeError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const axiosError = error as AxiosError<ApiEnvelope<unknown>>;
  const body = axiosError.response?.data;
  if (body && typeof body.code === 'number') return new ApiError(body.code, body.message);
  return new ApiError(50000, '网络异常，请稍后重试');
}

/** 业务请求入口：解包 data，业务码非 0 时抛 ApiError 并提示 */
export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await http.request<ApiEnvelope<T>>(config);
    if (response.data.code !== 0) {
      throw new ApiError(response.data.code, response.data.message);
    }
    return response.data.data;
  } catch (error) {
    const normalized = normalizeError(error);
    ElMessage.error(normalized.message);
    throw normalized;
  }
}
