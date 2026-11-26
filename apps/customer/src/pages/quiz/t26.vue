<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg" style="display:flex;flex-direction:column;align-items:center;padding-top:120rpx">
        <view class="spinner"></view><view class="bold" style="font-size:30rpx;margin-top:44rpx">支付处理中…</view>
        <view class="muted" style="margin-top:16rpx">正在与支付服务确认结果，请勿关闭</view>
        <view class="tiny" style="margin-top:24rpx">已查询 {{ polls }} 次</view>
        <view class="btn btn-sage" style="margin-top:80rpx" @tap="check">刷新支付状态</view>
        <view class="btn btn-ghost" style="margin-top:16rpx" @tap="go('T25')">返回收银台</view>
        <view class="disclaimer">实际由服务端回调验签后解锁报告 · 支付结果以服务端为准</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { go } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { payApi } from '@/api/pay';

const polls = ref(0);
let timer: ReturnType<typeof setInterval> | null = null;

async function check(): Promise<void> {
  const no = quizStore.state.outTradeNo;
  if (!no) return;
  try {
    polls.value += 1;
    const order = await payApi.queryOrder(no);
    if (order.paid && order.unlocked) {
      if (timer) clearInterval(timer);
      go('T27');
    }
  } catch (e) {
    console.error('[t26] poll failed', e);
  }
}

onMounted(() => {
  check();
  timer = setInterval(check, 2000);
});
onUnmounted(() => { if (timer) clearInterval(timer); });
</script>
