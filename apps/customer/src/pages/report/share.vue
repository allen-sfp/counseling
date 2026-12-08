<template>
  <view class="page">
    <view v-if="loading" class="tip">加载中…</view>
    <template v-else-if="report">
      <view class="head" :class="report.riskLevel">
        <text class="head-brand">拾光心理 · 测评报告摘要</text>
        <text class="head-risk">{{ riskText(report.riskLevel) }}</text>
        <text class="head-time">{{ formatTime(report.createdAt) }}</text>
      </view>

      <view class="card">
        <text class="card-t">结果摘要</text>
        <text class="paragraph">{{ report.summary }}</text>
      </view>

      <view v-if="report.bands?.length" class="card">
        <text class="card-t">分档说明</text>
        <view v-for="band in report.bands" :key="band.label" class="band">
          <text class="band-label">{{ band.label }}</text>
          <text class="band-score">{{ band.score }}</text>
        </view>
      </view>

      <view class="card dim">
        <text class="dim-t">完整建议与咨询师解读仅本人可见</text>
        <text class="dim-d">分享页仅展示脱敏摘要与分档，不包含个人身份信息。</text>
      </view>

      <button class="btn-primary cta" @click="goHome">我也想测一测</button>
      <text class="foot">心理咨询不替代医疗诊断 · 如遇紧急情况请拨打 12356</text>
    </template>
    <view v-else class="tip">分享链接已失效</view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { assessmentApi, type SharedReport } from '../../api/business';
import { formatTime } from '../../utils/format';
import { safeDecodeParam } from '../../utils/param-decode';

const loading = ref(true);
const report = ref<SharedReport | null>(null);

const riskText = (level: string) => ({ none: '状态平稳', low: '需关注', high: '高风险' })[level] ?? level;

onLoad(async (options) => {
  const token = options?.token ?? '';
  if (!token) {
    loading.value = false;
    return;
  }
  try {
    report.value = await assessmentApi.shared(safeDecodeParam(token));
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
});

function goHome() {
  uni.switchTab({ url: '/pages/index/index' });
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 40rpx 40rpx 80rpx;
}

.tip {
  padding: 140rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #98a19d;
}

.head {
  padding: 40rpx 36rpx;
  border-radius: 32rpx;
  background: linear-gradient(135deg, #2f9e85, #6fdcc2);
  color: #fff;
}

.head.low {
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
}

.head.high {
  background: linear-gradient(135deg, #b0574c, #e8703a);
}

.head-brand {
  display: block;
  font-size: 24rpx;
  opacity: 0.85;
}

.head-risk {
  display: block;
  margin-top: 18rpx;
  font-size: 44rpx;
  font-weight: 700;
}

.head-time {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  opacity: 0.85;
}

.card {
  margin-top: 24rpx;
}

.card-t {
  display: block;
  font-size: 30rpx;
  font-weight: 700;
  margin-bottom: 14rpx;
}

.paragraph {
  display: block;
  font-size: 26rpx;
  line-height: 1.8;
  color: #22302c;
  white-space: pre-wrap;
}

.band {
  display: flex;
  justify-content: space-between;
  padding: 16rpx 0;
  border-bottom: 1rpx solid #f1f4f3;
}

.band:last-child {
  border-bottom: none;
}

.band-label {
  font-size: 26rpx;
}

.band-score {
  font-size: 26rpx;
  font-weight: 700;
  color: #2f9e85;
}

.card.dim {
  background: #f1f4f3;
  box-shadow: none;
}

.dim-t {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: #7c8783;
}

.dim-d {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.cta {
  margin-top: 40rpx;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 28rpx;
}

.foot {
  display: block;
  margin-top: 28rpx;
  text-align: center;
  font-size: 20rpx;
  color: #98a19d;
}
</style>
