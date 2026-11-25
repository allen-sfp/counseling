<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>咨询记录</h2>
        <p>量表测评记录、报告解读与专属测评链接发放；解读内容加密存储并通知来访者（Z3 / C1）。</p>
      </div>
    </div>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="测评记录" name="assessments">
        <el-card shadow="never">
          <div class="filters">
            <el-select v-model="assessmentQuery.status" placeholder="测评状态" clearable style="width: 130px">
              <el-option v-for="item in ASSESSMENT_STATUS" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-select v-model="assessmentQuery.scaleId" placeholder="量表" clearable filterable style="width: 200px">
              <el-option v-for="scale in scales" :key="scale.scaleId" :label="scale.name" :value="scale.scaleId" />
            </el-select>
            <el-button type="primary" @click="loadAssessments(1)">查询</el-button>
            <el-button @click="loadAssessments(assessmentPage)">刷新</el-button>
          </div>

          <el-table v-loading="assessmentLoading" :data="assessments" stripe>
            <el-table-column label="量表" min-width="180">
              <template #default="{ row }">{{ scaleName(row.scaleId) }}</template>
            </el-table-column>
            <el-table-column label="来访者" min-width="130">
              <template #default="{ row }">{{ clientName(row.profileId) || row.userId }}</template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="assessmentTone(row.status)">{{ assessmentText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="得分" width="90">
              <template #default="{ row }">{{ row.score === null ? '—' : row.score }}</template>
            </el-table-column>
            <el-table-column label="分档" width="110">
              <template #default="{ row }">{{ row.band || '—' }}</template>
            </el-table-column>
            <el-table-column label="风险" width="90">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="riskTone(row.riskFlag)">{{ riskText(row.riskFlag) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="提交时间" width="160">
              <template #default="{ row }">{{ row.submittedAt ? formatTime(row.submittedAt) : '—' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="110" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openAssessment(row)">详情</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination
              layout="total, prev, pager, next"
              :total="assessmentTotal"
              :page-size="assessmentPageSize"
              :current-page="assessmentPage"
              @current-change="loadAssessments"
            />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="报告解读" name="reports">
        <el-card shadow="never">
          <div class="filters">
            <el-button @click="loadReports">刷新</el-button>
            <span class="muted">共 {{ reports.length }} 份报告，其中 {{ pendingReports }} 份待解读</span>
          </div>

          <el-table v-loading="reportLoading" :data="reports" stripe>
            <el-table-column label="量表" min-width="180">
              <template #default="{ row }">{{ row.scaleName || '—' }}</template>
            </el-table-column>
            <el-table-column label="摘要" min-width="240">
              <template #default="{ row }">
                <span class="ellipsis">{{ row.summary }}</span>
              </template>
            </el-table-column>
            <el-table-column label="风险" width="90">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="riskTone(row.riskLevel)">{{ riskText(row.riskLevel) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="解读状态" width="110">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="row.interpretation ? 'success' : 'warning'">
                  {{ row.interpretation ? '已解读' : '待解读' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="生成时间" width="160">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="190" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openReport(row)">查看报告</el-button>
                <el-button link type="success" size="small" @click="openInterpret(row)">
                  {{ row.interpretation ? '更新解读' : '撰写解读' }}
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="发放记录" name="assignments">
        <el-card shadow="never">
          <div class="filters">
            <el-button type="primary" @click="openAssign">发放测评</el-button>
            <el-button @click="loadAssignments">刷新</el-button>
            <span class="muted">专属链接有效期默认 7 天，过期需重新发放</span>
          </div>

          <el-table v-loading="assignmentLoading" :data="assignments" stripe>
            <el-table-column label="量表" min-width="180" prop="scaleName" />
            <el-table-column label="来访者" min-width="130">
              <template #default="{ row }">{{ clientName(row.profileId) || '未指定' }}</template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="assignmentTone(row.status)">{{ assignmentText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="有效期至" width="160">
              <template #default="{ row }">{{ row.expiresAt ? formatTime(row.expiresAt) : '长期有效' }}</template>
            </el-table-column>
            <el-table-column label="发放时间" width="160">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="120" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="copyLink(row.token)">复制链接</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 测评详情 -->
    <el-dialog v-model="assessmentVisible" title="测评详情" width="520px">
      <template v-if="currentAssessment">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="量表">{{ scaleName(currentAssessment.scaleId) }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ assessmentText(currentAssessment.status) }}</el-descriptions-item>
          <el-descriptions-item label="得分">{{ currentAssessment.score ?? '—' }}</el-descriptions-item>
          <el-descriptions-item label="分档">{{ currentAssessment.band || '—' }}</el-descriptions-item>
          <el-descriptions-item label="风险">{{ riskText(currentAssessment.riskFlag) }}</el-descriptions-item>
          <el-descriptions-item label="耗时">
            {{ currentAssessment.durationSec === null ? '—' : `${Math.round(currentAssessment.durationSec / 60)} 分钟` }}
          </el-descriptions-item>
          <el-descriptions-item label="提交时间" :span="2">
            {{ currentAssessment.submittedAt ? formatTime(currentAssessment.submittedAt) : '—' }}
          </el-descriptions-item>
        </el-descriptions>
        <div v-if="dimensionRows.length" class="dimensions">
          <div class="strong">维度得分</div>
          <div v-for="item in dimensionRows" :key="item.name" class="dimension-row">
            <span class="muted">{{ item.name }}</span>
            <el-progress :percentage="Math.min(100, Math.max(0, item.value))" :stroke-width="8" />
            <span class="mono">{{ item.value }}</span>
          </div>
        </div>
        <el-alert
          v-if="currentAssessment.riskFlag === 'high'"
          class="detail-alert"
          type="error"
          :closable="false"
          show-icon
          title="高风险测评，请尽快跟进来访者状态"
        />
        <el-alert
          v-else-if="currentAssessment.status === 'interrupted'"
          class="detail-alert"
          type="warning"
          :closable="false"
          show-icon
          title="高风险题命中导致测评中断，请主动联系来访者"
        />
      </template>
    </el-dialog>

    <!-- 报告详情 -->
    <el-drawer v-model="reportVisible" title="测评报告" size="480px">
      <template v-if="currentReport">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="量表">{{ currentReport.scaleName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="风险等级">
            <el-tag size="small" effect="plain" :type="riskTone(currentReport.riskLevel)">{{ riskText(currentReport.riskLevel) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="生成时间">{{ formatTime(currentReport.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="解读时间">
            {{ currentReport.interpretedAt ? formatTime(currentReport.interpretedAt) : '尚未解读' }}
          </el-descriptions-item>
        </el-descriptions>

        <section class="section">
          <div class="strong">结果摘要</div>
          <p class="paragraph">{{ currentReport.summary }}</p>
        </section>

        <section v-if="currentReport.bands?.length" class="section">
          <div class="strong">分档说明</div>
          <el-table :data="currentReport.bands" size="small" border>
            <el-table-column label="分档" prop="label" />
            <el-table-column label="得分" prop="score" width="90" />
          </el-table>
        </section>

        <section v-if="currentReport.suggestions" class="section">
          <div class="strong">建议</div>
          <p class="paragraph">{{ currentReport.suggestions }}</p>
        </section>

        <section class="section">
          <div class="strong">咨询师解读</div>
          <p v-if="currentReport.interpretation" class="paragraph">{{ currentReport.interpretation }}</p>
          <el-empty v-else description="尚未撰写解读" :image-size="56" />
        </section>

        <div class="drawer-foot">
          <el-button type="primary" @click="openInterpret(currentReport)">
            {{ currentReport.interpretation ? '更新解读' : '撰写解读' }}
          </el-button>
        </div>
      </template>
    </el-drawer>

    <!-- 解读弹窗 -->
    <el-dialog v-model="interpretVisible" :title="interpreting?.interpretation ? '更新解读' : '撰写解读'" width="520px">
      <el-form label-top>
        <el-form-item label="解读内容（不少于 10 字，将加密存储并通知来访者）">
          <el-input v-model="interpretText" type="textarea" :rows="6" maxlength="2000" show-word-limit />
        </el-form-item>
        <el-alert
          v-if="interpreting?.riskLevel === 'high'"
          type="warning"
          :closable="false"
          show-icon
          title="该报告为高风险，解读内容会再次做合规校验，命中危机词将提升风险等级"
        />
      </el-form>
      <template #footer>
        <el-button @click="interpretVisible = false">取消</el-button>
        <el-button type="primary" :loading="interpretingSaving" @click="saveInterpret">提交解读</el-button>
      </template>
    </el-dialog>

    <!-- 发放测评 -->
    <el-dialog v-model="assignVisible" title="发放测评" width="480px">
      <el-form label-width="100px">
        <el-form-item label="量表" required>
          <el-select v-model="assignForm.scaleId" filterable style="width: 100%">
            <el-option v-for="scale in scales" :key="scale.scaleId" :label="scale.name" :value="scale.scaleId" />
          </el-select>
        </el-form-item>
        <el-form-item label="来访者">
          <el-select v-model="assignForm.profileId" clearable filterable style="width: 100%" placeholder="可留空，生成通用链接">
            <el-option v-for="client in clients" :key="client.profileId" :label="client.name" :value="client.profileId" />
          </el-select>
        </el-form-item>
        <el-form-item label="有效期（天）">
          <el-input-number v-model="assignForm.expiresInDays" :min="1" :max="30" style="width: 100%" />
        </el-form-item>
        <el-form-item v-if="lastLink" label="专属链接">
          <div class="link-row">
            <el-input :model-value="lastLink" readonly />
            <el-button type="primary" plain @click="copyText(lastLink)">复制</el-button>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignVisible = false">关闭</el-button>
        <el-button type="primary" :loading="assigning" @click="saveAssign">生成链接</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import {
  assessmentApi,
  clientApi,
  type Assessment,
  type Assignment,
  type ClientProfile,
  type ReportView,
  type ScaleLite,
} from '@/api/business';
import { formatTime } from '@/utils/format';

const ASSESSMENT_STATUS = [
  { value: 'draft', label: '草稿中' },
  { value: 'submitted', label: '已提交' },
  { value: 'scored', label: '已计分' },
  { value: 'interrupted', label: '已中断' },
];

const CUSTOMER_BASE =
  (import.meta.env.VITE_CUSTOMER_BASE as string | undefined) ||
  `${window.location.protocol}//${window.location.hostname}:5175`;

const activeTab = ref('assessments');

const scales = ref<ScaleLite[]>([]);
const clients = ref<ClientProfile[]>([]);

const assessmentLoading = ref(false);
const assessments = ref<Assessment[]>([]);
const assessmentTotal = ref(0);
const assessmentPage = ref(1);
const assessmentPageSize = ref(10);
const assessmentQuery = reactive({ status: '', scaleId: '' });

const assessmentVisible = ref(false);
const currentAssessment = ref<Assessment | null>(null);

const reportLoading = ref(false);
const reports = ref<ReportView[]>([]);
const reportVisible = ref(false);
const currentReport = ref<ReportView | null>(null);

const interpretVisible = ref(false);
const interpreting = ref<ReportView | null>(null);
const interpretText = ref('');
const interpretingSaving = ref(false);

const assignmentLoading = ref(false);
const assignments = ref<Assignment[]>([]);
const assignVisible = ref(false);
const assigning = ref(false);
const assignForm = reactive({ scaleId: '', profileId: '', expiresInDays: 7 });
const lastLink = ref('');

const pendingReports = computed(() => reports.value.filter((item) => !item.interpretation).length);
const dimensionRows = computed(() =>
  Object.entries(currentAssessment.value?.dimensions ?? {}).map(([name, value]) => ({ name, value })),
);

const scaleName = (scaleId: string) => scales.value.find((item) => item.scaleId === scaleId)?.name ?? scaleId;
const clientName = (profileId: string | null) =>
  profileId ? clients.value.find((item) => item.profileId === profileId)?.name ?? profileId : '';

const assessmentText = (status: string) => ASSESSMENT_STATUS.find((item) => item.value === status)?.label ?? status;
const assessmentTone = (status: string) => {
  if (status === 'scored') return 'success';
  if (status === 'submitted') return 'warning';
  if (status === 'interrupted') return 'danger';
  return 'info';
};
const riskText = (level: string) => ({ none: '无风险', low: '低风险', high: '高风险' })[level] ?? level;
const riskTone = (level: string) => (level === 'high' ? 'danger' : level === 'low' ? 'warning' : 'info');
const assignmentText = (status: string) =>
  ({ pending: '待打开', viewed: '已打开', completed: '已完成', expired: '已过期' })[status] ?? status;
const assignmentTone = (status: string) => {
  if (status === 'completed') return 'success';
  if (status === 'expired') return 'info';
  return 'warning';
};

async function loadBase(): Promise<void> {
  try {
    const [scalePage, clientPage] = await Promise.all([assessmentApi.scales(), clientApi.list({ pageSize: 100 })]);
    scales.value = scalePage.items;
    clients.value = clientPage.items;
  } catch {
    // ignore
  }
}

async function loadAssessments(page = assessmentPage.value): Promise<void> {
  assessmentLoading.value = true;
  assessmentPage.value = page;
  try {
    const result = await assessmentApi.list({
      status: assessmentQuery.status,
      scaleId: assessmentQuery.scaleId,
      page,
      pageSize: assessmentPageSize.value,
    });
    assessments.value = result.items;
    assessmentTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    assessmentLoading.value = false;
  }
}

async function loadReports(): Promise<void> {
  reportLoading.value = true;
  try {
    reports.value = await assessmentApi.reports();
  } catch {
    // ignore
  } finally {
    reportLoading.value = false;
  }
}

async function loadAssignments(): Promise<void> {
  assignmentLoading.value = true;
  try {
    assignments.value = await assessmentApi.assignments();
  } catch {
    // ignore
  } finally {
    assignmentLoading.value = false;
  }
}

function openAssessment(row: Assessment): void {
  currentAssessment.value = row;
  assessmentVisible.value = true;
}

function openReport(row: ReportView): void {
  currentReport.value = row;
  reportVisible.value = true;
}

function openInterpret(row: ReportView): void {
  interpreting.value = row;
  interpretText.value = row.interpretation ?? '';
  interpretVisible.value = true;
}

async function saveInterpret(): Promise<void> {
  if (!interpreting.value) return;
  if (interpretText.value.trim().length < 10) {
    ElMessage.warning('解读内容不少于 10 个字');
    return;
  }
  interpretingSaving.value = true;
  try {
    await assessmentApi.interpret(interpreting.value.reportId, interpretText.value.trim());
    ElMessage.success('解读已保存，已通知来访者');
    interpretVisible.value = false;
    await loadReports();
    if (currentReport.value?.reportId === interpreting.value.reportId) {
      currentReport.value = reports.value.find((item) => item.reportId === interpreting.value?.reportId) ?? null;
    }
  } catch {
    // ignore
  } finally {
    interpretingSaving.value = false;
  }
}

function openAssign(): void {
  assignForm.scaleId = scales.value[0]?.scaleId ?? '';
  assignForm.profileId = '';
  assignForm.expiresInDays = 7;
  lastLink.value = '';
  assignVisible.value = true;
}

async function saveAssign(): Promise<void> {
  if (!assignForm.scaleId) {
    ElMessage.warning('请选择量表');
    return;
  }
  assigning.value = true;
  try {
    const result = await assessmentApi.assign({
      scaleId: assignForm.scaleId,
      profileId: assignForm.profileId || undefined,
      expiresInDays: assignForm.expiresInDays,
    });
    lastLink.value = `${CUSTOMER_BASE}/#/pages/assessment/index?token=${result.token}`;
    ElMessage.success('专属链接已生成');
    await loadAssignments();
  } catch {
    // ignore
  } finally {
    assigning.value = false;
  }
}

function copyLink(token: string): void {
  void copyText(`${CUSTOMER_BASE}/#/pages/assessment/index?token=${token}`);
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    ElMessage.success('链接已复制');
  } catch {
    ElMessage.warning('复制失败，请手动选择链接复制');
  }
}

onMounted(async () => {
  await loadBase();
  await Promise.all([loadAssessments(1), loadReports(), loadAssignments()]);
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

.ellipsis {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.dimensions {
  margin-top: 16px;
  display: grid;
  gap: 8px;
}

.dimension-row {
  display: grid;
  grid-template-columns: 110px 1fr 44px;
  gap: 10px;
  align-items: center;
}

.detail-alert {
  margin-top: 16px;
}

.section {
  margin-top: 18px;
  display: grid;
  gap: 8px;
}

.paragraph {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink1);
  white-space: pre-wrap;
}

.drawer-foot {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}

.link-row {
  display: flex;
  gap: 8px;
  width: 100%;
}
</style>
