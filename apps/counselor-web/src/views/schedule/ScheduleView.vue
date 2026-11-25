<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>日程与排班</h2>
        <p>时段冲突自动拦截；预约支付后自动确认，取消将释放时段并联动退款（Z4 / G6）。</p>
      </div>
      <div class="head-actions">
        <el-button @click="openSingle">新增时段</el-button>
        <el-button type="primary" @click="openBatch">批量排班</el-button>
      </div>
    </div>

    <el-tabs v-model="activeTab" @tab-change="onTabChange">
      <el-tab-pane label="我的排班" name="slots">
        <el-card shadow="never">
          <div class="filters">
            <el-date-picker v-model="slotRange" type="daterange" start-placeholder="开始日期" end-placeholder="结束日期" value-format="YYYY-MM-DD" style="width: 250px" />
            <el-button type="primary" @click="loadSlots">查询</el-button>
            <el-button @click="loadSlots">刷新</el-button>
            <span class="muted">默认展示未来 14 天</span>
          </div>

          <el-empty v-if="!slotGroups.length" description="暂无排班时段" :image-size="68" />
          <div v-else class="slot-groups">
            <div v-for="group in slotGroups" :key="group.day" class="slot-group">
              <div class="slot-day">
                {{ group.day }}
                <span class="muted">共 {{ group.items.length }} 个时段</span>
              </div>
              <div class="slot-list">
                <div v-for="slot in group.items" :key="slot.slotId" class="slot" :class="{ closed: slot.status !== 'open' }">
                  <div class="slot-time mono">{{ formatClock(slot.startAt) }} - {{ formatClock(slot.endAt) }}</div>
                  <div class="muted">{{ modeText(slot.mode) }} · {{ slot.durationMin }} 分钟</div>
                  <el-tag size="small" effect="plain" :type="slotTone(slot.status)">{{ slotText(slot.status) }}</el-tag>
                  <el-button v-if="slot.status === 'open'" size="small" link type="danger" @click="closeSlot(slot)">关闭</el-button>
                </div>
              </div>
            </div>
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="预约管理" name="appointments">
        <el-card shadow="never">
          <div class="filters">
            <el-select v-model="appointmentQuery.status" placeholder="预约状态" clearable style="width: 130px">
              <el-option v-for="item in APPOINTMENT_STATUS" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-date-picker v-model="appointmentRange" type="daterange" start-placeholder="开始日期" end-placeholder="结束日期" value-format="YYYY-MM-DD" style="width: 250px" />
            <el-button type="primary" @click="loadAppointments">查询</el-button>
          </div>

          <el-table v-loading="appointmentLoading" :data="appointments" stripe>
            <el-table-column label="来访者" min-width="150">
              <template #default="{ row }">
                <div class="strong">{{ row.clientName || row.userId }}</div>
                <el-tag v-if="row.clientRiskLevel === 'high'" size="small" type="danger" effect="plain">高风险</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="时间" min-width="180">
              <template #default="{ row }">{{ formatTime(row.startAt) }} - {{ formatClock(row.endAt) }}</template>
            </el-table-column>
            <el-table-column label="方式" width="100">
              <template #default="{ row }">{{ modeText(row.mode) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="appointmentTone(row.status)">{{ appointmentText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="230" fixed="right">
              <template #default="{ row }">
                <template v-if="row.status === 'pending' || row.status === 'confirmed'">
                  <el-button link type="success" size="small" @click="complete(row, 'completed')">确认完成</el-button>
                  <el-button link type="warning" size="small" @click="complete(row, 'no_show')">标记爽约</el-button>
                  <el-button link type="danger" size="small" @click="cancel(row)">取消</el-button>
                </template>
                <span v-else class="muted">{{ row.cancelReason || '—' }}</span>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 单个时段 -->
    <el-dialog v-model="singleVisible" title="新增排班时段" width="440px">
      <el-form label-width="90px">
        <el-form-item label="开始时间" required>
          <el-date-picker v-model="singleForm.startAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" style="width: 100%" />
        </el-form-item>
        <el-form-item label="时长（分钟）"><el-input-number v-model="singleForm.durationMin" :min="20" :max="180" :step="10" style="width: 100%" /></el-form-item>
        <el-form-item label="咨询方式">
          <el-select v-model="singleForm.mode" style="width: 100%">
            <el-option label="视频咨询" value="video" /><el-option label="语音咨询" value="voice" /><el-option label="文字咨询" value="text" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="singleVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveSingle">创建</el-button>
      </template>
    </el-dialog>

    <!-- 批量排班 -->
    <el-dialog v-model="batchVisible" title="批量生成时段" width="480px">
      <el-form label-width="90px">
        <el-form-item label="日期" required>
          <el-date-picker v-model="batchForm.dates" type="dates" value-format="YYYY-MM-DD" placeholder="选择多个日期" style="width: 100%" />
        </el-form-item>
        <el-form-item label="时间段" required>
          <div class="range-row">
            <el-time-select v-model="batchForm.startTime" start="06:00" end="23:00" step="00:30" placeholder="开始" style="width: 46%" />
            <span class="muted">至</span>
            <el-time-select v-model="batchForm.endTime" start="06:00" end="23:30" step="00:30" placeholder="结束" style="width: 46%" />
          </div>
        </el-form-item>
        <el-form-item label="单节时长"><el-input-number v-model="batchForm.durationMin" :min="20" :max="180" :step="10" style="width: 100%" /></el-form-item>
        <el-form-item label="咨询方式">
          <el-select v-model="batchForm.mode" style="width: 100%">
            <el-option label="视频咨询" value="video" /><el-option label="语音咨询" value="voice" /><el-option label="文字咨询" value="text" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="batchVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveBatch">生成</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { scheduleApi, type Appointment, type ScheduleSlot } from '@/api/business';
