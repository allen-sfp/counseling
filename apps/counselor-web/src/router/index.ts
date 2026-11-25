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
        { path: '', redirect: '/workbench' },
        {
          path: '/workbench',
          name: 'workbench',
          component: () => import('@/views/DashboardView.vue'),
          meta: { title: '工作台', perm: 'menu:workbench', menuCode: 'counselor:workbench' },
        },
        {
          path: '/clients',
          name: 'clients',
          component: () => import('@/views/clients/ClientsView.vue'),
          meta: { title: '来访者', perm: 'menu:client', menuCode: 'counselor:client' },
        },
        {
          path: '/schedule',
          name: 'schedule',
          component: () => import('@/views/schedule/ScheduleView.vue'),
          meta: { title: '日程排班', perm: 'menu:schedule', menuCode: 'counselor:schedule' },
        },
        {
          path: '/records',
          name: 'records',
          component: () => import('@/views/records/RecordsView.vue'),
          meta: { title: '咨询记录', perm: 'menu:record', menuCode: 'counselor:record' },
        },
        {
          path: '/messages',
          name: 'messages',
          component: () => import('@/views/messages/MessagesView.vue'),
          meta: { title: '消息', perm: 'menu:message', menuCode: 'counselor:message' },
        },
        {
          path: '/profile',
          name: 'profile',
          component: () => import('@/views/profile/ProfileView.vue'),
          meta: { title: '个人资料', perm: 'menu:profile', menuCode: 'counselor:profile' },
        },
        {
          path: '/settlement',
          name: 'settlement',
          component: () => import('@/views/settlement/SettlementView.vue'),
          meta: { title: '结算', perm: 'menu:settlement', menuCode: 'counselor:settlement' },
        },
        {
          path: '/forbidden',
          name: 'forbidden',
          component: () => import('@/views/ForbiddenView.vue'),
          meta: { title: '无权访问', public: false, perm: undefined },
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/workbench' },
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

  // 身份守卫：Z 端仅允许咨询师身份进入（G-28 / Z6）
  if (!auth.hasCounselorIdentity) {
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
  document.title = title ? `${title} · 拾光心理咨询师工作台` : '拾光心理 · 咨询师工作台';
});

export default router;
