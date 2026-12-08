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
          <view class="q-type">{{ current.dimension || '图形观察' }}</view>
          <view class="q-text">{{ current.text || '观察下面的图形，选出正确的一项' }}</view>
          <view class="q-image" v-if="current.stemImage">
            <image :src="imgUrl(current.stemImage)" mode="aspectFit"></image>
          </view>
          <view class="opt-img-grid">
            <view
              class="opt-img"
              v-for="(img, i) in current.optionImages"
              :key="i"
              @tap="pick(label(i))"
              :class="selected === label(i) ? 'sel' : ''"
            ><text class="lb">{{ label(i) }}</text>
              <image v-if="img" :src="imgUrl(img)" mode="aspectFit"></image>
            </view>
          </view>
        </view>
        <view class="tiny center" style="margin-top:20rpx">凭直觉选 · 选中后自动进入下一题</view>
        <view v-if="currentNo > 1" class="btn btn-ghost" style="margin-top:24rpx" @tap="prev">‹ 上一题</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { reactive } from 'vue';
import { go, goHome } from '@/utils/quiz-nav';
import { useQuizPlay } from '@/utils/use-quiz-play';
import { quizImgSrc } from '@/utils/quiz-image';

const {
  loading, current, currentNo, total, name, selected, progress, error,
  pick, prev, label,
} = useQuizPlay();

/** v0.7.18：体验版走内网 base64，异步解析后回填，模板 src 随响应式自动更新 */
const imgSrcCache = reactive<Record<string, string>>({});
const pendingImgs = new Set<string>();

function imgUrl(path?: string): string {
  if (!path) return '';
  const hit = imgSrcCache[path];
  if (hit) return hit;
  if (!pendingImgs.has(path)) {
    pendingImgs.add(path);
    void quizImgSrc(path)
      .then((src) => { imgSrcCache[path] = src; })
      .catch(() => { pendingImgs.delete(path); });
  }
  return '';
}
</script>