import { formatClock, formatDay, formatTime } from '@/utils/format';

const APPOINTMENT_STATUS = [
  { value: 'pending', label: '待确认' },
  { value: 'confirmed', label: '已确认' },
  { value: 'completed', label: '已完成' },
  { value: 'canceled', label: '已取消' },
  { value: 'no_show', label: '爽约' },
  { value: 'expired', label: '已过期' },
];

const activeTab = ref('slots');
const saving = ref(false);

const slotRange = ref<[string, string] | null>(defaultRange());
const slots = ref<ScheduleSlot[]>([]);
const singleVisible = ref(false);
const singleForm = reactive({ startAt: '', durationMin: 50, mode: 'video' as 'video' | 'voice' | 'text' });
const batchVisible = ref(false);
const batchForm = reactive({
  dates: [] as string[],
  startTime: '09:00',
  endTime: '18:00',
  durationMin: 50,
  mode: 'video' as 'video' | 'voice' | 'text',
});

const appointmentLoading = ref(false);
const appointments = ref<Appointment[]>([]);
const appointmentQuery = reactive({ status: '' });
const appointmentRange = ref<[string, string] | null>(null);

const slotGroups = computed(() => {
  const map = new Map<string, ScheduleSlot[]>();
  for (const slot of slots.value) {
    const day = formatDay(slot.startAt);
    const list = map.get(day) ?? [];
    list.push(slot);
    map.set(day, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, items]) => ({ day, items: items.sort((a, b) => (a.startAt < b.startAt ? -1 : 1)) }));
});

function defaultRange(): [string, string] {
  const from = new Date();
  const to = new Date(Date.now() + 13 * 24 * 60 * 60 * 1000);
  return [formatDay(from), formatDay(to)];
}

const modeText = (mode: string) => ({ video: '视频咨询', voice: '语音咨询', text: '文字咨询' })[mode] ?? mode;
const slotText = (status: string) => ({ open: '可预约', closed: '已关闭', full: '已约满' })[status] ?? status;
const slotTone = (status: string) => (status === 'open' ? 'success' : status === 'full' ? 'warning' : 'info');
const appointmentText = (status: string) =>
  APPOINTMENT_STATUS.find((item) => item.value === status)?.label ?? status;
const appointmentTone = (status: string) => {
  if (status === 'confirmed' || status === 'completed') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'no_show') return 'danger';
  return 'info';
};

