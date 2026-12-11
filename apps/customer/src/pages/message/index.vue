<template>
  <view class="notice-page">
    <view class="np-status" />

    <view class="np-hd">
      <view class="np-hd-tx">
        <view class="np-title">通知</view>
        <view class="np-sub">{{ headerSub }}</view>
      </view>
      <view v-if="loggedIn && notificationUnread > 0" class="np-readall" @tap="readAll">全部已读</view>
    </view>

    <scroll-view
      class="np-scroll"
      scroll-y
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <!-- 内层承担左右留白：scroll-view 的 padding-right 在部分基础库下不生效，会把卡片顶到屏幕右缘 -->
      <view class="np-inner">
      <!-- 未登录 -->
      <view v-if="!loggedIn" class="login-box">
        <image class="login-logo" :src="BRAND_LOGO" mode="aspectFit" />
        <view class="login-t">登录后查看通知</view>
        <view class="login-d">预约、订单、报告解读等提醒都会出现在这里</view>
        <view class="login-btn" @tap="goLogin">去登录</view>
      </view>

      <template v-else>
        <view v-if="loading && !notifications.length" class="tip">加载中…</view>

        <template v-else>
          <EmptyState
            v-if="!visibleNotifications.length"
            text="暂无通知"
            hint="预约、订单、报告解读等消息会在这里提醒你"
          />

          <view v-for="group in groups" :key="group.key" class="np-group">
            <view class="np-group-hd">{{ group.label }}</view>

            <view
              v-for="item in group.items"
              :key="item.notificationId"
              class="np-card"
              :class="{ unread: !item.readAt }"
              @tap="openNotification(item)"
            >
              <view class="np-ic-wrap">
                <view class="np-ic" :style="{ background: tone(item).bg, color: tone(item).fg }">
                  {{ noticeIcon(item) }}
                </view>
                <text v-if="!item.readAt" class="np-dot" />
              </view>

              <view class="np-main">
                <view class="np-meta">
                  <text class="np-tag" :style="{ color: tone(item).fg }">{{ noticeTag(item) }}</text>
                </view>
                <view class="np-card-title">{{ item.title }}</view>
                <view class="np-body">{{ item.content }}</view>
                <view class="np-foot">
                  <text class="np-time">{{ fullTime(item.createdAt) }}</text>
                  <text v-if="noticeRoute(item)" class="np-link">查看详情 ›</text>
                </view>
              </view>
            </view>
          </view>

          <view v-if="notifications.length && hasMore" class="np-more" @tap="loadMore">
            {{ loading ? '加载中…' : '加载更多' }}
          </view>
          <view v-else-if="visibleNotifications.length" class="np-end">
            已显示全部 {{ visibleNotifications.length }} 条通知
          </view>
        </template>
      </template>
      </view>
    </scroll-view>

    <TabBar current="msg" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onHide, onShow, onUnload } from '@dcloudio/uni-app';
import EmptyState from '../../components/EmptyState.vue';
import TabBar from '../../components/TabBar.vue';
import { notificationApi, type Notification } from '../../api/business';
import { loadTokens } from '../../api/http';
import { refreshMessageBadge } from '../../utils/badge';
import { BRAND_LOGO } from '../../utils/brand-logo';

const loggedIn = ref(false);
const notifications = ref<Notification[]>([]);
const page = ref(1);
const total = ref(0);
const loading = ref(false);
const refreshing = ref(false);
const notificationUnread = ref(0);

let pollTimer: ReturnType<typeof setInterval> | null = null;

/** 这些类型的通知只做后台留档，不在用户通知中心展示（AI 风险转接由运营/审计跟进） */
const HIDDEN_TYPES = new Set(['ai_handoff']);

const visibleNotifications = computed(() =>
  notifications.value.filter((item) => !HIDDEN_TYPES.has(item.type)),
);

const hasMore = computed(() => notifications.value.length < total.value);
const headerSub = computed(() => {
  if (!loggedIn.value) return '登录后查看系统通知';
  if (!visibleNotifications.value.length) return '预约、订单、报告等提醒都在这里';
  return notificationUnread.value > 0 ? `${notificationUnread.value} 条未读` : '全部已读';
});

