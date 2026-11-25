<template>
  <div class="dashboard">
    <section class="hero">
      <div>
        <h2>你好，{{ name }}</h2>
        <p>
          今天有 <strong>{{ counts.todayAppointments }}</strong> 场咨询，{{ counts.pendingConfirm }} 个预约待确认；
          未读消息 {{ counts.unreadMessages }} 条，高风险来访者 {{ counts.highRiskClients }} 位。
        </p>
        <div class="chips">
          <span class="chip">{{ auth.user?.phoneMasked ?? '未绑定手机号' }}</span>
          <span v-if="overview?.counselor" class="chip sage">资质：{{ statusText(overview.counselor.status) }}</span>
          <span class="chip sage">评分 {{ overview?.counselor ? (overview.counselor.rating / 100).toFixed(2) : '--' }}</span>
        </div>
      </div>
      <div class="hero-mark">拾</div>
    </section>

    <el-alert
      v-for="(alert, index) in overview?.alerts ?? []"
      :key="index"
      :title="alert"
      :type="alert.includes('高风险') || alert.includes('资质未生效') ? 'warning' : 'info'"
      :closable="false"
      show-icon
      class="alert-row"
    />

    <div class="grid" v-loading="loading">
      <div class="stat-card">
        <div class="stat-t">今日预约</div>
        <div class="stat-v">{{ counts.todayAppointments }}</div>
        <div class="stat-d">近 7 日 {{ counts.upcoming7d }} 场</div>
      </div>
      <div class="stat-card sage">
        <div class="stat-t">待确认预约</div>
        <div class="stat-v">{{ counts.pendingConfirm }}</div>
        <div class="stat-d">请及时与来访者确认</div>
      </div>
      <div class="stat-card">
        <div class="stat-t">待解读报告</div>
        <div class="stat-v">{{ counts.pendingInterpretation }}</div>
        <div class="stat-d">测评完成后 48h 内回写解读</div>
      </div>
      <div class="stat-card warn">
        <div class="stat-t">未读消息</div>
        <div class="stat-v">{{ counts.unreadMessages }}</div>
        <div class="stat-d">通知 {{ counts.unreadNotifications }} 条</div>
      </div>
      <div class="stat-card danger">
        <div class="stat-t">高风险来访者</div>
        <div class="stat-v">{{ counts.highRiskClients }}</div>
        <div class="stat-d">按危机干预流程跟进</div>
      </div>
      <div class="stat-card">
        <div class="stat-t">本月结算收入</div>
        <div class="stat-v">{{ money(overview?.revenue.monthSettledCent ?? 0) }}</div>
        <div class="stat-d">待结算 {{ money(overview?.revenue.pendingSettleCent ?? 0) }}</div>
      </div>
    </div>

    <div class="two-col">
      <el-card shadow="never">
        <template #header>
          <div class="card-head">
            <span>今日日程 · {{ overview?.today.date ?? '--' }}</span>
            <el-button link type="primary" @click="go('/schedule')">排班管理</el-button>
          </div>
        </template>
        <el-empty v-if="!todayAppointments.length" description="今天没有咨询安排，记得留些时间给自己" :image-size="64" />
        <div v-else class="timeline">
          <div v-for="item in todayAppointments" :key="item.appointmentId" class="timeline-row">
            <div class="time mono">{{ formatClock(item.startAt) }} - {{ formatClock(item.endAt) }}</div>
            <div class="timeline-main">
              <div class="strong">{{ item.clientName || item.userId }}</div>
              <div class="muted">{{ modeText(item.mode) }} · {{ appointmentText(item.status) }}</div>
            </div>
            <el-tag size="small" effect="plain" :type="appointmentTone(item.status)">
              {{ appointmentText(item.status) }}
            </el-tag>
            <el-button v-if="item.roomId" size="small" type="primary" plain @click="openRoom">进入咨询室</el-button>
          </div>
        </div>
      </el-card>

      <el-card shadow="never">
        <template #header>
          <div class="card-head">
            <span>即将到来</span>
            <el-button link type="primary" @click="go('/schedule')">查看全部</el-button>
          </div>
        </template>
        <el-empty v-if="!upcoming.length" description="暂无待进行的预约" :image-size="64" />
        <div v-else class="timeline">
          <div v-for="item in upcoming" :key="item.appointmentId" class="timeline-row">
            <div class="time mono">{{ formatDay(item.startAt) }} {{ formatClock(item.startAt) }}</div>
            <div class="timeline-main">
              <div class="strong">{{ item.clientName || item.userId }}</div>
              <div class="muted">{{ modeText(item.mode) }}</div>
            </div>
            <el-tag size="small" effect="plain" :type="appointmentTone(item.status)">
              {{ appointmentText(item.status) }}
            </el-tag>
          </div>
        </div>
      </el-card>
    </div>

    <div class="two-col">
      <el-card shadow="never">
        <template #header>
          <div class="card-head">
            <span>高风险来访者</span>
            <el-button link type="primary" @click="go('/clients')">来访者档案</el-button>
          </div>
        </template>
        <el-empty v-if="!riskClients.length" description="暂无高风险档案" :image-size="64" />
        <div v-else class="risk-list">
          <div v-for="item in riskClients" :key="item.profileId" class="risk-row">
            <div>
              <div class="strong">{{ item.name }}</div>
              <div class="muted">{{ item.mainIssues || '未填写主诉' }} · 最近联系 {{ formatTime(item.lastContactAt) }}</div>
            </div>
            <el-tag size="small" type="danger" effect="plain">高风险</el-tag>
          </div>
        </div>
      </el-card>

      <el-card shadow="never">
        <template #header>
          <div class="card-head">
            <span>待解读报告</span>
            <el-button link type="primary" @click="go('/records')">测评记录</el-button>
          </div>
        </template>
        <el-empty v-if="!pendingReports.length" description="暂无待解读报告" :image-size="64" />
        <div v-else class="risk-list">
          <div v-for="item in pendingReports" :key="item.reportId" class="risk-row">
            <div>
              <div class="strong mono">{{ item.reportId }}</div>
              <div class="muted">{{ formatTime(item.createdAt) }} · 风险标记 {{ item.riskLevel }}</div>
            </div>
            <el-button size="small" type="primary" plain @click="openInterpret(item.reportId)">撰写解读</el-button>
          </div>
        </div>
      </el-card>
    </div>

    <el-dialog v-model="interpretVisible" title="撰写报告解读" width="560px">
      <el-alert type="info" :closable="false" show-icon title="解读将加密存储并推送给来访者，请避免下诊断结论，聚焦可执行建议。" class="dialog-alert" />
      <el-input v-model="interpretText" type="textarea" :rows="8" maxlength="2000" show-word-limit placeholder="结合测评结果给出温和、可执行的建议…" />
      <template #footer>
        <el-button @click="interpretVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitInterpret">提交解读</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { assessmentApi, workbenchApi, type WorkbenchOverview } from '@/api/business';
