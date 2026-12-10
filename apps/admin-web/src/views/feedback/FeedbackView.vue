<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>用户反馈</h2>
        <p>查看小程序用户提交的问题与建议，标记处理状态；联系方式仅用于回复本次反馈。</p>
      </div>
      <el-button @click="load">刷新</el-button>
    </div>

    <el-card shadow="never">
      <div class="filters">
        <el-select v-model="query.status" placeholder="处理状态" clearable style="width: 140px" @change="search">
          <el-option label="待处理" value="pending" />
          <el-option label="已处理" value="resolved" />
          <el-option label="已忽略" value="ignored" />
        </el-select>
        <el-button type="primary" @click="search">查询</el-button>
      </div>

      <el-table v-loading="loading" :data="items" stripe>
        <el-table-column label="类型" width="100">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="typeTone(row.type)">{{ typeText(row.type) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="反馈内容" min-width="300">
          <template #default="{ row }">
            <div class="content-cell">{{ row.content }}</div>
            <div class="muted mono">{{ row.feedbackId }}</div>
          </template>
        </el-table-column>
        <el-table-column label="联系方式" width="150">
          <template #default="{ row }">{{ row.contact || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="statusTone(row.status)">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="提交时间" width="165">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
            <el-button
              v-if="row.status !== 'resolved'"
              v-perm="'feedback:manage'"
              link
              type="success"
              size="small"
              @click="update(row, 'resolved')"
            >标记已处理</el-button>
            <el-button
              v-if="row.status !== 'ignored'"
              v-perm="'feedback:manage'"
              link
              type="warning"
              size="small"
              @click="update(row, 'ignored')"
            >忽略</el-button>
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

    <el-dialog v-model="detailVisible" title="反馈详情" width="560px">
      <template v-if="current">
        <div class="detail-meta">
          类型：{{ typeText(current.type) }} · 状态：{{ statusText(current.status) }} · 提交时间：{{ formatTime(current.createdAt) }}
        </div>
        <div class="detail-label">反馈内容</div>
        <div class="detail-content">{{ current.content }}</div>
        <div class="detail-label">联系方式</div>
        <div class="detail-contact">{{ current.contact || '用户未留下联系方式' }}</div>
        <div class="detail-meta muted">用户 ID：{{ current.userId || '未记录' }} · 编号：{{ current.feedbackId }}</div>
      </template>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button v-perm="'feedback:manage'" type="primary" @click="update(current, 'resolved')">标记已处理</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { feedbackAdminApi, type UserFeedback } from '@/api/business';

const loading = ref(false);
const items = ref<UserFeedback[]>([]);
const total = ref(0);
const query = reactive({ status: '', page: 1, pageSize: 20 });
const detailVisible = ref(false);
const current = ref<UserFeedback | null>(null);

const TYPE_TEXT: Record<string, string> = { problem: '遇到问题', suggestion: '提个建议', other: '其他' };
const STATUS_TEXT: Record<string, string> = { pending: '待处理', resolved: '已处理', ignored: '已忽略' };

function typeText(v: string): string { return TYPE_TEXT[v] || v; }
function statusText(v: string): string { return STATUS_TEXT[v] || v; }
function typeTone(v: string): 'warning' | 'success' | 'info' {
  return v === 'problem' ? 'warning' : v === 'suggestion' ? 'success' : 'info';
}
function statusTone(v: string): 'warning' | 'success' | 'info' {
  return v === 'pending' ? 'warning' : v === 'resolved' ? 'success' : 'info';
}
function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    const res = await feedbackAdminApi.list(query);
    items.value = res.items || [];
    total.value = res.total || 0;
  } catch (error) {
    console.error('[feedback] list failed', error);
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.page = 1;
  void load();
}

function openDetail(row: UserFeedback): void {
  current.value = row;
  detailVisible.value = true;
}

async function update(row: UserFeedback | null, status: 'resolved' | 'ignored'): Promise<void> {
  if (!row) return;
  try {
    await feedbackAdminApi.updateStatus(row.feedbackId, status);
    ElMessage.success('已更新处理状态');
    detailVisible.value = false;
    await load();
  } catch (error) {
    console.error('[feedback] update failed', error);
  }
}

onMounted(load);
</script>

<style scoped>
.filters { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
.pager { margin-top: 14px; display: flex; justify-content: flex-end; }
.content-cell { font-size: 13px; line-height: 1.5; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 360px; }
.muted { font-size: 11px; color: var(--ink3); }
.mono { font-variant-numeric: tabular-nums; margin-top: 4px; }
.detail-meta { font-size: 12px; color: var(--ink2); margin-bottom: 16px; }
.detail-label { font-size: 12px; font-weight: 600; color: var(--ink2); margin: 14px 0 6px; }
.detail-content { background: var(--bg2, #f7f7f7); border-radius: 8px; padding: 12px; font-size: 13px; line-height: 1.7; white-space: pre-wrap; word-break: break-all; }
.detail-contact { font-size: 13px; color: var(--ink1); }
</style>
