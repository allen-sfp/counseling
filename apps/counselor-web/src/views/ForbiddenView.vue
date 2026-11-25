<template>
  <div class="forbidden">
    <el-card shadow="never">
      <div class="code">403</div>
      <h2>无权访问该页面</h2>
      <p>当前账号的角色未授予该菜单权限，本次访问已记入审计日志。</p>
      <el-button type="primary" @click="goHome">返回可见首页</el-button>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const auth = useAuthStore();

async function goHome() {
  await router.replace(auth.firstMenuPath ?? '/login');
}
</script>

<style scoped>
.forbidden {
  max-width: 520px;
  margin: 60px auto;
}

.forbidden :deep(.el-card__body) {
  padding: 40px;
  display: grid;
  gap: 10px;
  justify-items: start;
}

.code {
  font-size: 44px;
  font-weight: 700;
  color: var(--brand);
  line-height: 1;
}

h2 {
  margin: 0;
  font-size: 18px;
}

p {
  margin: 0;
  color: var(--ink2);
  font-size: 13px;
  line-height: 1.7;
}
</style>
