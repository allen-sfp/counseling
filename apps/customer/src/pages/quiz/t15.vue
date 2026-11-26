<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
<view class="hd"><text class="hd-back" @tap="go('T01')">✕</text><view class="hd-title">温馨提示</view></view>
<view class="risk-alert"><view class="rt">⚠️ 我们注意到你的回答</view><view class="rd">你刚才的回答让我们有些担心你现在的感受。量表结果不能替代专业判断，如果你正在经历困难，请考虑与专业人士聊聊。</view></view>
<view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:20rpx">你可以寻求帮助：</view><view class="muted" style="line-height:2">📞 全国24小时心理援助热线：400-161-9995<br>📱 北京心理危机研究与干预中心：010-82951332<br>🤝 或预约平台持证咨询师进行一对一倾听</view></view>
<view class="btn btn-sage" @tap="go('T12')">看看咨询师</view>
<view class="btn btn-ghost" style="margin-top:16rpx" @tap="go('T01')">返回首页</view>
<view class="entry-note">📍 本页<text class="b">不是主动入口</text>，无导航可达。它由<text class="b">专业量表答题触发</text>：当用户在 PHQ-9 第 9 题（自伤/轻生念头）等风险题选择非"完全没有"时，系统立即硬中断并跳转至此（G-23）。可在 T23 演示触发路径。</view>
<view class="disclaimer">此页面不展示任何营销或付费内容（G-23 硬中断）</view>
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
