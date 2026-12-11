<template>
  <view class="page msg-page">
    <scroll-view class="msg-scroll" scroll-y>
      <view v-if="!loggedIn" class="login-box">
      <text class="login-t">登录后查看消息</text>
      <text class="login-d">与咨询师的沟通记录、订单与预约通知都在这里</text>
      <button class="btn-primary login-btn" @click="goLogin">去登录</button>
    </view>

    <template v-else>
      <view class="tabs">
        <text
          class="tab"
          :class="{ active: listTab === 'sessions' }"
          @click="switchListTab('sessions')"
        >
          消息
          <text v-if="sessionUnread > 0" class="badge">{{ sessionUnread }}</text>
        </text>
        <text
          class="tab"
          :class="{ active: listTab === 'notifications' }"
          @click="switchListTab('notifications')"
        >
          通知
          <text v-if="notificationUnread > 0" class="badge">{{ notificationUnread }}</text>
        </text>
        <text
          v-if="listTab === 'notifications' && notifications.length"
          class="read-all"
          @click="readAll"
        >
          全部已读
        </text>
      </view>

      <view v-if="listLoading && !hasListData" class="tip">加载中…</view>

      <template v-else>
        <!-- 会话 -->
        <template v-if="listTab === 'sessions'">
          <EmptyState
            v-if="!sessions.length"
            text="还没有消息会话"
            hint="预约咨询或从咨询师主页发起沟通后，会话会出现在这里"
          />
          <view
            v-for="session in sessions"
            :key="session.sessionId"
            class="session"
            @click="openSession(session)"
          >
            <image
              v-if="session.counselorAvatarUrl"
              class="s-avatar"
              :src="session.counselorAvatarUrl"
              mode="aspectFill"
            />
            <view v-else class="s-avatar fallback">{{ (session.counselorName || '咨')[0] }}</view>
            <view class="s-main">
              <view class="s-head">
                <text class="s-name">{{ session.counselorName || '咨询师' }}</text>
                <text class="s-time">{{ session.lastMessageAt ? timeAgo(session.lastMessageAt) : '' }}</text>
              </view>
              <view class="s-foot">
                <text class="s-last">{{ session.lastMessage || '开始和咨询师聊聊吧' }}</text>
                <text v-if="session.unreadClient > 0" class="s-unread">{{ session.unreadClient }}</text>
              </view>
            </view>
          </view>
        </template>

        <!-- 通知 -->
        <template v-else>
          <EmptyState
            v-if="!notifications.length"
            text="暂无通知"
            hint="订单、预约、报告解读等消息会在这里提醒你"
          />
          <view
            v-for="item in notifications"
            :key="item.notificationId"
            class="notice"
            :class="{ unread: !item.readAt }"
            @click="openNotification(item)"
          >
            <view class="n-head">
              <text class="n-title">{{ item.title }}</text>
              <text class="n-time">{{ timeAgo(item.createdAt) }}</text>
            </view>
            <text class="n-content">{{ item.content }}</text>
          </view>
          <view v-if="notifications.length && hasMoreNotifications" class="more" @click="loadMoreNotifications">
            {{ listLoading ? '加载中…' : '加载更多' }}
          </view>
          </template>
        </template>
      </template>
    </scroll-view>
    <TabBar current="msg" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onHide, onShow, onUnload } from '@dcloudio/uni-app';
import EmptyState from '../../components/EmptyState.vue';
import TabBar from '../../components/TabBar.vue';
import {
  imApi,
  notificationApi,
  type ImSession,
  type Notification,
} from '../../api/business';
import { loadTokens } from '../../api/http';
import { timeAgo } from '../../utils/format';
import { refreshMessageBadge } from '../../utils/badge';

const loggedIn = ref(false);
const listTab = ref<'sessions' | 'notifications'>('sessions');

const sessions = ref<ImSession[]>([]);
const notifications = ref<Notification[]>([]);
const notificationPage = ref(1);
const notificationTotal = ref(0);
const listLoading = ref(false);

const sessionUnread = ref(0);
const notificationUnread = ref(0);

