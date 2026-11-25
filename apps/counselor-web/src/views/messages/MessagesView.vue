<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>消息</h2>
        <p>消息加密存储，危机词命中会提示并按高风险标记（Z8 / C6）；回复即完成已读回执。</p>
      </div>
      <el-button @click="openSession">发起会话</el-button>
    </div>

    <div class="im">
      <aside class="sessions" v-loading="sessionLoading">
        <el-empty v-if="!sessions.length" description="暂无会话" :image-size="60" />
        <div
          v-for="item in sessions"
          :key="item.sessionId"
          class="session"
          :class="{ active: current?.sessionId === item.sessionId }"
          @click="selectSession(item)"
        >
          <div class="session-avatar">{{ (item.clientName || '访')[0] }}</div>
          <div class="session-main">
            <div class="session-top">
              <span class="strong">{{ item.clientName || item.clientUserId }}</span>
              <span class="muted">{{ formatClock(item.lastMessageAt) }}</span>
            </div>
            <div class="session-bottom">
              <span class="preview">{{ item.lastMessage || '暂无消息' }}</span>
              <el-badge v-if="item.unreadCounselor > 0" :value="item.unreadCounselor" :max="99" />
            </div>
          </div>
          <el-tag v-if="item.status === 'closed'" size="small" type="info" effect="plain">已结束</el-tag>
        </div>
      </aside>

      <section class="chat">
        <template v-if="current">
          <header class="chat-head">
            <div>
              <div class="strong">{{ current.clientName || current.clientUserId }}</div>
              <div class="muted">
                {{ current.status === 'active' ? '会话进行中' : '会话已结束' }}
                <el-tag v-if="current.clientRiskLevel === 'high'" size="small" type="danger" effect="plain" class="risk-tag">高风险来访者</el-tag>
              </div>
            </div>
            <div class="chat-actions">
              <el-button size="small" @click="loadMessages(current.sessionId)">刷新</el-button>
              <el-button v-if="current.status === 'active'" size="small" type="danger" plain @click="closeChat">结束会话</el-button>
            </div>
          </header>

          <div ref="scrollRef" class="message-list">
            <el-empty v-if="!messages.length" description="还没有消息，主动打个招呼吧" :image-size="60" />
            <div v-for="message in messages" :key="message.messageId" class="message" :class="message.senderRole">
              <div v-if="message.senderRole === 'system'" class="system-line">{{ message.content }}</div>
              <template v-else>
                <div class="bubble-wrap">
                  <div class="bubble" :class="{ risk: (message.riskFlag?.hits ?? []).length > 0 }">
                    {{ message.content }}
                  </div>
                  <div class="message-meta">
                    {{ formatTime(message.createdAt) }}
                    <el-tag v-if="(message.riskFlag?.hits ?? []).length" size="small" type="danger" effect="plain">
                      风险词：{{ (message.riskFlag?.hits ?? []).join('、') }}
                    </el-tag>
                  </div>
                </div>
              </template>
            </div>
          </div>

          <footer class="composer">
            <el-input
              v-model="draft"
              type="textarea"
              :rows="3"
              maxlength="1000"
              show-word-limit
              :disabled="current.status !== 'active'"
              placeholder="输入消息，Enter 发送；危机词会被标记并提醒你关注风险"
              @keydown.enter.exact.prevent="send"
            />
            <div class="composer-actions">
              <el-button type="primary" :loading="sending" :disabled="current.status !== 'active' || !draft.trim()" @click="send">
                发送
              </el-button>
            </div>
          </footer>
        </template>
        <el-empty v-else description="请选择左侧会话" :image-size="80" />
      </section>
    </div>

    <el-dialog v-model="openVisible" title="发起会话" width="400px">
      <el-form label-width="90px">
        <el-form-item label="来访者 ID" required>
          <el-input v-model="openUserId" placeholder="用户 ID（可从档案复制）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="openVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="createSession">发起</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { imApi, type ImMessage, type ImSession } from '@/api/business';
import { formatClock, formatTime } from '@/utils/format';

const sessionLoading = ref(false);
const sessions = ref<ImSession[]>([]);
const current = ref<ImSession | null>(null);
const messages = ref<ImMessage[]>([]);
const draft = ref('');
const sending = ref(false);
const scrollRef = ref<HTMLElement | null>(null);
const openVisible = ref(false);
const openUserId = ref('');
const saving = ref(false);

let timer: ReturnType<typeof setInterval> | null = null;

async function loadSessions(preserve = true): Promise<void> {
  sessionLoading.value = true;
  try {
    const list = await imApi.sessions();
    sessions.value = list;
    if (!preserve || !current.value) {
      const first = list.find((item) => item.unreadCounselor > 0) ?? list[0];
      if (first) {
        await selectSession(first);
      }
    } else {
      const updated = list.find((item) => item.sessionId === current.value?.sessionId);
      if (updated) current.value = updated;
    }
  } catch {
    // ignore
  } finally {
    sessionLoading.value = false;
  }
}

