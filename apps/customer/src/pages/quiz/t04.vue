<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg" v-if="loading">
        <view class="tiny center" style="margin-top:200rpx">题目加载中…</view>
      </view>
      <view class="pg" v-else-if="error">
        <view class="tiny center" style="margin-top:200rpx">{{ error }}</view>
        <view class="btn btn-primary" style="margin-top:24rpx" @tap="go('T01')">返回首页</view>
      </view>
      <view class="pg" v-else>
        <view class="hd"><text class="hd-back" @tap="goHome()">✕</text><view class="hd-title">{{ name }}</view><text class="hd-home" @tap="goHome()">首页</text></view>
        <view class="progress-wrap"><view class="progress-top"><text>第 {{ currentNo }} 题 / 共 {{ total }} 题</text><text>已完成 {{ progress }}%</text></view><view class="progress-bar"><view class="progress-fill" :style="{width: progress + '%'}"></view></view></view>
        <view class="q-card" v-if="current">
          <view class="q-type">{{ current.type === 'likert' ? '程度选择' : '情景选择' }}</view>
          <view class="q-text">{{ current.text }}</view>
          <view
            class="opt"
            v-for="(op, i) in current.options"
            :key="i"
            @tap="pick(optionValue(op, i))"
            :class="selected === optionValue(op, i) ? 'sel' : ''"
          ><text class="k">{{ label(i) }}</text>{{ op.label ?? op.value }}</view>
        </view>
        <view class="tiny center" style="margin-top:20rpx">凭第一感觉选择 · 选中后自动进入下一题</view>
        <view v-if="currentNo > 1" class="btn btn-ghost" style="margin-top:24rpx" @tap="prev">‹ 上一题</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { go, goHome } from '@/utils/quiz-nav';
import { useQuizPlay } from '@/utils/use-quiz-play';

const {
  loading, current, currentNo, total, name, selected, progress, error,
  pick, prev, label, optionValue,
} = useQuizPlay();
</script>
