<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>渠道与归因</h2>
        <p>渠道短码 → 落地页 → 注册 → 测评 → 支付；ROI = 实收金额 / 渠道成本（G-08 / O4）。</p>
      </div>
      <el-button v-perm="'channel:manage'" type="primary" @click="openCreate">新建渠道码</el-button>
    </div>

    <el-card shadow="never" class="funnel-card">
      <template #header>
        <div class="card-head">
          <span class="card-title">全站转化漏斗（累计）</span>
          <el-button link type="primary" @click="loadAll">刷新</el-button>
        </div>
      </template>
      <div v-loading="funnelLoading" class="funnel">
        <div v-for="stage in funnelStages" :key="stage.key" class="funnel-stage">
          <div class="funnel-label">{{ stage.label }}</div>
          <div class="funnel-value">{{ stage.value }}</div>
          <div class="funnel-rate">{{ stage.rate }}</div>
        </div>
      </div>
      <div class="funnel-foot">
        累计实收 <strong>{{ money(funnel?.payAmountCent ?? 0) }}</strong> · 点击→注册 {{ percent(funnel?.rates.clickToRegister) }} · 注册→测评
        {{ percent(funnel?.rates.registerToAssessment) }} · 测评→支付 {{ percent(funnel?.rates.assessmentToPay) }}
      </div>
    </el-card>

    <el-tabs v-model="activeTab" class="tabs">
      <el-tab-pane label="渠道 ROI" name="roi">
        <el-card shadow="never">
          <el-table v-loading="roiLoading" :data="roiItems" stripe>
            <el-table-column label="渠道" min-width="170">
              <template #default="{ row }">
                <div class="strong">{{ row.name }}</div>
                <div class="muted mono">{{ row.code }}</div>
              </template>
            </el-table-column>
            <el-table-column label="点击" prop="clickCount" width="80" />
            <el-table-column label="注册" width="90">
              <template #default="{ row }">
                <span>{{ row.registerCount }}</span>
                <span class="muted"> / {{ percent(row.registerRate) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="测评" prop="assessmentCount" width="80" />
            <el-table-column label="订单" width="90">
              <template #default="{ row }">
                <span>{{ row.orderCount }}</span>
                <span class="muted"> / {{ percent(row.orderRate) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="实收" width="110">
              <template #default="{ row }">{{ money(row.payAmountCent) }}</template>
            </el-table-column>
            <el-table-column label="成本" width="100">
              <template #default="{ row }">{{ money(row.costCent) }}</template>
            </el-table-column>
            <el-table-column label="客单价" width="100">
              <template #default="{ row }">{{ money(row.avgOrderCent) }}</template>
            </el-table-column>
            <el-table-column label="ROI" width="100">
              <template #default="{ row }">
                <el-tag v-if="row.roi !== null" size="small" effect="plain" :type="row.roi >= 1 ? 'success' : 'danger'">
                  {{ row.roi.toFixed(2) }}
                </el-tag>
                <span v-else class="muted">未配置成本</span>
              </template>
            </el-table-column>
          </el-table>
          <div class="totals">
            <span>合计：实收 <strong>{{ money(roiTotals?.payAmountCent ?? 0) }}</strong></span>
            <span>成本 <strong>{{ money(roiTotals?.costCent ?? 0) }}</strong></span>
            <span>ROI <strong>{{ roiTotals?.roi !== null && roiTotals?.roi !== undefined ? roiTotals.roi.toFixed(2) : '—' }}</strong></span>
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="渠道管理" name="channels">
        <el-card shadow="never">
          <div class="filters">
            <el-input v-model="query.keyword" placeholder="名称 / 短码" clearable style="width: 200px" @keyup.enter="search" />
            <el-select v-model="query.type" placeholder="类型" clearable style="width: 120px">
              <el-option v-for="item in CHANNEL_TYPES" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-select v-model="query.status" placeholder="状态" clearable style="width: 110px">
              <el-option label="启用" value="active" />
              <el-option label="暂停" value="paused" />
            </el-select>
            <el-button type="primary" @click="search">查询</el-button>
            <el-button @click="loadChannels">刷新</el-button>
          </div>

          <el-table v-loading="channelLoading" :data="channels" stripe>
            <el-table-column label="渠道" min-width="180">
              <template #default="{ row }">
                <div class="strong">{{ row.name }}</div>
                <div class="muted mono">{{ row.code }}</div>
              </template>
            </el-table-column>
            <el-table-column label="类型" width="100">
              <template #default="{ row }">{{ typeText(row.type) }}</template>
            </el-table-column>
            <el-table-column label="落地" width="130">
              <template #default="{ row }">{{ landingText(row.landingType) }}</template>
            </el-table-column>
            <el-table-column label="关联笔记" width="120">
              <template #default="{ row }">
                <span class="mono">{{ row.noteId || '—' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="成本" width="100">
              <template #default="{ row }">{{ money(row.costCent) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="row.status === 'active' ? 'success' : 'info'">
                  {{ row.status === 'active' ? '启用' : '暂停' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="创建时间" width="155">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }">
                <el-button v-perm="'channel:manage'" link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" layout="total, prev, pager, next" @current-change="loadChannels" />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑渠道' : '新建渠道码'" width="480px">
      <el-form label-width="90px">
        <el-form-item label="名称" required>
          <el-input v-model="form.name" maxlength="128" placeholder="如：小红书-焦虑选题" />
        </el-form-item>
        <el-form-item v-if="!editing" label="类型">
          <el-select v-model="form.type" style="width: 100%">
            <el-option v-for="item in CHANNEL_TYPES" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="落地页">
          <el-select v-model="form.landingType" style="width: 100%">
            <el-option label="量表测评" value="assessment" />
            <el-option label="通用落地页" value="landing" />
            <el-option label="咨询服务" value="service" />
          </el-select>
        </el-form-item>
        <el-form-item label="落地对象">
          <el-input v-model="form.landingRef" placeholder="量表/服务 ID（选填）" />
        </el-form-item>
        <el-form-item label="关联笔记">
          <el-input v-model="form.noteId" placeholder="小红书笔记 ID（选填）" :disabled="!!editing" />
        </el-form-item>
        <el-form-item label="渠道成本">
          <el-input-number v-model="costYuan" :min="0" :precision="2" :step="50" style="width: 100%" />
          <div class="muted">单位：元，用于计算 ROI</div>
        </el-form-item>
        <el-form-item v-if="editing" label="状态">
          <el-radio-group v-model="form.status">
            <el-radio value="active">启用</el-radio>
            <el-radio value="paused">暂停</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import {
  growthAdminApi,
  type Channel,
  type ChannelRoi,
  type FunnelView,
} from '@/api/business';
import { formatTime } from '@/utils/format';

const CHANNEL_TYPES = [
  { value: 'xhs', label: '小红书' },
  { value: 'douyin', label: '抖音' },
  { value: 'wechat', label: '微信' },
  { value: 'other', label: '其他' },
];

const activeTab = ref('roi');

const funnelLoading = ref(false);
const funnel = ref<FunnelView | null>(null);

const roiLoading = ref(false);
const roiItems = ref<ChannelRoi[]>([]);
const roiTotals = ref<ChannelRoi | null>(null);

const channelLoading = ref(false);
const channels = ref<Channel[]>([]);
const total = ref(0);
const query = reactive({ keyword: '', type: '', status: '', page: 1, pageSize: 20 });

const dialogVisible = ref(false);
const saving = ref(false);
const editing = ref<Channel | null>(null);
const costYuan = ref(0);
const form = reactive({ name: '', type: 'xhs', landingType: 'landing', landingRef: '', noteId: '', status: 'active' });

const money = (cent: number) => `¥${(cent / 100).toFixed(2)}`;
const percent = (value: number | null | undefined) => (value === null || value === undefined ? '—' : `${(value * 100).toFixed(1)}%`);
const typeText = (type: string) => CHANNEL_TYPES.find((item) => item.value === type)?.label ?? type;
const landingText = (type: string) => ({ assessment: '量表测评', landing: '通用落地页', service: '咨询服务' })[type] ?? type;

const funnelStages = computed(() => {
  const data = funnel.value;
  if (!data) return [];
  return [
    { key: 'click', label: '落地页点击', value: data.click, rate: '—' },
    { key: 'register', label: '授权登录', value: data.register, rate: percent(data.rates.clickToRegister) },
    { key: 'start', label: '测评参与', value: data.assessmentStart, rate: '—' },
    { key: 'done', label: '测评完成', value: data.assessmentDone, rate: percent(data.rates.registerToAssessment) },
    { key: 'paid', label: '支付订单', value: data.paidOrder, rate: percent(data.rates.assessmentToPay) },
  ];
});

async function loadFunnel(): Promise<void> {
  funnelLoading.value = true;
  try {
    funnel.value = await growthAdminApi.funnel();
  } catch {
    // ignore
  } finally {
    funnelLoading.value = false;
  }
}

async function loadRoi(): Promise<void> {
  roiLoading.value = true;
  try {
    const result = await growthAdminApi.roi();
    roiItems.value = result.items;
    roiTotals.value = result.totals;
  } catch {
    // ignore
  } finally {
    roiLoading.value = false;
  }
}

async function loadChannels(): Promise<void> {
  channelLoading.value = true;
  try {
    const result = await growthAdminApi.channels({ ...query });
    channels.value = result.items;
    total.value = result.total;
  } catch {
    // ignore
  } finally {
    channelLoading.value = false;
  }
}

function loadAll(): void {
  void loadFunnel();
  void loadRoi();
  void loadChannels();
}

function search(): void {
  query.page = 1;
  void loadChannels();
}

function openCreate(): void {
  editing.value = null;
  form.name = '';
  form.type = 'xhs';
  form.landingType = 'landing';
  form.landingRef = '';
  form.noteId = '';
  form.status = 'active';
  costYuan.value = 0;
  dialogVisible.value = true;
}

function openEdit(row: Channel): void {
  editing.value = row;
  form.name = row.name;
  form.type = row.type;
  form.landingType = row.landingType;
  form.landingRef = '';
  form.noteId = row.noteId ?? '';
  form.status = row.status;
  costYuan.value = row.costCent / 100;
  dialogVisible.value = true;
}

async function save(): Promise<void> {
  if (!form.name.trim()) {
    ElMessage.warning('请填写渠道名称');
    return;
  }
  saving.value = true;
  try {
    if (editing.value) {
      await growthAdminApi.updateChannel(editing.value.channelId, {
        name: form.name.trim(),
        status: form.status,
        landingType: form.landingType,
        landingRef: form.landingRef || undefined,
        costCent: Math.round(costYuan.value * 100),
      });
      ElMessage.success('已保存');
    } else {
      await growthAdminApi.createChannel({
        name: form.name.trim(),
        type: form.type,
        landingType: form.landingType,
        landingRef: form.landingRef || undefined,
        noteId: form.noteId || undefined,
        costCent: Math.round(costYuan.value * 100),
      });
      ElMessage.success('已创建渠道码');
    }
    dialogVisible.value = false;
    loadAll();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

onMounted(loadAll);
</script>

<style scoped>
.page {
  max-width: 1200px;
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

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-weight: 600;
}

.funnel {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
}

.funnel-stage {
  background: var(--brand-tint);
  border-radius: var(--radius-s);
  padding: 12px;
  text-align: center;
}

.funnel-label {
  font-size: 12px;
  color: var(--ink2);
}

.funnel-value {
  font-size: 22px;
  font-weight: 700;
  margin: 4px 0;
}

.funnel-rate {
  font-size: 11px;
  color: var(--sage-deep);
}

.funnel-foot {
  margin-top: 12px;
  font-size: 12px;
  color: var(--ink2);
}

.tabs {
  margin-top: 14px;
}

.filters {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.totals {
  display: flex;
  gap: 24px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--line);
  font-size: 13px;
  color: var(--ink2);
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
