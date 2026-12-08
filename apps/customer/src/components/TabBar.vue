<template>
  <!-- v0.7 公共底栏：固定在底部，不随内容滚动；四个 tab 用 reLaunch 切换 -->
  <view class="tabbar">
    <view
      v-for="t in tabs"
      :key="t.id"
      class="tab"
      :class="{ active: current === t.id }"
      @tap="onTab(t.id)"
    >
      <text class="ico tab-ico">{{ t.icon }}<text v-if="t.id === 'T11' && messageUnread > 0" class="dot"></text></text>
      <text>{{ t.label }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { go } from '@/utils/quiz-nav';
import { messageUnread } from '@/utils/badge';

defineProps<{ current: 'home' | 'cat' | 'ai' | 'me' }>();

const tabs = [
  { id: 'T01', key: 'home', icon: '🏠', label: '首页' },
  { id: 'T02', key: 'cat', icon: '🧭', label: '分类' },
  { id: 'T32', key: 'ai', icon: '🤖', label: 'AI助手' },
  { id: 'T11', key: 'me', icon: '👤', label: '我的' },
] as const;

function onTab(id: string): void {
  go(id);
}
</script>
