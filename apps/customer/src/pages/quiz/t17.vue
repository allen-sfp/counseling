<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
<view class="hd"><text class="hd-back" @tap="go('T11')">‹</text><view class="hd-title">关于与合规</view></view>
<view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:16rpx">🛡️ 我们的承诺</view><view class="muted" style="line-height:1.9">· 趣味测试仅供娱乐与自我探索<br>· 专业量表需结合临床访谈，不作诊断<br>· 心理测评数据加密存储，未经授权不用于其他用途<br>· 咨询师资质均已核验，遵循伦理规范<br>· 不贩卖焦虑、不贴标签、不诱导消费</view></view>
<view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:16rpx">📋 资质与版权</view><view class="muted" style="line-height:1.8">专业量表均来自公开授权渠道，未获商业授权的量表不予上线。图片趣味题版权自有。</view></view>
<view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:16rpx">🔒 隐私政策</view><view class="muted">详见《拾光心理隐私政策》与《用户服务协议》</view></view>
<view class="about-logo"><image class="about-logo-img" :src="BRAND_LOGO" mode="aspectFit" /><view class="disclaimer">拾光心理 Seeksoul · 让每一份情绪都被温柔看见</view></view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { go } from '@/utils/quiz-nav'
import { BRAND_LOGO } from '@/utils/brand-logo'
const sel = ref(-1)
function pick(i: number) { sel.value = i }
function pickImg(i: number) { sel.value = i }
</script>
