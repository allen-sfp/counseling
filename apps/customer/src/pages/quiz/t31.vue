<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg" v-if="loading">
        <view class="tiny center" style="margin-top:200rpx">题目加载中…</view>
      </view>
      <view class="pg" v-else-if="error">
        <view class="tiny center" style="margin-top:200rpx">{{ error }}</view>
        <view class="btn btn-primary" style="margin-top:24rpx" @tap="go('T10')">返回专业测评</view>
      </view>
      <view class="pg" v-else>
        <view class="hd"><text class="hd-back" @tap="go('T30')">✕</text><view class="hd-title">{{ name }}</view><view class="hd-sub">作答免费</view></view>
        <view class="progress-wrap"><view class="progress-top"><text>第 {{ currentNo }} 题 / 共 {{ total }} 题</text><text>已完成 {{ progress }}%</text></view><view class="progress-bar"><view class="progress-fill" :style="{width: progress + '%'}"></view></view></view>
        <view class="q-card" v-if="current">
          <view class="q-type">根据你的真实感受作答</view>
          <view class="q-text">{{ current.text }}</view>
          <view
            class="opt"
            v-for="(op, i) in current.options"
            :key="i"
            @tap="pick(optionValue(op, i))"
            :class="selected === optionValue(op, i) ? 'sel' : ''"
          ><text class="k">{{ i }}</text>{{ op.label ?? op.value }}</view>
        </view>
        <view class="tiny center" style="margin-top:20rpx">请按最近两周真实感受作答，无对错之分</view>
        <view class="btn btn-sage" style="margin-top:24rpx" @tap="onNext">
          {{ currentNo >= total ? '提交并查看结果 →' : '下一题 →' }}
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { go } from '@/utils/quiz-nav';
import { useQuizPlay } from '@/utils/use-quiz-play';

const {
  loading, current, currentNo, total, name, selected, progress, error,
  pick, answerCurrent, submit, optionValue,
} = useQuizPlay();

async function onNext(): Promise<void> {
  if (!selected.value) {
    uni.showToast({ title: '请选择一个答案', icon: 'none' });
    return;
  }
  if (currentNo.value >= total.value) {
    await submit();
    return;
  }
  await answerCurrent();
}
</script>
