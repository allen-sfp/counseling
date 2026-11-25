<template>
  <div class="dashboard">
    <div class="page-head">
      <div>
        <h2>数据大盘</h2>
        <p>笔记曝光 → 授权登录 → 测评 → 下单 → 支付的统一埋点口径（G-33 / O4）。</p>
      </div>
      <el-radio-group v-model="days" size="small" @change="load">
        <el-radio-button :value="7">近 7 天</el-radio-button>
        <el-radio-button :value="30">近 30 天</el-radio-button>
        <el-radio-button :value="90">近 90 天</el-radio-button>
      </el-radio-group>
    </div>

    <div v-loading="loading" class="stack">
      <div class="metrics">
        <el-card shadow="never" class="metric">
          <div class="metric-t">支付金额</div>
          <div class="metric-v">{{ money(data?.northStar.paidAmountCent ?? 0) }}</div>
          <div class="metric-d">支付订单 {{ data?.northStar.paidOrders ?? 0 }} 笔 · 付费用户 {{ data?.northStar.paidUsers ?? 0 }}</div>
        </el-card>
        <el-card shadow="never" class="metric">
          <div class="metric-t">复购用户</div>
          <div class="metric-v">{{ data?.northStar.repurchaseUsers ?? 0 }}</div>
          <div class="metric-d">复购率 {{ pct(data?.northStar.repurchaseRate) }}</div>
        </el-card>
        <el-card shadow="never" class="metric">
          <div class="metric-t">新增测评</div>
          <div class="metric-v">{{ data?.northStar.newAssessments ?? 0 }}</div>
          <div class="metric-d">高风险 {{ data?.supply.assessments.highRisk ?? 0 }} · 待解读 {{ data?.supply.assessments.pendingInterpretation ?? 0 }}</div>
        </el-card>
        <el-card shadow="never" class="metric">
          <div class="metric-t">新增线索</div>
          <div class="metric-v">{{ data?.northStar.newLeads ?? 0 }}</div>
          <div class="metric-d">笔记回填线索合计</div>
        </el-card>
      </div>

      <div class="two-col">
        <el-card shadow="never">
          <template #header><div class="card-head">北极星漏斗</div></template>
          <div class="funnel">
            <div v-for="stage in data?.funnel ?? []" :key="stage.stage" class="funnel-row">
              <div class="funnel-label">{{ stage.label }}</div>
              <div class="funnel-bar">
                <div class="funnel-fill" :style="{ width: barWidth(stage.count, maxFunnel) }" />
              </div>
              <div class="funnel-num">{{ stage.count }}</div>
              <div class="funnel-rate">{{ stage.rateFromPrev === null ? '—' : `${stage.rateFromPrev}%` }}</div>
            </div>
          </div>
        </el-card>

        <el-card shadow="never">
          <template #header><div class="card-head">付费子漏斗（P4）</div></template>
          <el-table :data="data?.paidFunnel ?? []" size="small">
            <el-table-column label="环节" prop="label" width="110" />
            <el-table-column label="数量" prop="count" width="90" />
            <el-table-column label="环节转化">
              <template #default="{ row }">
                <el-tag v-if="row.rateFromPrev !== null" size="small" effect="plain">{{ row.rateFromPrev }}%</el-tag>
                <span v-else class="muted">—</span>
              </template>
            </el-table-column>
          </el-table>
          <div class="supply">
            <div class="supply-item"><span>咨询师供给</span><b>{{ data?.supply.counselors.active ?? 0 }} / {{ data?.supply.counselors.total ?? 0 }}</b></div>
            <div class="supply-item"><span>待审核入驻</span><b>{{ data?.supply.counselors.pendingReview ?? 0 }}</b></div>
            <div class="supply-item"><span>今日预约</span><b>{{ data?.supply.appointments.today ?? 0 }}</b></div>
            <div class="supply-item"><span>未来 7 天预约</span><b>{{ data?.supply.appointments.upcoming7d ?? 0 }}</b></div>
            <div class="supply-item"><span>履约完成率</span><b>{{ pct(data?.supply.appointments.completionRate) }}</b></div>
            <div class="supply-item"><span>取消率</span><b>{{ pct(data?.supply.appointments.cancelRate) }}</b></div>
          </div>
        </el-card>
      </div>

      <el-card shadow="never">
        <template #header>
          <div class="card-head-row">
            <span class="card-head">渠道 ROI（G-34）</span>
            <span class="muted">ROI =（产值 − 成本）/ 成本；未配置成本的渠道不计算</span>
          </div>
        </template>
        <el-table :data="data?.roi.items ?? []" size="small" stripe>
          <el-table-column label="渠道" min-width="160">
            <template #default="{ row }">
              <div class="strong">{{ row.name }}</div>
              <div class="muted mono">{{ row.code }}</div>
            </template>
          </el-table-column>
          <el-table-column label="点击" prop="clickCount" width="80" />
          <el-table-column label="授权" prop="registerCount" width="80" />
          <el-table-column label="测评" prop="assessmentCount" width="80" />
          <el-table-column label="下单" prop="orderCount" width="80" />
          <el-table-column label="产值" width="110">
            <template #default="{ row }">{{ money(row.payAmountCent) }}</template>
          </el-table-column>
          <el-table-column label="成本" width="110">
            <template #default="{ row }">{{ money(row.costCent) }}</template>
          </el-table-column>
          <el-table-column label="ROI" width="100">
            <template #default="{ row }">
              <el-tag v-if="row.roi !== null" size="small" :type="row.roi >= 0 ? 'success' : 'danger'" effect="plain">
                {{ row.roi }}%
              </el-tag>
              <el-tag v-else size="small" type="info" effect="plain">未配置</el-tag>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <el-card shadow="never">
        <template #header>
          <div class="card-head-row">
            <span class="card-head">笔记维度（X5-03）</span>
            <span class="muted">授权 / 测评 / 下单 / 付费转化；归因缺失已标记</span>
          </div>
        </template>
        <el-table :data="data?.notes ?? []" size="small" max-height="360">
          <el-table-column label="笔记" min-width="220">
            <template #default="{ row }">
              <div class="strong">{{ row.title }}</div>
              <div class="muted mono">{{ row.channelCode || '无渠道码' }}</div>
            </template>
          </el-table-column>
          <el-table-column label="曝光" prop="views" width="80" />
          <el-table-column label="线索" prop="leads" width="70" />
          <el-table-column label="授权" prop="registerCount" width="70" />
          <el-table-column label="测评" prop="assessmentCount" width="70" />
          <el-table-column label="下单" prop="orderCount" width="70" />
          <el-table-column label="付费转化" width="95">
            <template #default="{ row }">{{ pct(row.paidConversion) }}</template>
          </el-table-column>
          <el-table-column label="产值" width="110">
            <template #default="{ row }">{{ money(row.payAmountCent) }}</template>
          </el-table-column>
          <el-table-column label="ROI" width="90">
            <template #default="{ row }">{{ row.roi === null ? '—' : `${row.roi}%` }}</template>
          </el-table-column>
          <el-table-column label="归因" width="90">
            <template #default="{ row }">
              <el-tag v-if="row.attributionMissing" size="small" type="warning" effect="plain">缺失</el-tag>
              <el-tag v-else size="small" type="success" effect="plain">正常</el-tag>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <el-card shadow="never">
        <template #header><div class="card-head">每日趋势</div></template>
        <div class="trend">
          <div v-for="row in data?.trend ?? []" :key="row.date" class="trend-col">
            <div class="trend-bars">
              <div class="trend-bar amount" :style="{ height: trendHeight(row.paidAmountCent, 'amount') }" />
              <div class="trend-bar orders" :style="{ height: trendHeight(row.paidOrders, 'orders') }" />
            </div>
            <div class="trend-date">{{ row.date.slice(5) }}</div>
          </div>
        </div>
        <div class="legend">
          <span><i class="dot amount" />支付金额</span>
          <span><i class="dot orders" />支付订单</span>
          <span class="muted">测评数：{{ totalTrendAssessments }}</span>
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { dashboardApi, type DashboardOverview } from '@/api/business';

