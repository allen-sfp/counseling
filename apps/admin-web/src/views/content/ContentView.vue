<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>内容与运营</h2>
        <p>内容审核台（O2）、量表上下架（C1）、IM 危机消息预警（C6 高风险留痕）。</p>
      </div>
    </div>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="内容审核" name="contents">
        <el-card shadow="never">
          <div class="filters">
            <el-input v-model="contentQuery.keyword" placeholder="标题关键词" clearable style="width: 220px" @keyup.enter="searchContents" />
            <el-select v-model="contentQuery.status" placeholder="状态" clearable style="width: 130px">
              <el-option v-for="item in CONTENT_STATUS" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-select v-model="contentQuery.type" placeholder="类型" clearable style="width: 120px">
              <el-option label="图文" value="article" />
              <el-option label="音频" value="audio" />
              <el-option label="视频" value="video" />
            </el-select>
            <el-button type="primary" @click="searchContents">查询</el-button>
            <el-button @click="loadContents">刷新</el-button>
          </div>

          <el-table v-loading="contentLoading" :data="contentItems" stripe>
            <el-table-column label="内容" min-width="220">
              <template #default="{ row }">
                <div class="strong">{{ row.title }}</div>
                <div class="muted">{{ typeText(row.type) }} · 作者 {{ row.authorCounselorId || '平台' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="风控命中" min-width="160">
              <template #default="{ row }">
                <template v-if="(row.riskHits ?? []).length">
                  <el-tag v-for="hit in row.riskHits ?? []" :key="hit" size="small" type="danger" effect="plain" class="hit-tag">{{ hit }}</el-tag>
                </template>
                <span v-else class="muted">未命中</span>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="contentTone(row.status)">{{ contentText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="创建时间" width="155">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="200" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openContent(row)">详情</el-button>
                <template v-if="row.status === 'pending'">
                  <el-button v-perm="'content:review'" link type="success" size="small" @click="reviewContent(row, 'approve')">通过</el-button>
                  <el-button v-perm="'content:review'" link type="danger" size="small" @click="reviewContent(row, 'reject')">驳回</el-button>
                </template>
                <el-button v-if="row.status === 'approved'" v-perm="'content:manage'" link type="primary" size="small" @click="publishContent(row)">发布</el-button>
                <el-button v-if="row.status === 'published'" v-perm="'content:manage'" link type="warning" size="small" @click="offlineContent(row)">下架</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination v-model:current-page="contentQuery.page" v-model:page-size="contentQuery.pageSize" :total="contentTotal" layout="total, prev, pager, next" @current-change="loadContents" />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="量表管理" name="scales">
        <el-card shadow="never">
          <div class="filters">
            <el-button @click="loadScales">刷新量表</el-button>
            <span class="muted hint">量表由种子数据初始化，当前仅支持上下架；题目计分逻辑在服务端（C1 / Z3）。</span>
          </div>

          <el-table v-loading="scaleLoading" :data="scaleItems" stripe>
            <el-table-column label="量表" min-width="220">
              <template #default="{ row }">
                <div class="strong">{{ row.name }}</div>
                <div class="muted mono">{{ row.code }} · {{ row.category || '通用' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="题量" width="80">
              <template #default="{ row }">{{ questionCounts[row.scaleId] ?? 0 }}</template>
            </el-table-column>
            <el-table-column label="耗时" width="90">
              <template #default="{ row }">{{ row.durationMin }} 分钟</template>
            </el-table-column>
            <el-table-column label="价格" width="110">
              <template #default="{ row }">{{ row.isPaid ? money(row.priceCent) : '免费' }}</template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="row.status === 'published' ? 'success' : row.status === 'offline' ? 'info' : 'warning'">
                  {{ scaleText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{ row }">
                <el-button v-if="row.status !== 'published'" v-perm="'scale:manage'" link type="success" size="small" @click="setScaleStatus(row, 'published')">发布</el-button>
                <el-button v-if="row.status === 'published'" v-perm="'scale:manage'" link type="warning" size="small" @click="setScaleStatus(row, 'offline')">下架</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="危机消息" name="risk">
        <el-card shadow="never">
          <div class="filters">
            <el-date-picker v-model="riskRange" type="daterange" start-placeholder="开始日期" end-placeholder="结束日期" value-format="YYYY-MM-DD" style="width: 250px" />
            <el-button type="primary" @click="searchRisk">查询</el-button>
            <span class="muted hint">仅展示高风险命中消息；每次查看均写入审计日志（加密消息按需解密）。</span>
          </div>

          <el-table v-loading="riskLoading" :data="riskItems" stripe>
            <el-table-column label="时间" width="155">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="咨询师" width="120">
              <template #default="{ row }">{{ row.counselorName || row.counselorId || '—' }}</template>
            </el-table-column>
            <el-table-column label="来访者" width="120">
              <template #default="{ row }">
                <div>{{ row.clientName || row.clientUserId || '—' }}</div>
                <div v-if="row.clientRiskLevel" class="muted">档案风险：{{ row.clientRiskLevel }}</div>
              </template>
            </el-table-column>
            <el-table-column label="发送方" width="90">
              <template #default="{ row }">{{ row.senderRole === 'counselor' ? '咨询师' : '来访者' }}</template>
            </el-table-column>
            <el-table-column label="命中词" min-width="150">
              <template #default="{ row }">
                <el-tag v-for="hit in row.riskFlag?.hits ?? []" :key="hit" size="small" type="danger" effect="plain" class="hit-tag">{{ hit }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="消息内容" min-width="240">
              <template #default="{ row }">{{ row.content || '（解密失败）' }}</template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination v-model:current-page="riskQuery.page" v-model:page-size="riskQuery.pageSize" :total="riskTotal" layout="total, prev, pager, next" @current-change="loadRisk" />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-drawer v-model="detailVisible" title="内容详情" size="520px">
      <template v-if="current">
        <h3 class="detail-title">{{ current.title }}</h3>
        <div class="detail-meta">
          <el-tag size="small" effect="plain">{{ typeText(current.type) }}</el-tag>
          <el-tag size="small" effect="plain" :type="contentTone(current.status)">{{ contentText(current.status) }}</el-tag>
          <span class="muted">{{ formatTime(current.createdAt) }}</span>
        </div>
        <el-alert v-if="(current.riskHits ?? []).length" type="error" :closable="false" show-icon class="risk-alert" :title="`合规风控命中：${(current.riskHits ?? []).join('、')}`" />
        <div class="detail-body">{{ current.body || '（无正文）' }}</div>
        <el-descriptions v-if="current.reviewRemark" :column="1" border size="small" class="detail-desc">
          <el-descriptions-item label="审核备注">{{ current.reviewRemark }}</el-descriptions-item>
        </el-descriptions>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import {
  contentAdminApi,
  imAdminApi,
  scaleAdminApi,
  type ContentItem,
  type RiskMessage,
  type Scale,
} from '@/api/business';
import { formatTime } from '@/utils/format';

const CONTENT_STATUS = [
  { value: 'draft', label: '草稿' },
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已驳回' },
  { value: 'published', label: '已发布' },
  { value: 'offline', label: '已下架' },
];

const activeTab = ref('contents');

const contentLoading = ref(false);
const contentItems = ref<ContentItem[]>([]);
const contentTotal = ref(0);
const contentQuery = reactive({ keyword: '', status: 'pending', type: '', page: 1, pageSize: 20 });

const scaleLoading = ref(false);
const scaleItems = ref<Scale[]>([]);
const questionCounts = ref<Record<string, number>>({});

const riskLoading = ref(false);
const riskItems = ref<RiskMessage[]>([]);
const riskTotal = ref(0);
const riskRange = ref<[string, string] | null>(null);
const riskQuery = reactive({ page: 1, pageSize: 20 });

const detailVisible = ref(false);
const current = ref<ContentItem | null>(null);

const money = (cent: number) => `¥${(cent / 100).toFixed(2)}`;
const typeText = (type: string) => ({ article: '图文', audio: '音频', video: '视频' })[type] ?? type;
const contentText = (status: string) => CONTENT_STATUS.find((item) => item.value === status)?.label ?? status;
const contentTone = (status: string) => {
  if (status === 'published' || status === 'approved') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'rejected') return 'danger';
  return 'info';
};
const scaleText = (status: string) => ({ draft: '草稿', published: '已发布', offline: '已下架' })[status] ?? status;

async function loadContents(): Promise<void> {
  contentLoading.value = true;
  try {
    const result = await contentAdminApi.list({ ...contentQuery });
    contentItems.value = result.items;
    contentTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    contentLoading.value = false;
  }
}

function searchContents(): void {
  contentQuery.page = 1;
  void loadContents();
}

function openContent(row: ContentItem): void {
  current.value = row;
  detailVisible.value = true;
}

async function reviewContent(row: ContentItem, action: 'approve' | 'reject'): Promise<void> {
  try {
    const { value } = await ElMessageBox.prompt(
      action === 'approve' ? '确认内容合规，审核通过？通过后可发布上架。' : '请填写驳回原因（将通知作者修改）',
      action === 'approve' ? '审核通过' : '驳回内容',
      {
        inputType: 'textarea',
        inputValidator: action === 'reject' ? (input) => (input && input.trim() ? true : '驳回原因不能为空') : undefined,
      },
    );
    if (action === 'approve') {
      await contentAdminApi.approve(row.contentId, value || undefined);
      ElMessage.success('已通过');
    } else {
      await contentAdminApi.reject(row.contentId, value);
      ElMessage.success('已驳回');
    }
    await loadContents();
  } catch {
    // cancel or request error
  }
}

async function publishContent(row: ContentItem): Promise<void> {
  try {
    await contentAdminApi.publish(row.contentId);
    ElMessage.success('已发布');
    await loadContents();
  } catch {
    // ignore
  }
}

async function offlineContent(row: ContentItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认下架《${row.title}》？下架后用户端不可见。`, '下架内容', { type: 'warning' });
    await contentAdminApi.offline(row.contentId);
    ElMessage.success('已下架');
    await loadContents();
  } catch {
    // cancel or request error
  }
}

async function loadScales(): Promise<void> {
  scaleLoading.value = true;
  try {
    const result = await scaleAdminApi.list();
    scaleItems.value = result.items;
    questionCounts.value = result.questionCounts ?? {};
  } catch {
    // ignore
  } finally {
    scaleLoading.value = false;
  }
}

async function setScaleStatus(row: Scale, status: 'published' | 'offline'): Promise<void> {
  try {
    if (status === 'offline') {
      await ElMessageBox.confirm(`确认下架量表「${row.name}」？下架后不可再购买与作答。`, '下架量表', { type: 'warning' });
    }
    await scaleAdminApi.status(row.scaleId, status);
    ElMessage.success(status === 'published' ? '已发布' : '已下架');
    await loadScales();
  } catch {
    // cancel or request error
  }
}

async function loadRisk(): Promise<void> {
  riskLoading.value = true;
  try {
    const result = await imAdminApi.riskMessages({
      from: riskRange.value?.[0] ?? '',
      to: riskRange.value?.[1] ?? '',
      page: riskQuery.page,
      pageSize: riskQuery.pageSize,
    });
    riskItems.value = result.items;
    riskTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    riskLoading.value = false;
  }
}

function searchRisk(): void {
  riskQuery.page = 1;
  void loadRisk();
}

onMounted(() => {
  void loadContents();
  void loadScales();
  void loadRisk();
});
</script>

<style scoped>
.page {
  max-width: 1200px;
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
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.hint {
  font-size: 12px;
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

.hit-tag {
  margin-right: 4px;
}

.detail-title {
  margin: 0 0 10px;
  font-size: 18px;
}

.detail-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.risk-alert {
  margin-bottom: 12px;
}

.detail-body {
  white-space: pre-wrap;
  line-height: 1.8;
  color: var(--ink);
  background: var(--brand-tint);
  border-radius: var(--radius-s);
  padding: 14px;
}

.detail-desc {
  margin-top: 14px;
}
</style>
