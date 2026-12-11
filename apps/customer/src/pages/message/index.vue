<template>
  <view class="msg-page">
    <view class="msg-status" />

    <view class="msg-hd">
      <view class="mh-tx">
        <view class="mh-title">消息</view>
        <view class="mh-sub">与咨询师的对话、系统通知都在这里</view>
      </view>
      <view
        v-if="loggedIn && listTab === 'notifications' && notificationUnread > 0"
        class="mh-action"
        @tap="readAll"
      >
        全部已读
      </view>
    </view>

    <view v-if="loggedIn" class="msg-seg">
      <view
        class="seg-item"
        :class="{ active: listTab === 'sessions' }"
        @tap="switchListTab('sessions')"
      >
        <text>消息</text>
        <text v-if="sessionUnread > 0" class="seg-num">{{ sessionUnread > 99 ? '99+' : sessionUnread }}</text>
      </view>
      <view
        class="seg-item"
        :class="{ active: listTab === 'notifications' }"
        @tap="switchListTab('notifications')"
      >
        <text>通知</text>
        <text v-if="notificationUnread > 0" class="seg-num">{{ notificationUnread > 99 ? '99+' : notificationUnread }}</text>
      </view>
    </view>

    <scroll-view class="msg-scroll" scroll-y>
      <!-- 未登录 -->
      <view v-if="!loggedIn" class="login-box">
        <image class="login-logo" :src="BRAND_LOGO" mode="aspectFit" />
        <view class="login-t">登录后查看消息</view>
        <view class="login-d">与咨询师的沟通记录、订单与预约通知都在这里</view>
        <view class="login-btn" @tap="goLogin">去登录</view>
      </view>

      <template v-else>
        <view v-if="listLoading && !hasListData" class="tip">加载中…</view>

        <template v-else-if="listTab === 'sessions'">
          <EmptyState
            v-if="!sessions.length"
            text="还没有消息会话"
            hint="预约咨询或从咨询师主页发起沟通后，会话会出现在这里"
          />
          <view
            v-for="session in sessions"
            :key="session.sessionId"
            class="m-sess"
            :class="{ unread: session.unreadClient > 0 }"
            @tap="openSession(session)"
          >
            <view class="m-ava-wrap">
              <image
                v-if="session.counselorAvatarUrl"
                class="m-ava"
                :src="session.counselorAvatarUrl"
                mode="aspectFill"
              />
              <view v-else class="m-ava fallback">{{ (session.counselorName || '咨')[0] }}</view>
            </view>
            <view class="m-sess-main">
              <view class="m-row1">
                <text class="m-name">{{ session.counselorName || '咨询师' }}</text>
                <text class="m-time">{{ session.lastMessageAt ? timeAgo(session.lastMessageAt) : '' }}</text>
              </view>
              <view class="m-row2">
                <text class="m-last">{{ session.lastMessage || '开始和咨询师聊聊吧' }}</text>
                <text v-if="session.unreadClient > 0" class="m-unread">
                  {{ session.unreadClient > 99 ? '99+' : session.unreadClient }}
                </text>
              </view>
            </view>
          </view>
        </template>

        <template v-else>
          <EmptyState
            v-if="!notifications.length"
            text="暂无通知"
            hint="订单、预约、报告解读等消息会在这里提醒你"
          />
          <view
            v-for="item in notifications"
            :key="item.notificationId"
            class="m-noti"
            :class="{ unread: !item.readAt }"
            @tap="openNotification(item)"
          >
            <view class="m-noti-ic">{{ noticeIcon(item.refType) }}</view>
            <view class="m-noti-main">
              <view class="m-row1">
                <text class="m-noti-title">{{ item.title }}</text>
                <text class="m-time">{{ timeAgo(item.createdAt) }}</text>
              </view>
              <text class="m-noti-body">{{ item.content }}</text>
            </view>
          </view>
          <view
            v-if="notifications.length && hasMoreNotifications"
            class="m-more"
            @tap="loadMoreNotifications"
          >
            {{ listLoading ? '加载中…' : '加载更多' }}
          </view>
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
import { BRAND_LOGO } from '../../utils/brand-logo';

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

/** 通知按关联类型给一个图标，纯装饰，未知类型回落到铃铛 */
function noticeIcon(refType: string | null): string {
  switch (refType) {
    case 'report':
      return '📄';
    case 'order':
      return '🧾';
    case 'refund':
      return '💰';
    case 'appointment':
      return '📅';
    case 'im_session':
      return '💬';
    case 'content':
      return '📚';
    case 'counselor':
      return '🌿';
    case 'assessment':
      return '🧠';
    default:
      return '🔔';
  }
}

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
/* 与全站原型风格对齐：暖米底 + 白卡 + 品牌橙 */
.msg-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: #f6f2ec;
  color: #3a3531;
  font-size: 26rpx;
  line-height: 1.5;
}

/* 自定义导航后留出状态栏高度，和首页/我的保持一致 */
.msg-status {
  flex: 0 0 80rpx;
  height: 80rpx;
}

.msg-hd {
  display: flex;
  align-items: flex-end;
  gap: 16rpx;
  padding: 4rpx 36rpx 22rpx;
}

.mh-title {
  font-size: 44rpx;
  font-weight: 800;
  color: #3a3531;
  letter-spacing: 1rpx;
}

.mh-sub {
  margin-top: 6rpx;
  font-size: 20rpx;
  color: #a9a19a;
}

