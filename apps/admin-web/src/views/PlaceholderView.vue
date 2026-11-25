<template>
  <div class="placeholder">
    <el-card shadow="never">
      <div class="mark">{{ menuCode || 'SEESOUL' }}</div>
      <h2>{{ title }}</h2>
      <p>该模块已接入权限中心（菜单与权限点已登记），业务页面将按 PRD 计划逐步开放。</p>
      <div class="meta">
        <el-tag size="small" effect="plain">菜单码：{{ menuCode }}</el-tag>
        <el-tag size="small" effect="plain" type="success">权限点已生效</el-tag>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const title = computed(() => (typeof route.meta.title === 'string' ? route.meta.title : '模块建设中'));
const menuCode = computed(() =>
  typeof route.meta.menuCode === 'string' ? route.meta.menuCode : '',
);
</script>

<style scoped>
.placeholder {
  max-width: 760px;
  margin: 40px auto;
}

.placeholder :deep(.el-card__body) {
  padding: 40px 44px;
  display: grid;
  gap: 12px;
}

.mark {
  font-size: 12px;
  letter-spacing: 2px;
  color: var(--brand);
  font-weight: 700;
}

h2 {
  margin: 0;
  font-size: 22px;
}

p {
  margin: 0;
  color: var(--ink2);
  font-size: 13px;
  line-height: 1.8;
}

.meta {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
</style>
