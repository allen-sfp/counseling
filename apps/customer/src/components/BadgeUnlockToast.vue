<template>
  <!-- v1.0 勋章解锁浮层：顶部滑入、逐个展示、自动消失、可点进图鉴 -->
  <view v-if="visible" class="but-mask" @tap="close">
    <view class="but-card" @tap.stop="onCardTap">
      <view class="but-glow"></view>
      <view class="but-emoji">{{ current?.emoji || '🏅' }}</view>
      <view class="but-title">恭喜获得新勋章</view>
      <view class="but-name">【{{ current?.name || '神秘勋章' }}】</view>
      <view class="but-desc" v-if="current?.description">{{ current.description }}</view>
      <view class="but-multi" v-if="badges.length > 1">{{ showing + 1 }} / {{ badges.length }}</view>
      <view class="but-hint">点击查看我的图鉴 ›</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue';
import { quizApi, type BadgeItem } from '@/api/quiz';
import { go } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';

/** 传入本次解锁的 badgeKey 数组（可为空） */
const props = defineProps<{ keys: string[] }>();

const visible = ref(false);
const defs = ref<BadgeItem[]>([]);
const showing = ref(0);
let timer: ReturnType<typeof setTimeout> | null = null;

const badges = computed<BadgeItem[]>(() =>
  props.keys
    .map((k) => defs.value.find((b) => b.badgeKey === k))
    .filter((b): b is BadgeItem => !!b),
);
const current = computed<BadgeItem | null>(() => badges.value[showing.value] ?? null);

function schedule() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    if (showing.value < badges.value.length - 1) {
      showing.value += 1;
      schedule();
    } else {
      close();
    }
  }, 2600);
}

async function start() {
  if (!props.keys?.length) return;
  defs.value = [];
  showing.value = 0;
  try {
    defs.value = (await quizApi.badges()).items ?? [];
  } catch {
    // 拉定义失败：不弹空卡，静默跳过（勋章本身已解锁，图鉴页可见）
    return;
  }
  if (!badges.value.length) return;
  visible.value = true;
  schedule();
}

function close() {
  visible.value = false;
  if (timer) clearTimeout(timer);
  // 消费即清：避免同一批勋章在后续页面被 immediate watch 重复弹出
  quizStore.state.newBadges = [];
}

function onCardTap() {
  close();
  go('T37');
}

watch(() => props.keys, (v) => { if (v?.length) start(); }, { immediate: true });
onUnmounted(() => { if (timer) clearTimeout(timer); });

defineExpose({ start, close });
</script>

<style scoped>
.but-mask {
  position: fixed; left: 0; right: 0; top: 0; bottom: 0;
  background: rgba(40, 28, 18, .38);
  z-index: 9999;
  display: flex; align-items: flex-start; justify-content: center;
}
.but-card {
  position: relative; overflow: hidden;
  width: 86%; margin-top: 140rpx;
  background: #FFF9EC; border: 3rpx solid #EBCB86;
  border-radius: 36rpx; padding: 44rpx 32rpx 32rpx;
  display: flex; flex-direction: column; align-items: center;
  box-shadow: 0 24rpx 60rpx rgba(120, 80, 30, .28);
}
.but-glow {
  position: absolute; width: 360rpx; height: 360rpx; border-radius: 50%;
  right: -140rpx; top: -180rpx; background: rgba(240, 200, 120, .28);
}
.but-emoji {
  position: relative; width: 128rpx; height: 128rpx; border-radius: 36rpx;
  background: #fff; display: flex; align-items: center; justify-content: center;
  font-size: 76rpx; box-shadow: 0 8rpx 24rpx rgba(160, 110, 30, .18);
}
.but-title { position: relative; font-size: 26rpx; color: #A5793A; margin-top: 24rpx; letter-spacing: 2rpx; }
.but-name { position: relative; font-size: 38rpx; font-weight: 800; color: #8A5A1E; margin-top: 8rpx; }
.but-desc { position: relative; font-size: 22rpx; color: #A98A5E; margin-top: 14rpx; text-align: center; }
.but-multi { position: relative; font-size: 20rpx; color: #B79A70; margin-top: 12rpx; }
.but-hint {
  position: relative; font-size: 22rpx; color: #B68443; font-weight: 600;
  margin-top: 28rpx; padding: 12rpx 28rpx; background: #FBEBC8; border-radius: 24rpx;
}
</style>
