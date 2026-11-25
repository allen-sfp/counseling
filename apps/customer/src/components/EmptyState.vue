<template>
  <view class="empty">
    <view class="illustration">
      <view class="shadow" />
      <view class="box-back" />
      <view class="box-left" />
      <view class="box-right" />
      <view class="dot d1" />
      <view class="dot d2" />
      <view class="dot d3" />
      <view class="dot d4" />
    </view>
    <text class="empty-text">{{ text || '这里空空的哦' }}</text>
    <text v-if="hint" class="empty-hint">{{ hint }}</text>
    <slot />
  </view>
</template>

<script setup lang="ts">
defineProps<{ text?: string; hint?: string }>();
</script>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 90rpx 40rpx 60rpx;
}

.illustration {
  position: relative;
  width: 320rpx;
  height: 240rpx;
}

.shadow {
  position: absolute;
  left: 60rpx;
  right: 60rpx;
  bottom: 6rpx;
  height: 26rpx;
  border-radius: 50%;
  background: rgba(196, 214, 208, 0.55);
  filter: blur(6rpx);
}

.box-back {
  position: absolute;
  left: 90rpx;
  bottom: 36rpx;
  width: 150rpx;
  height: 96rpx;
  background: #eef6f2;
  border-radius: 14rpx;
  transform: skewX(-8deg);
}

.box-left {
  position: absolute;
  left: 62rpx;
  bottom: 34rpx;
  width: 120rpx;
  height: 86rpx;
  background: #dcefe6;
  border-radius: 12rpx 4rpx 16rpx 16rpx;
  transform: skewY(12deg);
}

.box-right {
  position: absolute;
  left: 158rpx;
  bottom: 34rpx;
  width: 116rpx;
  height: 82rpx;
  background: #f7fcfa;
  border: 2rpx solid #d5ebe1;
  border-radius: 4rpx 14rpx 16rpx 16rpx;
  transform: skewY(-12deg);
}

.dot {
  position: absolute;
  border-radius: 50%;
  background: #dff0e8;
}

.d1 {
  width: 18rpx;
  height: 18rpx;
  left: 40rpx;
  top: 46rpx;
}

.d2 {
  width: 12rpx;
  height: 12rpx;
  left: 236rpx;
  top: 34rpx;
}

.d3 {
  width: 24rpx;
  height: 24rpx;
  left: 268rpx;
  top: 104rpx;
  background: #eaf6f0;
}

.d4 {
  width: 10rpx;
  height: 10rpx;
  left: 120rpx;
  top: 14rpx;
}

.empty-text {
  margin-top: 18rpx;
  font-size: 28rpx;
  color: #9aa3a8;
}

.empty-hint {
  margin-top: 10rpx;
  font-size: 22rpx;
  color: #b6bdc2;
}
</style>
