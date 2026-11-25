import { request, type StoredTokens } from './http';

export type IdentityType = 'client' | 'counselor' | 'operator' | 'admin';

export interface UserView {
  userId: string;
  nickname: string | null;
  avatarUrl: string | null;
  phoneMasked: string | null;
  status: string;
  identities: { identityType: IdentityType; tenantId: string }[];
}

/** 后端按当前角色返回的可见菜单树（A4-03） */
export interface MenuNode {
  code: string;
  name: string;
  path: string;
  icon: string | null;
  sort: number;
  children: MenuNode[];
}

export interface MeView extends UserView {
  roles: string[];
  permVer: number;
  permissions: string[];
  menus: MenuNode[];
}

export interface TokenPair extends StoredTokens {
  tokenType: 'Bearer';
}

export interface AuthSession {
  tokens: TokenPair;
  user: UserView;
  isNewUser: boolean;
}

export interface SmsCodeResult {
  ttlSeconds: number;
  /** 开发/测试环境直出验证码 */
  devCode?: string;
}

export interface HealthResult {
  status: string;
  env: string;
  uptimeSeconds: number;
  checks: { database: 'up' | 'down'; cache: 'up' | 'down' };
}

export const authApi = {
  sendSmsCode: (phone: string) =>
    request<SmsCodeResult>({ url: '/o/auth/sms-code', method: 'POST', data: { phone } }),

  login: (phone: string, code: string) =>
    request<AuthSession>({ url: '/o/auth/login', method: 'POST', data: { phone, code } }),

  me: () => request<MeView>({ url: '/g/auth/me' }),

  refresh: (refreshToken: string) =>
    request<{ tokens: TokenPair }>({
      url: '/g/auth/refresh',
      method: 'POST',
      data: { refreshToken },
    }),

  logout: (refreshToken: string) =>
    request<void>({ url: '/g/auth/logout', method: 'POST', data: { refreshToken } }),

  /** A4-04：前端检测到菜单越权访问时上报，服务端留痕 */
  reportMenuDenied: (menuCode: string, path: string) =>
    request<void>({
      url: '/g/audit/menu-denied',
      method: 'POST',
      data: { menuCode, path },
    }),
};

export const systemApi = {
  health: () => request<HealthResult>({ url: '/health' }),
};
