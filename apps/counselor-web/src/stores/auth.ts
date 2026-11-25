import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { authApi, type MeView, type MenuNode } from '@/api/auth';
import { clearTokens, loadTokens, saveTokens } from '@/api/http';

/**
 * 登录态（Z 端）：令牌只存 access/refresh，用户资料与可见菜单由 /g/auth/me 拉取，
 * 权限以服务端返回的 roles/permissions/menus 为准（G-28/A4-03）。
 */
export const useAuthStore = defineStore('auth', () => {
  const user = ref<MeView | null>(null);
  const loading = ref(false);

  const isLoggedIn = computed(() => Boolean(user.value));
  const menus = computed<MenuNode[]>(() => user.value?.menus ?? []);
  const roles = computed(() => user.value?.roles ?? []);
  const hasCounselorIdentity = computed(
    () => user.value?.identities.some((item) => item.identityType === 'counselor') ?? false,
  );
  const tenantId = computed(
    () => user.value?.identities.find((item) => item.identityType === 'counselor')?.tenantId ?? '',
  );

  /** 按钮级权限判断：支持单个或数组（需全部满足），'*' 为通配 */
  function can(required: string | string[] | undefined): boolean {
    if (!required || (Array.isArray(required) && required.length === 0)) return true;
    const granted = user.value?.permissions ?? [];
    if (granted.includes('*')) return true;
    const list = Array.isArray(required) ? required : [required];
    return list.every((code) => granted.includes(code));
  }

  /** 第一个可见叶子菜单，作为无权限时的回退落点 */
  const firstMenuPath = computed(() => {
    const walk = (nodes: MenuNode[]): string | null => {
      for (const node of nodes) {
        if (node.children.length === 0) return node.path;
        const child = walk(node.children);
        if (child) return child;
      }
      return null;
    };
    return walk(menus.value);
  });

  async function sendSmsCode(phone: string) {
    return authApi.sendSmsCode(phone);
  }

  async function login(phone: string, code: string) {
    loading.value = true;
    try {
      const session = await authApi.login(phone, code);
      saveTokens(session.tokens);
      await fetchMe();
      return session;
    } finally {
      loading.value = false;
    }
  }

  async function fetchMe() {
    user.value = await authApi.me();
    return user.value;
  }

  /** A4-05：权限版本变化后前端同步菜单；返回版本是否变化 */
  async function syncPermissions(): Promise<boolean> {
    const previous = user.value?.permVer;
    await fetchMe();
    return previous !== undefined && previous !== user.value?.permVer;
  }

  /** A4-04：菜单越权上报（不阻塞跳转） */
  async function reportMenuDenied(menuCode: string, path: string): Promise<void> {
    try {
      await authApi.reportMenuDenied(menuCode, path);
    } catch {
      // 上报失败不影响拦截本身
    }
  }

  /** 页面刷新后重建登录态；无令牌直接返回 false 不发起请求 */
  async function restore() {
    if (!loadTokens()) return false;
    if (user.value) return true;
    await fetchMe();
    return true;
  }

  async function logout() {
    const tokens = loadTokens();
    try {
      if (tokens) await authApi.logout(tokens.refreshToken);
    } catch {
      // 登出失败不阻塞本地清理（令牌有服务端过期兜底）
    } finally {
      clearTokens();
      user.value = null;
    }
  }

  return {
    user,
    loading,
    isLoggedIn,
    menus,
    roles,
    hasCounselorIdentity,
    tenantId,
    can,
    firstMenuPath,
    sendSmsCode,
    login,
    fetchMe,
    syncPermissions,
    reportMenuDenied,
    restore,
    logout,
  };
});
