/**
 * 缓存键集中管理，避免散落各处的字符串拼接导致键冲突或泄漏时漏改。
 */
export const CacheKeys = {
  /** 刷新令牌会话（白名单，可吊销） */
  refreshToken: (jti: string) => `auth:refresh:${jti}`,
  /** 访问令牌黑名单（登出/强制下线） */
  accessBlacklist: (jti: string) => `auth:blacklist:${jti}`,
  /** 账号停用标记：守卫每次校验，实现即时失效（A1-05） */
  userDisabled: (userId: string) => `auth:user_disabled:${userId}`,
  /** 短信验证码 */
  smsCode: (scene: string, phone: string) => `sms:code:${scene}:${phone}`,
  /** 短信发送频控 */
  smsInterval: (scene: string, phone: string) => `sms:interval:${scene}:${phone}`,
  /** 登录失败计数（A1-07） */
  loginFail: (system: string, phone: string) => `login:fail:${system}:${phone}`,
  /** 登录锁定（A1-07） */
  loginLock: (system: string, phone: string) => `login:lock:${system}:${phone}`,
  /** 全局权限版本：角色授权/菜单调整后自增，旧解析缓存自然过期（A4-05/A5-03） */
  permissionVersion: () => 'perm:version',
  /** 角色权限解析缓存，键内嵌版本号实现即时失效 */
  permissionResolve: (version: number, rolesKey: string) => `perm:resolve:${version}:${rolesKey}`,
} as const;
