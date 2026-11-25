<template>
  <view class="page">
    <view v-if="loading" class="tip">加载中…</view>
    <template v-else-if="detail">
      <view class="card head">
        <text class="head-t">{{ detail.class.title }}</text>
        <text v-if="detail.class.description" class="head-d">{{ detail.class.description }}</text>
        <view class="progress">
          <view class="progress-bar" :style="{ width: `${percent}%` }" />
        </view>
        <view class="head-foot">
          <text class="head-meta">{{ completedCount }}/{{ detail.contents.length }} 节已完成</text>
          <text class="head-percent">{{ percent }}%</text>
        </view>
      </view>

      <view class="section-t">课程内容</view>
      <view v-if="!detail.contents.length" class="tip small">班级暂未发布内容</view>
      <view
        v-for="(item, index) in detail.contents"
        :key="item.contentId"
        class="card lesson"
        @click="openContent(item.contentId)"
      >
        <view class="lesson-seq" :class="{ done: item.progress?.completedAt }">
          {{ item.progress?.completedAt ? '✓' : index + 1 }}
        </view>
        <view class="lesson-main">
          <text class="lesson-t">{{ item.title }}</text>
          <text class="lesson-meta">
            {{ typeText(item.type) }}<text v-if="item.durationSec"> · {{ formatDuration(item.durationSec) }}</text><text v-if="item.progress"> · 已学 {{ item.progress.percent }}%</text>
          </text>
        </view>
        <text class="lesson-more">›</text>
      </view>
    </template>
    <view v-else class="tip">班级不存在或未开放</view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { learningApi, type ClassDetail } from '../../api/business';
import { loadTokens } from '../../api/http';
import { formatDuration } from '../../utils/format';

const classId = ref('');
const detail = ref<ClassDetail | null>(null);
const loading = ref(false);

const TYPE_TEXT: Record<string, string> = { article: '图文', audio: '音频', video: '视频' };
const typeText = (value: string) => TYPE_TEXT[value] ?? value;

const completedCount = computed(
  () => detail.value?.contents.filter((item) => item.progress?.completedAt).length ?? 0,
);
const percent = computed(() => {
  const total = detail.value?.contents.length ?? 0;
  if (!total) return 0;
  return Math.round((completedCount.value / total) * 100);
});

async function load() {
  if (!classId.value) return;
  if (!loadTokens()) {
    uni.navigateTo({
      url: `/pages/login/login?redirect=${encodeURIComponent(`/pages/learning/class?classId=${classId.value}`)}`,
    });
    return;
  }
  loading.value = true;
  try {
    detail.value = await learningApi.classDetail(classId.value);
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

function openContent(contentId: string) {
  uni.navigateTo({ url: `/pages/learning/content?contentId=${contentId}` });
}

onLoad((options) => {
  classId.value = options?.classId ?? '';
  void load();
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 24rpx 40rpx 80rpx;
}

.tip {
  padding: 100rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #98a19d;
}

.tip.small {
  padding: 40rpx 0;
}

.head {
  background: linear-gradient(135deg, #2f9e85, #6fdcc2);
  color: #fff;
}

.head-t {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
}

.head-d {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  opacity: 0.92;
  line-height: 1.7;
}

.progress {
  margin-top: 22rpx;
  height: 10rpx;
  border-radius: 6rpx;
  background: rgba(255, 255, 255, 0.28);
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  border-radius: 6rpx;
  background: #fff;
}

.head-foot {
  margin-top: 14rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.head-meta {
  font-size: 22rpx;
  opacity: 0.9;
}

.head-percent {
  font-size: 24rpx;
  font-weight: 700;
}

.section-t {
  margin-top: 36rpx;
  font-size: 30rpx;
  font-weight: 700;
}

.lesson {
  margin-top: 18rpx;
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.lesson-seq {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  background: #f1f4f3;
  color: #7c8783;
  font-size: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 56rpx;
}

.lesson-seq.done {
  background: #e8f8f3;
  color: #2f9e85;
  font-weight: 700;
}

.lesson-main {
  flex: 1;
  min-width: 0;
}

.lesson-t {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
}

.lesson-meta {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.lesson-more {
  color: #98a19d;
  font-size: 30rpx;
}
</style>
