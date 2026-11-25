<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>个人资料与服务</h2>
        <p>资质状态机：草稿 → 待审核 → 通过/驳回 → 生效中 → 停用；到期前 30 天请及时续期（Z6 / Z7）。</p>
      </div>
    </div>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="资质信息" name="profile">
        <el-alert
          v-if="profile"
          :type="statusAlertTone"
          :closable="false"
          show-icon
          class="status-alert"
          :title="`当前资质状态：${statusText(profile.status)}`"
          :description="profile.reviewRemark ? `审核意见：${profile.reviewRemark}` : statusHint"
        />
        <el-alert
          v-else
          type="info"
          :closable="false"
          show-icon
          class="status-alert"
          title="尚未填写入驻资料"
          description="填写真实姓名、资质证书与擅长方向后提交审核，通过后自动开通咨询室租户与工作台权限。"
        />

        <el-card shadow="never">
          <el-form label-width="110px" :disabled="formLocked">
            <el-row :gutter="16">
              <el-col :span="12">
                <el-form-item label="真实姓名" required><el-input v-model="form.realName" maxlength="32" /></el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="性别">
                  <el-select v-model="form.gender" clearable style="width: 100%">
                    <el-option label="男" value="male" /><el-option label="女" value="female" /><el-option label="其他" value="other" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="头衔"><el-input v-model="form.title" maxlength="64" placeholder="如：国家二级心理咨询师" /></el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="从业年限"><el-input-number v-model="form.years" :min="0" :max="60" style="width: 100%" /></el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="流派"><el-input v-model="form.style" maxlength="128" placeholder="如：精神分析 / CBT" /></el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="擅长标签"><el-input v-model="form.tags" placeholder="多个用英文逗号分隔" /></el-form-item>
              </el-col>
              <el-col :span="24">
                <el-form-item label="个人简介"><el-input v-model="form.intro" type="textarea" :rows="3" maxlength="1000" show-word-limit /></el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="证书类型"><el-input v-model="form.certType" maxlength="32" placeholder="如：心理咨询师二级" /></el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="证书编号"><el-input v-model="form.certNo" maxlength="64" placeholder="加密存储，仅审核员可查看" /></el-form-item>
              </el-col>
              <el-col :span="24">
                <el-form-item label="证书附件">
                  <el-input v-model="form.certFiles" type="textarea" :rows="2" placeholder="图片/PDF 链接，多个用英文逗号分隔（联调阶段用链接占位）" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="资质有效期至">
                  <el-date-picker v-model="form.credentialExpireAt" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
                </el-form-item>
              </el-col>
            </el-row>
          </el-form>
          <div class="form-foot">
            <el-button v-if="!formLocked" type="primary" :loading="saving" @click="saveProfile">保存资料</el-button>
            <el-button
              v-if="canSubmit"
              type="success"
              :loading="submitting"
              @click="submitProfile"
            >
              提交审核
            </el-button>
            <el-button v-if="profile?.status === 'active'" @click="openRenew">资质续期</el-button>
            <span v-if="formLocked" class="muted">审核中或已生效的资质不可修改，如需调整请联系平台运营。</span>
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="服务管理" name="services">
        <el-card shadow="never">
          <div class="filters">
            <el-button type="primary" :disabled="profile?.status !== 'active'" @click="openService()">新增服务</el-button>
            <span v-if="profile?.status !== 'active'" class="muted">资质生效后才可上架服务</span>
            <el-button @click="loadServices">刷新</el-button>
          </div>
          <el-table v-loading="serviceLoading" :data="services" stripe>
            <el-table-column label="服务" min-width="220">
              <template #default="{ row }">
                <div class="strong">{{ row.title }}</div>
                <div class="muted">{{ row.description || '—' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="类型" width="100">
              <template #default="{ row }">{{ serviceTypeText(row.type) }}</template>
            </el-table-column>
            <el-table-column label="时长" width="90">
              <template #default="{ row }">{{ row.durationMin }} 分钟</template>
            </el-table-column>
            <el-table-column label="价格" width="100">
              <template #default="{ row }">{{ money(row.priceCent) }}</template>
            </el-table-column>
            <el-table-column label="销量" prop="salesCount" width="80" />
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="serviceTone(row.status)">{{ serviceText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="180" fixed="right">
              <template #default="{ row }">
                <el-button v-if="row.status !== 'pending'" link type="primary" size="small" @click="openService(row)">编辑</el-button>
                <el-button v-if="row.status !== 'pending'" link type="success" size="small" @click="submitService(row)">提交审核</el-button>
                <el-button v-if="row.status === 'approved'" link type="warning" size="small" @click="offlineService(row)">下架</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="serviceVisible" :title="editingService ? '编辑服务' : '新增服务'" width="480px">
      <el-form label-width="100px">
        <el-form-item label="服务标题" required><el-input v-model="serviceForm.title" maxlength="64" /></el-form-item>
        <el-form-item label="服务类型">
          <el-select v-model="serviceForm.type" style="width: 100%">
            <el-option label="单次咨询" value="single" /><el-option label="套餐" value="package" /><el-option label="文字咨询" value="text" />
          </el-select>
        </el-form-item>
        <el-form-item label="时长（分钟）"><el-input-number v-model="serviceForm.durationMin" :min="15" :max="240" :step="10" style="width: 100%" /></el-form-item>
        <el-form-item label="价格（元）" required>
          <el-input-number v-model="serviceForm.priceYuan" :min="0" :precision="2" :step="50" style="width: 100%" />
        </el-form-item>
        <el-form-item label="划线价（元）">
          <el-input-number v-model="serviceForm.originalPriceYuan" :min="0" :precision="2" :step="50" style="width: 100%" />
        </el-form-item>
        <el-form-item label="服务说明"><el-input v-model="serviceForm.description" type="textarea" :rows="4" maxlength="1000" show-word-limit /></el-form-item>
        <el-form-item label="标签"><el-input v-model="serviceForm.tags" placeholder="多个用英文逗号分隔" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="serviceVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveService">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="renewVisible" title="资质续期" width="440px">
      <el-form label-width="100px">
        <el-form-item label="新证书编号" required><el-input v-model="renewForm.credentialNo" maxlength="64" /></el-form-item>
        <el-form-item label="有效期至" required>
          <el-date-picker v-model="renewForm.credentialExpireAt" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="证书附件"><el-input v-model="renewForm.certFiles" placeholder="多个链接用英文逗号分隔" /></el-form-item>
        <el-alert type="info" :closable="false" show-icon title="续期提交后资质进入待审核状态，审核期间不影响已生效服务。" />
      </el-form>
      <template #footer>
        <el-button @click="renewVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitRenew">提交续期</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { counselorApi, type CounselorProfile, type Offering } from '@/api/business';
import { money } from '@/utils/format';

const activeTab = ref('profile');
const saving = ref(false);
const submitting = ref(false);

const profile = ref<CounselorProfile | null>(null);
const services = ref<Offering[]>([]);
const serviceLoading = ref(false);

const form = reactive({
  realName: '',
  gender: '',
  title: '',
  years: 0,
  style: '',
  tags: '',
  intro: '',
  certType: '',
  certNo: '',
  certFiles: '',
  credentialExpireAt: '',
});

const serviceVisible = ref(false);
const editingService = ref<Offering | null>(null);
const serviceForm = reactive({
  title: '',
  type: 'single' as 'single' | 'package' | 'text',
  durationMin: 50,
  priceYuan: 500,
  originalPriceYuan: 0,
  description: '',
  tags: '',
});

const renewVisible = ref(false);
const renewForm = reactive({ credentialNo: '', credentialExpireAt: '', certFiles: '' });

const formLocked = computed(() => profile.value?.status === 'pending' || profile.value?.status === 'active');
const canSubmit = computed(() => !!profile.value && ['draft', 'rejected', 'suspended'].includes(profile.value.status));

const statusText = (status: string) =>
  ({ draft: '草稿', pending: '待审核', approved: '已通过', rejected: '已驳回', active: '生效中', suspended: '已停用' })[status] ?? status;
const statusAlertTone = computed(() => {
  const status = profile.value?.status;
  if (status === 'active' || status === 'approved') return 'success';
  if (status === 'pending') return 'info';
  if (status === 'rejected' || status === 'suspended') return 'error';
  return 'warning';
});
const statusHint = computed(() => {
  const status = profile.value?.status;
  if (status === 'draft') return '资料填写完成后提交审核，审核通过后自动开通租户与账号。';
  if (status === 'pending') return '平台将在 1-2 个工作日内完成审核，请保持手机畅通。';
  if (status === 'active') return '资质已生效，可在服务管理中上架咨询服务。';
  if (status === 'rejected') return '请按审核意见修改资料后重新提交。';
  if (status === 'suspended') return '资质已停用，请完成续期或联系平台处理。';
  return '';
});

const serviceTypeText = (type: string) => ({ single: '单次咨询', package: '套餐', text: '文字咨询' })[type] ?? type;
const serviceText = (status: string) =>
  ({ draft: '草稿', pending: '待审核', approved: '已上架', rejected: '已驳回', offline: '已下架' })[status] ?? status;
const serviceTone = (status: string) => {
  if (status === 'approved') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'rejected') return 'danger';
  return 'info';
};

const splitList = (value: string): string[] | undefined => {
  const list = value.split(',').map((item) => item.trim()).filter(Boolean);
  return list.length ? list : undefined;
};

function fillForm(item: CounselorProfile | null): void {
  form.realName = item?.realName ?? '';
  form.gender = item?.gender ?? '';
  form.title = item?.title ?? '';
  form.years = item?.years ?? 0;
  form.style = item?.style ?? '';
  form.tags = (item?.tags ?? []).join(',');
  form.intro = item?.intro ?? '';
  form.certType = item?.certType ?? '';
  form.certNo = '';
  form.certFiles = (item?.certFiles ?? []).join(',');
  form.credentialExpireAt = item?.credentialExpireAt ? item.credentialExpireAt.slice(0, 10) : '';
}

async function loadProfile(): Promise<void> {
  try {
    profile.value = await counselorApi.profile();
    fillForm(profile.value);
  } catch {
    // ignore
  }
}

async function loadServices(): Promise<void> {
  serviceLoading.value = true;
  try {
    services.value = await counselorApi.services();
  } catch {
    // ignore
  } finally {
    serviceLoading.value = false;
  }
}

async function saveProfile(): Promise<void> {
  if (!form.realName.trim()) {
    ElMessage.warning('请填写真实姓名');
    return;
  }
  saving.value = true;
  try {
    const payload: Record<string, unknown> = {
      realName: form.realName.trim(),
      gender: form.gender || undefined,
      title: form.title || undefined,
      years: form.years,
      style: form.style || undefined,
      tags: splitList(form.tags),
      intro: form.intro || undefined,
      certType: form.certType || undefined,
      certFiles: splitList(form.certFiles),
      credentialExpireAt: form.credentialExpireAt || undefined,
    };
    if (form.certNo.trim()) {
      payload.certNo = form.certNo.trim();
    }
    profile.value = await counselorApi.saveProfile(payload);
    ElMessage.success('资料已保存');
    await loadProfile();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function submitProfile(): Promise<void> {
  try {
    await ElMessageBox.confirm('提交后资料将进入审核，审核期间不可修改，确认提交？', '提交审核', { type: 'warning' });
  } catch {
    return;
  }
  submitting.value = true;
  try {
    profile.value = await counselorApi.submit();
    ElMessage.success('已提交审核');
    await loadProfile();
  } catch {
    // ignore
  } finally {
    submitting.value = false;
  }
}

function openRenew(): void {
  renewForm.credentialNo = profile.value?.credentialNo ?? '';
  renewForm.credentialExpireAt = '';
  renewForm.certFiles = '';
  renewVisible.value = true;
}

async function submitRenew(): Promise<void> {
  if (!renewForm.credentialNo.trim() || !renewForm.credentialExpireAt) {
    ElMessage.warning('请填写新证书编号与有效期');
    return;
  }
  saving.value = true;
  try {
    await counselorApi.renew({
      credentialNo: renewForm.credentialNo.trim(),
      credentialExpireAt: renewForm.credentialExpireAt,
      certFiles: splitList(renewForm.certFiles),
    });
    ElMessage.success('续期已提交，等待审核');
    renewVisible.value = false;
    await loadProfile();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

function openService(row?: Offering): void {
  editingService.value = row ?? null;
  serviceForm.title = row?.title ?? '';
  serviceForm.type = (row?.type as 'single' | 'package' | 'text') ?? 'single';
  serviceForm.durationMin = row?.durationMin ?? 50;
  serviceForm.priceYuan = (row?.priceCent ?? 50000) / 100;
  serviceForm.originalPriceYuan = (row?.originalPriceCent ?? 0) / 100;
  serviceForm.description = row?.description ?? '';
  serviceForm.tags = (row?.tags ?? []).join(',');
  serviceVisible.value = true;
}

async function saveService(): Promise<void> {
  if (!serviceForm.title.trim()) {
    ElMessage.warning('请填写服务标题');
    return;
  }
  saving.value = true;
  try {
    const payload = {
      title: serviceForm.title.trim(),
      type: serviceForm.type,
      durationMin: serviceForm.durationMin,
      priceCent: Math.round(serviceForm.priceYuan * 100),
      originalPriceCent: serviceForm.originalPriceYuan > 0 ? Math.round(serviceForm.originalPriceYuan * 100) : undefined,
      description: serviceForm.description || undefined,
      tags: splitList(serviceForm.tags),
    };
    if (editingService.value) {
      await counselorApi.updateService(editingService.value.offeringId, payload);
    } else {
      await counselorApi.createService(payload);
    }
    ElMessage.success('已保存，提交审核后上架');
    serviceVisible.value = false;
    await loadServices();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function submitService(row: Offering): Promise<void> {
  try {
    await counselorApi.submitService(row.offeringId);
    ElMessage.success('已提交审核');
    await loadServices();
  } catch {
    // ignore
  }
}

async function offlineService(row: Offering): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认下架「${row.title}」？`, '下架服务', { type: 'warning' });
    await counselorApi.offlineService(row.offeringId);
    ElMessage.success('已下架');
    await loadServices();
  } catch {
    // cancel or request error
  }
}

onMounted(() => {
  void loadProfile();
  void loadServices();
});
</script>

<style scoped>
.page {
  max-width: 1080px;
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

.status-alert {
  margin-bottom: 12px;
  border-radius: var(--radius-s);
}

.form-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 6px;
}

.filters {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.strong {
  font-weight: 600;
}

.muted {
  font-size: 11px;
  color: var(--ink3);
}
</style>
