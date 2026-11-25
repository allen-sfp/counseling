<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>租户与入驻</h2>
        <p>咨询师审核通过后自动创建租户（A1-03）；租户是数据隔离与分账结算的最小单元。</p>
      </div>
      <el-button v-perm="'menu:tenant:review'" type="primary" @click="goReview">前往入驻审核</el-button>
    </div>

    <el-card shadow="never">
      <div class="filters">
        <el-input v-model="query.keyword" placeholder="租户名称 / 归属人 / 租户 ID" clearable style="width: 260px" @keyup.enter="search" />
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="load">刷新</el-button>
      </div>

      <el-table v-loading="loading" :data="items" stripe>
        <el-table-column label="租户" min-width="200">
          <template #default="{ row }">
            <div class="strong">{{ row.name }}</div>
            <div class="muted mono">{{ row.tenantId }}</div>
          </template>
        </el-table-column>
        <el-table-column label="归属人" min-width="160">
          <template #default="{ row }">
            <span class="mono">{{ row.ownerUserId }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="row.status === 'active' ? 'success' : 'info'">
              {{ row.status === 'active' ? '正常' : row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="160">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" layout="total, prev, pager, next" @current-change="load" />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { tenantApi, type Tenant } from '@/api/business';
import { formatTime } from '@/utils/format';

const router = useRouter();
const loading = ref(false);
const items = ref<Tenant[]>([]);
const total = ref(0);
const query = reactive({ keyword: '', page: 1, pageSize: 20 });

async function load(): Promise<void> {
  loading.value = true;
  try {
    const result = await tenantApi.list({ ...query });
    items.value = result.items;
    total.value = result.total;
  } catch {
    // ignore
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.page = 1;
  void load();
}

function goReview(): void {
  void router.push('/tenants/review');
}

onMounted(load);
</script>

<style scoped>
.page {
  max-width: 1100px;
  margin: 0 auto;
}

.page-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 14px;
}

.page-head h2 {
  margin: 0 0 6px;
  font-size: 20px;
}

.page-head p {
  margin: 0;
  font-size: 12px;
  color: var(--ink2);
}

.filters {
  display: flex;
  gap: 10px;
  margin-bottom: 14px;
}

.pager {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
}

.strong {
  font-weight: 600;
}

.muted {
  font-size: 11px;
  color: var(--ink3);
}

.mono {
  font-variant-numeric: tabular-nums;
}
</style>
