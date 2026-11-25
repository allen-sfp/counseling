<template>
  <view class="quiz-page guide">
    <!-- 顶部量表信息卡 -->
    <view class="q-card hero-card">
      <view class="hero-icon">🌿</view>
      <view class="hero-main">
        <text class="hero-name">{{ info?.name || '专业心理测评' }}</text>
        <view class="q-row hero-meta">
          <text class="q-pill" v-if="info">{{ info.questionCount }} 题</text>
          <text class="q-pill" v-if="info">约 {{ info.durationMin }} 分钟</text>
        </view>
        <text class="q-tiny" v-if="info?.timeframe">{{ info.timeframe }}</text>
      </view>
    </view>

    <view v-if="loading" class="q-card q-center q-muted">加载中…</view>

    <template v-else-if="info">
      <!-- 三段式：01 测评介绍 / 02 测评理论 / 03 测评须知 -->
      <view
        v-for="(sec, idx) in info.sections"
        :key="sec.key"
        class="q-card section-card"
      >
        <view class="sec-head">
          <view class="sec-no">0{{ idx + 1 }}</view>
          <text class="sec-title">{{ secTitle(sec) }}</text>
        </view>
        <view v-for="(p, i) in sec.paragraphs || []" :key="i" class="sec-para">{{ p }}</view>
        <view v-if="!sec.paragraphs?.length" class="q-muted">{{ sec.title || '—' }}</view>
      </view>

      <!-- 合规边界 -->
      <view class="q-card notice-card">
        <text class="notice-t">须知与边界</text>
        <text class="q-muted">{{ info.disclaimer }}</text>
        <text class="q-muted">作答完全免费；如需完整报告，可用每周免费额度或微信支付买断。</text>
      </view>

      <view class="copyright q-tiny" v-if="info.source">
        量表来源：{{ info.source }}　版权：{{ info.copyright || '见量表说明' }}
      </view>
    </template>

    <view v-else class="q-card q-center q-muted">该测评暂不可查看</view>

    <!-- 底部固定开始按钮 -->
    <view class="fixed-bar">
      <button class="q-btn-primary" :disabled="!info" @click="startTest">开始测评（免费）</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { quizApi, type GuideDetail } from '../../api/quiz';

const scaleId = ref('');
const info = ref<GuideDetail | null>(null);
const loading = ref(true);

function secTitle(sec: GuideDetail['sections'][number]): string {
  if (sec.title) return sec.title;
  return { intro: '测评介绍', theory: '测评理论', notice: '测评须知' }[sec.key] || '';
}

async function loadGuide() {
  loading.value = true;
  try {
    info.value = await quizApi.guide(scaleId.value);
  } catch (e) {
    info.value = null;
  } finally {
    loading.value = false;
  }
}

function startTest() {
  if (!info.value) return;
  uni.navigateTo({
    url: `/pages/quiz/play?quizId=${encodeURIComponent(info.value.code)}&name=${encodeURIComponent(info.value.name)}&kind=scale`,
  });
}

onLoad((options) => {
  scaleId.value = options?.scaleId || options?.quizId || '';
  if (!scaleId.value) {
    uni.showToast({ title: '缺少测评参数', icon: 'none' });
    return;
  }
  void loadGuide();
});
</script>

<style scoped>
.hero-card { display: flex; gap: 24rpx; align-items: flex-start; }
.hero-icon {
  width: 96rpx; height: 96rpx; border-radius: 24rpx; flex: 0 0 96rpx;
  background: linear-gradient(135deg, #d98657, #e4b46a);
  display: flex; align-items: center; justify-content: center; font-size: 48rpx;
}
.hero-main { flex: 1; min-width: 0; }
.hero-name { font-size: 36rpx; font-weight: 700; display: block; margin-bottom: 12rpx; }
.hero-meta { flex-wrap: wrap; }
.section-card .sec-head { display: flex; align-items: center; gap: 16rpx; margin-bottom: 18rpx; }
.sec-no {
  font-size: 28rpx; font-weight: 800; color: #d98657;
  background: #f8ede3; border-radius: 14rpx; padding: 6rpx 16rpx;
}
.sec-title { font-size: 30rpx; font-weight: 700; }
.sec-para { font-size: 26rpx; line-height: 1.75; color: #6b645e; margin-bottom: 14rpx; }
.notice-card .notice-t { display: block; font-weight: 700; font-size: 28rpx; margin-bottom: 12rpx; }
.notice-card .q-muted { display: block; margin-bottom: 8rpx; line-height: 1.65; }
.copyright { margin: 8rpx 8rpx 20rpx; line-height: 1.6; }
.fixed-bar {
  position: fixed; left: 0; right: 0; bottom: 0;
  padding: 20rpx 30rpx calc(20rpx + env(safe-area-inset-bottom));
  background: linear-gradient(to top, #f6f2ec 70%, rgba(246,242,236,0));
}
</style>
