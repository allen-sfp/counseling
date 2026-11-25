/**
 * 身份态（G-28）：一个 user_id 可具备多身份，权限按身份对应的角色分别校验。
 */
export type IdentityType = 'client' | 'counselor' | 'operator' | 'admin';

/**
 * JWT 载荷（技术方案 6.1）：sub=user_id、tid=tenant_id、ident=身份态。
 * 平台级身份（admin/operator）的 tid 为空串，避免 MySQL 唯一索引对 NULL 的宽松匹配。
 */
export interface AuthPrincipal {
  sub: string;
  tid: string;
  ident: IdentityType;
  roles: string[];
  jti: string;
  permVer: number;
  iat?: number;
  exp?: number;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}
