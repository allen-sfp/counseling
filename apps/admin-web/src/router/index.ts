import { ElMessage } from 'element-plus';
import { createRouter, createWebHistory } from 'vue-router';
import { loadTokens } from '@/api/http';
import { useAuthStore } from '@/stores/auth';

/**
 * 路由契约与后端预置菜单一一对应（menu code / 权限点）：
 * 守卫按 me.permissions 校验，越权访问上报服务端留痕（A4-04）。
 */
const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true, title: '登录' },
    },
    {
      path: '/',
      component: () => import('@/layouts/AppLayout.vue'),
      children: [
        { path: '', redirect: '/dashboard' },
        {
          path: '/dashboard',
          name: 'dashboard',
          component: () => import('@/views/DashboardView.vue'),
          meta: { title: '数据大盘', perm: 'menu:dashboard', menuCode: 'admin:dashboard' },
        },
        {
          path: '/tenants',
          name: 'tenants',
          component: () => import('@/views/tenants/TenantsView.vue'),
          meta: { title: '租户与入驻', perm: 'menu:tenant', menuCode: 'admin:tenant' },
        },
        {
          path: '/tenants/review',
          name: 'tenant-review',
          component: () => import('@/views/counselors/CounselorsView.vue'),
          meta: { title: '入驻审核', perm: 'menu:tenant:review', menuCode: 'admin:tenant:review' },
        },
        {
          path: '/counselors',
          name: 'counselors',
          component: () => import('@/views/counselors/CounselorsView.vue'),
          meta: { title: '咨询师管理', perm: 'menu:counselor', menuCode: 'admin:counselor' },
        },
        {
          path: '/orders',
          name: 'orders',
          component: () => import('@/views/orders/OrdersView.vue'),
          meta: { title: '订单与交易', perm: 'menu:order', menuCode: 'admin:order' },
        },
        {
          path: '/orders/refund',
          name: 'order-refund',
          component: () => import('@/views/orders/RefundsView.vue'),
          meta: { title: '退款审批', perm: 'menu:order:refund', menuCode: 'admin:order:refund' },
        },
        {
          path: '/content',
          name: 'content',
          component: () => import('@/views/content/ContentView.vue'),
          meta: { title: '内容与运营', perm: 'menu:content', menuCode: 'admin:content' },
        },
        {
          path: '/marketing',
          name: 'marketing',
          component: () => import('@/views/marketing/MarketingView.vue'),
          meta: { title: '营销审批', perm: 'menu:marketing', menuCode: 'admin:marketing' },
        },
        {
          path: '/attribution',
          name: 'attribution',
          component: () => import('@/views/attribution/AttributionView.vue'),
          meta: { title: '渠道与归因', perm: 'menu:channel', menuCode: 'admin:channel' },
        },
        {
          path: '/xhs',
          name: 'xhs',
          component: () => import('@/views/xhs/XhsView.vue'),
          meta: { title: '小红书运营', perm: 'menu:xhs', menuCode: 'admin:xhs' },
        },
        {
          path: '/feedback',
          name: 'feedback',
          component: () => import('@/views/feedback/FeedbackView.vue'),
          meta: { title: '用户反馈', perm: 'menu:feedback', menuCode: 'admin:feedback' },
        },
        { path: '/system', redirect: '/system/users' },
        {
          path: '/system/users',
          name: 'system-users',
          component: () => import('@/views/system/UsersView.vue'),
          meta: { title: '后台账号', perm: 'menu:system:user', menuCode: 'admin:system:user' },
        },
        {
          path: '/system/roles',
          name: 'system-roles',
          component: () => import('@/views/system/RolesView.vue'),
          meta: { title: '角色管理', perm: 'menu:system:role', menuCode: 'admin:system:role' },
        },
        {
          path: '/system/permissions',
          name: 'system-permissions',
          component: () => import('@/views/system/PermissionsView.vue'),
          meta: {
            title: '权限点',
            perm: 'menu:system:permission',
            menuCode: 'admin:system:permission',
          },
        },
        {
          path: '/system/menus',
          name: 'system-menus',
          component: () => import('@/views/system/MenusView.vue'),
          meta: { title: '菜单管理', perm: 'menu:system:menu', menuCode: 'admin:system:menu' },
        },
        {
          path: '/system/resources',
          name: 'system-resources',
          component: () => import('@/views/system/ResourcesView.vue'),
          meta: {
            title: '接口资源',
            perm: 'menu:system:resource',
            menuCode: 'admin:system:resource',
          },
        },
        {
          path: '/system/audit-logs',
          name: 'system-audit-logs',
          component: () => import('@/views/system/AuditLogsView.vue'),
          meta: { title: '审计日志', perm: 'menu:system:audit', menuCode: 'admin:system:audit' },
        },
        {
          path: '/forbidden',
          name: 'forbidden',
          component: () => import('@/views/ForbiddenView.vue'),
          meta: { title: '无权访问', public: false, perm: undefined },
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
  ],
});

router.beforeEach(async (to) => {
  if (to.meta.public) return true;

  if (!loadTokens()) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }

  const auth = useAuthStore();
  try {
    await auth.restore();
  } catch {
    return { name: 'login' };
  }

  // 身份守卫：O 端仅允许运营/管理员身份进入（G-28 / A1）
  if (!auth.hasAdminIdentity) {
    await auth.logout();
    return { name: 'login', query: { reason: 'identity' } };
  }

  // 菜单/权限守卫（A4-03/A4-04）：越权访问拒绝并上报留痕
  const required = to.meta.perm as string | undefined;
  if (required && !auth.can(required)) {
    const menuCode = (to.meta.menuCode as string | undefined) ?? required;
    await auth.reportMenuDenied(menuCode, to.fullPath);
    ElMessage.warning('无权访问该菜单，本次越权访问已记录');
    const fallback = auth.firstMenuPath;
    if (!fallback || fallback === to.path) {
      return { name: 'forbidden' };
    }
    return { path: fallback };
  }

  return true;
});

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : '';
  document.title = title ? `${title} · 拾光心理运营后台` : '拾光心理 · 平台运营后台';
});

export default router;
