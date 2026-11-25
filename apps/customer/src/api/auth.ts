import { request, type StoredTokens } from './http';

export type IdentityType = 'client' | 'counselor' | 'operator' | 'admin';

export interface UserView {
  userId: string;
  nickname: string | null;
  avatarUrl: string | null;
  phoneMasked: string | null;
  status: string;
  /** 注册时间（C 端「相识日期」） */
  createdAt: string;
  identities: { identityType: IdentityType; tenantId: string }[];
}

export interface MeView extends UserView {
  permissions: string[];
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
  devCode?: string;
}

/** C 端认证（微信登录 → 手机号绑定，G-26~G-30 / C9） */
export const customerAuthApi = {
  wxLogin: (code: string, nickname?: string) =>
    request<AuthSession>({
      url: '/c/auth/wx-login',
      method: 'POST',
      data: { code, ...(nickname ? { nickname } : {}) },
      auth: false,
    }),

  sendBindCode: (phone: string) =>
    request<SmsCodeResult>({
      url: '/c/auth/bind-phone/code',
      method: 'POST',
      data: { phone, scene: 'bind' },
    }),

  bindPhone: (phone: string, code: string) =>
    request<UserView>({
      url: '/c/auth/bind-phone',
      method: 'POST',
      data: { phone, code },
    }),

  me: () => request<MeView>({ url: '/g/auth/me' }),

  logout: (refreshToken: string) =>
    request<void>({ url: '/g/auth/logout', method: 'POST', data: { refreshToken } }),
};
