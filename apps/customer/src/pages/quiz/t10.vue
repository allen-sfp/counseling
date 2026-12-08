<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-title">专业测评</text><view class="hd-sub">科学 · 严谨 · 有边界</view></view>
        <view class="info-box">🔬 专业量表<text class="b">全部免费</text>，作答后立即查看分数、维度分析与完整解读，不设次数限制。结果需结合临床访谈，<text class="b">不能替代诊断</text>。</view>
        <view class="scale-card" v-for="s in scales" :key="s.quizId" @tap="onScale(s)">
          <view class="scale-top"><view class="scale-name">{{ s.name }}</view><text class="pill pill-sage">作答免费</text></view>
          <view class="scale-desc">{{ s.questionCount }}题 · {{ s.category || '综合' }}</view>
          <view class="scale-meta"><text class="tiny">✓ 权威量表</text><text class="tiny">·</text><text class="tiny">完整报告免费开放</text></view>
        </view>
        <view v-if="!scales.length" class="tiny center" style="margin-top:40rpx">暂无可上线的专业量表</view>
        <view class="entry-note" @tap="go('T23')" style="cursor:pointer">🧪 想看高风险硬中断是怎么触发的？点此进入「风险题答题演示」→</view>
        <view class="disclaimer">仅上线版权清晰、可商用的量表 · 结果不作诊断</view>
      </view>
    </scroll-view>
    <TabBar current="cat" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import TabBar from '@/components/TabBar.vue';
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
