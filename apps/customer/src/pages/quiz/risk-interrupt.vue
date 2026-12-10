<template>
  <view class="quiz-page risk">
    <view class="risk-icon">🤝</view>
    <text class="risk-title">先照顾好此刻的你</text>
    <text class="risk-desc">
      你的回答提示，最近可能有一些难以独自承受的感受。这不是软弱，而是值得被认真对待的信号。
    </text>
    <text class="risk-desc">
      本次测评已暂停，不会产生报告，也不会消耗你的免费额度或产生任何费用。
    </text>

    <view class="q-card resources">
      <text class="q-bold">如果你愿意，可以联系这些专业支持</text>
      <view class="res-item">
        <text class="res-name">全国 24 小时心理援助热线</text>
        <text class="res-num">12356</text>
      </view>
      <view class="res-item">
        <text class="res-name">北京心理危机研究与干预中心</text>
        <text class="res-num">010-82951332</text>
      </view>
      <view class="res-item">
        <text class="res-name">紧急情况</text>
        <text class="res-num">请拨打 120 或前往就近医院</text>
      </view>
    </view>

    <view class="q-card q-center">
      <text class="q-muted">你也可以在「咨询师」入口了解咨询师介绍，或回到首页与 AI 倾听聊聊。</text>
      <button class="q-btn-ghost back-btn" @click="goHome">返回首页</button>
    </view>

    <text class="q-tiny disclaimer">
      本提示基于你的作答自动生成，仅为支持性建议，不构成医学诊断。
    </text>
  </view>
</template>

<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app';

onLoad(() => {
  // message 由上游传入，正文使用统一的中性话术（G-23：不营销、不付费、不耗额度）
});

function goHome() {
  uni.switchTab({ url: '/pages/index/index' });
}
</script>

<style scoped>
.risk { padding: 60rpx 30rpx; text-align: center; }
.risk-icon { font-size: 96rpx; margin-bottom: 24rpx; }
.risk-title { display: block; font-size: 40rpx; font-weight: 800; margin-bottom: 24rpx; }
.risk-desc { display: block; font-size: 26rpx; line-height: 1.8; color: #6b645e; margin-bottom: 16rpx; }
.resources { text-align: left; margin-top: 32rpx; }
.res-item { padding: 20rpx 0; border-bottom: 1rpx solid #ece5dc; }
.res-item:last-child { border-bottom: none; }
.res-name { display: block; font-size: 24rpx; color: #807870; }
.res-num { display: block; font-size: 30rpx; font-weight: 700; color: #4f7367; margin-top: 6rpx; }
.back-btn { margin-top: 24rpx; }
.disclaimer { display: block; margin: 32rpx 12rpx; line-height: 1.6; }
</style>
