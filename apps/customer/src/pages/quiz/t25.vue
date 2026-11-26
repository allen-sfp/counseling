<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-back" @tap="go('T24')">‹</text><view class="hd-title">微信支付</view><view class="hd-sub">安全支付</view></view>
        <view class="pay-logo">💳</view>
        <view class="pay-amount">¥{{ (amountCent/100).toFixed(2) }}</view>
        <view class="card"><view class="between"><view class="muted">收款方</view><view class="bold">拾光心理（Seeksoul）</view></view><view class="between" style="margin-top:12rpx"><view class="muted">商品</view><view class="bold">{{ quizName }} · 完整报告</view></view><view class="between" style="margin-top:12rpx"><view class="muted">订单号</view><view class="tiny">{{ outTradeNo }}</view></view></view>
        <view class="info-box">🔒 本环境为 mock 支付演示，点击下方按钮模拟支付结果，不产生真实扣款。生产环境将拉起微信收银台，由服务端回调确认解锁。</view>
        <view class="btn btn-primary" style="margin-top:24rpx" @tap="onPay">{{ paying ? '处理中…' : '确认支付 ¥' + (amountCent/100).toFixed(2) }}</view>
        <view class="row" style="margin-top:16rpx;gap:16rpx">
          <view class="btn btn-sage" style="flex:1" @tap="onMock(true)">模拟支付成功</view>
          <view class="btn btn-ghost" style="flex:1" @tap="onMock(false)">模拟支付失败</view>
        </view>
        <view class="disclaimer">支付金额由服务端锁定 · 重复支付将自动原路退款</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { go } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { payApi, type PayParams } from '@/api/pay';

const quizName = computed(() => quizStore.state.current?.name || '专业测评');
const amountCent = ref(990);
const outTradeNo = ref(quizStore.state.outTradeNo || '');
const payParams = ref<PayParams | null>(null);
const paying = ref(false);

async function load(): Promise<void> {
  if (!outTradeNo.value) { go('T24'); return; }
  try {
    const order = await payApi.queryOrder(outTradeNo.value);
    amountCent.value = order.amountCent;
    payParams.value = order.payParams;
    if (order.paid) { go('T27'); return; }
  } catch (e) { console.error('[t25] query failed', e); }
}
onMounted(load);

async function onPay(): Promise<void> {
  if (!payParams.value) { onMock(true); return; }
  paying.value = true;
  const ok = await payApi.requestWxPayment(payParams.value);
  paying.value = false;
  if (ok) go('T26');
  else uni.showToast({ title: '未拉起收银台，可用下方模拟按钮演示', icon: 'none' });
}

async function onMock(success: boolean): Promise<void> {
  if (!outTradeNo.value) return;
  paying.value = true;
  try {
    // mock 确认：真实服务端 settle 逻辑（验金额→幂等→行锁解锁），失败则订单保持待支付
    const result = await payApi.mockConfirm(outTradeNo.value, success);
    paying.value = false;
    if (result.paid) {
      go('T27');
    } else {
      go('T29');
    }
  } catch (e) {
    paying.value = false;
    console.error('[t25] mock confirm failed', e);
    uni.showToast({ title: (e as Error)?.message || '支付确认失败', icon: 'none' });
  }
}
</script>
