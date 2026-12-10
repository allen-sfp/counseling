<template>
  <view class="proto-page">
    <!-- v1.0 连续打卡勋章解锁浮层 -->
    <BadgeUnlockToast :keys="quizStore.state.newBadges" />
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><view class="hd-back" @tap="onBack">‹</view><view class="hd-title">今日一问</view></view>

        <view v-if="loading" class="card center tiny">正在准备今天的问题…</view>

        <template v-else-if="detail">
          <view class="daily-hero">
            <view class="dh-tag">🌿 每日一问 · {{ detail.date }}</view>
            <view class="dh-streak" v-if="detail.streak > 0">已连续打卡 {{ detail.streak }} 天</view>
            <view class="dh-q">{{ detail.q }}</view>
            <view class="dh-sub">每天一个小问题，答完给你一句话。不打分、不贴标签。</view>
          </view>

          <view class="card">
            <view class="opt" v-for="(o, i) in detail.options" :key="i"
              :class="{ sel: selected === i, done: detail.answeredToday && detail.myOptionIndex === i }"
              @tap="onPick(i)">
              <text class="k">{{ i + 1 }}</text>{{ o.label }}
            </view>
            <view class="btn btn-primary" v-if="!detail.answeredToday" @tap="onSubmit" :class="{ disabled: submitting || selected < 0 }">
              {{ submitting ? '提交中…' : '选出我的答案 →' }}
            </view>
          </view>

          <view class="echo-card" v-if="detail.answeredToday && detail.echo">
            <view class="echo-ic">🌿</view>
            <view class="echo-tx">{{ detail.echo }}</view>
            <view class="echo-sub">这是今天属于你的一个小答案。</view>
          </view>

          <view class="card guide-card">
            <view class="gc-title">想更了解自己？</view>
            <view class="gc-sub">这个问题背后，藏着一个可以慢慢探索的主题。</view>
            <view class="gc-btns">
              <view class="gc-btn primary" @tap="onGuideQuiz">去做个测评</view>
              <view class="gc-btn" @tap="go('T32')">找 AI 聊聊</view>
            </view>
          </view>

          <view class="disclaimer">每日一问为情绪觉察小互动，不构成任何心理诊断或治疗建议</view>
        </template>

        <view v-else class="card center tiny">今日题目暂时无法加载，请稍后再试</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { go, goWith } from '@/utils/quiz-nav';
import { ensureQuizLogin } from '@/utils/quiz-auth';
import { quizStore } from '@/utils/quiz-store';
import { quizApi, type DailyDetail } from '@/api/quiz';
import BadgeUnlockToast from '@/components/BadgeUnlockToast.vue';

const loading = ref(true);
const detail = ref<DailyDetail | null>(null);
const selected = ref<number>(-1);
const submitting = ref(false);

async function load(): Promise<void> {
  loading.value = true;
  try {
    await ensureQuizLogin();
    detail.value = await quizApi.daily();
    // 已打卡则回显所选项
    selected.value = detail.value.myOptionIndex ?? -1;
  } catch (e) {
    console.error('[t33] daily load failed', e);
    detail.value = null;
  } finally {
    loading.value = false;
  }
}

function onBack(): void {
  uni.navigateBack({ delta: 1, fail: () => goWith('T01', {}) });
}

function onPick(i: number): void {
  if (detail.value?.answeredToday) return;
  selected.value = i;
}

async function onSubmit(): Promise<void> {
  if (!detail.value || submitting.value || selected.value < 0) return;
  submitting.value = true;
  try {
    const r = await quizApi.dailyCheckin(detail.value.questionId, selected.value);
    // 就地更新详情，展示回应与连续天数
    detail.value = {
      ...detail.value,
      answeredToday: true,
      myOptionIndex: r.optionIndex,
      echo: r.echo,
      streak: r.streak,
    };
    // v1.0：有勋章解锁时存 store 弹浮层；否则保留普通打卡提示
    if (r.unlockedBadges?.length) quizStore.state.newBadges = r.unlockedBadges;
    else uni.showToast({ icon: 'success', title: `已打卡 · 连续 ${r.streak} 天` });
  } catch (e) {
    console.error('[t33] checkin failed', e);
    uni.showToast({ icon: 'none', title: '提交失败，请重试' });
    // 回查一次，防止服务端已落库但前端未收到响应
    try { detail.value = await quizApi.daily(); } catch { /* ignore */ }
  } finally {
    submitting.value = false;
  }
}

function onGuideQuiz(): void {
  const id = detail.value?.guideQuizId;
  if (!id) {
    go('T02');
    return;
  }
  quizStore.setCurrentById(id);
  go('T03');
}

onShow(load);
</script>