.mh-action {
  margin-left: auto;
  padding: 10rpx 22rpx;
  border-radius: 32rpx;
  background: #f8ede3;
  color: #c26f42;
  font-size: 22rpx;
  font-weight: 600;
}

/* 分栏：白底胶囊，选中用品牌橙渐变 */
.msg-seg {
  display: flex;
  gap: 8rpx;
  margin: 0 36rpx 24rpx;
  padding: 8rpx;
  background: #fff;
  border-radius: 26rpx;
  box-shadow: 0 4rpx 20rpx rgba(90, 70, 50, 0.06);
}

.seg-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  padding: 18rpx 0;
  border-radius: 20rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: #807870;
}

.seg-item.active {
  background: linear-gradient(135deg, #d98657, #c26f42);
  color: #fff;
  box-shadow: 0 6rpx 16rpx rgba(217, 134, 87, 0.28);
}

.seg-num {
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 9rpx;
  border-radius: 15rpx;
  background: #f4e6d9;
  color: #c26f42;
  font-size: 18rpx;
  line-height: 30rpx;
  text-align: center;
}

.seg-item.active .seg-num {
  background: rgba(255, 255, 255, 0.28);
  color: #fff;
}

.msg-scroll {
  flex: 1;
  min-height: 0;
  padding: 0 36rpx 32rpx;
}

/* ---- 未登录 ---- */
.login-box {
  margin-top: 160rpx;
  padding: 56rpx 44rpx;
  background: #fff;
  border-radius: 32rpx;
  box-shadow: 0 8rpx 30rpx rgba(90, 70, 50, 0.07);
  text-align: center;
}

.login-logo {
  display: block;
  width: 112rpx;
  height: 112rpx;
  margin: 0 auto 24rpx;
  border-radius: 50%;
  background: #fff;
}

.login-t {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
}

.login-d {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  color: #a9a19a;
  line-height: 1.6;
}

.login-btn {
  margin-top: 38rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  background: linear-gradient(135deg, #d98657, #c26f42);
  color: #fff;
  font-size: 28rpx;
  font-weight: 700;
  box-shadow: 0 8rpx 24rpx rgba(217, 134, 87, 0.3);
}

/* ---- 会话 ---- */
.m-sess {
  display: flex;
  align-items: center;
  gap: 22rpx;
  padding: 26rpx;
  margin-bottom: 18rpx;
  background: #fff;
  border-radius: 28rpx;
  box-shadow: 0 4rpx 20rpx rgba(90, 70, 50, 0.06);
}

.m-sess.unread {
  background: linear-gradient(135deg, #fffaf5, #ffffff);
  box-shadow: 0 6rpx 22rpx rgba(217, 134, 87, 0.12);
}

.m-ava-wrap {
  position: relative;
  flex: 0 0 92rpx;
  width: 92rpx;
  height: 92rpx;
}

.m-ava {
  width: 92rpx;
  height: 92rpx;
  border-radius: 50%;
  background: #f1eae2;
}

.m-ava.fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #f3dcc9, #e7c3a6);
  color: #8a5a33;
  font-size: 34rpx;
  font-weight: 700;
}

.m-sess-main {
  flex: 1;
  min-width: 0;
}

.m-row1 {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.m-row2 {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 8rpx;
}

.m-name {
  flex: 1;
  font-size: 29rpx;
  font-weight: 700;
  color: #3a3531;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.m-time {
  flex: 0 0 auto;
  font-size: 20rpx;
  color: #a9a19a;
}

.m-last {
  flex: 1;
  font-size: 24rpx;
  color: #807870;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.m-sess.unread .m-last {
  color: #5a524b;
}

.m-unread {
  flex: 0 0 auto;
  min-width: 34rpx;
  height: 34rpx;
  padding: 0 9rpx;
  border-radius: 17rpx;
  background: #d98657;
  color: #fff;
  font-size: 18rpx;
  line-height: 34rpx;
  text-align: center;
}

/* ---- 通知 ---- */
.m-noti {
  position: relative;
  display: flex;
  gap: 20rpx;
  padding: 26rpx;
  margin-bottom: 18rpx;
  background: #fff;
  border-radius: 28rpx;
  box-shadow: 0 4rpx 20rpx rgba(90, 70, 50, 0.06);
  overflow: hidden;
}

.m-noti.unread {
  background: linear-gradient(135deg, #fff8f2, #ffffff);
  box-shadow: 0 6rpx 22rpx rgba(217, 134, 87, 0.12);
}

.m-noti.unread::before {
  content: '';
  position: absolute;
  left: 0;
  top: 26rpx;
  bottom: 26rpx;
  width: 6rpx;
  border-radius: 0 6rpx 6rpx 0;
  background: linear-gradient(180deg, #d98657, #c26f42);
}

.m-noti-ic {
  flex: 0 0 76rpx;
  width: 76rpx;
  height: 76rpx;
  border-radius: 24rpx;
  background: #fff4ec;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 34rpx;
}

.m-noti-main {
  flex: 1;
  min-width: 0;
}

.m-noti-title {
  flex: 1;
  font-size: 28rpx;
  font-weight: 700;
  color: #3a3531;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.m-noti-body {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: #807870;
  line-height: 1.65;
}

.m-more {
  width: 240rpx;
  margin: 12rpx auto 24rpx;
  padding: 16rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #c26f42;
  background: #fff;
  border-radius: 36rpx;
  box-shadow: 0 4rpx 20rpx rgba(90, 70, 50, 0.06);
}

.tip {
  padding: 120rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #a9a19a;
}
</style>
