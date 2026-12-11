<template>
  <!-- v0.7 公共底栏：固定在底部，不随内容滚动；四个 tab 用 reLaunch 切换 -->
  <view class="tabbar seeksoul-tabbar">
    <view
      v-for="t in tabs"
      :key="t.id"
      class="tab"
      :class="{ active: current === t.key }"
      @tap="onTab(t.id)"
    >
      <view class="tab-ico-wrap">
        <image class="tab-ico-img" :src="current === t.key ? t.iconOn : t.icon" mode="aspectFit" />
        <text v-if="t.key === 'msg' && messageUnread > 0" class="dot"></text>
      </view>
      <text>{{ t.label }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { go } from '@/utils/quiz-nav';
import { messageUnread } from '@/utils/badge';

defineProps<{ current: 'home' | 'cat' | 'msg' | 'me' }>();

const tabs = [
  { id: 'T01', key: 'home', icon: '/static/tabbar/home.svg', iconOn: '/static/tabbar/home-on.svg', label: '首页' },
  { id: 'T02', key: 'cat', icon: '/static/tabbar/cat.svg', iconOn: '/static/tabbar/cat-on.svg', label: '分类' },
  { id: 'MSG', key: 'msg', icon: '/static/tabbar/msg.svg', iconOn: '/static/tabbar/msg-on.svg', label: '消息' },
  { id: 'T11', key: 'me', icon: '/static/tabbar/me.svg', iconOn: '/static/tabbar/me-on.svg', label: '我的' },
] as const;

function onTab(id: string): void {
  go(id);
}
</script>

<style>
/* 用唯一类名挂样式，避免依赖 .proto-page，也避免和页面自身的 .tab 冲突 */
.seeksoul-tabbar {height:116rpx;flex:0 0 116rpx;background:#fff;border-top:2rpx solid #ECE5DC;display:flex;align-items:center;justify-content:space-around;padding-bottom:8rpx;position:relative;z-index:10;box-shadow:0 -4rpx 24rpx rgba(90,70,50,.06)}
.seeksoul-tabbar .tab {display:flex;flex-direction:column;align-items:center;gap:4rpx;font-size:20rpx;color:#A9A19A;cursor:pointer;width:25%}
.seeksoul-tabbar .tab.active {color:#D98657;font-weight:700}
/* 底栏线性图标：选中态切换为品牌橙，红点相对图标容器定位 */
.seeksoul-tabbar .tab-ico-wrap {position:relative;width:44rpx;height:44rpx;display:flex;align-items:center;justify-content:center}
.seeksoul-tabbar .tab-ico-img {width:44rpx;height:44rpx}
</style>
