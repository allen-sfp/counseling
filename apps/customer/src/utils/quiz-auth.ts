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

/**
 * 并发复用的登录任务。冷启动时 warmupLogin、/q/runtime、埋点等
 * 可能同时发现无 token，必须共用同一个 promise，否则一次启动会打 3 次 wx-login。
 */
function sharedLogin(): Promise<boolean> {
  if (loginPromise) return loginPromise;
  loginPromise = (async () => {
    try {
      return await doLogin();
    } finally {
      loginPromise = null;
    }
  })();
  return loginPromise;
}

/** 确保有可用 token；已登录直接返回 true，否则 mock 登录一次（并发复用同一 promise） */
export async function ensureQuizLogin(): Promise<boolean> {
  if (loadTokens()) return true;
  return sharedLogin();
}

/** 强制重新登录（token 失效时由 http 层自动调用），同样复用并发登录任务 */
export async function forceQuizLogin(): Promise<boolean> {
  return sharedLogin();
}

/** 启动时预热：注册 401 自动恢复回调 + 静默登录 */
export function warmupLogin(): void {
  setAutoLogin(() => forceQuizLogin());
  void ensureQuizLogin();
}