/** 按自然日分组，列表本身已按时间倒序，顺序累积即可 */
const groups = computed(() => {
  const out: { key: string; label: string; items: Notification[] }[] = [];
  for (const item of visibleNotifications.value) {
    const g = groupLabel(item.createdAt);
    const last = out[out.length - 1];
    if (last && last.key === g.key) last.items.push(item);
    else out.push({ key: g.key, label: g.label, items: [item] });
  }
  return out;
});

function groupLabel(iso: string): { key: string; label: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { key: 'unknown', label: '更早' };
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = d.getTime();
  const DAY = 86_400_000;
  if (t >= todayStart) return { key: 'today', label: '今天' };
  if (t >= todayStart - DAY) return { key: 'yesterday', label: '昨天' };
  if (d.getFullYear() === now.getFullYear()) {
    return { key: `m${d.getMonth() + 1}`, label: `${d.getMonth() + 1} 月` };
  }
  return { key: `y${d.getFullYear()}m${d.getMonth() + 1}`, label: `${d.getFullYear()} 年 ${d.getMonth() + 1} 月` };
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 精确到分钟；分组标题已给出「今天/昨天」语境，卡内保持一致，跨年补年份 */
function fullTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (d.getTime() >= todayStart) return `今天 ${hm}`;
  if (d.getTime() >= todayStart - 86_400_000) return `昨天 ${hm}`;
  const md = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (d.getFullYear() === now.getFullYear()) return `${md} ${hm}`;
  return `${d.getFullYear()}-${md}`;
}

type Tone = { bg: string; fg: string };

const TONES: Record<string, Tone> = {
  brand: { bg: '#FFF4EC', fg: '#C26F42' },
  sage: { bg: '#EAF2EE', fg: '#4F7367' },
  purple: { bg: '#EFECF7', fg: '#6F6796' },
  alert: { bg: '#FBEAE7', fg: '#B05346' },
  gold: { bg: '#FCF3E2', fg: '#A67C2E' },
};

/** 按业务类型归到五个色系，让不同通知一眼可分 */
function tone(item: Notification): Tone {
  const t = item.type || '';
  if (t.startsWith('appointment')) return TONES.brand;
  if (t.startsWith('payment') || t.startsWith('order') || t.startsWith('refund') || t === 'settlement_generated') {
    return TONES.sage;
  }
  if (t === 'ai_handoff' || t.startsWith('im_')) return TONES.purple;
  if (t === 'journal_crisis' || t === 'care_reminder' || t === 'assessment_risk') return TONES.alert;
  if (t === 'report_interpreted' || t.startsWith('assessment')) return TONES.gold;
  if (t.startsWith('credential') || t.startsWith('counselor') || t.startsWith('offering')) return TONES.sage;
  return TONES.brand;
}

function noticeIcon(item: Notification): string {
  const t = item.type || '';
  if (t.startsWith('appointment')) return '📅';
  if (t.startsWith('payment')) return '💰';
  if (t.startsWith('order')) return '🧾';
  if (t.startsWith('refund')) return '↩️';
  if (t === 'ai_handoff') return '🤖';
  if (t === 'journal_crisis' || t === 'care_reminder') return '💗';
  if (t === 'report_interpreted') return '📄';
  if (t.startsWith('im_')) return '💬';
  if (t.startsWith('assessment')) return '🧠';
  if (t.startsWith('credential') || t.startsWith('counselor') || t.startsWith('offering')) return '🛡️';
  return '🔔';
}

function noticeTag(item: Notification): string {
  const t = item.type || '';
  if (t.startsWith('appointment')) return '预约';
  if (t.startsWith('payment') || t.startsWith('settlement')) return '支付';
  if (t.startsWith('order')) return '订单';
  if (t.startsWith('refund')) return '退款';
  if (t === 'ai_handoff') return 'AI 转接';
  if (t === 'journal_crisis') return '情绪关怀';
  if (t === 'care_reminder') return '关怀提醒';
  if (t === 'report_interpreted') return '报告解读';
  if (t.startsWith('im_')) return '会话';
  if (t.startsWith('assessment')) return '测评';
  if (t.startsWith('credential') || t.startsWith('counselor') || t.startsWith('offering')) return '咨询师';
  return '系统通知';
}

