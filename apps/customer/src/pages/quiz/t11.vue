<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="me-head"><view class="me-avatar">🙂</view><view><view class="me-name">{{ user?.nickname || '拾光用户' }}</view><view class="me-sub">测一测，更懂自己 · 持续探索中</view></view><view style="margin-left:auto;font-size:40rpx" @tap="go('T16')">🔔<text class="dot" style="position:relative;top:-8px;right:-2px" v-if="unread>0"></text></view></view>
        <view class="quota-pill" @tap="go('T20')"><view class="qic">🎁</view><view class="qt">本周免费解读额度<text class="sm">专业报告可用次数</text></view><view class="qn">{{ quota.remain }}<text class="sm">/{{ quota.total }} 次</text></view></view>
        <view class="me-grid">
          <view class="me-cell" @tap="onMyReports"><view class="ic">📄</view><view class="lb">我的报告</view></view>
          <view class="me-cell" @tap="go('T14')"><view class="ic">📅</view><view class="lb">我的预约</view></view>
          <view class="me-cell" @tap="onFav"><view class="ic">⭐</view><view class="lb">收藏</view></view>
          <view class="me-cell" @tap="go('T17')"><view class="ic">🛡️</view><view class="lb">关于与合规</view></view>
        </view>
        <view class="sec-title"><text class="bar"></text>最近测评</view>
        <view class="record" v-if="lastReport" @tap="onReport"><view class="between"><view class="rn">{{ lastReport.quizName }}</view><text class="pill pill-sage">{{ lastReport.kind }}</text></view><view class="rm">{{ lastReport.level }} · 查看报告 →</view></view>
        <view class="tiny center" v-if="!lastReport" style="margin-top:40rpx">还没有测评记录，去首页测一测吧</view>
        <view class="cta-strip" @tap="go('T12')"><view><view class="t1">需要专业支持？找咨询师 →</view><view class="t2">持证咨询师 · 1对1倾听</view></view><view style="font-size:40rpx">→</view></view>
        <view class="disclaimer">「记录」已并入本页 · 底部 Tab 为 首页/分类/消息/我的</view>
        <view class="tabbar">
          <view class="tab" @tap="go('T01')"><text class="ico tab-ico">🏠</text>首页</view>
          <view class="tab" @tap="go('T02')"><text class="ico tab-ico">🧭</text>分类</view>
          <view class="tab" @tap="go('T16')"><text class="ico tab-ico">💬<text class="dot" v-if="unread>0"></text></text>消息</view>
          <view class="tab active" @tap="go('T11')"><text class="ico tab-ico">👤</text>我的</view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { go } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { quizApi, type QuotaData } from '@/api/quiz';
import { customerAuthApi } from '@/api/auth';
import { notificationApi } from '@/api/business';
import { ensureQuizLogin } from '@/utils/quiz-auth';

const quota = ref<QuotaData>({ total: 3, used: 1, remain: 2, weekKey: '', rewardUsed: 0, dailyRewardCap: 2 });
const user = ref<{ nickname: string | null } | null>(null);
const unread = ref(0);
const lastReport = computed(() => {
  const r = quizStore.state.report;
  const s = quizStore.state.score;
  if (!r && !s) return null;
  return {
    quizName: quizStore.state.current?.name || '测评',
    kind: r ? '专业' : '趣味',
    level: r?.level || s?.level || '已完成',
  };
});

function onMyReports(): void { uni.showToast({ title: '报告列表在「最近测评」中展示', icon: 'none' }); }
function onFav(): void { uni.showToast({ title: '收藏功能开发中', icon: 'none' }); }
function onReport(): void { go(quizStore.state.report ? 'T28' : 'T06'); }

async function load(): Promise<void> {
  try {
    await ensureQuizLogin();
    quota.value = await quizApi.quota();
    user.value = await customerAuthApi.me().catch(() => null);
    unread.value = (await notificationApi.unread().catch(() => ({ count: 0 }))).count || 0;
  } catch (e) {
    console.error('[t11]', e);
  }
}
onMounted(load);
</script>
