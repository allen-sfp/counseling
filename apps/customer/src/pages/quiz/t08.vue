<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
<view class="hd"><text class="hd-back" @tap="go('T06')">‹</text><view class="hd-title">生成分享海报</view><view class="hd-sub">保存至相册</view></view>
<view class="poster"><view class="poster-brand">拾光心理测试 · SEEKSOUL QUIZ</view><view class="poster-type">🌤️ 多云转晴</view><view class="poster-desc">我的情绪天气是「多云转晴」<br>恢复力 85%，击败了 78% 的测试者<br>—— 偶尔波动，也能自己放晴 ☀️</view><view class="poster-qr">▦</view><view class="poster-foot">扫码测测你的情绪天气</view></view>
<view class="btn btn-primary" onclick="toast('海报已保存到相册（原型演示）')">保存海报到相册</view>
<view class="btn btn-ghost" style="margin-top:16rpx" onclick="toast('已唤起微信分享（原型演示）')">分享给好友</view>
<view class="disclaimer">分享为可选激励，不作为解锁条件</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { go } from '@/utils/quiz-nav'
const sel = ref(-1)
function pick(i: number) { sel.value = i }
function pickImg(i: number) { sel.value = i }
</script>
