<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
<view class="hd"><text class="hd-back" @tap="go('T06')">‹</text><view class="hd-title">解锁完整结果</view><view class="hd-sub">趣味测试</view></view>
<view class="result-hero" style="background:linear-gradient(135deg,#E8A87C,#D98657)"><view class="glow"></view><view style="font-size:80rpx">🎬</view><view class="result-type" style="font-size:40rpx">看个短片，免费解锁</view><view class="result-en">WATCH TO UNLOCK</view></view>
<view class="card" style="margin-top:20rpx"><view class="bold" style="font-size:26rpx;margin-bottom:16rpx">🎬 看一小段视频，解锁完整结果</view>
<view class="muted" style="line-height:1.7">趣味测试<text class="b">完全免费、无付费墙</text>。如果你愿意，可以看一段约 15 秒的视频支持我们，看完即解锁更完整的趣味结果；也可以直接关闭，精简结果照常保留。</view></view>
<view class="btn btn-primary" onclick="toast('激励视频播放中…（原型演示，看完即解锁）')">▶ 播放视频并解锁（免费）</view>
<view class="btn btn-ghost" style="margin-top:16rpx" @tap="go('T06')">暂不观看，返回</view>
<view class="card" style="margin-top:24rpx;background:var(--sage-soft)"><view class="tiny" style="color:var(--sage-deep);line-height:1.7">ℹ️ 广告仅出现在趣味测试。专业量表测评、测评报告及高风险用户场景<text class="b">不展示任何广告</text>，保护专业体验与合规底线。</view></view>
<view class="disclaimer">广告为自愿观看 · 不看也可查看精简结果</view>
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
