<template>
  <view class="page">
    <view v-if="loading" class="tip">加载中…</view>
    <template v-else-if="content">
      <view class="card head">
        <view class="head-top">
          <text class="type-tag">{{ typeText(content.type) }}</text>
          <text class="head-meta">
            {{ content.publishedAt ? formatTime(content.publishedAt) : '' }}
            <text v-if="content.durationSec"> · {{ formatDuration(content.durationSec) }}</text>
          </text>
        </view>
        <text class="head-t">{{ content.title }}</text>
        <view class="progress-row">
          <view class="progress">
            <view class="progress-bar" :style="{ width: `${percent}%` }" />
          </view>
          <text class="progress-text">{{ progressText }}</text>
        </view>
      </view>

      <!-- 音频播放器 -->
      <view v-if="content.type === 'audio'" class="card player">
        <button class="play-btn" @click="toggleAudio">{{ playing ? '暂停' : '播放' }}</button>
        <view class="player-main">
          <text class="player-time">{{ clock(currentSec) }} / {{ clock(audioDuration) }}</text>
          <text class="player-tip">{{ playing ? '正在播放，离开时自动保存进度' : '点击播放开始学习' }}</text>
        </view>
      </view>

      <!-- 视频播放器 -->
      <video
        v-else-if="content.type === 'video' && content.mediaUrl"
        class="media"
        :src="content.mediaUrl"
        controls
        @timeupdate="onVideoTime"
        @ended="onVideoEnded"
      />

      <!-- 图文正文 -->
      <view v-if="content.type === 'article'" class="card article">
        <rich-text v-if="content.body" :nodes="content.body" />
        <text v-else class="muted">内容整理中，敬请期待</text>
      </view>

      <view v-if="content.type === 'article'" class="actions">
        <button class="btn-primary done-btn" :disabled="percent >= 100" @click="markRead">
          {{ percent >= 100 ? '已读完本节' : '标记为已读完' }}
        </button>
      </view>

      <view v-if="content.classId" class="back-class" @click="goClass">
        <text>返回所属班级</text>
        <text class="arrow">›</text>
      </view>

      <text class="foot">内容仅供心理健康科普参考，不替代专业诊断与治疗</text>
    </template>
    <view v-else class="tip">内容不存在或已下架</view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onUnload } from '@dcloudio/uni-app';
import { learningApi, type ContentDetail } from '../../api/business';
import { loadTokens } from '../../api/http';
import { formatDuration, formatTime } from '../../utils/format';

const contentId = ref('');
const content = ref<ContentDetail | null>(null);
const loading = ref(false);

const playing = ref(false);
const currentSec = ref(0);
const audioDuration = ref(0);

let audio: any = null;
let lastReportAt = 0;
let latestPercent = 0;
let latestPosition = 0;

const TYPE_TEXT: Record<string, string> = { article: '图文', audio: '音频', video: '视频' };
const typeText = (value: string) => TYPE_TEXT[value] ?? value;

const percent = computed(() => content.value?.progress?.percent ?? 0);
const progressText = computed(() => {
  if (content.value?.progress?.completedAt) return '已完成';
  return `已学 ${percent.value}%`;
});

const clock = (sec: number) => {
  const value = Math.max(0, Math.round(sec));
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
};

async function report(value: number, positionSec = 0) {
  if (!content.value) return;
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  if (clamped <= (content.value.progress?.percent ?? 0) && clamped < 100) return;
  latestPercent = clamped;
  latestPosition = Math.round(positionSec);
  try {
    const progress = await learningApi.saveProgress(content.value.contentId, latestPosition, clamped);
    content.value.progress = progress;
  } catch {
    // 进度上报静默失败，不打断学习
  }
}

function throttledReport(value: number, positionSec: number) {
  const now = Date.now();
  if (now - lastReportAt < 10_000) return;
  lastReportAt = now;
  void report(value, positionSec);
}

