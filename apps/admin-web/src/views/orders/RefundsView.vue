<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>退款审批</h2>
        <p>售后期内可申请；审批通过后发起分账回退，失败转人工（O3 / G5）。</p>
      </div>
    </div>

    <el-card shadow="never">
      <div class="filters">
        <el-select v-model="query.status" placeholder="退款状态" clearable style="width: 140px">
          <el-option v-for="item in REFUND_STATUS" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="load">刷新</el-button>
      </div>

      <el-table v-loading="loading" :data="items" stripe>
        <el-table-column label="退款单" min-width="190">
          <template #default="{ row }">
            <div class="strong mono">{{ row.refundNo }}</div>
            <div class="muted mono">订单 {{ row.orderId }}</div>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="110">
          <template #default="{ row }">{{ money(row.amountCent) }}</template>
        </el-table-column>
        <el-table-column label="原因" min-width="200">
          <template #default="{ row }">{{ row.reason }}</template>
        </el-table-column>
        <el-table-column label="申请人" width="95">
          <template #default="{ row }">{{ applicantText(row.applicantRole) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="tone(row.status)">{{ text(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="申请时间" width="155">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <template v-if="row.status === 'pending'">
              <el-button v-perm="'refund:approve'" link type="success" size="small" @click="review(row, 'approve')">通过</el-button>
              <el-button v-perm="'refund:approve'" link type="danger" size="small" @click="review(row, 'reject')">驳回</el-button>
            </template>
            <span v-else class="muted">{{ row.reviewRemark || '—' }}</span>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" layout="total, prev, pager, next" @current-change="load" />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import { orderAdminApi, type Refund } from '@/api/business';
import { formatTime } from '@/utils/format';

const REFUND_STATUS = [
  { value: 'pending', label: '待审批' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已驳回' },
  { value: 'processing', label: '退款中' },
  { value: 'success', label: '退款成功' },
  { value: 'failed', label: '退款失败' },
  { value: 'manual', label: '转人工' },
];

const loading = ref(false);
const items = ref<Refund[]>([]);
const total = ref(0);
const query = reactive({ status: 'pending', page: 1, pageSize: 20 });

const money = (cent: number) => `¥${(cent / 100).toFixed(2)}`;
const text = (status: string) => REFUND_STATUS.find((item) => item.value === status)?.label ?? status;
const tone = (status: string) => {
  if (status === 'success' || status === 'approved') return 'success';
  if (status === 'pending' || status === 'processing') return 'warning';
  if (status === 'rejected' || status === 'failed' || status === 'manual') return 'danger';
  return 'info';
};
const applicantText = (role: string) => ({ client: '来访者', counselor: '咨询师', operator: '运营' })[role] ?? role;

async function load(): Promise<void> {
  loading.value = true;
  try {
    const result = await orderAdminApi.refunds({ ...query });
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

async function review(row: Refund, action: 'approve' | 'reject'): Promise<void> {
  try {
    const remark = await ElMessageBox.prompt(
      action === 'approve' ? '确认通过退款申请？将发起分账回退并通知用户。' : '请填写驳回原因',
      action === 'approve' ? '通过退款' : '驳回退款',
      { inputType: 'textarea', inputValidator: action === 'reject' ? (value) => (value && value.trim() ? true : '驳回原因不能为空') : undefined },
    );
    if (action === 'approve') {
      await orderAdminApi.approveRefund(row.refundId, remark.value || undefined);
      ElMessage.success('已通过退款');
    } else {
      await orderAdminApi.rejectRefund(row.refundId, remark.value);
      ElMessage.success('已驳回');
    }
    await load();
  } catch {
    // cancel or request error
  }
}

onMounted(load);
</script>

<style scoped>
.page {
  max-width: 1100px;
  margin: 0 auto;
}

.page-head {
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
