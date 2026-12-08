<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-back" @tap="go('T01')">‹</text><view class="hd-title">测试结果</view></view>
        <view class="result-hero"><view class="glow"></view><view style="font-size:24rpx;opacity:.9">你的测试结果是</view><view class="result-type">{{ score?.resultLabel || score?.level || score?.resultType || '完成' }}</view><view class="result-en">{{ (score?.resultType || '').toUpperCase() }}</view><view class="result-pct">总分 {{ score?.total ?? 0 }} / {{ score?.totalMax ?? 0 }}</view></view>
        <view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:16rpx">🌈 你的画像</view><view class="muted" style="line-height:1.8">{{ score?.level || '感谢参与测试，这是你当下的一个有趣切片。' }}</view></view>
        <view class="dim-row" v-for="d in score?.dimensions" :key="d.key">
          <view class="l"><text>{{ d.label }}</text><text class="bold">{{ d.score }}{{ d.max ? '/'+d.max : '' }}</text></view>
          <view class="dim-track"><view class="dim-fill" :style="{width: dimPct(d.score, d.max) + '%', backgroundColor: dimColor(d.key)}"></view></view>
        </view>
        <view class="hook" @tap="go('T10')"><view class="ht">💡 想更科学地了解自己？</view><view class="hd">试试专业焦虑量表，2 分钟科学自测，作答免费。</view><view class="pill pill-sage">去专业测 →</view></view>
        <view class="btn btn-primary" @tap="go('T08')">生成海报，分享给朋友</view>
        <view class="info-box" style="margin-top:24rpx">🎉 趣味测评完全免费、无付费墙。想更深入科学地了解自己？试试专业量表。</view>
        <view class="btn btn-ghost" style="margin-top:16rpx" @tap="goHome()">🏠 回到首页，再测一个</view>
        <view class="disclaimer">趣味测试仅供娱乐 · 结果不构成心理诊断</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { go, goHome } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import type { ScoreResult } from '@/api/quiz';

const score = computed<ScoreResult | null>(() => quizStore.state.score);
const COLORS = ['var(--sage)', 'var(--brand)', 'var(--gold)', 'var(--purple)'];
function dimColor(key: string): string {
  let h = 0;
  for (const c of key) h += c.charCodeAt(0);
  return COLORS[h % COLORS.length];
}
function dimPct(score: number, max?: number): number {
  if (!max) return Math.min(100, score * 10);
  return Math.min(100, Math.round((score / max) * 100));
}
function init(): void {
  // 从报告页返回等场景：store 已有 score 时无需重新请求
  if (!score.value && quizStore.state.reportId) {
    // reportId 存在但 score 丢失时用报告填充（由 T07 处理），趣味页保持容错
  }
}
init();
</script>
