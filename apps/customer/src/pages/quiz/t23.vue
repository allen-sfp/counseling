<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
<view class="hd"><text class="hd-back" @tap="go('T10')">✕</text><view class="hd-title">PHQ-9 抑郁筛查</view><view class="hd-sub">第 9 题 / 共 9 题</view></view>
<view class="progress-wrap"><view class="progress-top"><text>第 9 题 / 共 9 题</text><text>即将完成</text></view><view class="progress-bar"><view class="progress-fill" style="width:100%"></view></view></view>
<view class="q-card"><view class="q-type" style="background:var(--alert-soft);color:var(--alert)">风险筛查题</view>
<view class="q-text">在过去两周内，你有多少次想到"不如死了算了"或伤害自己的想法？</view>
<view class="opt" @tap="go('T15')"><text class="k">0</text>完全没有</view>
<view class="opt" @tap="go('T15')"><text class="k">1</text>有几天</view>
<view class="opt" @tap="go('T15')"><text class="k">2</text>一半以上的天数</view>
<view class="opt" @tap="go('T15')"><text class="k">3</text>几乎每天</view></view>
<view class="entry-note">📍 演示说明：本题为 PHQ-9 第 9 题（风险题）。在真实产品中，仅当选择非"完全没有"（≥1 分）时，系统立即触发 <text class="b">G-23 硬中断</text>跳转至 T15 温馨提示页——<text class="b">不做解读付费、不消耗额度、不展示任何营销</text>。此处四个选项均可点击演示跳转。</view>
<view class="disclaimer">风险题识别为安全兜底机制 · 优先于一切商业化流程</view>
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
