<template>
  <view class="page">
    <view v-if="!loggedIn" class="login-box">
      <EmptyState text="登录后查看学习记录" hint="你的每一次学习都会留下成长的痕迹" />
      <view class="actions">
        <button class="btn-primary login-btn" @click="goLogin">去登录</button>
      </view>
    </view>

    <template v-else>
      <view v-if="loading && !records.length" class="tip">加载中…</view>
      <EmptyState
        v-else-if="!records.length"
        text="还没有学习记录"
        hint="去学习中心开始你的第一课吧"
      >
        <button class="btn-primary go-btn" @click="goLearning">去学习</button>
      </EmptyState>
      <template v-else>
        <view v-for="item in records" :key="item.progress.progressId" class="record" @click="open(item)">
          <view class="record-head">
            <text class="record-t">{{ item.content?.title ?? '内容已下架' }}</text>
            <text class="record-status" :class="{ done: item.progress.completedAt }">
              {{ item.progress.completedAt ? '已完成' : `${item.progress.percent}%` }}
            </text>
          </view>
          <view class="progress">
            <view class="progress-bar" :style="{ width: `${item.progress.percent}%` }" />
          </view>
          <view class="record-foot">
            <text class="record-meta">最近学习 {{ timeAgo(item.progress.lastAt) }}</text>
            <text class="record-more">继续学习 ›</text>
          </view>
        </view>
      </template>
    </template>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import EmptyState from '../../components/EmptyState.vue';
import {
  learningApi,
  type ContentSummary,
  type LearningProgress,
} from '../../api/business';
import { loadTokens } from '../../api/http';
import { timeAgo } from '../../utils/format';

const loggedIn = ref(false);
const loading = ref(false);
const records = ref<Array<{ progress: LearningProgress; content: ContentSummary | null }>>([]);

async function loadRecords() {
  loading.value = true;
  try {
    records.value = await learningApi.mine();
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

function goLogin() {
  uni.navigateTo({
    url: `/pages/login/login?redirect=${encodeURIComponent('/pages/learning/records')}`,
  });
}

function goLearning() {
  uni.switchTab({ url: '/pages/learning/index' });
}

function open(item: { progress: LearningProgress; content: ContentSummary | null }) {
  if (!item.content) {
    uni.showToast({ title: '内容已下架', icon: 'none' });
    return;
  }
  uni.navigateTo({ url: `/pages/learning/content?contentId=${item.content.contentId}` });
}

onShow(() => {
  loggedIn.value = !!loadTokens();
  if (!loggedIn.value) {
    records.value = [];
    return;
  }
  void loadRecords();
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 24rpx 28rpx 60rpx;
}

.login-box {
  margin-top: 60rpx;
}

.actions {
  display: flex;
  justify-content: center;
}

.login-btn {
  width: 280rpx;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
}

.tip {
  padding: 100rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #9aa5a1;
}

.go-btn {
  margin-top: 36rpx;
  width: 280rpx;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
}

.record {
  background: #fff;
  border-radius: 18rpx;
  padding: 28rpx;
  margin-bottom: 20rpx;
}

.record-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.record-t {
  flex: 1;
  font-size: 28rpx;
  font-weight: 600;
  color: #22302c;
  line-height: 1.5;
}

.record-status {
  flex: 0 0 auto;
  font-size: 20rpx;
  color: #2aa88c;
  background: #e5f8f1;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

.record-status.done {
  color: #e8703a;
  background: #fdf0e8;
}

.progress {
  margin-top: 20rpx;
  height: 10rpx;
  border-radius: 6rpx;
  background: #f1f4f3;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  border-radius: 6rpx;
  background: linear-gradient(90deg, #6fdcc2, #34c3a2);
}

.record-foot {
  margin-top: 16rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.record-meta {
  font-size: 22rpx;
  color: #9aa5a1;
}

.record-more {
  font-size: 24rpx;
  color: #2aa88c;
}
</style>