import { useAuthStore } from '@/stores/auth';
import { formatClock, formatDay, formatTime, money } from '@/utils/format';

const auth = useAuthStore();
const router = useRouter();

const loading = ref(false);
const overview = ref<WorkbenchOverview | null>(null);
const interpretVisible = ref(false);
const interpretText = ref('');
const interpretReportId = ref('');
const saving = ref(false);

const name = computed(() => overview.value?.counselor?.realName || auth.user?.nickname || '咨询师');
const counts = computed(
  () =>
    overview.value?.counts ?? {
      todayAppointments: 0,
      pendingConfirm: 0,
      upcoming7d: 0,
      pendingInterpretation: 0,
      highRiskClients: 0,
      unreadMessages: 0,
      unreadNotifications: 0,
    },
);
const todayAppointments = computed(() => overview.value?.today.appointments ?? []);
const upcoming = computed(() => overview.value?.upcoming ?? []);
const riskClients = computed(() => overview.value?.riskClients ?? []);
const pendingReports = computed(() => overview.value?.pendingReports ?? []);

const statusText = (status: string) =>
  ({ draft: '草稿', pending: '审核中', approved: '已通过', rejected: '已驳回', active: '生效中', suspended: '已停用' })[status] ??
  status;
const appointmentText = (status: string) =>
  ({ pending: '待确认', confirmed: '已确认', completed: '已完成', canceled: '已取消', no_show: '爽约', expired: '已过期' })[status] ??
  status;
