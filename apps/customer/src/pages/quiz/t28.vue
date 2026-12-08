<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg" v-if="!report"><view class="tiny center" style="margin-top:200rpx">报告加载中…</view></view>
      <view class="pg" v-else>
        <view class="hd"><text class="hd-back" @tap="go('T11')">‹</text><view class="hd-title">完整报告</view><view class="hd-sub">{{ quizName }}</view></view>
        <view class="card"><view class="between"><view><view class="bold" style="font-size:28rpx">你的测评结果</view><view class="tiny" style="margin-top:6rpx">{{ quizName }}</view></view><view style="font-size:60rpx;font-weight:700;color:var(--sage-deep)">{{ report.total }}<text style="font-size:26rpx;color:var(--ink3)">/{{ report.totalMax }}</text></view></view>
          <view class="pill pill-sage" style="margin-top:20rpx">{{ report.level }} · 建议关注</view><text class="pill pill-gold" style="margin-left:12rpx">已解锁</text></view>
        <view class="card" v-if="report.dimensions && report.dimensions.length"><view class="bold" style="font-size:26rpx;margin-bottom:20rpx">📊 维度分析</view>
          <view class="dim-row" v-for="d in report.dimensions" :key="d.key"><view class="l"><text>{{ d.label }}</text><text class="bold">{{ d.score }}{{ d.max ? '/'+d.max : '' }}</text></view><view class="dim-track"><view class="dim-fill" :style="{width: dimPct(d.score, d.max)+'%', backgroundColor: dimColor(d.key)}"></view></view></view>
        </view>
        <view class="card" v-else><view class="bold" style="font-size:26rpx;margin-bottom:12rpx">📊 结果说明</view><view class="muted" style="line-height:1.8">本量表为单维结构，以总分和等级作为主要解读依据，不单独划分维度。</view></view>
        <view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:16rpx">💬 成因与建议</view><view class="muted" style="line-height:1.8">{{ report.suggestion || '结合你的作答情况，建议关注近期压力来源、规律作息与适度放松。若症状持续或影响生活，建议寻求专业支持。' }}</view></view>
        <view class="card"><view class="bold" style="font-size:24rpx;margin-bottom:16rpx">📄 报告服务</view><view class="btn btn-ghost" @tap="onPdf">下载 PDF 报告</view><view class="tiny" style="margin-top:12rpx">PDF 导出将在真实支付对接后开放</view></view>
        <view class="hook" @tap="go('T13')"><view class="ht">🤝 需要有人聊聊吗？</view><view class="hd">和持证咨询师聊聊你的近况，获得更个性化的支持。</view><view class="pill pill-sage">看看咨询师 →</view></view>
        <view class="disclaimer">{{ report.disclaimer }}</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { go } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { quizApi, type ReportDetail } from '@/api/quiz';

const report = ref<ReportDetail | null>(quizStore.state.report);
const quizName = computed(() => quizStore.state.current?.name || report.value?.quizId || '专业测评');
const COLORS = ['var(--brand)', 'var(--gold)', 'var(--sage)', 'var(--purple)'];
function dimColor(key: string): string {
  let h = 0;
  for (const c of key) h += c.charCodeAt(0);
  return COLORS[h % COLORS.length];
}
function dimPct(s: number, max?: number): number {
  return max ? Math.min(100, Math.round((s / max) * 100)) : Math.min(100, s * 10);
}
function onPdf(): void {
  uni.showToast({ title: 'PDF 导出将在真实对接后开放', icon: 'none' });
}
async function load(): Promise<void> {
  const id = quizStore.state.reportId;
  if (!id || report.value) return;
  try {
    report.value = await quizApi.report(id);
    quizStore.setReport(report.value);
  } catch (e) { console.error('[t28]', e); }
}
onMounted(load);
</script>
