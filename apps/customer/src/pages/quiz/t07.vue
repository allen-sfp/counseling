<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-back" @tap="go('T10')">‹</text><view class="hd-title">测评结果</view><view class="hd-sub">{{ quizName }}</view></view>
        <view class="card"><view class="between"><view><view class="bold" style="font-size:28rpx">你的测评结果</view><view class="tiny" style="margin-top:6rpx">{{ quizName }} · {{ score?.totalMax || 21 }} 分制</view></view><view style="font-size:60rpx;font-weight:700;color:var(--sage-deep)">{{ report?.total ?? score?.total ?? 0 }}<text style="font-size:26rpx;color:var(--ink3)">/{{ report?.totalMax ?? score?.totalMax ?? 21 }}</text></view></view>
          <view class="pill pill-sage" style="margin-top:20rpx">{{ report?.level || score?.level || '已完成' }} · 建议关注</view></view>
        <view class="info-box">✅ 你已免费完成测评并看到<text class="b">分数与等级</text>。完整的维度分析、成因与应对方法在下方完整报告中。</view>

        <view class="card" style="position:relative;overflow:hidden">
          <view class="bold" style="font-size:26rpx;margin-bottom:20rpx">📊 维度分析 <text class="pill pill-gold" style="margin-left:8rpx">完整报告</text></view>
          <view :style="report?.unlocked ? '' : 'filter:blur(8rpx);opacity:.5;pointer-events:none'">
            <view class="dim-row" v-for="d in report?.dimensions || score?.dimensions" :key="d.key">
              <view class="l"><text>{{ d.label }}</text><text class="bold">{{ d.score }}{{ d.max ? '/'+d.max : '' }}</text></view>
              <view class="dim-track"><view class="dim-fill" :style="{width: dimPct(d.score, d.max) + '%', background: dimColor(d.key)}"></view></view>
            </view>
            <view class="muted" style="line-height:1.8;margin-top:16rpx" v-if="report?.suggestion">{{ report.suggestion }}</view>
          </view>
          <view v-if="!report?.unlocked" style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(255,255,255,.92))">
            <view style="font-size:52rpx">🔒</view><view class="bold" style="font-size:24rpx;margin:12rpx 0 20rpx">完整报告待解锁</view>
            <view class="btn btn-primary" style="width:auto;padding:18rpx 40rpx" @tap="go('T09')">🎁 用免费额度解锁</view>
            <view class="tiny" style="margin-top:14rpx">本周剩 {{ quotaRemain }} 次 · 或微信支付 ¥9.9 买断</view>
          </view>
        </view>

        <view class="btn btn-primary" v-if="report?.unlocked" @tap="go('T28')">查看完整报告 →</view>
        <view class="hook" @tap="go('T22')"><view class="ht">💳 完整报告怎么解锁？</view><view class="hd">免费额度优先，或用微信支付买断，永久保存随时看。</view><view class="pill pill-sage">了解解锁与支付 →</view></view>
        <view class="disclaimer">量表结果不能替代临床诊断 · 请结合专业访谈综合判断</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue';
import { go } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { quizApi, type ScoreResult, type ReportDetail } from '@/api/quiz';

const score = computed<ScoreResult | null>(() => quizStore.state.score);
const report = ref<ReportDetail | null>(null);
const quizName = computed(() => quizStore.state.current?.name || '专业测评');
const quotaRemain = ref(2);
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
    const q = await quizApi.quota();
    quotaRemain.value = q.remain;
  } catch (e) {
    console.error('[t07] report load failed', e);
  }
}
onMounted(load);
</script>
