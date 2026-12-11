<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="me-head"><image class="head-logo round" :src="BRAND_LOGO" mode="aspectFit" /><view><view class="me-name">{{ user?.nickname || '拾光用户' }}</view><view class="me-sub">测一测，更懂自己 · 持续探索中</view></view><view style="margin-left:auto;font-size:40rpx" @tap="goNotifications">🔔<text class="dot" style="position:relative;top:-8px;right:-2px" v-if="unread>0"></text></view></view>
        <view class="free-banner"><view class="fb-ic">✨</view><view class="fb-tx">全部测评免费 · 报告完整开放<text class="sm">不设次数限制，随时探索</text></view></view>
        <view class="me-grid">
          <view class="me-cell" @tap="onMyReports"><view class="ic">📄</view><view class="lb">我的报告</view></view>
          <view class="me-cell" v-if="canBook" @tap="goAppointmentList"><view class="ic">📅</view><view class="lb">我的预约</view></view>
          <view class="me-cell" @tap="onFav"><view class="ic">⭐</view><view class="lb">收藏</view></view>
          <view class="me-cell" @tap="go('T37')"><view class="ic">🏅</view><view class="lb">我的图鉴</view></view>
          <view class="me-cell" @tap="go('T17')"><view class="ic">🛡️</view><view class="lb">关于与合规</view></view>
        </view>
        <view class="feedback-entry" @tap="go('T39')">
          <view class="fe-ic">💬</view>
          <view class="fe-tx">
            <view class="fe-t1">问题反馈</view>
            <view class="fe-t2">遇到问题或有建议，欢迎告诉我们</view>
          </view>
          <view class="fe-arrow">›</view>
        </view>
        <view class="sec-title"><text class="bar"></text>最近测评</view>
        <view class="record" v-for="r in recentReports" :key="r.reportId" @tap="onReport(r)">
          <view class="between"><view class="rn">{{ r.quizName }}</view><text class="pill pill-sage">{{ r.kind === 'scale' ? '专业' : '趣味' }}</text></view>
          <view class="rm">{{ r.resultLabel || r.level || '已完成' }} · {{ formatTime(r.createdAt) }} · 查看报告 →</view>
        </view>
        <view class="tiny center" v-if="!recentReports.length" style="margin-top:40rpx">还没有测评记录，去首页测一测吧</view>
        <view class="cta-strip ai-entry" @tap="go('T32')"><view><view class="t1">想找人聊聊？AI 倾听在线 →</view><view class="t2">情绪与关系陪伴 · 不评判，慢慢说</view></view><view style="font-size:40rpx">🌿</view></view>
        <view class="cta-strip" @tap="go('T12')"><view><view class="t1">需要专业支持？了解咨询师 →</view><view class="t2">{{ canBook ? '持证咨询师 · 1对1倾听' : '查看咨询师介绍 · 公益热线 12356' }}</view></view><view style="font-size:40rpx">→</view></view>
        <view class="disclaimer">「记录」已并入本页 · 底部 Tab 为 首页/分类/消息/我的 · AI 倾听在上方入口</view>
      </view>
    </scroll-view>
    <TabBar current="me" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import TabBar from '@/components/TabBar.vue';
import { go, goAppointmentList, goNotifications } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { quizApi, type MyReportItem } from '@/api/quiz';
import { customerAuthApi } from '@/api/auth';
import { BRAND_LOGO } from '@/utils/brand-logo';
import { notificationApi } from '@/api/business';
import { ensureQuizLogin } from '@/utils/quiz-auth';
import { canBook } from '@/utils/compliance';

const user = ref<{ nickname: string | null } | null>(null);
const unread = ref(0);
const reports = ref<MyReportItem[]>([]);

/** 接口历史优先；刚测完还没落库时用内存兜底一条，避免"测完看不到" */
const recentReports = computed<MyReportItem[]>(() => {
  if (reports.value.length) return reports.value.slice(0, 5);
  const r = quizStore.state.report;
  const s = quizStore.state.score;
  const reportId = quizStore.state.reportId;
  if (!reportId || (!r && !s)) return [];
  return [{
    reportId,
    quizId: quizStore.state.current?.quizId || '',
    quizName: quizStore.state.current?.name || '测评',
    kind: r ? 'scale' : 'fun_text',
    level: r?.level || s?.level || null,
    resultLabel: r?.resultLabel || s?.resultLabel || null,
    createdAt: new Date().toISOString(),
  }];
});

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function onMyReports(): void { uni.showToast({ title: '全部报告即下方「最近测评」列表', icon: 'none' }); }
function onFav(): void { go('T40'); }
/** 走 URL 带 reportId，结果页从服务端取详情，不再依赖内存 */
function onReport(r: MyReportItem): void {
  quizStore.setCurrentById(r.quizId, r.kind);
  // v0.7.13：历史报告也进新结果页（T07 旧结果页不再作为入口）
  uni.navigateTo({
    url: `/pages/quiz/result?reportId=${encodeURIComponent(r.reportId)}&quizId=${encodeURIComponent(r.quizId)}&name=${encodeURIComponent(r.quizName || '测评结果')}&kind=${encodeURIComponent(r.kind || '')}`,
  });
}

async function load(): Promise<void> {
  try {
    await ensureQuizLogin();
    user.value = await customerAuthApi.me().catch(() => null);
    unread.value = (await notificationApi.unread().catch(() => ({ count: 0 }))).count || 0;
    const res = await quizApi.myReports(20).catch(() => ({ items: [], total: 0 }));
    reports.value = res.items || [];
  } catch (e) {
    console.error('[t11]', e);
  }
}
onShow(load);
</script>

<style scoped>
.feedback-entry {
  display: flex; align-items: center; gap: 20rpx;
  background: #fff; border-radius: 28rpx; padding: 24rpx 28rpx;
  margin: 4rpx 0 28rpx; box-shadow: 0 4rpx 20rpx rgba(90,70,50,.06);
}
.fe-ic {
  width: 72rpx; height: 72rpx; line-height: 72rpx; text-align: center;
  border-radius: 22rpx; background: #FFF4EC; font-size: 34rpx;
}
.fe-tx { flex: 1; }
.fe-t1 { font-size: 26rpx; font-weight: 700; color: #3A3531; }
.fe-t2 { font-size: 20rpx; color: #9A9188; margin-top: 6rpx; }
.fe-arrow { font-size: 42rpx; color: #B8AFA5; }
</style>
