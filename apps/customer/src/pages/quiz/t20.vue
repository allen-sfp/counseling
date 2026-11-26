<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
<view class="hd"><text class="hd-back" @tap="go('T11')">‹</text><view class="hd-title">免费额度规则</view><view class="hd-sub">专业报告</view></view>
<view class="quota-big"><view class="qbn">3</view><view class="qbl">每周免费解锁次数</view><view class="qbr">每周一 00:00 重置 · 本周还剩 2 次</view></view>
<view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:20rpx">📖 规则说明</view>
<view class="rule-line"><text class="rl-dot">·</text><text>每周 <text class="b">3 次</text>免费额度，用于解锁专业量表的完整报告。</text></view>
<view class="rule-line"><text class="rl-dot">·</text><text>同一份报告<text class="b">重复查看不扣次数</text>；只有首次解锁才消耗 1 次。</text></view>
<view class="rule-line"><text class="rl-dot">·</text><text>额度用完可选：看激励视频当日 +1（每日上限 2 次）、分享给好友每周 +1、或微信支付 ¥9.9 买断单份。</text></view>
<view class="rule-line"><text class="rl-dot">·</text><text>每周一 00:00（北京时间）自动重置，不累计、不结转。</text></view>
<view class="rule-line"><text class="rl-dot">·</text><text><text class="b">高风险用户不耗额度</text>：触发风险题直接提供危机求助资源，不做任何付费或额度引导（G-23）。</text></view></view>
<view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:16rpx">🎯 为什么是"每周 3 次"？</view><view class="muted" style="line-height:1.8">心理测评是低频、需要沉淀的需求，按周给额度既够用又不浪费；每周一重置也与"每周一测"的更新节奏呼应，帮你形成温和的自我觉察习惯，而不是制造焦虑。</view></view>
<view class="hook" @tap="go('T22')"><view class="ht">💳 想永久保存报告？</view><view class="hd">了解微信支付买断流程、支付安全与退款规则。</view><view class="pill pill-sage">查看说明 →</view></view>
<view class="disclaimer">规则以产品实际运营为准 · 分享为可选激励不做强制</view>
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
