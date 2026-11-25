<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>审计日志</h2>
        <p>append-only 只读留痕，覆盖权限变更、越权拒绝与敏感导出；导出为平台管理员专属操作（A6）。</p>
      </div>
      <el-button
        v-perm="'system:audit:export'"
        type="primary"
        :icon="Download"
        :loading="exporting"
        @click="exportCsv"
      >
        导出 CSV
      </el-button>
    </div>

    <el-card shadow="never">
      <div class="filters">
        <el-input
          v-model="query.action"
          placeholder="动作，支持前缀如 perm."
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <el-input
          v-model="query.actor"
          placeholder="操作者 user_id"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <el-select v-model="query.result" placeholder="结果" clearable style="width: 120px">
          <el-option label="成功" value="success" />
          <el-option label="拒绝" value="denied" />
          <el-option label="失败" value="failed" />
        </el-select>
        <el-date-picker
          v-model="range"
          type="datetimerange"
          range-separator="至"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          value-format="YYYY-MM-DD HH:mm:ss"
          style="width: 360px"
        />
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reload">刷新</el-button>
      </div>

      <el-table v-loading="loading" :data="items" stripe>
        <el-table-column label="时间" width="160">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="动作" min-width="200">
          <template #default="{ row }"><span class="mono">{{ row.action }}</span></template>
        </el-table-column>
        <el-table-column label="操作者" min-width="150">
          <template #default="{ row }"><span class="mono">{{ row.actor || '--' }}</span></template>
        </el-table-column>
        <el-table-column label="目标" min-width="180">
          <template #default="{ row }">
            <span class="mono">{{ row.target || '--' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="结果" width="90">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="resultType(row.result)">
              {{ resultText(row.result) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="IP" prop="ip" width="130">
          <template #default="{ row }">{{ row.ip || '--' }}</template>
        </el-table-column>
        <el-table-column label="traceId" min-width="160">
          <template #default="{ row }">
            <span class="mono muted">{{ row.traceId || '--' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.pageSize"
          :total="total"
          layout="total, prev, pager, next"
          @current-change="load"
        />
      </div>
    </el-card>

    <el-drawer v-model="detailVisible" title="审计详情" size="560px">
      <template v-if="detail">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="ID">{{ detail.id }}</el-descriptions-item>
          <el-descriptions-item label="时间">{{ formatTime(detail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="动作">
            <span class="mono">{{ detail.action }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="操作者">
            <span class="mono">{{ detail.actor || '--' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="租户">
            <span class="mono">{{ detail.tenantId || '--' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="目标">
            <span class="mono">{{ detail.target || '--' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="结果">{{ resultText(detail.result) }}</el-descriptions-item>
          <el-descriptions-item label="IP">{{ detail.ip || '--' }}</el-descriptions-item>
          <el-descriptions-item label="traceId">
            <span class="mono">{{ detail.traceId || '--' }}</span>
          </el-descriptions-item>
        </el-descriptions>
        <div class="json-block">
          <div class="json-title">变更前 before</div>
          <pre>{{ jsonText(detail.before) }}</pre>
        </div>
        <div class="json-block">
          <div class="json-title">变更后 after</div>
          <pre>{{ jsonText(detail.after) }}</pre>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { Download } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import { permissionApi, type AuditLogView } from '@/api/permission';
import { formatTime, jsonText } from '@/utils/format';

const items = ref<AuditLogView[]>([]);
const total = ref(0);
const loading = ref(false);
const exporting = ref(false);
const range = ref<[string, string] | null>(null);

const query = reactive({
  page: 1,
  pageSize: 20,
  action: '',
  actor: '',
  result: undefined as 'success' | 'denied' | 'failed' | undefined,
});

function currentQuery(): {
  page: number;
  pageSize: number;
  action?: string;
  actor?: string;
  result?: 'success' | 'denied' | 'failed';
  from?: string;
  to?: string;
} {
  return {
    page: query.page,
    pageSize: query.pageSize,
    action: query.action || undefined,
    actor: query.actor || undefined,
    result: query.result,
    from: range.value?.[0] || undefined,
    to: range.value?.[1] || undefined,
  };
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    const result = await permissionApi.auditLogs(currentQuery());
    items.value = result.items;
    total.value = result.total;
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.page = 1;
  void load();
}

function reload(): void {
  void load();
}

function resultType(result: AuditLogView['result']): 'success' | 'danger' | 'warning' {
  if (result === 'success') return 'success';
  return result === 'denied' ? 'warning' : 'danger';
}

function resultText(result: AuditLogView['result']): string {
  return result === 'success' ? '成功' : result === 'denied' ? '拒绝' : '失败';
}

const detailVisible = ref(false);
const detail = ref<AuditLogView | null>(null);

function openDetail(row: AuditLogView): void {
  detail.value = row;
  detailVisible.value = true;
}

async function exportCsv(): Promise<void> {
  exporting.value = true;
  try {
    await permissionApi.exportAuditLogs(currentQuery());
    ElMessage.success('导出已开始下载');
  } catch {
    // 统一错误提示（A6-03 非平台管理员将收到 403）
  } finally {
    exporting.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.page {
  display: grid;
  gap: 14px;
}

.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.page-head h2 {
  margin: 0;
  font-size: 20px;
}

.page-head p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--ink3);
}

.filters {
  display: flex;
  gap: 10px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}

.muted {
  color: var(--ink3);
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}

.json-block {
  margin-top: 16px;
}

.json-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--ink2);
  margin-bottom: 6px;
}

.json-block pre {
  margin: 0;
  padding: 10px 12px;
  background: #faf7f2;
  border: 1px solid var(--line);
  border-radius: 8px;
  font-size: 11.5px;
  line-height: 1.6;
  max-height: 240px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
