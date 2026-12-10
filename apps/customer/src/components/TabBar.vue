<template>
  <!-- v0.7 公共底栏：固定在底部，不随内容滚动；四个 tab 用 reLaunch 切换 -->
  <view class="tabbar">
    <view
      v-for="t in tabs"
      :key="t.id"
      class="tab"
      :class="{ active: current === t.key }"
      @tap="onTab(t.id)"
    >
      <view class="tab-ico-wrap">
        <image class="tab-ico-img" :src="current === t.key ? t.iconOn : t.icon" mode="aspectFit" />
        <text v-if="t.id === 'T11' && messageUnread > 0" class="dot"></text>
      </view>
      <text>{{ t.label }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { go } from '@/utils/quiz-nav';
import { messageUnread } from '@/utils/badge';

defineProps<{ current: 'home' | 'cat' | 'ai' | 'me' }>();

const tabs = [
  { id: 'T01', key: 'home', icon: '/static/tabbar/home.svg', iconOn: '/static/tabbar/home-on.svg', label: '首页' },
  { id: 'T02', key: 'cat', icon: '/static/tabbar/cat.svg', iconOn: '/static/tabbar/cat-on.svg', label: '分类' },
  { id: 'T32', key: 'ai', icon: '/static/tabbar/ai.svg', iconOn: '/static/tabbar/ai-on.svg', label: 'AI倾听' },
  { id: 'T11', key: 'me', icon: '/static/tabbar/me.svg', iconOn: '/static/tabbar/me-on.svg', label: '我的' },
] as const;

function onTab(id: string): void {
  go(id);
}
</script>

<style>
/* 底栏线性图标：选中态切换为品牌橙，红点相对图标容器定位 */
.tab-ico-wrap {position:relative;width:44rpx;height:44rpx;display:flex;align-items:center;justify-content:center}
.tab-ico-img {width:44rpx;height:44rpx}
</style>
