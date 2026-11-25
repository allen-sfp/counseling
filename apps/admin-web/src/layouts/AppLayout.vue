<template>
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark">拾</div>
        <div>
          <div class="brand-name">拾光心理</div>
          <div class="brand-en">SeekSoul · Operations</div>
        </div>
      </div>

      <nav class="nav">
        <el-empty
          v-if="auth.menus.length === 0"
          description="当前角色暂无可访问菜单"
          :image-size="72"
        />
        <template v-for="item in auth.menus" :key="item.code">
          <div
            v-if="item.children.length === 0"
            class="nav-item"
            :class="{ active: isActive(item.path) }"
            @click="go(item.path)"
          >
            <el-icon class="nav-icon"><component :is="iconOf(item)" /></el-icon>
            <span class="nav-label">{{ item.name }}</span>
          </div>
          <template v-else>
            <div
              class="nav-group"
              :class="{ folded: folded[item.code] }"
              @click="toggle(item.code)"
            >
              <el-icon class="nav-icon"><component :is="iconOf(item)" /></el-icon>
              <span class="nav-label">{{ item.name }}</span>
              <el-icon class="arrow"><ArrowDown /></el-icon>
            </div>
            <div v-show="!folded[item.code]" class="children">
              <div
                v-for="child in item.children"
                :key="child.code"
                class="nav-item child"
                :class="{ active: isActive(child.path) }"
                @click="go(child.path)"
              >
                <span class="dot" />
                <span class="nav-label">{{ child.name }}</span>
              </div>
            </div>
          </template>
        </template>
      </nav>

      <div class="side-foot">
        <div>角色：{{ roleText }}</div>
        <div class="tiny">权限版本 v{{ auth.user?.permVer ?? '-' }} · 动态菜单</div>
      </div>
    </aside>

    <section class="main">
      <header class="topbar">
        <div class="crumb">{{ currentTitle }}</div>
        <div class="user">
          <el-tag size="small" effect="plain" type="warning">{{ roleText }}</el-tag>
          <span class="masked">{{ auth.user?.nickname ?? auth.user?.phoneMasked ?? '未登录' }}</span>
          <el-button link type="primary" :loading="refreshing" @click="refreshPerms">
            刷新权限
          </el-button>
          <el-button link type="primary" @click="handleLogout">退出登录</el-button>
        </div>
      </header>

      <main class="content">
        <router-view />
      </main>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { MenuNode } from '@/api/auth';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const folded = reactive<Record<string, boolean>>({});
const refreshing = ref(false);

const ROLE_NAMES: Record<string, string> = {
  platform_admin: '平台管理员',
  operator: '运营专员',
  approver: '审批专员',
  internal_counselor: '内部咨询师',
  external_counselor: '入驻咨询师',
};

const roleText = computed(() => {
  if (auth.roles.length === 0) return '未分配角色';
  return auth.roles.map((code) => ROLE_NAMES[code] ?? code).join(' / ');
});

const currentTitle = computed(() =>
  typeof route.meta.title === 'string' ? route.meta.title : '平台运营后台',
);

function iconOf(item: MenuNode): string {
  return item.icon || 'Grid';
}

function isActive(path: string): boolean {
  return route.path === path;
}

function toggle(code: string): void {
  folded[code] = !folded[code];
}

function go(path: string): void {
  if (route.path !== path) {
    router.push(path);
  }
}

async function refreshPerms(): Promise<void> {
  refreshing.value = true;
  try {
    const changed = await auth.syncPermissions();
    ElMessage.success(changed ? '权限已变更，菜单已同步' : '当前已是最新权限');
  } catch {
    // 统一错误提示由 request 层完成
  } finally {
    refreshing.value = false;
  }
}

// A4-05：轮询权限版本，服务端调整后菜单与按钮即时生效
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  timer = setInterval(async () => {
    try {
      const changed = await auth.syncPermissions();
      if (changed) {
        ElMessage.info('权限已更新，菜单已同步');
      }
    } catch {
      // 网络抖动忽略，下次轮询继续
    }
  }, 60_000);
});
onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});

async function handleLogout(): Promise<void> {
  await auth.logout();
  await router.push({ name: 'login' });
}
</script>

<style scoped>
.shell {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

.sidebar {
  width: 232px;
  flex: 0 0 232px;
  background: #fff;
  border-right: 1px solid var(--line);
  display: flex;
  flex-direction: column;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 18px 16px;
  border-bottom: 1px solid var(--line);
}

.brand-name {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.5px;
}

.brand-en {
  font-size: 10px;
  color: var(--ink3);
  letter-spacing: 1px;
}

.nav {
  flex: 1;
  overflow-y: auto;
  padding: 10px 12px 24px;
}

.nav-group {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 10px 6px;
  color: var(--ink2);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.5px;
  cursor: pointer;
  user-select: none;
}

.nav-group .arrow {
  transition: transform 0.2s ease;
}

.nav-group.folded .arrow {
  transform: rotate(-90deg);
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 8px;
  color: var(--ink2);
  font-size: 13px;
  cursor: pointer;
  margin-bottom: 2px;
  transition: background 0.15s ease, color 0.15s ease;
}

.nav-item:hover {
  background: var(--brand-tint);
  color: var(--brand-deep);
}

.nav-item.active {
  background: var(--brand-soft);
  color: var(--brand-deep);
  font-weight: 700;
}

.nav-item.child {
  padding-left: 24px;
  font-size: 12.5px;
}

.nav-icon {
  font-size: 15px;
}

.dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.5;
}

.nav-item.active .dot {
  background: var(--brand);
  opacity: 1;
}

.nav-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.children {
  padding-left: 2px;
}

.side-foot {
  border-top: 1px solid var(--line);
  padding: 12px 18px;
  font-size: 11px;
  color: var(--ink2);
  display: grid;
  gap: 4px;
}

.tiny {
  font-size: 10px;
  color: var(--ink3);
}

.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.topbar {
  height: 56px;
  flex: 0 0 56px;
  background: #fff;
  border-bottom: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
}

.crumb {
  font-size: 13px;
  font-weight: 700;
}

.user {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--ink2);
}

.masked {
  font-variant-numeric: tabular-nums;
}

.content {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  background: radial-gradient(circle at 20% 0%, #f8f2ea, var(--bg));
}
</style>
