<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>订单与交易</h2>
        <p>订单支付 → 履约权益 → 退款审批 → 分账结算 → 提现打款（C3 / O3 / G5）。</p>
      </div>
      <el-button @click="exportOrders">导出订单 CSV</el-button>
    </div>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="订单" name="orders">
        <el-card shadow="never">
          <div class="filters">
            <el-input v-model="query.keyword" placeholder="订单号 / 标题 / 用户" clearable style="width: 230px" @keyup.enter="search" />
            <el-select v-model="query.status" placeholder="订单状态" clearable style="width: 140px">
              <el-option v-for="item in ORDER_STATUS" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-date-picker v-model="range" type="daterange" start-placeholder="开始日期" end-placeholder="结束日期" value-format="YYYY-MM-DD" style="width: 250px" />
            <el-button type="primary" @click="search">查询</el-button>
            <el-button @click="load">刷新</el-button>
          </div>

          <el-table v-loading="loading" :data="items" stripe>
            <el-table-column label="订单" min-width="200">
              <template #default="{ row }">
                <div class="strong">{{ row.title }}</div>
                <div class="muted mono">{{ row.orderNo }}</div>
              </template>
            </el-table-column>
            <el-table-column label="实付" width="110">
              <template #default="{ row }">
                <div class="strong">{{ money(row.payAmountCent) }}</div>
                <div v-if="row.discountCent > 0" class="muted">优惠 {{ money(row.discountCent) }}</div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="105">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="orderTone(row.status)">{{ orderText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="渠道" width="110">
              <template #default="{ row }">{{ row.channelId ? '渠道归因' : '自然流量' }}</template>
            </el-table-column>
            <el-table-column label="活动码" prop="marketingCode" width="110">
              <template #default="{ row }">{{ row.marketingCode || '—' }}</template>
            </el-table-column>
            <el-table-column label="创建时间" width="155">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openOrder(row)">详情</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" layout="total, prev, pager, next" @current-change="load" />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="分账结算" name="settlements">
        <el-card shadow="never">
          <div class="filters">
            <el-select v-model="settleQuery.status" placeholder="结算状态" clearable style="width: 130px">
              <el-option label="待确认" value="pending" />
              <el-option label="已确认" value="confirmed" />
              <el-option label="已打款" value="paid" />
            </el-select>
            <el-button type="primary" @click="loadSettlements">查询</el-button>
            <el-button v-perm="'settlement:manage'" type="success" @click="generateVisible = true">生成结算单</el-button>
            <el-button @click="exportSettlements">导出对账</el-button>
          </div>

          <el-table v-loading="settleLoading" :data="settleItems" stripe>
            <el-table-column label="结算单号" prop="settlementNo" min-width="170" />
            <el-table-column label="咨询师" prop="counselorId" min-width="140" />
            <el-table-column label="周期" min-width="190">
              <template #default="{ row }">{{ formatTime(row.periodStart) }} ~ {{ formatTime(row.periodEnd) }}</template>
            </el-table-column>
            <el-table-column label="订单数" prop="orderCount" width="80" />
            <el-table-column label="流水" width="110">
              <template #default="{ row }">{{ money(row.grossAmountCent) }}</template>
            </el-table-column>
            <el-table-column label="平台费" width="100">
              <template #default="{ row }">{{ money(row.platformFeeCent) }}</template>
            </el-table-column>
            <el-table-column label="咨询师应得" width="115">
              <template #default="{ row }">{{ money(row.counselorAmountCent) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="95">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="settleTone(row.status)">{{ settleText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{ row }">
                <el-button v-if="row.status === 'pending'" v-perm="'settlement:manage'" link type="primary" size="small" @click="confirmSettlement(row)">确认</el-button>
                <el-button v-if="row.status === 'confirmed'" v-perm="'settlement:manage'" link type="success" size="small" @click="paySettlement(row)">标记打款</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination v-model:current-page="settleQuery.page" v-model:page-size="settleQuery.pageSize" :total="settleTotal" layout="total, prev, pager, next" @current-change="loadSettlements" />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="提现审批" name="withdrawals">
        <el-card shadow="never">
          <div class="filters">
            <el-select v-model="withdrawQuery.status" placeholder="提现状态" clearable style="width: 130px">
              <el-option label="待审批" value="pending" />
              <el-option label="已通过" value="approved" />
              <el-option label="已打款" value="paid" />
              <el-option label="已驳回" value="rejected" />
            </el-select>
            <el-button type="primary" @click="loadWithdrawals">查询</el-button>
          </div>

          <el-table v-loading="withdrawLoading" :data="withdrawItems" stripe>
            <el-table-column label="提现单号" prop="withdrawalNo" min-width="170" />
            <el-table-column label="咨询师" prop="counselorId" min-width="140" />
            <el-table-column label="金额" width="110">
              <template #default="{ row }">{{ money(row.amountCent) }}</template>
            </el-table-column>
            <el-table-column label="手续费" width="95">
              <template #default="{ row }">{{ money(row.feeCent) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="95">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="withdrawTone(row.status)">{{ withdrawText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="申请时间" width="155">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="170" fixed="right">
              <template #default="{ row }">
                <template v-if="row.status === 'pending'">
                  <el-button v-perm="'settlement:manage'" link type="success" size="small" @click="reviewWithdrawal(row, 'approve')">通过</el-button>
                  <el-button v-perm="'settlement:manage'" link type="danger" size="small" @click="reviewWithdrawal(row, 'reject')">驳回</el-button>
                </template>
                <el-button v-if="row.status === 'approved'" v-perm="'settlement:manage'" link type="primary" size="small" @click="payWithdrawal(row)">标记打款</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination v-model:current-page="withdrawQuery.page" v-model:page-size="withdrawQuery.pageSize" :total="withdrawTotal" layout="total, prev, pager, next" @current-change="loadWithdrawals" />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-drawer v-model="detailVisible" title="订单详情" size="460px">
      <el-descriptions v-if="current" :column="1" border size="small">
        <el-descriptions-item label="订单号">{{ current.orderNo }}</el-descriptions-item>
        <el-descriptions-item label="标题">{{ current.title }}</el-descriptions-item>
        <el-descriptions-item label="商品类型">{{ current.skuType }}</el-descriptions-item>
        <el-descriptions-item label="金额">{{ money(current.amountCent) }}（优惠 {{ money(current.discountCent) }}）</el-descriptions-item>
        <el-descriptions-item label="实付">{{ money(current.payAmountCent) }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ orderText(current.status) }}</el-descriptions-item>
        <el-descriptions-item label="用户 ID">{{ current.userId }}</el-descriptions-item>
        <el-descriptions-item label="履约对象">{{ current.refType ? `${current.refType} / ${current.refId}` : '—' }}</el-descriptions-item>
        <el-descriptions-item label="支付时间">{{ formatTime(current.paidAt) }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{ formatTime(current.createdAt) }}</el-descriptions-item>
      </el-descriptions>
    </el-drawer>

    <el-dialog v-model="generateVisible" title="生成分账结算单" width="440px">
      <el-form label-width="90px">
        <el-form-item label="开始时间"><el-input v-model="generateForm.periodStart" placeholder="2026-11-01 00:00:00" /></el-form-item>
        <el-form-item label="结束时间"><el-input v-model="generateForm.periodEnd" placeholder="2026-11-30 23:59:59" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="generateVisible = false">取消</el-button>
        <el-button type="primary" :loading="generating" @click="generateSettlements">生成</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import {
  downloadText,
  orderAdminApi,
  settlementAdminApi,
  type Order,
  type Settlement,
  type Withdrawal,
} from '@/api/business';
import { formatTime } from '@/utils/format';

const ORDER_STATUS = [
  { value: 'pending_payment', label: '待支付' },
  { value: 'paid', label: '已支付' },
  { value: 'fulfilled', label: '已履约' },
  { value: 'refunding', label: '退款中' },
  { value: 'refunded', label: '已退款' },
  { value: 'cancelled', label: '已取消' },
  { value: 'closed', label: '已关闭' },
];

const activeTab = ref('orders');
const loading = ref(false);
const items = ref<Order[]>([]);
const total = ref(0);
const query = reactive({ keyword: '', status: '', startDate: '', endDate: '', page: 1, pageSize: 20 });
const range = ref<[string, string] | null>(null);

const settleLoading = ref(false);
const settleItems = ref<Settlement[]>([]);
const settleTotal = ref(0);
const settleQuery = reactive({ status: '', page: 1, pageSize: 20 });
const generateVisible = ref(false);
const generating = ref(false);
const generateForm = reactive({ periodStart: '', periodEnd: '' });

const withdrawLoading = ref(false);
const withdrawItems = ref<Withdrawal[]>([]);
const withdrawTotal = ref(0);
const withdrawQuery = reactive({ status: 'pending', page: 1, pageSize: 20 });

const detailVisible = ref(false);
const current = ref<Order | null>(null);

const money = (cent: number) => `¥${(cent / 100).toFixed(2)}`;
const orderText = (status: string) => ORDER_STATUS.find((item) => item.value === status)?.label ?? status;
const orderTone = (status: string) => {
  if (status === 'paid' || status === 'fulfilled') return 'success';
  if (status === 'pending_payment') return 'warning';
  if (status === 'refunding' || status === 'refunded') return 'danger';
  return 'info';
};
const settleText = (status: string) => ({ pending: '待确认', confirmed: '已确认', paid: '已打款' })[status] ?? status;
const settleTone = (status: string) => (status === 'paid' ? 'success' : status === 'confirmed' ? 'primary' : 'warning');
const withdrawText = (status: string) =>
  ({ pending: '待审批', approved: '已通过', paid: '已打款', rejected: '已驳回' })[status] ?? status;
const withdrawTone = (status: string) => {
  if (status === 'paid' || status === 'approved') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'rejected') return 'danger';
  return 'info';
};

