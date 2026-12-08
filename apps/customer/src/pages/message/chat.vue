<template>
  <view class="page">
    <view v-if="!loggedIn" class="login-box">
      <text class="login-t">登录后与咨询师沟通</text>
      <button class="btn-primary login-btn" @click="goLogin">去登录</button>
    </view>

    <template v-else>
      <view class="notice-bar">
        <text class="notice-t">{{ sessionClosed ? '本次会话已结束，如需继续可重新发起' : '咨询内容仅你与咨询师可见' }}</text>
      </view>

      <scroll-view class="messages" scroll-y :scroll-into-view="scrollTarget" scroll-with-animation>
        <view v-if="messagesLoading && !messages.length" class="tip">加载中…</view>
        <view v-for="message in messages" :key="message.messageId" class="msg-row" :class="message.senderRole">
          <text v-if="message.senderRole === 'system'" class="msg-system">{{ message.content }}</text>
          <view v-else-if="message.senderRole === 'client'" class="bubble mine">{{ message.content }}</view>
          <view v-else class="bubble other">{{ message.content }}</view>
        </view>
        <view id="msg-bottom" class="msg-bottom" />
      </scroll-view>

      <view class="composer">
        <input
          v-model="draft"
          class="composer-input"
          type="text"
          confirm-type="send"
          placeholder="说点什么…"
          :disabled="sessionClosed"
          @confirm="send"
        />
        <button class="send-btn" :disabled="sending || sessionClosed || !draft.trim()" @click="send">
          发送
        </button>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app';
import { imApi, type ImMessage } from '../../api/business';
import { loadTokens } from '../../api/http';
import { refreshMessageBadge } from '../../utils/badge';

const loggedIn = ref(false);
const initialized = ref(false);
const sessionId = ref('');
const counselorName = ref('');
const sessionClosed = ref(false);
const messages = ref<ImMessage[]>([]);
const messagesLoading = ref(false);
const scrollTarget = ref('');
const draft = ref('');
const sending = ref(false);

let pollTimer: ReturnType<typeof setInterval> | null = null;

const title = computed(() => counselorName.value || '咨询会话');

function goLogin() {
  uni.navigateTo({
    url: `/pages/login/login?redirect=${encodeURIComponent(
      `/pages/message/chat?sessionId=${sessionId.value}`,
    )}`,
  });
}

async function init() {
  loggedIn.value = !!loadTokens();
  if (!loggedIn.value) return;
  await loadSessionInfo();
  await loadMessages();
  await imApi.read(sessionId.value).catch(() => undefined);
  await refreshMessageBadge();
  initialized.value = true;
  startPolling();
}

async function loadSessionInfo() {
  try {
    const list = await imApi.sessions();
    const target = list.find((item) => item.sessionId === sessionId.value);
    if (target) {
      counselorName.value = target.counselorName ?? counselorName.value;
      sessionClosed.value = target.status === 'closed';
    }
  } catch {
    // 请求层已提示
  }
  uni.setNavigationBarTitle({ title: title.value });
}

async function loadMessages(silent = false) {
  if (!sessionId.value) return;
  if (!silent) messagesLoading.value = true;
  try {
    const result = await imApi.messages(sessionId.value);
    messages.value = result.items;
    if (!silent) {
      await nextTick();
      scrollTarget.value = 'msg-bottom';
    }
  } catch {
    // 请求层已提示
  } finally {
    messagesLoading.value = false;
  }
}

async function send() {
  const value = draft.value.trim();
  if (!value || !sessionId.value || sending.value || sessionClosed.value) return;
  sending.value = true;
  try {
    const message = await imApi.send(sessionId.value, value);
    draft.value = '';
    if (message.crisisNotice) {
      uni.showModal({
        title: '我们很关心你',
        content: message.crisisNotice,
        showCancel: false,
        confirmText: '我知道了',
      });
    }
    await loadMessages(true);
    await nextTick();
    scrollTarget.value = 'msg-bottom';
  } catch {
    // 请求层已提示
  } finally {
    sending.value = false;
  }
}

function startPolling() {
  stopPolling();
  pollTimer = setInterval(() => {
    void loadMessages(true);
  }, 10_000);
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

onLoad((options) => {
  sessionId.value = (options?.sessionId as string) || '';
  counselorName.value = options?.name ? decodeURIComponent(options.name as string) : '';
  if (counselorName.value) uni.setNavigationBarTitle({ title: counselorName.value });
  if (!sessionId.value) {
    uni.showToast({ title: '会话不存在', icon: 'none' });
    return;
  }
  void init();
});

onShow(() => {
  if (!initialized.value) return;
  void loadMessages(true);
  startPolling();
});

onHide(() => {
  stopPolling();
});

onUnload(() => {
  stopPolling();
});
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--window-top));
  background: #f6f7f9;
}

.login-box {
  margin-top: 220rpx;
  padding: 40rpx;
  text-align: center;
}

.login-t {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
}

.login-btn {
  margin-top: 36rpx;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
}

.notice-bar {
  display: flex;
  justify-content: center;
  padding: 18rpx 32rpx 8rpx;
}

.notice-t {
  font-size: 20rpx;
  color: #98a19d;
}

.messages {
  flex: 1;
  height: 0;
  padding: 10rpx 28rpx 20rpx;
}

.tip {
  padding: 60rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #9aa5a1;
}

.msg-row {
  display: flex;
  margin-top: 20rpx;
}

.msg-row.client {
  justify-content: flex-end;
}

.msg-row.counselor {
  justify-content: flex-start;
}

.msg-row.system {
  justify-content: center;
}

.bubble {
  max-width: 76%;
  padding: 20rpx 24rpx;
  border-radius: 24rpx;
  font-size: 27rpx;
  line-height: 1.6;
  word-break: break-word;
}

.bubble.mine {
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
  color: #fff;
  border-bottom-right-radius: 8rpx;
}

.bubble.other {
  background: #fff;
  color: #22302c;
  border-bottom-left-radius: 8rpx;
}

.msg-system {
  font-size: 20rpx;
  color: #8a9490;
  background: #eef1f0;
  padding: 8rpx 20rpx;
  border-radius: 20rpx;
  text-align: center;
}

.msg-bottom {
  height: 2rpx;
}

.composer {
  display: flex;
  gap: 16rpx;
  align-items: center;
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  background: #fff;
  border-top: 1rpx solid #eef1f0;
}

.composer-input {
  flex: 1;
  height: 80rpx;
  padding: 0 24rpx;
  border-radius: 40rpx;
  background: #f2f4f3;
  font-size: 26rpx;
}

.send-btn {
  flex: 0 0 auto;
  height: 80rpx;
  line-height: 80rpx;
  padding: 0 32rpx;
  margin: 0;
  border-radius: 40rpx;
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
}

.send-btn::after {
  border: none;
}

.send-btn[disabled] {
  opacity: 0.5;
}
</style>