/** 只在真正能落到页面时才给出「查看详情」入口，避免点了没反应 */
function noticeRoute(item: Notification): string {
  const id = item.refId ?? '';
  switch (item.refType) {
    case 'report':
      return id ? `/pages/quiz/result?reportId=${encodeURIComponent(id)}` : '';
    case 'order':
      return id ? `/pages/order/detail?orderId=${encodeURIComponent(id)}` : '';
    case 'refund':
      return '/pages/order/index';
    case 'appointment':
      return '/pages/appointment/index';
    case 'im_session':
      return id ? `/pages/message/chat?sessionId=${encodeURIComponent(id)}` : '';
    case 'content':
      return id ? `/pages/learning/content?contentId=${encodeURIComponent(id)}` : '';
    case 'counselor':
      return id ? `/pages/quiz/t13?counselorId=${encodeURIComponent(id)}` : '';
    case 'assessment':
      return '/pages/assessment/index';
    case 'ai_session':
      return '/pages/quiz/t32';
    case 'emotion_journal':
      return '/pages/quiz/t34';
    default:
      return '';
  }
}

function goLogin() {
  uni.navigateTo({
    url: `/pages/login/login?redirect=${encodeURIComponent('/pages/message/index')}`,
  });
}

async function loadNotifications(reset = false) {
  if (reset) page.value = 1;
  loading.value = true;
  try {
    const result = await notificationApi.list({ page: page.value, pageSize: 20 });
    notifications.value = reset ? result.items : [...notifications.value, ...result.items];
    total.value = result.total;
    const unread = await notificationApi.unread();
    notificationUnread.value = unread.count;
    // 兜底：若后端未过滤（如云端旧版本），首页可能全是隐藏类型，重置时自动补拉一页避免空白
    if (reset && !visibleNotifications.value.length && notifications.value.length < total.value) {
      page.value += 1;
      const next = await notificationApi.list({ page: page.value, pageSize: 20 });
      notifications.value = [...notifications.value, ...next.items];
      total.value = next.total;
    }
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
  void refreshMessageBadge();
}

async function refreshUnread() {
  try {
    const unread = await notificationApi.unread();
    notificationUnread.value = unread.count;
  } catch {
    // 静默
  }
  void refreshMessageBadge();
}

async function onRefresh() {
  refreshing.value = true;
  try {
    await loadNotifications(true);
  } finally {
    refreshing.value = false;
  }
}

function loadMore() {
  if (loading.value || !hasMore.value) return;
  page.value += 1;
  void loadNotifications(false);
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
  const url = noticeRoute(item);
  if (!url) {
    uni.showToast({ title: '该通知没有关联页面', icon: 'none' });
    return;
  }
  uni.navigateTo({
    url,
    fail: () => uni.showToast({ title: '页面打开失败，请稍后再试', icon: 'none' }),
  });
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
  // 只轮询未读数，避免列表被自动重拉打断浏览和滚动
  pollTimer = setInterval(() => {
    void refreshUnread();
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
    notifications.value = [];
    total.value = 0;
    notificationUnread.value = 0;
    void refreshMessageBadge();
    return;
  }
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
/* 与全站原型风格一致：暖米底 + 白卡 + 品牌橙 */
.notice-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: #f6f2ec;
  color: #3a3531;
  font-size: 26rpx;
  line-height: 1.5;
}

/* 自定义导航后留出状态栏高度，与首页/我的保持一致 */
.np-status {
  flex: 0 0 80rpx;
  height: 80rpx;
}

.np-hd {
  display: flex;
  align-items: flex-end;
  gap: 16rpx;
  /* 右上角要给微信胶囊按钮留位，否则「全部已读」会被盖住 */
  padding: 4rpx 190rpx 22rpx 36rpx;
}

.np-title {
  font-size: 44rpx;
  font-weight: 800;
  letter-spacing: 1rpx;
}

/* 标题区可压缩，保证右侧「全部已读」完整显示 */
.np-hd-tx {
  flex: 1;
  min-width: 0;
}

.np-sub {
  margin-top: 6rpx;
  font-size: 20rpx;
  color: #a9a19a;
}

.np-readall {
  flex: 0 0 auto;
  margin-left: auto;
  padding: 10rpx 22rpx;
  border-radius: 32rpx;
  background: #f8ede3;
  color: #c26f42;
  font-size: 22rpx;
  font-weight: 600;
  white-space: nowrap;
}

.np-scroll {
  flex: 1;
  min-height: 0;
  width: 100%;
  box-sizing: border-box;
}

/* 留白放在普通 view 上，避免 scroll-view 在小程序里 padding-right 失效导致卡片贴右边缘 */
.np-inner {
  width: 100%;
  box-sizing: border-box;
  padding: 0 36rpx 40rpx;
}

/* 分组标题 */
.np-group-hd {
  padding: 12rpx 6rpx 14rpx;
  font-size: 21rpx;
  font-weight: 600;
  color: #a9a19a;
  letter-spacing: 1rpx;
}

/* 通知卡：左侧图标 + 右侧完整信息 */
.np-card {
  position: relative;
  display: flex;
  box-sizing: border-box;
  max-width: 100%;
  gap: 20rpx;
  padding: 26rpx;
  margin-bottom: 18rpx;
  background: #fff;
  border-radius: 28rpx;
  box-shadow: 0 4rpx 20rpx rgba(90, 70, 50, 0.06);
  overflow: hidden;
}

.np-card.unread {
  background: linear-gradient(135deg, #fff8f2, #ffffff);
  box-shadow: 0 6rpx 22rpx rgba(217, 134, 87, 0.12);
}

.np-card.unread::before {
  content: '';
  position: absolute;
  left: 0;
  top: 26rpx;
  bottom: 26rpx;
  width: 6rpx;
  border-radius: 0 6rpx 6rpx 0;
  background: linear-gradient(180deg, #d98657, #c26f42);
}

.np-ic-wrap {
  position: relative;
  flex: 0 0 76rpx;
  width: 76rpx;
  height: 76rpx;
}

.np-ic {
  width: 76rpx;
  height: 76rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 34rpx;
}

.np-dot {
  position: absolute;
  top: -4rpx;
  right: -4rpx;
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: #c15749;
  border: 3rpx solid #fff;
}

.np-main {
  flex: 1;
  width: 0;
  min-width: 0;
}

.np-meta {
  display: flex;
  align-items: center;
  gap: 16rpx;
  min-width: 0;
}

.np-tag {
  min-width: 0;
  font-size: 20rpx;
  font-weight: 700;
  letter-spacing: 1rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 标题不截断，长标题换行完整显示 */
.np-card-title {
  margin-top: 6rpx;
  font-size: 29rpx;
  font-weight: 700;
  line-height: 1.45;
  color: #3a3531;
  word-break: break-all;
  overflow-wrap: anywhere;
}

/* 正文完整展开，不做行数截断 */
.np-body {
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: #6f675f;
  word-break: break-all;
  overflow-wrap: anywhere;
}

/* 底部信息行：时间与「查看详情」分列两端，时间独占一行，不再和类型标签抢宽度 */
.np-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  width: 100%;
  min-width: 0;
  margin-top: 12rpx;
}

.np-time {
  flex: 0 0 auto;
  font-size: 20rpx;
  color: #a9a19a;
  white-space: nowrap;
}

.np-link {
  flex: 0 0 auto;
  font-size: 22rpx;
  font-weight: 600;
  color: #c26f42;
  white-space: nowrap;
}

/* ---- 未登录 ---- */
.login-box {
  margin-top: 140rpx;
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

/* ---- 分页 ---- */
.np-more {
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

.np-end {
  padding: 10rpx 0 28rpx;
  text-align: center;
  font-size: 21rpx;
  color: #b8b0a8;
}

.tip {
  padding: 120rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #a9a19a;
}
</style>
