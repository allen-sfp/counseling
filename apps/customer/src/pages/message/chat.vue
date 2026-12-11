<template>
  <view class="chat-page">
    <view class="chat-status" />

    <view class="chat-hd">
      <view class="back-btn" @tap="onBack">‹</view>
      <view class="hd-avatar">{{ title.slice(0, 1) }}</view>
      <view class="hd-tx">
        <view class="hd-name">{{ title }}</view>
        <view class="hd-sub">{{ sessionClosed ? '会话已结束' : '咨询会话 · 仅双方可见' }}</view>
      </view>
    </view>

    <view v-if="!loggedIn" class="login-card">
      <image class="login-logo" :src="BRAND_LOGO" mode="aspectFit" />
      <view class="login-t">登录后与咨询师沟通</view>
      <view class="login-d">你的咨询记录只对你与咨询师可见</view>
      <view class="login-btn" @tap="goLogin">去登录</view>
    </view>

    <template v-else>
      <view v-if="sessionClosed" class="closed-bar">本次会话已结束，如需继续可重新发起</view>

      <scroll-view
        class="chat-scroll"
        scroll-y
        :scroll-into-view="scrollTarget"
        scroll-with-animation
      >
        <view v-if="messagesLoading && !messages.length" class="chat-tip">加载中…</view>

        <view v-else-if="!messages.length" class="chat-empty">
          <view class="empty-ic">💬</view>
          <view class="empty-t">还没有消息</view>
          <view class="empty-d">打个招呼，开始这场咨询吧</view>
        </view>

        <view
          v-for="message in messages"
          :key="message.messageId"
          class="chat-row"
          :class="message.senderRole"
        >
          <view v-if="message.senderRole === 'system'" class="system-pill">
            {{ message.content }}
          </view>
          <template v-else>
            <view class="chat-avatar" :class="message.senderRole === 'client' ? 'me' : 'ta'">
              {{ message.senderRole === 'client' ? '我' : title.slice(0, 1) }}
            </view>
            <view class="bubble-wrap">
              <view class="bubble" :class="message.senderRole === 'client' ? 'mine' : 'other'">
                {{ message.content }}
              </view>
              <view class="msg-time">{{ formatTime(message.createdAt) }}</view>
            </view>
          </template>
        </view>

        <view id="msg-bottom" class="msg-bottom" />
      </scroll-view>

      <view class="composer">
        <input
          v-model="draft"
          class="composer-input"
          type="text"
          confirm-type="send"
          placeholder="写下想说的话…"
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
import { BRAND_LOGO } from '../../utils/brand-logo';
import { go } from '../../utils/quiz-nav';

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

function onBack(): void {
  uni.navigateBack({ fail: () => go('MSG') });
}

function formatTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  return sameDay
    ? `${pad(d.getHours())}:${pad(d.getMinutes())}`
    : `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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
/* 与通知页、首页同一套视觉：暖米底 + 白卡 + 品牌橙 */
.chat-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: #f6f2ec;
  color: #3a3531;
  font-size: 26rpx;
  line-height: 1.5;
}

.chat-status {
  flex: 0 0 80rpx;
  height: 80rpx;
}

.chat-hd {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 8rpx 190rpx 18rpx 28rpx;
  background: #f6f2ec;
  border-bottom: 1rpx solid #ebe3d9;
}

.back-btn {
  flex: 0 0 60rpx;
  width: 60rpx;
  height: 60rpx;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2rpx 12rpx rgba(90, 70, 50, 0.08);
  color: var(--brand-deep);
  font-size: 48rpx;
  line-height: 54rpx;
  text-align: center;
}

.hd-avatar {
  flex: 0 0 68rpx;
  width: 68rpx;
  height: 68rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #d98657, #c26f42);
  color: #fff;
  font-size: 30rpx;
  font-weight: 700;
}

.hd-tx {
  flex: 1;
  min-width: 0;
}

.hd-name {
  font-size: 31rpx;
  font-weight: 800;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.hd-sub {
  margin-top: 4rpx;
  font-size: 20rpx;
  color: #a9a19a;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.closed-bar {
  flex: 0 0 auto;
  margin: 18rpx 36rpx 0;
  padding: 14rpx 22rpx;
  border-radius: 20rpx;
  background: #f8ede3;
  color: var(--brand-deep);
  font-size: 22rpx;
  text-align: center;
}

.chat-scroll {
  flex: 1;
  min-height: 0;
  width: 100%;
  box-sizing: border-box;
  padding: 24rpx 36rpx 20rpx;
}

.chat-tip,
.chat-empty {
  padding: 90rpx 0;
  text-align: center;
  color: #a9a19a;
  font-size: 24rpx;
}

.empty-ic {
  font-size: 72rpx;
}

.empty-t {
  margin-top: 16rpx;
  font-size: 29rpx;
  font-weight: 700;
  color: #6f675f;
}

.empty-d {
  margin-top: 8rpx;
  font-size: 22rpx;
}

.chat-row {
  display: flex;
  align-items: flex-start;
  gap: 18rpx;
  margin-bottom: 30rpx;
}

.chat-row.client {
  flex-direction: row-reverse;
}

.chat-row.system {
  justify-content: center;
}

.chat-avatar {
  flex: 0 0 64rpx;
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  font-weight: 700;
}

.chat-avatar.me {
  background: linear-gradient(135deg, #d98657, #c26f42);
  color: #fff;
}

.chat-avatar.ta {
  background: #f1e6d9;
  color: #a66f4b;
}

.bubble-wrap {
  display: flex;
  flex-direction: column;
  max-width: calc(100% - 164rpx);
  min-width: 0;
}

.chat-row.client .bubble-wrap {
  align-items: flex-end;
}

.bubble {
  max-width: 100%;
  padding: 20rpx 24rpx;
  border-radius: 24rpx;
  font-size: 27rpx;
  line-height: 1.6;
  word-break: break-all;
  overflow-wrap: anywhere;
  box-shadow: 0 4rpx 16rpx rgba(90, 70, 50, 0.06);
}

.bubble.mine {
  background: linear-gradient(135deg, #d98657, #c26f42);
  color: #fff;
  border-top-right-radius: 8rpx;
}

.bubble.other {
  background: #fff;
  color: #3a3531;
  border-top-left-radius: 8rpx;
}

.msg-time {
  margin-top: 8rpx;
  font-size: 18rpx;
  color: #b2aaa2;
}

.system-pill {
  max-width: 90%;
  padding: 10rpx 24rpx;
  border-radius: 32rpx;
  background: rgba(255, 255, 255, 0.75);
  color: #a9a19a;
  font-size: 20rpx;
  text-align: center;
}

.msg-bottom {
  height: 2rpx;
}

.composer {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 16rpx 28rpx calc(16rpx + env(safe-area-inset-bottom));
  background: #fff;
  border-top: 1rpx solid #ebe3d9;
}

.composer-input {
  flex: 1;
  min-width: 0;
  height: 80rpx;
  padding: 0 24rpx;
  box-sizing: border-box;
  border-radius: 40rpx;
  background: #f6f2ec;
  color: #3a3531;
  font-size: 26rpx;
}

.send-btn {
  flex: 0 0 auto;
  height: 80rpx;
  line-height: 80rpx;
  padding: 0 32rpx;
  margin: 0;
  border-radius: 40rpx;
  background: linear-gradient(135deg, #d98657, #c26f42);
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  box-shadow: 0 6rpx 18rpx rgba(217, 134, 87, 0.24);
}

.send-btn::after {
  border: none;
}

.send-btn[disabled] {
  opacity: 0.5;
  box-shadow: none;
}

.login-card {
  flex: 1;
  margin: 160rpx 36rpx 0;
  padding: 56rpx 40rpx;
  border-radius: 28rpx;
  background: #fff;
  box-shadow: 0 8rpx 30rpx rgba(90, 70, 50, 0.06);
  text-align: center;
}

.login-logo {
  width: 120rpx;
  height: 120rpx;
}

.login-t {
  margin-top: 24rpx;
  font-size: 32rpx;
  font-weight: 800;
}

.login-d {
  margin-top: 10rpx;
  font-size: 22rpx;
  color: #a9a19a;
}

.login-btn {
  display: inline-block;
  margin-top: 40rpx;
  padding: 18rpx 56rpx;
  border-radius: 40rpx;
  background: linear-gradient(135deg, #d98657, #c26f42);
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
}
</style>
