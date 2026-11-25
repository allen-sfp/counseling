<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>来访者档案</h2>
        <p>档案、时间线、标签与关怀提醒（Z2）；笔记与紧急联系人加密存储，敏感查看留痕。</p>
      </div>
      <el-button type="primary" @click="openCreate">建立档案</el-button>
    </div>

    <el-card shadow="never">
      <div class="filters">
        <el-input v-model="query.keyword" placeholder="姓名 / 手机号 / 主诉" clearable style="width: 210px" @keyup.enter="search" />
        <el-select v-model="query.riskLevel" placeholder="风险等级" clearable style="width: 120px">
          <el-option label="正常" value="normal" />
          <el-option label="关注" value="attention" />
          <el-option label="高风险" value="high" />
        </el-select>
        <el-input v-model="query.tag" placeholder="标签" clearable style="width: 120px" @keyup.enter="search" />
        <el-select v-model="query.status" placeholder="档案状态" clearable style="width: 110px">
          <el-option label="进行中" value="active" />
          <el-option label="已归档" value="archived" />
        </el-select>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="load">刷新</el-button>
      </div>

      <el-table v-loading="loading" :data="items" stripe>
        <el-table-column label="来访者" min-width="170">
          <template #default="{ row }">
            <div class="strong">{{ row.name }}</div>
            <div class="muted">{{ row.gender === 'male' ? '男' : row.gender === 'female' ? '女' : '未填写' }} · {{ row.birthYear ?? '--' }} 年生</div>
          </template>
        </el-table-column>
        <el-table-column label="主诉" min-width="200">
          <template #default="{ row }">{{ row.mainIssues || '—' }}</template>
        </el-table-column>
        <el-table-column label="标签" min-width="150">
          <template #default="{ row }">
            <el-tag v-for="tag in row.tags ?? []" :key="tag" size="small" effect="plain" class="tag-item">{{ tag }}</el-tag>
            <span v-if="!(row.tags ?? []).length" class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="风险" width="90">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="riskTone(row.riskLevel)">{{ riskText(row.riskLevel) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="最近联系" width="145">
          <template #default="{ row }">{{ formatTime(row.lastContactAt) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="row.status === 'active' ? 'success' : 'info'">
              {{ row.status === 'active' ? '进行中' : '已归档' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">档案详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" layout="total, prev, pager, next" @current-change="load" />
      </div>
    </el-card>

    <!-- 建档 / 编辑 -->
    <el-dialog v-model="formVisible" :title="editing ? '编辑档案' : '建立来访者档案'" width="560px">
      <el-form label-width="90px">
        <el-form-item label="姓名" required><el-input v-model="form.name" maxlength="32" /></el-form-item>
        <el-form-item label="性别">
          <el-select v-model="form.gender" clearable style="width: 100%">
            <el-option label="男" value="male" /><el-option label="女" value="female" /><el-option label="其他" value="other" />
          </el-select>
        </el-form-item>
        <el-form-item label="出生年份"><el-input-number v-model="form.birthYear" :min="1900" :max="2026" style="width: 100%" /></el-form-item>
        <el-form-item label="手机号"><el-input v-model="form.phone" maxlength="20" placeholder="仅保存脱敏号码" /></el-form-item>
        <el-form-item label="标签"><el-input v-model="form.tags" placeholder="多个用英文逗号分隔，如：焦虑,职场" /></el-form-item>
        <el-form-item label="主诉"><el-input v-model="form.mainIssues" type="textarea" :rows="2" maxlength="500" /></el-form-item>
        <el-form-item label="风险等级">
          <el-radio-group v-model="form.riskLevel">
            <el-radio value="normal">正常</el-radio><el-radio value="attention">关注</el-radio><el-radio value="high">高风险</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="紧急联系人"><el-input v-model="form.emergencyContact" maxlength="64" placeholder="加密存储" /></el-form-item>
        <el-form-item label="咨询笔记"><el-input v-model="form.note" type="textarea" :rows="3" maxlength="2000" placeholder="加密存储，查看留痕" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveProfile">保存</el-button>
      </template>
    </el-dialog>

    <!-- 档案详情 -->
    <el-drawer v-model="detailVisible" title="来访者档案" size="580px">
      <template v-if="detail">
        <div class="detail-head">
          <div>
            <h3>{{ detail.name }}</h3>
            <div class="muted">
              {{ detail.gender === 'male' ? '男' : detail.gender === 'female' ? '女' : '未填写' }} ·
              {{ detail.birthYear ?? '--' }} 年生 · {{ detail.phoneMasked || '未留手机号' }}
            </div>
          </div>
          <div class="detail-actions">
            <el-button size="small" @click="openEdit(detail)">编辑</el-button>
            <el-button v-if="detail.status === 'active'" size="small" type="danger" plain @click="archiveProfile">归档</el-button>
          </div>
        </div>

        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="风险等级">
            <el-tag size="small" effect="plain" :type="riskTone(detail.riskLevel)">{{ riskText(detail.riskLevel) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="主诉">{{ detail.mainIssues || '—' }}</el-descriptions-item>
          <el-descriptions-item label="标签">
            <el-tag v-for="tag in detail.tags ?? []" :key="tag" size="small" effect="plain" class="tag-item">{{ tag }}</el-tag>
            <span v-if="!(detail.tags ?? []).length">—</span>
          </el-descriptions-item>
          <el-descriptions-item label="紧急联系人">{{ detail.emergencyContact || '—' }}</el-descriptions-item>
          <el-descriptions-item label="咨询笔记">{{ detail.note || '—' }}</el-descriptions-item>
        </el-descriptions>

        <el-tabs v-model="detailTab" class="detail-tabs">
          <el-tab-pane label="时间线" name="timeline">
            <div class="filters">
              <el-button size="small" type="primary" plain @click="openTimeline">追加记录</el-button>
            </div>
            <el-empty v-if="!timeline.length" description="暂无时间线事件" :image-size="60" />
            <div v-else class="timeline">
              <div v-for="event in timeline" :key="event.eventId" class="timeline-row">
                <div class="timeline-dot" />
                <div class="timeline-main">
                  <div class="strong">{{ event.title }}</div>
                  <div class="muted">{{ formatTime(event.occurredAt) }} · {{ event.type }}</div>
                  <div v-if="event.content" class="timeline-content">{{ event.content }}</div>
                </div>
              </div>
            </div>
          </el-tab-pane>
          <el-tab-pane label="关怀提醒" name="reminders">
            <div class="filters">
              <el-button size="small" type="primary" plain @click="openReminder">新建提醒</el-button>
            </div>
            <el-empty v-if="!reminders.length" description="暂无提醒" :image-size="60" />
            <div v-else class="risk-list">
              <div v-for="item in reminders" :key="item.reminderId" class="risk-row">
                <div>
                  <div class="strong">{{ item.title }}</div>
                  <div class="muted">{{ formatTime(item.remindAt) }} · {{ item.status === 'pending' ? '待发送' : item.status === 'sent' ? '已发送' : '已取消' }}</div>
                  <div class="muted">{{ item.content }}</div>
                </div>
                <el-button v-if="item.status === 'pending'" size="small" link type="danger" @click="cancelReminder(item)">取消</el-button>
              </div>
            </div>
          </el-tab-pane>
        </el-tabs>
      </template>
    </el-drawer>

    <!-- 追加时间线 -->
    <el-dialog v-model="timelineVisible" title="追加咨询记录" width="480px">
      <el-form label-width="80px">
        <el-form-item label="标题" required><el-input v-model="timelineForm.title" maxlength="128" placeholder="如：第 3 次咨询" /></el-form-item>
        <el-form-item label="类型">
          <el-select v-model="timelineForm.type" style="width: 100%">
            <el-option label="咨询记录" value="note" /><el-option label="测评" value="assessment" />
            <el-option label="预约" value="appointment" /><el-option label="订单" value="order" />
            <el-option label="关怀" value="reminder" /><el-option label="系统" value="system" />
          </el-select>
        </el-form-item>
        <el-form-item label="内容"><el-input v-model="timelineForm.content" type="textarea" :rows="4" maxlength="2000" placeholder="加密存储" /></el-form-item>
        <el-form-item label="发生时间">
          <el-date-picker v-model="timelineForm.occurredAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="默认当前时间" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="timelineVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveTimeline">保存</el-button>
      </template>
    </el-dialog>

    <!-- 新建提醒 -->
    <el-dialog v-model="reminderVisible" title="新建关怀提醒" width="480px">
      <el-form label-width="80px">
        <el-form-item label="标题" required><el-input v-model="reminderForm.title" maxlength="64" placeholder="如：复诊提醒" /></el-form-item>
        <el-form-item label="内容" required><el-input v-model="reminderForm.content" type="textarea" :rows="3" maxlength="500" /></el-form-item>
        <el-form-item label="提醒时间" required>
          <el-date-picker v-model="reminderForm.remindAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" style="width: 100%" />
        </el-form-item>
        <el-form-item label="提醒渠道">
          <el-checkbox-group v-model="reminderForm.channels">
            <el-checkbox value="inbox">站内信</el-checkbox>
            <el-checkbox value="sms">短信</el-checkbox>
            <el-checkbox value="wechat">微信</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="reminderVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveReminder">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import {
  clientApi,
  type CareReminder,
  type ClientDetail,
  type ClientProfile,
  type RiskLevel,
  type TimelineEvent,
} from '@/api/business';
import { formatTime } from '@/utils/format';

const loading = ref(false);
const items = ref<ClientProfile[]>([]);
const total = ref(0);
const query = reactive({ keyword: '', riskLevel: '', tag: '', status: '', page: 1, pageSize: 20 });

const formVisible = ref(false);
const saving = ref(false);
const editing = ref<ClientProfile | null>(null);
const form = reactive({
  name: '',
  gender: '',
  birthYear: undefined as number | undefined,
  phone: '',
  tags: '',
  mainIssues: '',
  riskLevel: 'normal' as RiskLevel,
  emergencyContact: '',
  note: '',
});

const detailVisible = ref(false);
const detail = ref<ClientDetail | null>(null);
const detailTab = ref('timeline');
const timeline = ref<TimelineEvent[]>([]);
const reminders = ref<CareReminder[]>([]);

const timelineVisible = ref(false);
const timelineForm = reactive({ title: '', type: 'note', content: '', occurredAt: '' });

const reminderVisible = ref(false);
const reminderForm = reactive({ title: '', content: '', remindAt: '', channels: ['inbox'] as string[] });

const riskText = (level: string) => ({ normal: '正常', attention: '关注', high: '高风险' })[level] ?? level;
const riskTone = (level: string) => {
  if (level === 'high') return 'danger';
  if (level === 'attention') return 'warning';
  return 'success';
};
const splitTags = (value: string): string[] | undefined => {
  const list = value.split(',').map((item) => item.trim()).filter(Boolean);
  return list.length ? list : undefined;
};

async function load(): Promise<void> {
  loading.value = true;
  try {
    const result = await clientApi.list({ ...query });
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

function resetForm(): void {
  form.name = '';
  form.gender = '';
  form.birthYear = undefined;
  form.phone = '';
  form.tags = '';
  form.mainIssues = '';
  form.riskLevel = 'normal';
  form.emergencyContact = '';
  form.note = '';
}

function openCreate(): void {
  editing.value = null;
  resetForm();
  formVisible.value = true;
}

function openEdit(row: ClientProfile | ClientDetail): void {
  editing.value = row;
  form.name = row.name;
  form.gender = row.gender ?? '';
  form.birthYear = row.birthYear ?? undefined;
  form.phone = '';
  form.tags = (row.tags ?? []).join(',');
  form.mainIssues = row.mainIssues ?? '';
  form.riskLevel = row.riskLevel;
  form.emergencyContact = 'emergencyContact' in row ? row.emergencyContact ?? '' : '';
  form.note = 'note' in row ? row.note ?? '' : '';
  formVisible.value = true;
}

async function saveProfile(): Promise<void> {
  if (!form.name.trim()) {
    ElMessage.warning('请填写来访者姓名');
    return;
  }
  saving.value = true;
  try {
    const payload = {
      name: form.name.trim(),
      gender: form.gender || undefined,
      birthYear: form.birthYear,
      phone: form.phone || undefined,
      tags: splitTags(form.tags),
      mainIssues: form.mainIssues || undefined,
      riskLevel: form.riskLevel,
      emergencyContact: form.emergencyContact || undefined,
      note: form.note || undefined,
    };
    if (editing.value) {
      await clientApi.update(editing.value.profileId, payload);
      ElMessage.success('已保存');
      if (detail.value && detail.value.profileId === editing.value.profileId) {
        await openDetail(detail.value);
      }
    } else {
      await clientApi.create(payload);
      ElMessage.success('已建立档案');
    }
    formVisible.value = false;
    await load();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function openDetail(row: ClientProfile): Promise<void> {
  detailVisible.value = true;
  detailTab.value = 'timeline';
  try {
    detail.value = await clientApi.detail(row.profileId);
    timeline.value = await clientApi.timeline(row.profileId);
    reminders.value = await clientApi.reminders({ profileId: row.profileId });
  } catch {
    // ignore
  }
}

async function archiveProfile(): Promise<void> {
  if (!detail.value) return;
  try {
    await ElMessageBox.confirm('归档后档案不可在列表中直接查看，确认归档？', '归档档案', { type: 'warning' });
    await clientApi.archive(detail.value.profileId);
    ElMessage.success('已归档');
    detailVisible.value = false;
    await load();
  } catch {
    // cancel or request error
  }
}

function openTimeline(): void {
  timelineForm.title = '';
  timelineForm.type = 'note';
  timelineForm.content = '';
  timelineForm.occurredAt = '';
  timelineVisible.value = true;
}

async function saveTimeline(): Promise<void> {
  if (!detail.value) return;
  if (!timelineForm.title.trim()) {
    ElMessage.warning('请填写记录标题');
    return;
  }
  saving.value = true;
  try {
    await clientApi.addTimeline(detail.value.profileId, {
      type: timelineForm.type,
      title: timelineForm.title.trim(),
      content: timelineForm.content || undefined,
      occurredAt: timelineForm.occurredAt || undefined,
    });
    ElMessage.success('已追加记录');
    timelineVisible.value = false;
    timeline.value = await clientApi.timeline(detail.value.profileId);
    await load();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

function openReminder(): void {
  reminderForm.title = '';
  reminderForm.content = '';
  reminderForm.remindAt = '';
  reminderForm.channels = ['inbox'];
  reminderVisible.value = true;
}

async function saveReminder(): Promise<void> {
  if (!detail.value) return;
  if (!reminderForm.title.trim() || !reminderForm.content.trim() || !reminderForm.remindAt) {
    ElMessage.warning('请完整填写提醒信息');
    return;
  }
  saving.value = true;
  try {
    await clientApi.createReminder({
      profileId: detail.value.profileId,
      title: reminderForm.title.trim(),
      content: reminderForm.content.trim(),
      remindAt: reminderForm.remindAt,
      channels: reminderForm.channels,
    });
    ElMessage.success('提醒已创建');
    reminderVisible.value = false;
    reminders.value = await clientApi.reminders({ profileId: detail.value.profileId });
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function cancelReminder(item: CareReminder): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认取消提醒「${item.title}」？`, '取消提醒', { type: 'warning' });
    await clientApi.cancelReminder(item.reminderId);
    ElMessage.success('已取消');
    if (detail.value) {
      reminders.value = await clientApi.reminders({ profileId: detail.value.profileId });
    }
  } catch {
    // cancel or request error
  }
}

onMounted(load);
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

.tag-item {
  margin-right: 4px;
}

.detail-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.detail-head h3 {
  margin: 0 0 4px;
  font-size: 18px;
}

.detail-actions {
  display: flex;
  gap: 8px;
}

.detail-tabs {
  margin-top: 12px;
}

.timeline {
  display: grid;
  gap: 12px;
}

.timeline-row {
  display: flex;
  gap: 10px;
  padding-left: 4px;
}

.timeline-dot {
  width: 8px;
  height: 8px;
  margin-top: 7px;
  border-radius: 50%;
  background: var(--brand);
  flex: 0 0 8px;
}

.timeline-main {
  flex: 1;
  min-width: 0;
}

.timeline-content {
  margin-top: 4px;
  font-size: 12px;
  color: var(--ink2);
  background: #fbf8f4;
  border-radius: 8px;
  padding: 8px 10px;
  white-space: pre-wrap;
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
</style>