const appointmentTone = (status: string) => {
  if (status === 'confirmed' || status === 'completed') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'no_show') return 'danger';
  return 'info';
};
const modeText = (mode: string) => ({ video: '视频咨询', voice: '语音咨询', text: '文字咨询' })[mode] ?? mode;

async function load(): Promise<void> {
  loading.value = true;
  try {
    overview.value = await workbenchApi.overview();
  } catch {
    // ignore
  } finally {
    loading.value = false;
  }
}

function go(path: string): void {
  void router.push(path);
}

function openRoom(): void {
  ElMessage.info('视频咨询室由第三方能力接入，联调阶段可先用站内消息沟通');
  void router.push('/messages');
}

function openInterpret(reportId: string): void {
  interpretReportId.value = reportId;
  interpretText.value = '';
  interpretVisible.value = true;
}

async function submitInterpret(): Promise<void> {
  if (interpretText.value.trim().length < 10) {
    ElMessage.warning('请填写不少于 10 字的解读内容');
    return;
  }
  saving.value = true;
  try {
    await assessmentApi.interpret(interpretReportId.value, interpretText.value.trim());
    ElMessage.success('解读已提交并通知来访者');
    interpretVisible.value = false;
    await load();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.dashboard {
  max-width: 1080px;
  margin: 0 auto;
  display: grid;
  gap: 16px;
}

.hero {
  border-radius: var(--radius);
  padding: 26px 28px;
  color: #fff;
  background: linear-gradient(135deg, var(--brand), #e8a06e);
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 10px 26px rgba(217, 134, 87, 0.28);
  position: relative;
  overflow: hidden;
}

.hero::after {
  content: '';
  position: absolute;
  right: -40px;
  top: -60px;
  width: 180px;
  height: 180px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
}

.hero h2 {
  margin: 0 0 8px;
  font-size: 22px;
}

.hero p {
  margin: 0;
  max-width: 620px;
  font-size: 13px;
  line-height: 1.7;
  opacity: 0.94;
}

.chips {
  margin-top: 14px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.chip {
  font-size: 11px;
  padding: 3px 10px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.22);
}

.chip.sage {
  background: rgba(79, 115, 103, 0.35);
}

.hero-mark {
  font-size: 72px;
  font-weight: 700;
  opacity: 0.18;
  z-index: 1;
}

.alert-row {
  border-radius: var(--radius-s);
}

.grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.stat-card {
  background: var(--card);
  border-radius: var(--radius-s);
  padding: 16px 18px;
  box-shadow: var(--shadow-s);
  border-left: 3px solid var(--brand);
}

.stat-card.sage {
  border-left-color: var(--sage);
}

.stat-card.warn {
  border-left-color: var(--gold);
}

.stat-card.danger {
  border-left-color: var(--alert);
}

.stat-t {
  font-size: 12px;
  color: var(--ink2);
}

.stat-v {
  font-size: 26px;
  font-weight: 700;
  margin: 4px 0 2px;
  font-variant-numeric: tabular-nums;
}

.stat-d {
  font-size: 11px;
  color: var(--ink3);
}

.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 700;
  font-size: 13px;
}

.timeline {
  display: grid;
  gap: 10px;
}

.timeline-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: var(--radius-s);
  background: var(--brand-tint);
}

.time {
  font-size: 12px;
  color: var(--brand-deep);
  font-weight: 700;
  min-width: 92px;
}

.timeline-main {
  flex: 1;
  min-width: 0;
}

.risk-list {
  display: grid;
  gap: 10px;
}

.risk-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: var(--radius-s);
  background: #fbf8f4;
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

.dialog-alert {
  margin-bottom: 12px;
}

@media (max-width: 1080px) {
  .grid,
  .two-col {
    grid-template-columns: 1fr;
  }
}
</style>
