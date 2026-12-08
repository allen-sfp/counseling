<template>
  <view class="quiz-page fullreport">
    <view class="q-hd">
      <text class="q-hd-back" @click="uni.navigateBack()">‹</text>
      <text class="q-hd-title">完整报告</text>
      <text class="q-pill" style="margin-left:auto">已解锁</text>
    </view>

    <view v-if="loading" class="q-card q-center q-muted">报告加载中…</view>

    <template v-else-if="report">
      <view class="q-card summary-card">
        <view class="sum-icon">📊</view>
        <text class="sum-title">{{ name }}</text>
        <view class="q-between" style="margin-top:20rpx">
          <text class="q-muted">总分</text>
          <text class="sum-score">{{ report.total }}<text class="q-tiny"> / {{ report.totalMax }}</text></text>
        </view>
        <view class="q-between" style="margin-top:12rpx">
          <text class="q-muted">结果等级</text>
          <text class="q-bold">{{ report.level }}</text>
        </view>
      </view>

      <!-- 维度深度分析 -->
      <view class="q-card" v-if="dimensions.length">
        <text class="q-bold">维度深度分析</text>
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
      <view class="q-card" v-else>
        <text class="q-bold">结果说明</text>
        <text class="suggestion-text">本量表为单维结构，以总分和等级作为主要解读依据，不单独划分维度。</text>
      </view>

      <!-- 完整解读/建议（解锁后才下发） -->
      <view class="q-card suggestion-card" v-if="report.suggestion">
        <text class="q-bold">专业解读与建议</text>
        <text class="suggestion-text">{{ report.suggestion }}</text>
      </view>

      <!-- 咨询转化钩子（拾光核心优势，二级入口） -->
      <view class="q-card consult-card">
        <view class="q-row">
          <view class="consult-ico">💬</view>
          <view style="flex:1">
            <text class="q-bold">需要更专业的一对一帮助？</text>
            <text class="q-muted" style="display:block;margin-top:6rpx">持证咨询师可提供深入访谈与持续陪伴</text>
          </view>
        </view>
        <button class="q-btn-ghost" style="margin-top:20rpx" @click="goCounselors">了解专业咨询</button>
      </view>

      <view class="q-card q-center">
        <button class="q-btn-ghost" @click="downloadPdf">下载 PDF 报告</button>
        <text class="q-tiny" style="display:block;margin-top:16rpx">mock 阶段：PDF 生成对接将在后续版本开放</text>
      </view>

      <view class="q-card disclaimer">
        <text class="q-tiny">{{ report.disclaimer }}</text>
      </view>
    </template>

    <view v-else class="q-card q-center q-muted">报告不可用或未解锁</view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { quizApi, type ReportDetail } from '../../api/quiz';

const reportId = ref('');
const name = ref('心理测评');
const report = ref<ReportDetail | null>(null);
const loading = ref(true);
const dimensions = computed(() => report.value?.dimensions || []);

function dimPercent(d: { score: number; max?: number }): number {
  const max = d.max || 10;
  return Math.max(0, Math.min(100, Math.round((d.score / max) * 100)));
}

function goCounselors() {
  uni.navigateTo({ url: '/pages/counselor/detail?from=report' });
}
function downloadPdf() {
  uni.showToast({ title: 'PDF 功能即将开放', icon: 'none' });
}

onLoad(async (options) => {
  reportId.value = options?.reportId || '';
  name.value = options?.name || '心理测评';
  try {
    const r = await quizApi.report(reportId.value);
    report.value = r.unlocked ? r : null;
  } catch { report.value = null; } finally { loading.value = false; }
});
</script>

<style scoped>
.summary-card { background: linear-gradient(135deg, #fdf4ec, #fff); text-align: center; padding-top: 40rpx; }
.sum-icon { font-size: 72rpx; }
.sum-title { display: block; font-size: 32rpx; font-weight: 700; margin-top: 12rpx; }
.summary-card .q-between { text-align: left; }
.sum-score { font-size: 44rpx; font-weight: 800; color: #d98657; }
.dim-row { margin-top: 22rpx; }
.dim-track { height: 12rpx; background: #ece5dc; border-radius: 12rpx; margin-top: 10rpx; overflow: hidden; }
.dim-fill { height: 100%; background: linear-gradient(135deg, #d98657, #e4b46a); border-radius: 12rpx; }
.suggestion-text { display: block; font-size: 27rpx; line-height: 1.85; color: #6b645e; margin-top: 16rpx; white-space: pre-wrap; }
.consult-ico { font-size: 56rpx; }
.disclaimer { margin-top: 8rpx; }
</style>
