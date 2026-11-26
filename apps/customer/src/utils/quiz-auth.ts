/**
 * 测试小程序登录前置（mock 环境）。
 * 后端 WX_MOCK=true 时，wx-login 用 code 派生稳定 openid，无需真实微信授权。
 * 进入需登录的测评流程前调用 ensureQuizLogin()，无 token 自动登录。
 */
import { customerAuthApi } from '@/api/auth';
import { loadTokens, saveTokens } from '@/api/http';

let loginPromise: Promise<boolean> | null = null;

/** 确保有可用 token；已登录直接返回 true，否则 mock 登录一次 */
export async function ensureQuizLogin(): Promise<boolean> {
  if (loadTokens()) return true;
  if (loginPromise) return loginPromise;

  loginPromise = (async () => {
    try {
      const code = `seeksoul-mp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const session = await customerAuthApi.wxLogin(code);
      saveTokens({
        accessToken: session.tokens.accessToken,
        refreshToken: session.tokens.refreshToken,
        expiresIn: session.tokens.expiresIn,
      });
      return true;
    } catch (error) {
      console.error('[quiz-auth] mock login failed', error);
      return false;
    } finally {
      loginPromise = null;
    }
  })();

  return loginPromise;
}

/** 启动时预热登录（不阻塞页面渲染） */
export function warmupLogin(): void {
  void ensureQuizLogin();
}
