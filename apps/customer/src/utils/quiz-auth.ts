/**
 * 测试小程序登录前置（mock 环境）。
 * 后端 WX_MOCK=true 时，wx-login 用 code 派生稳定 openid，无需真实微信授权。
 * 关键：必须使用固定 mock code，保证共享同一演示账号，
 * 否则每次登录都是新用户，导致额度/报告不连续、token 反复失效。
 */
import { customerAuthApi } from '@/api/auth';
import { loadTokens, saveTokens, setAutoLogin } from '@/api/http';

/** 固定 mock code：与登录页 login.vue 保持一致，命中同一账号 */
const MOCK_CODE = 'demo-customer';

let loginPromise: Promise<boolean> | null = null;

/** 执行一次 mock 登录并保存 token */
async function doLogin(): Promise<boolean> {
  try {
    const session = await customerAuthApi.wxLogin(MOCK_CODE);
    saveTokens({
      accessToken: session.tokens.accessToken,
      refreshToken: session.tokens.refreshToken,
      expiresIn: session.tokens.expiresIn,
    });
    return true;
  } catch (error) {
    console.error('[quiz-auth] mock login failed', error);
    return false;
  }
}

/** 确保有可用 token；已登录直接返回 true，否则 mock 登录一次（并发复用同一 promise） */
export async function ensureQuizLogin(): Promise<boolean> {
  if (loadTokens()) return true;
  if (loginPromise) return loginPromise;

  loginPromise = (async () => {
    const ok = await doLogin();
    loginPromise = null;
    return ok;
  })();

  return loginPromise;
}

/** 强制重新登录（token 失效时由 http 层自动调用） */
export async function forceQuizLogin(): Promise<boolean> {
  return doLogin();
}

/** 启动时预热：注册 401 自动恢复回调 + 静默登录 */
export function warmupLogin(): void {
  setAutoLogin(() => forceQuizLogin());
  void ensureQuizLogin();
}