let pollTimer: ReturnType<typeof setInterval> | null = null;

const hasListData = computed(() => sessions.value.length > 0 || notifications.value.length > 0);
const hasMoreNotifications = computed(() => notifications.value.length < notificationTotal.value);

function goLogin() {
  uni.navigateTo({
    url: `/pages/login/login?redirect=${encodeURIComponent('/pages/message/index')}`,
  });
}

async function loadSessions() {
  listLoading.value = true;
  try {
    const [list, unread] = await Promise.all([imApi.sessions(), imApi.unread()]);
    sessions.value = list;
    sessionUnread.value = unread.count;
  } catch {
    // 请求层已提示
  } finally {
    listLoading.value = false;
  }
  void refreshMessageBadge();
}

async function loadNotifications(reset = false) {
  listLoading.value = true;
  try {
    const page = reset ? 1 : notificationPage.value;
    const result = await notificationApi.list({ page, pageSize: 20 });
    if (reset) {
      notificationPage.value = 1;
      notifications.value = result.items;
    } else {
      notificationPage.value = page;
      notifications.value = [...notifications.value, ...result.items];
    }
    notificationTotal.value = result.total;
    const unread = await notificationApi.unread();
    notificationUnread.value = unread.count;
  } catch {
    // 请求层已提示
  } finally {
    listLoading.value = false;
  }
  void refreshMessageBadge();
}

async function refreshUnread() {
  try {
    const [im, notice] = await Promise.all([imApi.unread(), notificationApi.unread()]);
    sessionUnread.value = im.count;
    notificationUnread.value = notice.count;
  } catch {
    // 静默
  }
  void refreshMessageBadge();
}

function switchListTab(tab: 'sessions' | 'notifications') {
  listTab.value = tab;
  // 每次切换都以服务端状态为准重拉，避免本地已读状态被旧列表覆盖
  if (tab === 'sessions') void loadSessions();
  if (tab === 'notifications') void loadNotifications(true);
}

function loadMoreNotifications() {
  if (listLoading.value || !hasMoreNotifications.value) return;
  notificationPage.value += 1;
  void loadNotifications(false);
}

function openSession(session: ImSession) {
  uni.navigateTo({
    url: `/pages/message/chat?sessionId=${session.sessionId}&name=${encodeURIComponent(
      session.counselorName ?? '咨询师',
    )}`,
  });
}

async function openNotification(item: Notification) {
  if (!item.readAt) {
    try {
      await notificationApi.read(item.notificationId);
      item.readAt = new Date().toISOString();
      notificationUnread.value = Math.max(0, notificationUnread.value - 1);
      await refreshMessageBadge();
    } catch {
      // 忽略已读失败
    }
  }
  const refId = item.refId ?? '';
  if (item.refType === 'report' && refId) {
    uni.navigateTo({ url: `/pages/report/detail?reportId=${refId}` });
  } else if (item.refType === 'order' && refId) {
    uni.navigateTo({ url: `/pages/order/detail?orderId=${refId}` });
  } else if (item.refType === 'refund') {
    uni.navigateTo({ url: '/pages/order/index' });
  } else if (item.refType === 'appointment') {
    uni.navigateTo({ url: '/pages/appointment/index' });
  } else if (item.refType === 'im_session' && refId) {
    uni.navigateTo({ url: `/pages/message/chat?sessionId=${refId}` });
  } else if (item.refType === 'content' && refId) {
    uni.navigateTo({ url: `/pages/learning/content?contentId=${refId}` });
  } else if (item.refType === 'counselor' && refId) {
    uni.navigateTo({ url: `/pages/counselor/detail?counselorId=${refId}` });
  } else if (item.refType === 'assessment') {
    uni.navigateTo({ url: '/pages/assessment/index' });
  } else {
    uni.showToast({ title: '该消息暂无关联页面', icon: 'none' });
  }
}

