<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>结算与提现</h2>
        <p>按结算单汇总已确认收入，提现门槛 100 元，申请后由平台审批打款（G5 / Z5）。</p>
      </div>
      <el-button type="primary" :disabled="summary.availableCent < THRESHOLD_CENT" @click="openWithdrawal">
        申请提现
      </el-button>
    </div>

    <div class="summary-grid">
      <div class="stat-card highlight">
        <span class="stat-label">可提现余额</span>
        <span class="stat-value">{{ money(summary.availableCent) }}</span>
        <span class="stat-hint">已确认 + 已打款净额 - 提现处理中</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">已确认收入</span>
        <span class="stat-value">{{ money(summary.confirmedAmountCent) }}</span>
        <span class="stat-hint">待财务打款</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">已打款净额</span>
        <span class="stat-value">{{ money(summary.paidAmountCent) }}</span>
        <span class="stat-hint">已结算并扣除已打款提现</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">提现处理中</span>
        <span class="stat-value">{{ money(summary.pendingWithdrawalCent) }}</span>
        <span class="stat-hint">审批中 / 待打款</span>
      </div>
    </div>

    <el-card shadow="never" class="block">
      <div class="block-head">
        <div class="strong">收入构成</div>
        <div class="muted-row">
          <span>流水 {{ money(summary.grossAmountCent) }}</span>
          <span>平台服务费 {{ money(summary.platformFeeCent) }}</span>
          <span>应得合计 {{ money(summary.counselorAmountCent) }}</span>
        </div>
      </div>
    </el-card>

    <el-card shadow="never" class="block">
      <div class="block-head">
        <div class="strong">结算单</div>
        <el-button size="small" @click="loadAll">刷新</el-button>
      </div>
      <el-table v-loading="settlementLoading" :data="settlements" stripe>
        <el-table-column label="结算单号" min-width="170" prop="settlementNo" />
        <el-table-column label="结算周期" min-width="190">
          <template #default="{ row }">{{ formatDay(row.periodStart) }} ~ {{ formatDay(row.periodEnd) }}</template>
        </el-table-column>
        <el-table-column label="订单数" width="80" prop="orderCount" />
        <el-table-column label="流水" width="110">
          <template #default="{ row }">{{ money(row.grossAmountCent) }}</template>
        </el-table-column>
        <el-table-column label="平台服务费" width="110">
          <template #default="{ row }">{{ money(row.platformFeeCent) }}</template>
        </el-table-column>
        <el-table-column label="应得" width="110">
          <template #default="{ row }">
            <span class="strong">{{ money(row.counselorAmountCent) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="settlementTone(row.status)">{{ settlementText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="160">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无结算单，完成咨询订单并确认后将自动生成" :image-size="64" />
        </template>
      </el-table>
    </el-card>

    <el-card shadow="never" class="block">
      <div class="block-head">
        <div class="strong">提现记录</div>
        <span class="muted">提现门槛 {{ money(THRESHOLD_CENT) }}</span>
      </div>
      <el-table v-loading="withdrawalLoading" :data="withdrawals" stripe>
        <el-table-column label="提现单号" min-width="170" prop="withdrawalNo" />
        <el-table-column label="金额" width="110">
          <template #default="{ row }">
            <span class="strong">{{ money(row.amountCent) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="手续费" width="90">
          <template #default="{ row }">{{ money(row.feeCent) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="withdrawalTone(row.status)">{{ withdrawalText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="160">
          <template #default="{ row }">{{ row.remark || '—' }}</template>
        </el-table-column>
        <el-table-column label="申请时间" width="160">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无提现记录" :image-size="64" />
        </template>
      </el-table>
    </el-card>

    <el-dialog v-model="withdrawVisible" title="申请提现" width="440px">
      <el-form label-width="100px">
        <el-form-item label="可提现余额">
          <span class="strong">{{ money(summary.availableCent) }}</span>
        </el-form-item>
        <el-form-item label="提现金额（元）" required>
          <el-input-number
            v-model="withdrawForm.amountYuan"
            :min="THRESHOLD_CENT / 100"
            :max="summary.availableCent / 100"
            :precision="2"
            :step="100"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="收款账户" required>
          <el-input v-model="withdrawForm.bankAccount" maxlength="64" placeholder="银行卡号或收款账号，加密存储" />
        </el-form-item>
        <el-alert
          type="info"
          :closable="false"
          show-icon
          title="提现申请提交后由平台审批打款，审批期间金额冻结不可重复申请"
        />
      </el-form>
      <template #footer>
        <el-button @click="withdrawVisible = false">取消</el-button>
        <el-button type="primary" :loading="withdrawSaving" @click="submitWithdrawal">提交申请</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import { settlementApi, type Settlement, type SettlementSummary, type Withdrawal } from '@/api/business';
import { formatDay, formatTime, money } from '@/utils/format';

const THRESHOLD_CENT = 10_000;

const settlementLoading = ref(false);
const settlements = ref<Settlement[]>([]);
const summary = ref<SettlementSummary>({
  grossAmountCent: 0,
  platformFeeCent: 0,
  counselorAmountCent: 0,
  confirmedAmountCent: 0,
  paidAmountCent: 0,
  pendingWithdrawalCent: 0,
  availableCent: 0,
});

const withdrawalLoading = ref(false);
const withdrawals = ref<Withdrawal[]>([]);
const withdrawVisible = ref(false);
const withdrawSaving = ref(false);
const withdrawForm = reactive({ amountYuan: THRESHOLD_CENT / 100, bankAccount: '' });

const settlementText = (status: string) => ({ pending: '待确认', confirmed: '已确认', paid: '已打款' })[status] ?? status;
const settlementTone = (status: string) => {
  if (status === 'paid') return 'success';
  if (status === 'confirmed') return 'warning';
  return 'info';
};
const withdrawalText = (status: string) =>
  ({ pending: '审批中', approved: '待打款', paid: '已打款', rejected: '已驳回' })[status] ?? status;
const withdrawalTone = (status: string) => {
  if (status === 'paid') return 'success';
  if (status === 'rejected') return 'danger';
  if (status === 'approved') return 'warning';
  return 'info';
};

async function loadSettlements(): Promise<void> {
  settlementLoading.value = true;
  try {
    const result = await settlementApi.settlements();
    settlements.value = result.items;
    summary.value = result.summary;
  } catch {
    // ignore
  } finally {
    settlementLoading.value = false;
  }
}

async function loadWithdrawals(): Promise<void> {
  withdrawalLoading.value = true;
  try {
    withdrawals.value = await settlementApi.withdrawals();
  } catch {
    // ignore
  } finally {
    withdrawalLoading.value = false;
  }
}

async function loadAll(): Promise<void> {
  await Promise.all([loadSettlements(), loadWithdrawals()]);
}

function openWithdrawal(): void {
  if (summary.value.availableCent < THRESHOLD_CENT) {
    ElMessage.warning('可提现余额不足 100 元');
    return;
  }
  withdrawForm.amountYuan = summary.value.availableCent / 100;
  withdrawForm.bankAccount = '';
  withdrawVisible.value = true;
}

async function submitWithdrawal(): Promise<void> {
  const amountCent = Math.round(withdrawForm.amountYuan * 100);
  if (amountCent < THRESHOLD_CENT) {
    ElMessage.warning('提现金额不得低于 100 元');
    return;
  }
  if (amountCent > summary.value.availableCent) {
    ElMessage.warning('提现金额超过可提现余额');
    return;
  }
  if (!withdrawForm.bankAccount.trim()) {
    ElMessage.warning('请填写收款账户');
    return;
  }
  withdrawSaving.value = true;
  try {
    await settlementApi.createWithdrawal({ amountCent, bankAccount: withdrawForm.bankAccount.trim() });
    ElMessage.success('提现申请已提交，等待平台审批');
    withdrawVisible.value = false;
    await loadAll();
  } catch {
    // ignore
  } finally {
    withdrawSaving.value = false;
  }
}

onMounted(() => {
  void loadAll();
});
</script>

<style scoped>
.page {
  max-width: 1120px;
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

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 14px;
}

.stat-card {
  background: #fff;
  border-radius: var(--radius);
  box-shadow: var(--shadow-s);
  padding: 16px 18px;
  display: grid;
  gap: 6px;
}

.stat-card.highlight {
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-deep) 100%);
  color: #fff;
}

.stat-card.highlight .stat-label,
.stat-card.highlight .stat-hint {
  color: rgba(255, 255, 255, 0.82);
}

.stat-label {
  font-size: 12px;
  color: var(--ink2);
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.stat-hint {
  font-size: 11px;
  color: var(--ink3);
}

.block {
  margin-bottom: 14px;
}

.block-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.muted-row {
  display: flex;
  gap: 20px;
  font-size: 12px;
  color: var(--ink2);
}

.strong {
  font-weight: 600;
}

.muted {
  font-size: 11px;
  color: var(--ink3);
}
</style>