async function selectSession(session: ImSession): Promise<void> {
  current.value = session;
  draft.value = '';
  await loadMessages(session.sessionId);
  if (session.unreadCounselor > 0) {
    try {
      await imApi.read(session.sessionId);
      session.unreadCounselor = 0;
    } catch {
      // ignore
    }
  }
}

async function loadMessages(sessionId: string): Promise<void> {
  try {
    const result = await imApi.messages(sessionId);
    messages.value = result.items;
    await scrollToBottom();
  } catch {
    // ignore
  }
}

async function scrollToBottom(): Promise<void> {
  await nextTick();
  if (scrollRef.value) {
    scrollRef.value.scrollTop = scrollRef.value.scrollHeight;
  }
}

async function send(): Promise<void> {
  if (!current.value || !draft.value.trim()) return;
  const content = draft.value.trim();
  sending.value = true;
  try {
    const message = await imApi.send(current.value.sessionId, content);
    messages.value.push(message);
    draft.value = '';
    await scrollToBottom();
    if ((message.riskFlag?.hits ?? []).length) {
      ElMessage.warning(`消息命中风险词：${(message.riskFlag?.hits ?? []).join('、')}，请关注来访者状态`);
    }
    await refreshSessionPreview(content);
  } catch {
    // ignore
  } finally {
    sending.value = false;
  }
}

async function refreshSessionPreview(content: string): Promise<void> {
  if (!current.value) return;
  current.value.lastMessage = content;
  current.value.lastMessageAt = new Date().toISOString();
}

async function closeChat(): Promise<void> {
  if (!current.value) return;
  try {
    await ElMessageBox.confirm('确认结束本次会话？结束后双方将不可继续发送消息。', '结束会话', { type: 'warning' });
    await imApi.close(current.value.sessionId);
    ElMessage.success('会话已结束');
    await loadSessions(false);
  } catch {
    // cancel or request error
  }
}

function openSession(): void {
  openUserId.value = '';
  openVisible.value = true;
}

async function createSession(): Promise<void> {
  if (!openUserId.value.trim()) {
    ElMessage.warning('请输入来访者用户 ID');
    return;
  }
  saving.value = true;
  try {
    const session = await imApi.open(openUserId.value.trim());
    openVisible.value = false;
    await loadSessions(false);
    await selectSession(session);
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  await loadSessions(false);
  timer = setInterval(async () => {
    await loadSessions(true);
    if (current.value) {
      await loadMessages(current.value.sessionId);
    }
  }, 20_000);
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});
</script>

<style scoped>
.page {
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  height: calc(100vh - 56px - 48px);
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

.im {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 300px 1fr;
  gap: 14px;
}

.sessions {
  background: #fff;
  border-radius: var(--radius);
  box-shadow: var(--shadow-s);
  overflow-y: auto;
  padding: 8px;
}

.session {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.session:hover {
  background: var(--brand-tint);
}

.session.active {
  background: var(--brand-soft);
}

.session-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--sage), #9dbdaf);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  flex: 0 0 36px;
}

.session-main {
  flex: 1;
  min-width: 0;
}

.session-top,
.session-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.preview {
  font-size: 12px;
  color: var(--ink2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat {
  background: #fff;
  border-radius: var(--radius);
  box-shadow: var(--shadow-s);
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.chat-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line);
}

.chat-actions {
  display: flex;
  gap: 8px;
}

.risk-tag {
  margin-left: 8px;
}

.message-list {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: #fcfaf7;
}

.message {
  display: flex;
}

.message.counselor {
  justify-content: flex-end;
}

.bubble-wrap {
  max-width: 70%;
}

.bubble {
  padding: 10px 12px;
  border-radius: 12px;
  background: #fff;
  box-shadow: var(--shadow-s);
  font-size: 13px;
  white-space: pre-wrap;
  word-break: break-word;
}

.message.counselor .bubble {
  background: var(--sage-soft);
}

.bubble.risk {
  border: 1px solid var(--alert);
}

.message-meta {
  margin-top: 4px;
  font-size: 10px;
  color: var(--ink3);
  display: flex;
  gap: 6px;
  align-items: center;
}

.message.counselor .message-meta {
  justify-content: flex-end;
}

.system-line {
  width: 100%;
  text-align: center;
  font-size: 11px;
  color: var(--ink3);
}

.composer {
  border-top: 1px solid var(--line);
  padding: 12px 16px;
}

.composer-actions {
  margin-top: 8px;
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
</style>
