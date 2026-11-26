<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-back" @tap="go('T09')">‹</text><view class="hd-title">确认订单</view><view class="hd-sub">微信支付</view></view>
        <view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:12rpx">{{ quizName }} · 完整报告</view><view class="muted" style="line-height:1.7">维度分析 + 成因说明 + 个性化建议 + PDF 下载</view><view class="row" style="margin-top:16rpx"><text class="pill pill-sage">一次买断</text><text class="pill pill-gold">永久保存</text><text class="pill pill-brand">不限次数</text></view></view>
        <view class="card"><view class="between"><view class="bold">商品金额</view><view style="font-size:36rpx;font-weight:700;color:var(--brand-deep)">¥{{ (amountCent/100).toFixed(2) }}</view></view><view class="tiny" style="margin-top:12rpx">服务端锁定价格 · 无隐藏费用</view></view>
        <view class="info-box" v-if="error">{{ error }}</view>
        <view class="btn btn-primary" style="margin-top:24rpx" @tap="onSubmit" :class="{'btn-disabled': submitting}">{{ submitting ? '创建订单中…' : '确认支付 ¥' + (amountCent/100).toFixed(2) }}</view>
        <view class="disclaimer">支付由微信支付提供 · .mock 环境不产生真实扣款 · 完整报告解锁以服务端确认结果为准</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { go } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { payApi, genIdempotencyKey } from '@/api/pay';
import { ensureQuizLogin } from '@/utils/quiz-auth';

const quizName = computed(() => quizStore.state.current?.name || '专业测评');
const amountCent = ref(990);
const submitting = ref(false);
const error = ref('');

async function onSubmit(): Promise<void> {
  const reportId = quizStore.state.reportId;
  if (!reportId) { error.value = '报告数据缺失，请重新测评后再购买'; return; }
  submitting.value = true;
  error.value = '';
  try {
    await ensureQuizLogin();
    const key = genIdempotencyKey();
    const order = await payApi.createOrder(reportId, key);
    amountCent.value = order.amountCent;
    quizStore.setOutTradeNo(order.outTradeNo);
    go('T25');
  } catch (e) {
    error.value = (e as Error)?.message || '创建订单失败，请重试';
  } finally {
    submitting.value = false;
  }
}
</script>
