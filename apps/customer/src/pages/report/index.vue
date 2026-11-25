<template>
  <view class="page">
    <view class="head">
      <text class="head-t">我的报告</text>
      <text class="head-d">测评结果仅你与咨询师可见，支持分享脱敏摘要</text>
    </view>

    <view v-if="loading" class="tip">加载中…</view>
    <template v-else>
      <view v-if="!reports.length" class="empty">
        <text class="empty-t">还没有测评报告</text>
        <text class="empty-d">完成一次量表测评后，这里会生成你的专属报告</text>
        <button class="btn-primary empty-btn" @click="goAssessment">去测评</button>
      </view>

      <view v-for="report in reports" :key="report.reportId" class="card report" @click="open(report)">
        <view class="report-head">
          <text class="report-name">{{ report.scaleName || '心理测评报告' }}</text>
          <text class="risk" :class="report.riskLevel">{{ riskText(report.riskLevel) }}</text>
        </view>
        <text class="report-summary">{{ report.summary }}</text>
        <view class="report-foot">
          <text class="report-time">{{ formatTime(report.createdAt) }}</text>
          <view class="badges">
            <text v-if="!report.unlocked" class="badge lock">付费报告未解锁</text>
            <text v-if="report.interpretation" class="badge ok">咨询师已解读</text>
            <text class="badge">查看 ›</text>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { assessmentApi, type Report } from '../../api/business';
import { loadTokens } from '../../api/http';
import { formatTime } from '../../utils/format';

const loading = ref(false);
const reports = ref<Report[]>([]);

const riskText = (level: string) => ({ none: '状态平稳', low: '需关注', high: '高风险' })[level] ?? level;

onShow(async () => {
  if (!loadTokens()) {
    uni.navigateTo({ url: `/pages/login/login?redirect=${encodeURIComponent('/pages/report/index')}` });
    return;
  }
  loading.value = true;
  try {
    reports.value = await assessmentApi.reports();
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
});

function open(report: Report) {
  uni.navigateTo({ url: `/pages/report/detail?reportId=${report.reportId}` });
}

function goAssessment() {
  uni.navigateTo({ url: '/pages/assessment/index' });
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 40rpx 40rpx 80rpx;
}

.head-t {
  display: block;
  font-size: 38rpx;
  font-weight: 700;
}

.head-d {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #98a19d;
}

.tip {
  padding: 80rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #98a19d;
}

.empty {
  margin-top: 120rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-t {
  font-size: 30rpx;
  font-weight: 600;
}

.empty-d {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #98a19d;
  text-align: center;
}

.empty-btn {
  margin-top: 36rpx;
  width: 320rpx;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
}

.report {
  margin-top: 24rpx;
}

.report-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.report-name {
  font-size: 30rpx;
  font-weight: 700;
}

.risk {
  font-size: 22rpx;
  padding: 6rpx 14rpx;
  border-radius: 8rpx;
  background: #e8f8f3;
  color: #2f9e85;
}

.risk.low {
  background: #f0fbf7;
  color: #2fb99b;
}

.risk.high {
  background: #fbeae7;
  color: #c15749;
}

.report-summary {
  display: block;
  margin-top: 14rpx;
  font-size: 26rpx;
  color: #7c8783;
  line-height: 1.6;
}

.report-foot {
  margin-top: 18rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.report-time {
  font-size: 22rpx;
  color: #98a19d;
}

.badges {
  display: flex;
  gap: 10rpx;
  align-items: center;
}

.badge {
  font-size: 20rpx;
  color: #98a19d;
}

.badge.lock {
  color: #2fb99b;
  background: #e8f8f3;
  padding: 4rpx 10rpx;
  border-radius: 8rpx;
}

.badge.ok {
  color: #2f9e85;
  background: #e8f8f3;
  padding: 4rpx 10rpx;
  border-radius: 8rpx;
}
</style>
