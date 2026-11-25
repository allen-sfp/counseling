<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>营销审批</h2>
        <p>营销配置独立审批流（P3 / P6）：创建人不能自审；文案与规则经合规词库拦截后提交审批。</p>
      </div>
      <el-button v-perm="'marketing:submit'" type="primary" @click="openCreate">新建活动</el-button>
    </div>

    <el-card shadow="never">
      <div class="filters">
        <el-input v-model="query.keyword" placeholder="活动名称" clearable style="width: 200px" @keyup.enter="search" />
        <el-select v-model="query.status" placeholder="状态" clearable style="width: 140px">
          <el-option v-for="item in MARKETING_STATUS" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
        <el-select v-model="query.type" placeholder="类型" clearable style="width: 130px">
          <el-option v-for="item in MARKETING_TYPES" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="load">刷新</el-button>
      </div>

      <el-table v-loading="loading" :data="items" stripe>
        <el-table-column label="活动" min-width="200">
          <template #default="{ row }">
            <div class="strong">{{ row.name }}</div>
            <div class="muted mono">{{ row.code }} · v{{ row.version }}</div>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="110">
          <template #default="{ row }">{{ typeText(row.type) }}</template>
        </el-table-column>
        <el-table-column label="规则" min-width="190">
          <template #default="{ row }">{{ ruleText(row.rules) }}</template>
        </el-table-column>
        <el-table-column label="有效期" min-width="180">
          <template #default="{ row }">
            <div>{{ formatTime(row.startAt) }}</div>
            <div class="muted">至 {{ formatTime(row.endAt) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="statusTone(row.status)">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="230" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === 'draft' || row.status === 'rejected'" v-perm="'marketing:submit'" link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="row.status === 'draft' || row.status === 'rejected'" v-perm="'marketing:submit'" link type="success" size="small" @click="submit(row)">提交审批</el-button>
            <template v-if="row.status === 'pending_approval'">
              <el-button v-perm="'marketing:approve'" link type="success" size="small" @click="review(row, 'approve')">通过</el-button>
              <el-button v-perm="'marketing:approve'" link type="danger" size="small" @click="review(row, 'reject')">驳回</el-button>
            </template>
            <el-button v-if="row.status === 'active'" v-perm="'marketing:approve'" link type="warning" size="small" @click="offline(row)">下线</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" layout="total, prev, pager, next" @current-change="load" />
      </div>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑活动' : '新建活动'" width="520px">
      <el-form label-width="100px">
        <el-form-item label="活动名称" required>
          <el-input v-model="form.name" maxlength="128" show-word-limit placeholder="注意文案合规：不得使用绝对化用语" />
        </el-form-item>
        <el-form-item label="类型" required>
          <el-select v-model="form.type" style="width: 100%">
            <el-option v-for="item in MARKETING_TYPES" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="减免方式">
          <el-radio-group v-model="discountMode">
            <el-radio value="cent">固定减免（元）</el-radio>
            <el-radio value="rate">折扣比例（%）</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="discountMode === 'cent' ? '减免金额' : '减免比例'">
          <el-input-number v-if="discountMode === 'cent'" v-model="discountCentYuan" :min="0" :precision="2" :step="10" style="width: 100%" />
          <el-input-number v-else v-model="discountRate" :min="1" :max="100" style="width: 100%" />
          <div class="muted">{{ discountMode === 'cent' ? '单位：元，下单时直减' : '按订单金额百分比减免，如 20 表示减免 20%' }}</div>
        </el-form-item>
        <el-form-item label="最低金额">
          <el-input-number v-model="minAmountYuan" :min="0" :precision="2" :step="50" style="width: 100%" />
          <div class="muted">单位：元，订单金额低于该值不享受优惠</div>
        </el-form-item>
        <el-form-item label="生效时间">
          <el-date-picker v-model="form.startAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="选填，留空立即生效" style="width: 100%" />
        </el-form-item>
        <el-form-item label="结束时间">
          <el-date-picker v-model="form.endAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="选填" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">{{ editing ? '保存' : '创建' }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import { marketingAdminApi, type Dict, type MarketingConfig } from '@/api/business';
import { formatTime } from '@/utils/format';

const MARKETING_STATUS = [
  { value: 'draft', label: '草稿' },
  { value: 'pending_approval', label: '待审批' },
  { value: 'approved', label: '已审批' },
  { value: 'rejected', label: '已驳回' },
  { value: 'active', label: '生效中' },
  { value: 'offline', label: '已下线' },
];

const MARKETING_TYPES = [
  { value: 'first_order', label: '首单优惠' },
  { value: 'limited_time', label: '限时优惠' },
  { value: 'quota', label: '名额优惠' },
  { value: 'bundle', label: '组合优惠' },
];

const loading = ref(false);
const items = ref<MarketingConfig[]>([]);
const total = ref(0);
const query = reactive({ keyword: '', status: '', type: '', page: 1, pageSize: 20 });

const dialogVisible = ref(false);
const saving = ref(false);
const editing = ref<MarketingConfig | null>(null);
const discountMode = ref<'cent' | 'rate'>('cent');
const discountCentYuan = ref<number>(100);
const discountRate = ref<number>(20);
const minAmountYuan = ref<number>(0);
const form = reactive({ name: '', type: 'first_order', startAt: '', endAt: '' });

const typeText = (type: string) => MARKETING_TYPES.find((item) => item.value === type)?.label ?? type;
const statusText = (status: string) => MARKETING_STATUS.find((item) => item.value === status)?.label ?? status;
const statusTone = (status: string) => {
  if (status === 'active' || status === 'approved') return 'success';
  if (status === 'pending_approval') return 'warning';
  if (status === 'rejected') return 'danger';
  return 'info';
};

function ruleText(rules: Dict): string {
  const parts: string[] = [];
  if (typeof rules.discountCent === 'number') parts.push(`立减 ${(rules.discountCent / 100).toFixed(2)} 元`);
  if (typeof rules.discountRate === 'number') parts.push(`减免 ${rules.discountRate}%`);
  if (typeof rules.minAmountCent === 'number' && rules.minAmountCent > 0) parts.push(`满 ${(rules.minAmountCent / 100).toFixed(2)} 元可用`);
  return parts.length ? parts.join(' · ') : '—';
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    const result = await marketingAdminApi.list({ ...query });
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

function openCreate(): void {
  editing.value = null;
  form.name = '';
  form.type = 'first_order';
  form.startAt = '';
  form.endAt = '';
  discountMode.value = 'cent';
  discountCentYuan.value = 100;
  discountRate.value = 20;
  minAmountYuan.value = 0;
  dialogVisible.value = true;
}

function openEdit(row: MarketingConfig): void {
  editing.value = row;
  form.name = row.name;
  form.type = row.type;
  form.startAt = row.startAt ?? '';
  form.endAt = row.endAt ?? '';
  const rules = row.rules ?? {};
  if (typeof rules.discountRate === 'number') {
    discountMode.value = 'rate';
    discountRate.value = rules.discountRate;
  } else {
    discountMode.value = 'cent';
    discountCentYuan.value = typeof rules.discountCent === 'number' ? rules.discountCent / 100 : 0;
  }
  minAmountYuan.value = typeof rules.minAmountCent === 'number' ? rules.minAmountCent / 100 : 0;
  dialogVisible.value = true;
}

async function save(): Promise<void> {
  if (!form.name.trim()) {
    ElMessage.warning('请填写活动名称');
    return;
  }
  const rules: Dict =
    discountMode.value === 'cent'
      ? { discountCent: Math.round(discountCentYuan.value * 100), minAmountCent: Math.round(minAmountYuan.value * 100) }
      : { discountRate: discountRate.value, minAmountCent: Math.round(minAmountYuan.value * 100) };
  const payload = {
    name: form.name.trim(),
    type: form.type,
    rules,
    startAt: form.startAt || undefined,
    endAt: form.endAt || undefined,
  };
  saving.value = true;
  try {
    if (editing.value) {
      await marketingAdminApi.update(editing.value.configId, payload);
      ElMessage.success('已保存');
    } else {
      await marketingAdminApi.create(payload);
      ElMessage.success('已创建草稿');
    }
    dialogVisible.value = false;
    await load();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function submit(row: MarketingConfig): Promise<void> {
  try {
    await marketingAdminApi.submit(row.configId);
    ElMessage.success('已提交审批');
    await load();
  } catch {
    // ignore
  }
}

async function review(row: MarketingConfig, action: 'approve' | 'reject'): Promise<void> {
  try {
    const { value } = await ElMessageBox.prompt(
      action === 'approve' ? '确认通过审批？通过后立即生效（或按配置的开始时间生效）。' : '请填写驳回原因',
      action === 'approve' ? '审批通过' : '驳回活动',
      {
        inputType: 'textarea',
        inputValidator: action === 'reject' ? (input) => (input && input.trim() ? true : '驳回原因不能为空') : undefined,
      },
    );
    if (action === 'approve') {
      await marketingAdminApi.approve(row.configId, value || undefined);
      ElMessage.success('已通过');
    } else {
      await marketingAdminApi.reject(row.configId, value);
      ElMessage.success('已驳回');
    }
    await load();
  } catch {
    // cancel or request error
  }
}

async function offline(row: MarketingConfig): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认下线「${row.name}」？下线后用户端不再展示该优惠。`, '下线活动', { type: 'warning' });
    await marketingAdminApi.offline(row.configId);
    ElMessage.success('已下线');
    await load();
  } catch {
    // cancel or request error
  }
}

onMounted(load);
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

.filters {
  display: flex;
  align-items: center;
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
