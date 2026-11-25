<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>{{ reviewMode ? '入驻审核' : '咨询师管理' }}</h2>
        <p>资质状态机：草稿 → 待审核 → 通过/驳回 → 生效中 → 停用；通过后自动开通租户与账号（A1-03）。</p>
      </div>
    </div>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="入驻资质" name="counselors">
        <el-card shadow="never">
          <div class="filters">
            <el-input v-model="query.keyword" placeholder="姓名 / 手机号 / 咨询师 ID" clearable style="width: 240px" @keyup.enter="search" />
            <el-select v-model="query.status" placeholder="资质状态" clearable style="width: 140px">
              <el-option v-for="item in COUNSELOR_STATUS" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-button type="primary" @click="search">查询</el-button>
            <el-button @click="load">刷新</el-button>
          </div>

          <el-table v-loading="loading" :data="items" stripe>
            <el-table-column label="咨询师" min-width="170">
              <template #default="{ row }">
                <div class="strong">{{ row.realName }}</div>
                <div class="muted mono">{{ row.counselorId }}</div>
              </template>
            </el-table-column>
            <el-table-column label="手机号" prop="phoneMasked" width="125" />
            <el-table-column label="资质" min-width="150">
              <template #default="{ row }">
                <div>{{ row.certType || '未填写' }}</div>
                <div class="muted">到期：{{ formatTime(row.credentialExpireAt) }}</div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="statusTone(row.status)">{{ statusText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="评分" width="80">
              <template #default="{ row }">{{ (row.rating / 100).toFixed(2) }}</template>
            </el-table-column>
            <el-table-column label="提交时间" width="155">
              <template #default="{ row }">{{ formatTime(row.submittedAt || row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="170" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
                <template v-if="row.status === 'pending'">
                  <el-button v-perm="'counselor:review:approve'" link type="success" size="small" @click="openReview(row, 'approve')">通过</el-button>
                  <el-button v-perm="'counselor:review:approve'" link type="danger" size="small" @click="openReview(row, 'reject')">驳回</el-button>
                </template>
                <el-button
                  v-else-if="row.status === 'active' || row.status === 'suspended'"
                  v-perm="'counselor:manage'"
                  link
                  :type="row.status === 'active' ? 'danger' : 'success'"
                  size="small"
                  @click="toggleSuspend(row)"
                >
                  {{ row.status === 'active' ? '停用' : '恢复' }}
                </el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" layout="total, prev, pager, next" @current-change="load" />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="服务上架审核" name="services">
        <el-card shadow="never">
          <div class="filters">
            <el-input v-model="serviceQuery.keyword" placeholder="服务标题" clearable style="width: 220px" @keyup.enter="searchServices" />
            <el-select v-model="serviceQuery.status" placeholder="审核状态" clearable style="width: 140px">
              <el-option v-for="item in OFFERING_STATUS" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-button type="primary" @click="searchServices">查询</el-button>
            <el-button @click="loadServices">刷新</el-button>
          </div>

          <el-table v-loading="serviceLoading" :data="serviceItems" stripe>
            <el-table-column label="服务" min-width="200">
              <template #default="{ row }">
                <div class="strong">{{ row.title }}</div>
                <div class="muted">{{ row.description || '—' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="价格" width="120">
              <template #default="{ row }">{{ money(row.priceCent) }}</template>
            </el-table-column>
            <el-table-column label="时长/类型" width="110">
              <template #default="{ row }">{{ row.durationMin }} 分钟 · {{ row.type }}</template>
            </el-table-column>
            <el-table-column label="销量" prop="salesCount" width="80" />
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="offeringTone(row.status)">{{ offeringText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="190" fixed="right">
              <template #default="{ row }">
                <template v-if="row.status === 'pending'">
                  <el-button v-perm="'offering:review'" link type="success" size="small" @click="reviewService(row, 'approve')">通过</el-button>
                  <el-button v-perm="'offering:review'" link type="danger" size="small" @click="reviewService(row, 'reject')">驳回</el-button>
                </template>
                <el-button v-if="row.status === 'approved'" v-perm="'offering:review'" link type="warning" size="small" @click="offlineService(row)">下架</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination v-model:current-page="serviceQuery.page" v-model:page-size="serviceQuery.pageSize" :total="serviceTotal" layout="total, prev, pager, next" @current-change="loadServices" />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-drawer v-model="detailVisible" title="咨询师资质详情" size="480px">
      <el-descriptions v-if="current" :column="1" border size="small">
        <el-descriptions-item label="姓名">{{ current.realName }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ statusText(current.status) }}</el-descriptions-item>
        <el-descriptions-item label="手机号">{{ current.phoneMasked || '—' }}</el-descriptions-item>
        <el-descriptions-item label="头衔">{{ current.title || '—' }}</el-descriptions-item>
        <el-descriptions-item label="年限 / 流派">{{ current.years }} 年 · {{ current.style || '—' }}</el-descriptions-item>
        <el-descriptions-item label="简介">{{ current.intro || '—' }}</el-descriptions-item>
        <el-descriptions-item label="证书类型">{{ current.certType || '—' }}</el-descriptions-item>
        <el-descriptions-item label="证书编号">
          <span class="mono">{{ credential.certNo || '点击下方按钮查看（敏感操作留痕）' }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="证书附件">
          <template v-if="(credential.certFiles ?? current.certFiles ?? []).length">
            <el-link v-for="file in credential.certFiles ?? current.certFiles ?? []" :key="file" :href="file" target="_blank" type="primary" class="file-link">
              {{ file }}
            </el-link>
          </template>
          <span v-else>—</span>
        </el-descriptions-item>
        <el-descriptions-item label="资质到期">{{ formatTime(current.credentialExpireAt) }}</el-descriptions-item>
        <el-descriptions-item label="审核备注">{{ current.reviewRemark || '—' }}</el-descriptions-item>
      </el-descriptions>
      <div class="drawer-actions">
        <el-button v-perm="'system:sensitive:view'" :loading="credentialLoading" @click="loadCredential">查看证件明文</el-button>
      </div>
    </el-drawer>

    <el-dialog v-model="reviewVisible" :title="reviewAction === 'approve' ? '审核通过' : '驳回入驻'" width="440px">
      <el-form label-width="80px">
        <el-form-item v-if="reviewAction === 'reject'" label="驳回原因" required>
          <el-input v-model="reviewRemark" type="textarea" :rows="3" maxlength="512" show-word-limit />
        </el-form-item>
        <el-form-item v-else label="审核备注">
          <el-input v-model="reviewRemark" type="textarea" :rows="3" maxlength="512" placeholder="选填" />
        </el-form-item>
        <el-alert v-if="reviewAction === 'approve'" type="info" :closable="false" show-icon title="通过后自动创建租户与咨询师账号，并推送通知" />
      </el-form>
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="reviewing" @click="submitReview">确认</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  counselorAdminApi,
  type Counselor,
  type Offering,
} from '@/api/business';
import { formatTime } from '@/utils/format';

const route = useRoute();
const reviewMode = computed(() => route.name === 'tenant-review');

const COUNSELOR_STATUS = [
  { value: 'draft', label: '草稿' },
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已驳回' },
  { value: 'active', label: '生效中' },
  { value: 'suspended', label: '已停用' },
];

const OFFERING_STATUS = [
  { value: 'draft', label: '草稿' },
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已驳回' },
  { value: 'offline', label: '已下架' },
];

const activeTab = ref(reviewMode.value ? 'counselors' : 'counselors');
const loading = ref(false);
const items = ref<Counselor[]>([]);
const total = ref(0);
const query = reactive({ keyword: '', status: reviewMode.value ? 'pending' : '', page: 1, pageSize: 20 });

const serviceLoading = ref(false);
const serviceItems = ref<Offering[]>([]);
const serviceTotal = ref(0);
const serviceQuery = reactive({ keyword: '', status: 'pending', page: 1, pageSize: 20 });

const detailVisible = ref(false);
const current = ref<Counselor | null>(null);
const credential = ref<{ certNo: string | null; certFiles: string[] | null }>({ certNo: null, certFiles: null });
const credentialLoading = ref(false);

const reviewVisible = ref(false);
const reviewAction = ref<'approve' | 'reject'>('approve');
const reviewRemark = ref('');
const reviewing = ref(false);
const reviewTarget = ref<Counselor | null>(null);

const money = (cent: number) => `¥${(cent / 100).toFixed(2)}`;
const statusText = (status: string) => COUNSELOR_STATUS.find((item) => item.value === status)?.label ?? status;
const statusTone = (status: string) => {
  if (status === 'active' || status === 'approved') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'rejected' || status === 'suspended') return 'danger';
  return 'info';
};
const offeringText = (status: string) => OFFERING_STATUS.find((item) => item.value === status)?.label ?? status;
const offeringTone = (status: string) => {
  if (status === 'approved') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'rejected' || status === 'offline') return 'danger';
  return 'info';
};

async function load(): Promise<void> {
  loading.value = true;
  try {
    const result = await counselorAdminApi.list({ ...query });
    items.value = result.items;
    total.value = result.total;
  } catch {
    // 统一错误提示由 request 层完成
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.page = 1;
  void load();
}

async function loadServices(): Promise<void> {
  serviceLoading.value = true;
  try {
    const result = await counselorAdminApi.services({ ...serviceQuery });
    serviceItems.value = result.items;
    serviceTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    serviceLoading.value = false;
  }
}

function searchServices(): void {
  serviceQuery.page = 1;
  void loadServices();
}

function openDetail(row: Counselor): void {
  current.value = row;
  credential.value = { certNo: null, certFiles: row.certFiles };
  detailVisible.value = true;
}

async function loadCredential(): Promise<void> {
  if (!current.value) return;
  credentialLoading.value = true;
  try {
    credential.value = await counselorAdminApi.credential(current.value.counselorId);
    ElMessage.success('证件信息已解密展示，本次查看已记录审计日志');
  } catch {
    // ignore
  } finally {
    credentialLoading.value = false;
  }
}

function openReview(row: Counselor, action: 'approve' | 'reject'): void {
  reviewTarget.value = row;
  reviewAction.value = action;
  reviewRemark.value = '';
  reviewVisible.value = true;
}

async function submitReview(): Promise<void> {
  if (!reviewTarget.value) return;
  if (reviewAction.value === 'reject' && !reviewRemark.value.trim()) {
    ElMessage.warning('请填写驳回原因');
    return;
  }
  reviewing.value = true;
  try {
    if (reviewAction.value === 'approve') {
      await counselorAdminApi.approve(reviewTarget.value.counselorId, reviewRemark.value || undefined);
      ElMessage.success('已通过审核并开通账号');
    } else {
      await counselorAdminApi.reject(reviewTarget.value.counselorId, reviewRemark.value);
      ElMessage.success('已驳回');
    }
    reviewVisible.value = false;
    await load();
  } catch {
    // ignore
  } finally {
    reviewing.value = false;
  }
}

async function toggleSuspend(row: Counselor): Promise<void> {
  const action = row.status === 'active' ? 'suspend' : 'resume';
  try {
    await ElMessageBox.confirm(
      action === 'suspend' ? '停用后咨询师将无法接单与展示，确认停用？' : '确认恢复该咨询师？',
      '操作确认',
      { type: 'warning' },
    );
  } catch {
    return;
  }
  try {
    await counselorAdminApi.suspend(row.counselorId, action);
    ElMessage.success(action === 'suspend' ? '已停用' : '已恢复');
    await load();
  } catch {
    // ignore
  }
}

async function reviewService(row: Offering, action: 'approve' | 'reject'): Promise<void> {
  try {
    let remark = '';
    if (action === 'reject') {
      const result = await ElMessageBox.prompt('请填写驳回原因', '服务审核驳回', {
        inputType: 'textarea',
        inputValidator: (value) => (value && value.trim() ? true : '驳回原因不能为空'),
      });
      remark = result.value;
      await counselorAdminApi.rejectService(row.offeringId, remark);
      ElMessage.success('已驳回');
    } else {
      await counselorAdminApi.approveService(row.offeringId);
      ElMessage.success('已通过，服务对 C 端可见');
    }
    await loadServices();
  } catch {
    // cancel or request error
  }
}

async function offlineService(row: Offering): Promise<void> {
  try {
    await ElMessageBox.confirm('下架后将不再对 C 端展示，确认？', '下架服务', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await counselorAdminApi.offlineService(row.offeringId);
    ElMessage.success('已下架');
    await loadServices();
  } catch {
    // ignore
  }
}

watch(
  () => route.name,
  () => {
    query.status = reviewMode.value ? 'pending' : '';
    query.page = 1;
    void load();
  },
);

onMounted(() => {
  void load();
  void loadServices();
});
</script>

<style scoped>
.page {
  max-width: 1180px;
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

.file-link {
  display: block;
  font-size: 12px;
}

.drawer-actions {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
}
</style>
