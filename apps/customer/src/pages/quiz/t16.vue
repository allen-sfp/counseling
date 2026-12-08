<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd">
          <text class="hd-back" @tap="onBack">‹</text>
          <view class="hd-title">消息通知</view>
          <view class="hd-sub" v-if="unread>0">{{ unread }} 条未读</view>
          <view v-if="unread>0" class="sec-more" @tap="onReadAll">全部已读</view>
        </view>
        <view class="listcard" v-for="n in notifications" :key="n.notificationId || n.title" @tap="onRead(n)">
          <view class="listcover" :style="{backgroundColor: n.isRead ? '#A9A19A' : 'var(--brand)'}">{{ notifEmoji(n) }}</view>
          <view><view class="bold" style="font-size:24rpx">{{ n.title }}</view><view class="tiny" style="margin-top:6rpx">{{ n.content || n.summary || '' }}</view></view>
          <text v-if="!n.isRead" style="margin-left:auto;color:var(--brand);font-size:20rpx">未读</text>
        </view>
        <view v-if="!notifications.length" class="tiny center" style="margin-top:60rpx">暂无消息</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { notificationApi, type Notification } from '@/api/business';
import { ensureQuizLogin } from '@/utils/quiz-auth';
import { refreshMessageBadge } from '@/utils/badge';
import { go } from '@/utils/quiz-nav';

interface Notice { notificationId?: string; title: string; content?: string; summary?: string; isRead?: boolean; type?: string }
const notifications = ref<Notice[]>([]);
const unread = ref(0);

function notifEmoji(n: Notice): string {
  const t = (n.title || '') + (n.type || '');
  if (t.includes('预约')) return '📅';
  if (t.includes('报告')) return '📋';
  if (t.includes('AI')) return '🤖';
  return '🎁';
}

function onBack(): void {
  uni.navigateBack({ delta: 1, fail: () => go('T11') });
}

function onRead(n: Notice): void {
  if (!n.notificationId || n.isRead) return;
  notificationApi
    .read(n.notificationId)
    .then((res) => {
      if (res.success === false) return;
      n.isRead = true;
      unread.value = Math.max(0, unread.value - 1);
      void refreshMessageBadge();
    })
    .catch(() => {});
}

function onReadAll(): void {
  notificationApi
    .readAll()
    .then(() => {
      notifications.value.forEach((n) => { n.isRead = true; });
      unread.value = 0;
      void refreshMessageBadge();
    })
    .catch(() => {});
}

async function load(): Promise<void> {
  try {
    await ensureQuizLogin();
    const res = await notificationApi.list({ page: 1, pageSize: 20 });
    notifications.value = (res.items || []).map((x: Notification) => ({
      notificationId: x.notificationId,
      title: x.title || '通知',
      content: x.content,
      // 后端字段是 readAt（已读时间），不是 isRead
      isRead: !!x.readAt,
      type: x.type,
    }));
    const u = await notificationApi.unread();
    unread.value = u.count || 0;
    void refreshMessageBadge();
  } catch (e) {
    console.error('[t16] notifications load failed', e);
  }
}
onShow(load);
</script>
