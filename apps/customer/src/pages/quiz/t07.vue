<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-back" @tap="goHome()">‹</text><view class="hd-title">测评结果</view><view class="hd-sub">{{ quizName }}</view></view>

        <view class="result-hero" style="background:linear-gradient(135deg,#8E86B8,#6E9083)">
          <view class="glow"></view>
          <view style="font-size:24rpx;opacity:.9">你的测评结果</view>
          <view class="result-type">{{ report?.level || score?.level || '已完成' }}</view>
          <view class="result-pct">总分 {{ report?.total ?? score?.total ?? 0 }} / {{ report?.totalMax ?? score?.totalMax ?? 21 }}</view>
        </view>

        <view class="card">
          <view class="bold" style="font-size:26rpx;margin-bottom:20rpx">📊 维度分析</view>
          <view class="dim-row" v-for="d in report?.dimensions || score?.dimensions || []" :key="d.key">
            <view class="l"><text>{{ d.label }}</text><text class="bold">{{ d.score }}{{ d.max ? '/'+d.max : '' }}</text></view>
            <view class="dim-track"><view class="dim-fill" :style="{width: dimPct(d.score, d.max) + '%', backgroundColor: dimColor(d.key)}"></view></view>
          </view>
          <view class="muted" style="line-height:1.8;margin-top:16rpx" v-if="report?.suggestion">{{ report.suggestion }}</view>
        </view>

        <view class="card" v-if="report?.resultLabel">
          <view class="bold" style="font-size:26rpx;margin-bottom:12rpx">🌈 你的类型</view>
          <view class="muted" style="line-height:1.8">{{ report.resultLabel }}</view>
        </view>

        <!-- 核心转化位：专业量表报告页底部找咨询师解读 -->
        <view class="hook" @tap="go('T12')">
          <view class="ht">💬 想找人聊聊这份报告？</view>
          <view class="hd">持证咨询师可帮你结合报告深入解读，厘清下一步。</view>
          <view class="pill pill-sage">找咨询师解读 →</view>
        </view>

        <view class="btn btn-primary" @tap="go('T28')">查看完整报告 →</view>
        <view class="btn btn-ghost" style="margin-top:16rpx" @tap="goHome()">🏠 回到首页，再测一个</view>
        <view class="disclaimer">量表结果不能替代临床诊断 · 请结合专业访谈综合判断</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { go, goHome } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { quizApi, type ScoreResult, type ReportDetail } from '@/api/quiz';

const score = computed<ScoreResult | null>(() => quizStore.state.score);
const report = ref<ReportDetail | null>(null);
/** v0.6.6：从「最近测评」历史进入时用 URL 传入测试名 */
const urlQuizName = ref('');
const quizName = computed(() => urlQuizName.value || quizStore.state.current?.name || '测评报告');
const COLORS = ['var(--sage)', 'var(--brand)', 'var(--gold)', 'var(--purple)'];
function dimColor(key: string): string {
  let h = 0;
  for (const c of key) h += c.charCodeAt(0);
  return COLORS[h % COLORS.length];
}
function dimPct(s: number, max?: number): number {
  return max ? Math.min(100, Math.round((s / max) * 100)) : Math.min(100, s * 10);
}
async function load(): Promise<void> {
  const reportId = quizStore.state.reportId;
  if (!reportId) return;
  try {
    report.value = await quizApi.report(reportId);
    quizStore.setReport(report.value);
  } catch (e) {
    console.error('[t07] report load failed', e);
  }
}
onLoad((options) => {
  const rid = options?.reportId;
  if (rid) quizStore.state.reportId = rid;
  if (options?.quizName) urlQuizName.value = decodeURIComponent(options.quizName);
});
onMounted(load);
</script>
