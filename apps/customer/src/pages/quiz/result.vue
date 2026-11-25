<template>
  <view class="quiz-page result">
    <view class="result-hero">
      <view class="rh-icon">✨</view>
      <text class="rh-label">{{ score?.resultType || score?.level || '测评完成' }}</text>
      <text class="rh-sub">{{ isFun ? '趣味测试结果' : '专业测评概览' }}</text>
    </view>

    <!-- 分数/等级（免费） -->
    <view class="q-card">
      <view class="q-between">
        <text class="q-bold">你的得分</text>
        <text class="score-num">{{ score?.total ?? '--' }}<text class="score-den"> / {{ score?.totalMax ?? '--' }}</text></text>
      </view>
      <view v-if="score?.level" class="level-badge">结果等级：{{ score.level }}</view>
    </view>

    <!-- 维度分概览（免费） -->
    <view class="q-card" v-if="dimensions.length">
      <text class="q-bold">维度分析</text>
      <view v-for="d in dimensions" :key="d.key" class="dim-row">
        <view class="q-between">
          <text class="q-muted">{{ d.label }}</text>
          <text class="q-bold">{{ d.score }}<text class="q-tiny" v-if="d.max">/{{ d.max }}</text></text>
        </view>
        <view class="dim-track">
          <view class="dim-fill" :style="{ width: dimPercent(d) + '%' }" />
        </view>
      </view>
    </view>

    <!-- 趣味层：完全免费，无付费墙 -->
    <view v-if="isFun" class="q-card q-center">
      <text class="q-muted">趣味测试完全免费，分享给朋友一起测测吧</text>
      <button class="q-btn-ghost share-btn" open-type="share">分享给好友</button>
      <button class="q-btn-primary retest-btn" @click="retest">再测一次</button>
    </view>

    <!-- 专业层：完整报告解锁区 -->
    <view v-else class="q-card unlock-card">
      <view class="unlock-head">
        <text class="unlock-icon">📄</text>
        <view>
          <text class="q-bold">完整报告</text>
          <text class="q-muted" style="display:block;margin-top:6rpx">维度深度解读 · 成因分析 · 可操作建议 · PDF</text>
        </view>
      </view>
      <button class="q-btn-primary" @click="goUnlock">用免费额度 / 微信支付解锁</button>
      <text class="q-tiny" style="display:block;margin-top:16rpx;text-align:center">作答与分数免费 · 每周 3 次免费额度 · 或 ¥9.9 买断</text>
    </view>

    <view class="q-card disclaimer">
      <text class="q-tiny">{{ report?.disclaimer || '本报告为自我觉察工具，不作医学诊断，不能替代专业评估。' }}</text>
    </view>

    <!-- 风险提示（medium） -->
    <view v-if="score?.riskLevel === 'medium'" class="q-card risk-tip">
      <text class="q-bold">温馨提醒</text>
      <text class="q-muted">你的回答显示近期可能承受一定压力，若持续困扰，建议寻求专业心理咨询。</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { quizApi, type ScoreResult, type ReportDetail } from '../../api/quiz';

const reportId = ref('');
const quizId = ref('');
const name = ref('测评结果');
const kind = ref('');
const score = ref<ScoreResult | null>(null);
const report = ref<ReportDetail | null>(null);

const isFun = computed(() => kind.value !== 'scale');
const dimensions = computed(() => score.value?.dimensions || report.value?.dimensions || []);

function dimPercent(d: { score: number; max?: number }): number {
  const max = d.max || 10;
  return Math.max(0, Math.min(100, Math.round((d.score / max) * 100)));
}

function goUnlock() {
  if (!reportId.value) {
    uni.showToast({ title: '报告不存在', icon: 'none' });
    return;
  }
  uni.navigateTo({
    url: `/pages/quiz/unlock?reportId=${reportId.value}&name=${encodeURIComponent(name.value)}`,
  });
}

function retest() {
  uni.navigateTo({
    url: `/pages/quiz/play?quizId=${encodeURIComponent(quizId.value)}&name=${encodeURIComponent(name.value)}&kind=${kind.value}`,
  });
}

onLoad(async (options) => {
  quizId.value = options?.quizId || '';
  name.value = options?.name || '测评结果';
  kind.value = options?.kind || '';
  reportId.value = options?.reportId || '';
  if (options?.score) {
    try { score.value = JSON.parse(options.score) as ScoreResult; } catch { /* ignore */ }
  }
  if (reportId.value) {
    try { report.value = await quizApi.report(reportId.value); } catch { /* ignore */ }
  }
});
</script>

<style scoped>
.result-hero { text-align: center; padding: 40rpx 0 32rpx; }
.rh-icon {
  width: 120rpx; height: 120rpx; border-radius: 50%; margin: 0 auto 20rpx;
  background: linear-gradient(135deg, #d98657, #e4b46a);
  display: flex; align-items: center; justify-content: center; font-size: 60rpx;
  box-shadow: 0 10rpx 30rpx rgba(217,134,87,.3);
}
.rh-label { display: block; font-size: 40rpx; font-weight: 800; color: #c26f42; }
.rh-sub { display: block; font-size: 24rpx; color: #a9a19a; margin-top: 8rpx; }
.score-num { font-size: 52rpx; font-weight: 800; color: #d98657; }
.score-den { font-size: 26rpx; color: #a9a19a; font-weight: 400; }
.level-badge { margin-top: 20rpx; background: #f8ede3; color: #c26f42; padding: 12rpx 20rpx; border-radius: 14rpx; font-size: 26rpx; }
.dim-row { margin-top: 20rpx; }
.dim-track { height: 12rpx; background: #ece5dc; border-radius: 12rpx; margin-top: 10rpx; overflow: hidden; }
.dim-fill { height: 100%; background: linear-gradient(135deg, #d98657, #e4b46a); border-radius: 12rpx; }
.share-btn { margin-top: 24rpx; }
.retest-btn { margin-top: 18rpx; }
.unlock-head { display: flex; gap: 18rpx; align-items: center; margin-bottom: 24rpx; }
.unlock-icon { font-size: 56rpx; }
.unlock-card .q-btn-primary { width: 100%; }
.disclaimer { margin-top: 8rpx; }
.risk-tip .q-muted { display: block; margin-top: 10rpx; line-height: 1.6; }
</style>