async function readAll() {
  try {
    await notificationApi.readAll();
    notifications.value = notifications.value.map((item) => ({
      ...item,
      readAt: item.readAt ?? new Date().toISOString(),
    }));
    notificationUnread.value = 0;
    await refreshMessageBadge();
    uni.showToast({ title: '已全部标记为已读', icon: 'none' });
  } catch {
    // 请求层已提示
  }
}

function startPolling() {
  stopPolling();
  pollTimer = setInterval(() => {
    void refreshUnread();
    if (listTab.value === 'sessions') void loadSessions();
  }, 15_000);
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

onShow(() => {
  loggedIn.value = !!loadTokens();
  if (!loggedIn.value) {
    sessionUnread.value = 0;
    notificationUnread.value = 0;
    void refreshMessageBadge();
    return;
  }
  // 从其他 tab 切回来时，两个列表都按服务端状态刷新
  void loadSessions();
  void loadNotifications(true);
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
  min-height: 100vh;
  padding: 24rpx 28rpx 60rpx;
}

/* 作为底部 Tab 页：内容独立滚动，底栏固定在底部 */
.msg-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  min-height: 0;
  padding: 0;
  overflow: hidden;
}
.msg-scroll {
  flex: 1;
  min-height: 0;
  padding: 24rpx 28rpx 32rpx;
}

/* ---- 未登录 ---- */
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

.login-d {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #9aa5a1;
}

.login-btn {
  margin-top: 36rpx;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
}

/* ---- 列表 ---- */
.tabs {
  display: flex;
  align-items: center;
  gap: 36rpx;
  padding-bottom: 8rpx;
  border-bottom: 1rpx solid #eef1f0;
}

.tab {
  position: relative;
  padding-bottom: 14rpx;
  font-size: 30rpx;
  color: #8a9490;
}

.tab.active {
  color: #22302c;
  font-weight: 700;
}

.tab.active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: 40rpx;
  height: 6rpx;
  border-radius: 3rpx;
  background: #34c3a2;
}

.badge {
  display: inline-flex;
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 8rpx;
  margin-left: 8rpx;
  border-radius: 15rpx;
  background: #e8703a;
  color: #fff;
  font-size: 18rpx;
  line-height: 30rpx;
  text-align: center;
}

.read-all {
  margin-left: auto;
  font-size: 22rpx;
  color: #2aa88c;
}

.tip {
  padding: 100rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #9aa5a1;
}

.session {
  display: flex;
  align-items: center;
  gap: 22rpx;
  padding: 28rpx 0;
  border-bottom: 1rpx solid #f1f3f2;
}

.s-avatar {
  width: 92rpx;
  height: 92rpx;
  border-radius: 50%;
  flex: 0 0 92rpx;
}

.s-avatar.fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #d9f5ec, #b9ecdd);
  color: #2aa88c;
  font-size: 36rpx;
  font-weight: 700;
}

.s-main {
  flex: 1;
  min-width: 0;
}

.s-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.s-name {
  font-size: 28rpx;
  font-weight: 700;
  color: #22302c;
}

.s-time {
  font-size: 20rpx;
  color: #a3aca8;
}

.s-foot {
  margin-top: 8rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
}

.s-last {
  flex: 1;
  font-size: 24rpx;
  color: #7c8783;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.s-unread {
  flex: 0 0 auto;
  min-width: 34rpx;
  height: 34rpx;
  padding: 0 8rpx;
  border-radius: 17rpx;
  background: #e8703a;
  color: #fff;
  font-size: 18rpx;
  line-height: 34rpx;
  text-align: center;
}

.notice {
  padding: 26rpx 24rpx;
  margin-top: 20rpx;
  background: #fff;
  border-radius: 18rpx;
}

.notice.unread {
  border-left: 6rpx solid #34c3a2;
}

.n-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
}

.n-title {
  flex: 1;
  font-size: 28rpx;
  font-weight: 700;
  color: #22302c;
}

.n-time {
  font-size: 20rpx;
  color: #a3aca8;
}

.n-content {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #7c8783;
  line-height: 1.7;
}

.more {
  margin-top: 28rpx;
  text-align: center;
  font-size: 24rpx;
  color: #7c8783;
}
</style>
