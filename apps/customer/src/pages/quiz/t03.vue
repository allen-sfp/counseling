<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-back" @tap="go('T01')">‹</text><view class="hd-title">测试详情</view><view class="hd-sub">{{ kindLabel }}</view><view class="hd-fav" @tap="onToggleFav">{{ favorited ? '★' : '☆' }}</view></view>
        <view class="cover-hero" style="background:linear-gradient(135deg,#E8A87C,#D98657)"><view class="glow"></view><image v-if="quizIcon(quiz.quizId)" class="big-img" :src="quizIcon(quiz.quizId)" mode="aspectFit" /><view v-else class="big">{{ emoji }}</view><view style="font-size:36rpx;font-weight:700;margin-top:12rpx">{{ quiz.name }}</view><view style="font-size:22rpx;opacity:.9;margin-top:8rpx">{{ quiz.description || '一起测一测，发现不一样的自己' }}</view></view>
        <view class="cover-stats"><view class="cover-stat"><view class="n">{{ quiz.questionCount }}</view><view class="l">道题</view></view><view class="cover-stat"><view class="n">{{ quiz.estimatedMinutes || quiz.durationMin || 3 }}分钟</view><view class="l">预计用时</view></view><view class="cover-stat"><view class="n">{{ testedLabel }}</view><view class="l">人测过</view></view></view>
        <view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:16rpx">这个测试能告诉你什么？</view><view class="muted" style="line-height:1.7">{{ quiz.description || '通过轻松的情景选择，了解你近期的状态，并给你一份温柔的自我关照建议。' }}</view></view>
        <view class="card"><view class="row"><text class="pill pill-brand">{{ isScale ? '作答免费' : '免费' }}</text><text class="pill pill-sage">{{ quiz.estimatedMinutes || quiz.durationMin || 3 }}分钟</text><text class="pill pill-gold">可分享海报</text></view></view>
        <view class="disclaimer">{{ isScale ? '专业量表需结合临床访谈，结果不作诊断' : '本测试为趣味自我探索，不构成心理诊断' }}</view>
        <view class="btn btn-primary" @tap="onStart">开始测试 →</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { go, startPlay } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { quizApi, type QuizItem } from '@/api/quiz';
import { quizIcon } from '@/utils/quiz-icon';
import { favoriteApi } from '@/api/favorite';
import { ensureQuizLogin } from '@/utils/quiz-auth';

const favorited = ref(false);

const quiz = ref<QuizItem>(
  quizStore.state.current ?? { quizId: '', name: '测试', kind: 'fun_text', questionCount: 0 },
);
const isScale = computed(() => quiz.value.kind === 'scale');
const kindLabel = computed(() =>
  isScale.value ? '📋 专业测' : quiz.value.kind === 'fun_image' ? '🧩 图片题' : '😊 轻松测',
);
const emoji = computed(() =>
  quiz.value.kind === 'fun_image' ? '🧩' : isScale.value ? '🔬' : '🌤️',
);
const testedLabel = computed(() => {
  const n = quiz.value.testedCount ?? 0;
  return n >= 10000 ? `${(n / 10000).toFixed(1)}万` : n > 0 ? `${n}` : '1.2万';
});

/** 收藏状态回显：quizId 可能从 URL 传入后再写入 store，用 watch 兜住 */
async function loadFavStatus(quizId: string): Promise<void> {
  if (!quizId) { favorited.value = false; return; }
  try {
    await ensureQuizLogin();
    favorited.value = (await favoriteApi.status(quizId)).favorited;
  } catch {
    favorited.value = false;
  }
}
watch(() => quiz.value.quizId, (id) => { void loadFavStatus(id); }, { immediate: true });

async function onToggleFav(): Promise<void> {
  const id = quiz.value.quizId;
  if (!id) { uni.showToast({ title: '测评数据加载中，请稍候', icon: 'none' }); return; }
  try {
    await ensureQuizLogin();
    if (favorited.value) {
      await favoriteApi.remove(id);
      favorited.value = false;
      uni.showToast({ title: '已取消收藏', icon: 'none' });
    } else {
      const res = await favoriteApi.add(id);
      if (res.favorited) {
        favorited.value = true;
        uni.showToast({ title: '已收藏，去「我的」查看', icon: 'none' });
      } else {
        uni.showToast({ title: res.reason || '收藏失败', icon: 'none' });
      }
    }
  } catch {
    uni.showToast({ title: '操作失败，请重试', icon: 'none' });
  }
}

function onStart(): void {
  if (!quiz.value.quizId) {
    uni.showToast({ title: '测评数据加载中，请稍候', icon: 'none' });
    return;
  }
  quizStore.setCurrent(quiz.value);
  if (isScale.value) {
    quizStore.state.scaleId = quiz.value.quizId;
    go('T30');
    return;
  }
  startPlay(quiz.value.kind);
}
</script>

<style scoped>
.hd-fav {
  font-size: 44rpx; color: #D8CFC5; line-height: 1;
  padding: 8rpx 12rpx; margin: -8rpx -12rpx;
}
.hd-fav:active { transform: scale(.9); }
</style>
