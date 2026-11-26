<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-title">专业测评</text><view class="hd-sub">科学 · 严谨 · 有边界</view></view>
        <view class="info-box">🔬 专业量表<text class="b">作答免费</text>，先看到分数与等级；完整报告可用每周免费额度解锁，或微信支付买断永久保存。结果需结合临床访谈，<text class="b">不能替代诊断</text>。</view>
        <view class="dual-tabs" style="margin-bottom:24rpx"><view class="dual-tab" @tap="go('T01')">😊 轻松测</view><view class="dual-tab active">📋 专业测</view></view>
        <view class="scale-card" v-for="s in scales" :key="s.quizId" @tap="onScale(s)">
          <view class="scale-top"><view class="scale-name">{{ s.name }}</view><text class="pill pill-sage">作答免费</text></view>
          <view class="scale-desc">{{ s.questionCount }}题 · {{ s.category || '综合' }}</view>
          <view class="scale-meta"><text class="tiny">✓ 权威量表</text><text class="tiny">·</text><text class="tiny">完整报告可用免费额度</text></view>
        </view>
        <view v-if="!scales.length" class="tiny center" style="margin-top:40rpx">暂无可上线的专业量表</view>
        <view class="entry-note" @tap="go('T23')" style="cursor:pointer">🧪 想看高风险硬中断是怎么触发的？点此进入「风险题答题演示」→</view>
        <view class="disclaimer">仅上线版权清晰、可商用的量表 · 结果不作诊断</view>
        <view class="tabbar">
          <view class="tab" @tap="go('T01')"><text class="ico tab-ico">🏠</text>首页</view>
          <view class="tab" @tap="go('T02')"><text class="ico tab-ico">🧭</text>分类</view>
          <view class="tab" @tap="go('T16')"><text class="ico tab-ico">💬<text class="dot"></text></text>消息</view>
          <view class="tab active" @tap="go('T11')"><text class="ico tab-ico">👤</text>我的</view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { go, openScale } from '@/utils/quiz-nav';
import { quizApi, type QuizItem } from '@/api/quiz';

const scales = ref<QuizItem[]>([]);
function onScale(s: QuizItem): void {
  openScale(s.quizId, s);
}
onMounted(async () => {
  try {
    const res = await quizApi.list({ kind: 'scale' });
    scales.value = res.items;
  } catch (e) {
    console.error('[t10]', e);
  }
});
</script>
