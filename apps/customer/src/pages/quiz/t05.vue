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
        <view class="hd"><text class="hd-back" @tap="go('T01')">✕</text><view class="hd-title">{{ name }}</view><view class="hd-sub">图片题</view></view>
        <view class="progress-wrap"><view class="progress-top"><text>第 {{ currentNo }} 题 / 共 {{ total }} 题</text><text>已完成 {{ progress }}%</text></view><view class="progress-bar"><view class="progress-fill" :style="{width: progress + '%'}"></view></view></view>
        <view class="q-card" v-if="current">
          <view class="q-type">{{ current.dimension || '图形观察' }}</view>
          <view class="q-text">{{ current.text || '观察下面的图形，选出正确的一项' }}</view>
          <view class="q-image" v-if="current.stemImage">
            <image :src="imgUrl(current.stemImage)" mode="widthFix" style="width:100%"></image>
          </view>
          <view class="opt-img-grid">
            <view
              class="opt-img"
              v-for="(img, i) in current.optionImages"
              :key="i"
              @tap="pick(label(i))"
              :class="selected === label(i) ? 'sel' : ''"
            ><text class="lb">{{ label(i) }}</text>
              <image v-if="img" :src="imgUrl(img)" mode="widthFix" style="width:100%"></image>
            </view>
          </view>
        </view>
        <view class="tiny center" style="margin-top:20rpx">凭直觉选，这就是图片题的乐趣</view>
        <view class="btn btn-primary" style="margin-top:24rpx" @tap="onNext">
          {{ currentNo >= total ? '提交并查看结果 →' : '下一题 →' }}
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { go } from '@/utils/quiz-nav';
import { useQuizPlay } from '@/utils/use-quiz-play';
import { quizImgUrl } from '@/utils/quiz-image';

const {
  loading, current, currentNo, total, name, selected, progress, error,
  pick, answerCurrent, submit, label,
} = useQuizPlay();

function imgUrl(path?: string): string {
  return quizImgUrl(path);
}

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