async function load() {
  if (!contentId.value) return;
  if (!loadTokens()) {
    uni.navigateTo({
      url: `/pages/login/login?redirect=${encodeURIComponent(`/pages/learning/content?contentId=${contentId.value}`)}`,
    });
    return;
  }
  loading.value = true;
  try {
    content.value = await learningApi.contentDetail(contentId.value);
    if (content.value.type === 'article') {
      // 打开图文即视为开始学习，记录基础进度
      void report(Math.max(content.value.progress?.percent ?? 0, 20), content.value.progress?.positionSec ?? 0);
    } else if (content.value.type === 'audio') {
      setupAudio();
    }
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

function setupAudio() {
  if (!content.value?.mediaUrl) {
    uni.showToast({ title: '音频地址缺失', icon: 'none' });
    return;
  }
  audio = uni.createInnerAudioContext();
  audio.src = content.value.mediaUrl;
  audioDuration.value = content.value.durationSec || 0;
  audio.onCanplay(() => {
    if (audio.duration) audioDuration.value = audio.duration;
    const resume = content.value?.progress?.positionSec ?? 0;
    if (resume > 5) audio.seek(resume);
  });
  audio.onTimeUpdate(() => {
    currentSec.value = audio.currentTime;
    const total = audio.duration || audioDuration.value;
    if (!total) return;
    const value = (audio.currentTime / total) * 100;
    latestPercent = Math.max(latestPercent, value);
    latestPosition = Math.round(audio.currentTime);
    throttledReport(value, audio.currentTime);
  });
  audio.onPlay(() => {
    playing.value = true;
  });
  audio.onPause(() => {
    playing.value = false;
    void report(latestPercent, latestPosition);
  });
  audio.onEnded(() => {
    playing.value = false;
    void report(100, audioDuration.value);
  });
  audio.onError(() => {
    playing.value = false;
    uni.showToast({ title: '音频加载失败', icon: 'none' });
  });
}

function toggleAudio() {
  if (!audio) return;
  if (playing.value) {
    audio.pause();
  } else {
    audio.play();
  }
}

function onVideoTime(event: any) {
  const detail = event?.detail ?? {};
  const total = detail.duration || content.value?.durationSec || 0;
  if (!total) return;
  currentSec.value = detail.currentTime ?? 0;
  audioDuration.value = total;
  const value = (currentSec.value / total) * 100;
  latestPercent = Math.max(latestPercent, value);
  latestPosition = Math.round(currentSec.value);
  throttledReport(value, currentSec.value);
}

function onVideoEnded() {
  void report(100, audioDuration.value);
}

function markRead() {
  void report(100, 0);
  uni.showToast({ title: '已完成本节', icon: 'success' });
}

function goClass() {
  if (!content.value?.classId) return;
  uni.navigateTo({ url: `/pages/learning/class?classId=${content.value.classId}` });
}

onLoad((options) => {
  contentId.value = options?.contentId ?? '';
  void load();
});

onUnload(() => {
  if (audio) {
    void report(latestPercent, latestPosition);
    audio.destroy();
    audio = null;
  } else if (content.value && content.value.type === 'video') {
    void report(latestPercent, latestPosition);
  }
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

.head-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
}

.type-tag {
  font-size: 20rpx;
  color: #2f9e85;
  background: #e8f8f3;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
}

.head-meta {
  font-size: 20rpx;
  color: #98a19d;
}

.head-t {
  display: block;
  margin-top: 16rpx;
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.5;
}

.progress-row {
  margin-top: 22rpx;
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.progress {
  flex: 1;
  height: 10rpx;
  border-radius: 6rpx;
  background: #f1f4f3;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  border-radius: 6rpx;
  background: linear-gradient(90deg, #6fdcc2, #2f9e85);
}

.progress-text {
  flex: 0 0 auto;
  font-size: 20rpx;
  color: #98a19d;
}

.player {
  display: flex;
  align-items: center;
  gap: 24rpx;
}

.play-btn {
  width: 120rpx;
  height: 120rpx;
  line-height: 120rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  margin: 0;
  padding: 0;
}

.play-btn::after {
  border: none;
}

.player-main {
  flex: 1;
}

.player-time {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: #22302c;
}

.player-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.media {
  width: 100%;
  height: 400rpx;
  margin-top: 24rpx;
  border-radius: 24rpx;
  background: #000;
}

.article {
  font-size: 28rpx;
  color: #22302c;
  line-height: 1.9;
  word-break: break-word;
}

.muted {
  font-size: 24rpx;
  color: #98a19d;
}

.actions {
  margin-top: 28rpx;
}

.done-btn {
  height: 88rpx;
  line-height: 88rpx;
  font-size: 28rpx;
}

.back-class {
  margin-top: 28rpx;
  padding: 26rpx 30rpx;
  border-radius: 24rpx;
  background: #fff;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 26rpx;
  color: #7c8783;
}

.arrow {
  color: #98a19d;
}

.foot {
  display: block;
  margin-top: 32rpx;
  text-align: center;
  font-size: 20rpx;
  color: #98a19d;
}
</style>
