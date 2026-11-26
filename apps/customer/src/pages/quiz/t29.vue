<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
<view style="font-size:108rpx">😕</view><view class="bold" style="font-size:34rpx;margin-top:28rpx">支付未完成</view><view class="muted" style="margin-top:16rpx;line-height:1.7">本次支付未成功，可能是余额不足或用户取消。<br>你的报告尚未解锁，可重试或更换支付方式。</view>
<view class="card" style="text-align:left;margin-top:52rpx"><view class="between"><text class="muted">订单状态</text><text class="pill pill-gold">待支付</text></view>
<view class="between" style="margin-top:18rpx"><text class="muted">应付金额</text><text class="bold" style="color:var(--brand-deep)">¥9.90</text></view></view>
<view class="btn btn-primary" @tap="go('T25')">重新支付</view>
<view class="btn btn-ghost" style="margin-top:16rpx" @tap="go('T09')">返回解锁页</view>
<view class="disclaimer">支付失败不产生扣款 · 订单 15 分钟后自动关闭</view>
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
