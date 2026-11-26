<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><view class="hd-title">消息中心</view><view class="hd-sub" v-if="unread>0">{{ unread }} 条未读</view></view>
        <view class="listcard" v-for="n in notifications" :key="n.notificationId || n.title" @tap="onRead(n)">
          <view class="listcover" :style="{background: n.isRead ? '#A9A19A' : 'var(--brand)'}">{{ notifEmoji(n) }}</view>
          <view><view class="bold" style="font-size:24rpx">{{ n.title }}</view><view class="tiny" style="margin-top:6rpx">{{ n.content || n.summary || '' }}</view></view>
          <text v-if="!n.isRead" style="margin-left:auto;color:var(--brand);font-size:20rpx">未读</text>
        </view>
        <view v-if="!notifications.length" class="tiny center" style="margin-top:60rpx">暂无消息</view>
        <view class="tabbar">
          <view class="tab" @tap="go('T01')"><text class="ico tab-ico">🏠</text>首页</view>
          <view class="tab" @tap="go('T02')"><text class="ico tab-ico">🧭</text>分类</view>
          <view class="tab active" @tap="go('T16')"><text class="ico tab-ico">💬<text class="dot" v-if="unread>0"></text></text>消息</view>
          <view class="tab" @tap="go('T11')"><text class="ico tab-ico">👤</text>我的</view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { go } from '@/utils/quiz-nav';
import { notificationApi } from '@/api/business';
import { ensureQuizLogin } from '@/utils/quiz-auth';

interface Notice { notificationId?: string; title: string; content?: string; summary?: string; isRead?: boolean; type?: string }
const notifications = ref<Notice[]>([]);
const unread = ref(0);

function notifEmoji(n: Notice): string {
  const t = (n.title || '') + (n.type || '');
  if (t.includes('预约')) return '📅';
  if (t.includes('报告')) return '📋';
  return '🎁';
}
function onRead(n: Notice): void {
  if (n.notificationId && !n.isRead) {
    notificationApi.read(n.notificationId).then(() => { n.isRead = true; }).catch(() => {});
  }
}

async function load(): Promise<void> {
  try {
    await ensureQuizLogin();
    const res = await notificationApi.list({ page: 1, pageSize: 20 });
    notifications.value = (res.items || []).map((x: any) => ({
      notificationId: x.notificationId,
      title: x.title || '通知',
      content: x.content || x.body || x.summary,
      isRead: !!x.isRead,
      type: x.type,
    }));
    const u = await notificationApi.unread();
    unread.value = u.count || 0;
  } catch (e) {
    console.error('[t16] notifications load failed', e);
  }
}
onMounted(load);
</script>
