<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="ok-circle">✓</view><view class="bold" style="font-size:36rpx;margin-top:36rpx">支付成功</view><view class="muted" style="margin-top:12rpx">¥{{ (amountCent/100).toFixed(2) }} 已支付 · 完整报告已解锁</view>
        <view class="card" style="text-align:left;margin-top:52rpx"><view class="between"><text class="muted">订单号</text><text class="tiny">{{ outTradeNo }}</text></view>
          <view class="between" style="margin-top:18rpx"><text class="muted">商品</text><text style="font-size:22rpx">{{ quizName }} · 完整报告</text></view>
          <view class="between" style="margin-top:18rpx"><text class="muted">支付方式</text><text style="font-size:22rpx">微信支付（mock）</text></view></view>
        <view class="btn btn-primary" @tap="onViewReport">查看完整报告</view>
        <view class="btn btn-ghost" style="margin-top:16rpx" @tap="go('T01')">返回首页</view>
        <view class="disclaimer">报告已永久保存 · 可在「我的-我的报告」查看 · 支付解锁幂等，重复支付自动退款</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { go } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { payApi, type OrderQueryResult } from '@/api/pay';
import { quizApi, type ReportDetail } from '@/api/quiz';

const quizName = computed(() => quizStore.state.current?.name || '专业测评');
const amountCent = ref(990);
const outTradeNo = ref(quizStore.state.outTradeNo || '');

async function load(): Promise<void> {
  if (!outTradeNo.value) return;
  try {
    const order: OrderQueryResult = await payApi.queryOrder(outTradeNo.value);
    amountCent.value = order.amountCent;
    if (order.reportId) {
      const report: ReportDetail = await quizApi.report(order.reportId);
      quizStore.setReport(report);
    }
  } catch (e) { console.error('[t27]', e); }
}
onMounted(load);

function onViewReport(): void {
  go('T28');
}
</script>