async function loadSlots(): Promise<void> {
  try {
    const result = await scheduleApi.slots({
      from: slotRange.value?.[0] ?? '',
      to: slotRange.value?.[1] ?? '',
    });
    slots.value = result.items;
  } catch {
    // ignore
  }
}

async function loadAppointments(): Promise<void> {
  appointmentLoading.value = true;
  try {
    appointments.value = await scheduleApi.appointments({
      status: appointmentQuery.status,
      from: appointmentRange.value?.[0] ?? '',
      to: appointmentRange.value?.[1] ?? '',
    });
  } catch {
    // ignore
  } finally {
    appointmentLoading.value = false;
  }
}

function onTabChange(name: string): void {
  if (name === 'appointments') void loadAppointments();
  if (name === 'slots') void loadSlots();
}

function openSingle(): void {
  singleForm.startAt = '';
  singleForm.durationMin = 50;
  singleForm.mode = 'video';
  singleVisible.value = true;
}

async function saveSingle(): Promise<void> {
  if (!singleForm.startAt) {
    ElMessage.warning('请选择开始时间');
    return;
  }
  saving.value = true;
  try {
    await scheduleApi.createSlot({ ...singleForm });
    ElMessage.success('时段已创建');
    singleVisible.value = false;
    await loadSlots();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

function openBatch(): void {
  batchForm.dates = [];
  batchForm.startTime = '09:00';
  batchForm.endTime = '18:00';
  batchForm.durationMin = 50;
  batchForm.mode = 'video';
  batchVisible.value = true;
}

async function saveBatch(): Promise<void> {
  if (!batchForm.dates.length) {
    ElMessage.warning('请选择日期');
    return;
  }
  saving.value = true;
  try {
    const result = await scheduleApi.batchSlots({
      dates: batchForm.dates,
      startTime: batchForm.startTime,
      endTime: batchForm.endTime,
      durationMin: batchForm.durationMin,
      mode: batchForm.mode,
    });
    ElMessage.success(`已生成 ${Array.isArray(result) ? result.length : 0} 个时段`);
    batchVisible.value = false;
    await loadSlots();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function closeSlot(slot: ScheduleSlot): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认关闭 ${formatTime(slot.startAt)} 的时段？已有预约时无法关闭。`, '关闭时段', { type: 'warning' });
    await scheduleApi.closeSlot(slot.slotId);
    ElMessage.success('已关闭');
    await loadSlots();
  } catch {
    // cancel or request error
  }
}

async function complete(row: Appointment, result: 'completed' | 'no_show'): Promise<void> {
  try {
    const actionText = result === 'completed' ? '确认本次咨询已完成？' : '标记为爽约？请确认已与来访者沟通。';
    await ElMessageBox.confirm(actionText, result === 'completed' ? '完成咨询' : '爽约确认', { type: 'warning' });
    await scheduleApi.complete(row.appointmentId, { result });
    ElMessage.success('已更新');
    await loadAppointments();
  } catch {
    // cancel or request error
  }
}

async function cancel(row: Appointment): Promise<void> {
  try {
    const { value } = await ElMessageBox.prompt('请填写取消原因（将通知来访者并联动退款）', '取消预约', {
      inputType: 'textarea',
      inputValidator: (input) => (input && input.trim() ? true : '取消原因不能为空'),
    });
    await scheduleApi.cancel(row.appointmentId, value);
    ElMessage.success('已取消预约');
    await loadAppointments();
    await loadSlots();
  } catch {
    // cancel or request error
  }
}

onMounted(() => {
  void loadSlots();
  void loadAppointments();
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

.head-actions {
  display: flex;
  gap: 10px;
}

.filters {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.slot-groups {
  display: grid;
  gap: 16px;
}

.slot-day {
  font-weight: 700;
  font-size: 13px;
  margin-bottom: 8px;
  display: flex;
  gap: 8px;
  align-items: baseline;
}

.slot-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.slot {
  min-width: 220px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  padding: 10px 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff;
}

.slot.closed {
  opacity: 0.6;
}

.slot-time {
  font-weight: 700;
  color: var(--brand-deep);
}

.range-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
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