const dateParams = computed(() => ({
  startDate: range.value?.[0] ?? '',
  endDate: range.value?.[1] ?? '',
}));

async function load(): Promise<void> {
  loading.value = true;
  try {
    const result = await orderAdminApi.list({ ...query, ...dateParams.value });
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

function openOrder(row: Order): void {
  current.value = row;
  detailVisible.value = true;
}

async function exportOrders(): Promise<void> {
  try {
    const result = await orderAdminApi.exportOrders({ ...query, ...dateParams.value });
    downloadText(result.fileName, result.content);
  } catch {
    // ignore
  }
}

async function loadSettlements(): Promise<void> {
  settleLoading.value = true;
  try {
    const result = await settlementAdminApi.list({ ...settleQuery });
    settleItems.value = result.items;
    settleTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    settleLoading.value = false;
  }
}

async function generateSettlements(): Promise<void> {
  if (!generateForm.periodStart || !generateForm.periodEnd) {
    ElMessage.warning('请填写结算周期');
    return;
  }
  generating.value = true;
  try {
    const result = await settlementAdminApi.generate({ ...generateForm });
    ElMessage.success(`已生成 ${result.created ?? 0} 张结算单`);
    generateVisible.value = false;
    await loadSettlements();
  } catch {
    // ignore
  } finally {
    generating.value = false;
  }
}

async function confirmSettlement(row: Settlement): Promise<void> {
  try {
    await settlementAdminApi.confirm(row.settlementId);
    ElMessage.success('已确认');
    await loadSettlements();
  } catch {
    // ignore
  }
}

async function paySettlement(row: Settlement): Promise<void> {
  try {
    await ElMessageBox.confirm('确认已向咨询师打款？该操作会更新结算状态并通知咨询师。', '标记打款', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await settlementAdminApi.markPaid(row.settlementId);
    ElMessage.success('已标记打款');
    await loadSettlements();
  } catch {
    // ignore
  }
}

async function exportSettlements(): Promise<void> {
  try {
    const result = await settlementAdminApi.exportSettlements({ ...settleQuery });
    downloadText(result.fileName, result.content);
  } catch {
    // ignore
  }
}

async function loadWithdrawals(): Promise<void> {
  withdrawLoading.value = true;
  try {
    const result = await settlementAdminApi.withdrawals({ ...withdrawQuery });
    withdrawItems.value = result.items;
    withdrawTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    withdrawLoading.value = false;
  }
}

async function reviewWithdrawal(row: Withdrawal, action: 'approve' | 'reject'): Promise<void> {
  try {
    let remark = '';
    if (action === 'reject') {
      const result = await ElMessageBox.prompt('请填写驳回原因', '驳回提现', { inputType: 'textarea' });
      remark = result.value;
      await settlementAdminApi.rejectWithdrawal(row.withdrawalId, remark);
      ElMessage.success('已驳回');
    } else {
      await settlementAdminApi.approveWithdrawal(row.withdrawalId);
      ElMessage.success('已通过');
    }
    await loadWithdrawals();
  } catch {
    // cancel or request error
  }
}

async function payWithdrawal(row: Withdrawal): Promise<void> {
  try {
    await ElMessageBox.confirm('确认已打款？', '标记打款', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await settlementAdminApi.paidWithdrawal(row.withdrawalId);
    ElMessage.success('已标记打款');
    await loadWithdrawals();
  } catch {
    // ignore
  }
}

onMounted(() => {
  void load();
  void loadSettlements();
  void loadWithdrawals();
});
</script>

<style scoped>
.page {
  max-width: 1180px;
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
  flex-wrap: wrap;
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