const days = ref(30);
const loading = ref(false);
const data = ref<DashboardOverview | null>(null);

const maxFunnel = computed(() => Math.max(1, ...(data.value?.funnel ?? []).map((stage) => stage.count)));
const maxAmount = computed(() => Math.max(1, ...(data.value?.trend ?? []).map((row) => row.paidAmountCent)));
const maxOrders = computed(() => Math.max(1, ...(data.value?.trend ?? []).map((row) => row.paidOrders)));
const totalTrendAssessments = computed(() => (data.value?.trend ?? []).reduce((sum, row) => sum + row.assessments, 0));

const money = (cent: number) => `¥${(cent / 100).toFixed(2)}`;
const pct = (value: number | null | undefined) => (value === null || value === undefined ? '—' : `${value}%`);
const barWidth = (count: number, max: number) => `${Math.max(count > 0 ? 2 : 0, (count / max) * 100)}%`;
const trendHeight = (value: number, kind: 'amount' | 'orders') => {
  const max = kind === 'amount' ? maxAmount.value : maxOrders.value;
  return `${Math.max(value > 0 ? 3 : 0, (value / max) * 100)}%`;
};

async function load(): Promise<void> {
  loading.value = true;
  try {
    data.value = await dashboardApi.overview(days.value);
  } catch {
    // 统一错误提示由 request 层完成
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.dashboard {
  max-width: 1200px;
  margin: 0 auto;
}

.page-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 16px;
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

.stack {
  display: grid;
  gap: 14px;
}

.metrics {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.metric :deep(.el-card__body) {
  padding: 16px 18px;
}

.metric-t {
  font-size: 12px;
  color: var(--ink2);
}

.metric-v {
  font-size: 24px;
  font-weight: 700;
  margin: 4px 0;
  font-variant-numeric: tabular-nums;
}

.metric-d {
  font-size: 11px;
  color: var(--ink3);
}

.two-col {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 14px;
}

.card-head {
  font-weight: 700;
  font-size: 13px;
}

.card-head-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
}

.funnel {
  display: grid;
  gap: 8px;
}

.funnel-row {
  display: grid;
  grid-template-columns: 90px 1fr 70px 54px;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}

.funnel-label {
  color: var(--ink2);
}

.funnel-bar {
  height: 12px;
  background: #f4ece3;
  border-radius: 6px;
  overflow: hidden;
}

.funnel-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--brand), #e8a06e);
  border-radius: 6px;
}

.funnel-num {
  text-align: right;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.funnel-rate {
  text-align: right;
  color: var(--ink3);
}

.supply {
  margin-top: 12px;
  display: grid;
  gap: 8px;
}

.supply-item {
  display: flex;
  justify-content: space-between;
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

.mono {
  font-variant-numeric: tabular-nums;
}

.trend {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 130px;
  padding-top: 8px;
  overflow-x: auto;
}

.trend-col {
  flex: 1 0 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  justify-content: flex-end;
  gap: 4px;
}

.trend-bars {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 100%;
  width: 100%;
  justify-content: center;
}

.trend-bar {
  width: 5px;
  border-radius: 3px 3px 0 0;
}

.trend-bar.amount {
  background: var(--brand);
}

.trend-bar.orders {
  background: #4f7367;
}

.trend-date {
  font-size: 9px;
  color: var(--ink3);
  white-space: nowrap;
}

.legend {
  margin-top: 8px;
  display: flex;
  gap: 16px;
  font-size: 11px;
  color: var(--ink2);
}

.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 5px;
}

.dot.amount {
  background: var(--brand);
}

.dot.orders {
  background: #4f7367;
}

@media (max-width: 1100px) {
  .metrics,
  .two-col {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
