<template>
  <view class="quiz-page payorder">
    <view class="q-hd">
      <text class="q-hd-back" @click="uni.navigateBack()">‹</text>
      <text class="q-hd-title">确认订单</text>
    </view>

    <view class="q-card goods-card">
      <view class="q-between">
        <text class="q-bold">{{ name || '心理测评完整报告' }}</text>
        <text class="q-pill">虚拟商品</text>
      </view>
      <text class="q-muted" style="display:block;margin-top:12rpx">维度深度解读 · 成因分析 · 可操作建议 · PDF</text>
      <view class="q-between" style="margin-top:24rpx;padding-top:20rpx;border-top:1rpx solid #ece5dc">
        <text class="q-muted">商品金额</text>
        <text class="q-bold">¥{{ amountText }}</text>
      </view>
      <view class="q-between" style="margin-top:12rpx">
        <text class="q-muted">支付方式</text>
        <text class="q-bold">微信支付</text>
      </view>
    </view>

    <view class="q-card pay-method">
      <text class="q-bold">选择支付方式</text>
      <view class="method-row active">
        <text class="method-ico">💬</text>
        <text style="flex:1">微信支付</text>
        <text class="method-check">✓</text>
      </view>
    </view>

    <view class="q-card agreement">
      <text class="q-tiny">
        购买即表示同意《付费服务协议》：本报告为虚拟内容，一经解锁不支持无理由退款；金额以服务端为准；高风险结果不适用本服务。
      </text>
    </view>

    <view class="bottom-bar">
      <view class="q-between pay-summary">
        <text class="q-muted">实付</text>
        <text class="pay-total">¥{{ amountText }}</text>
      </view>
      <button class="q-btn-primary" :disabled="submitting || !order" @click="confirmPay">
        微信支付 ¥{{ amountText }}
      </button>
      <text class="q-tiny" style="display:block;text-align:center;margin-top:12rpx">
        mock 演示：下单后可用「模拟支付成功/失败」按钮体验完整流程
      </text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { payApi, genIdempotencyKey, type CreateOrderResult } from '../../api/pay';

const reportId = ref('');
const name = ref('');
const order = ref<CreateOrderResult | null>(null);
const submitting = ref(false);
const idempotencyKey = genIdempotencyKey();

const amountText = computed(() =>
  order.value ? (order.value.amountCent / 100).toFixed(2) : '9.90',
);

async function createOrder() {
  submitting.value = true;
  try {
    order.value = await payApi.createOrder(reportId.value, idempotencyKey);
  } catch (e) {
    uni.showToast({ title: '下单失败', icon: 'none' });
  } finally {
    submitting.value = false;
  }
}

async function confirmPay() {
  if (!order.value) return;
  submitting.value = true;
  const no = order.value.outTradeNo!;
  try {
    // 真实微信：先拉起官方收银台；mock 阶段 requestPayment 返回 false（H5/开发态）
    const launched = await payApi.requestWxPayment(order.value.payParams!);
    if (launched) {
      // 真实支付拉起成功 → 轮询服务端订单状态
      uni.navigateTo({ url: `/pages/quiz/pay-result?outTradeNo=${no}&polling=1&name=${encodeURIComponent(name.value)}` });
    } else {
      // mock：进入支付状态页，由「模拟支付成功/失败」驱动
      uni.navigateTo({ url: `/pages/quiz/pay-result?outTradeNo=${no}&name=${encodeURIComponent(name.value)}` });
    }
  } catch (e) {
    // 请求层已提示
  } finally {
    submitting.value = false;
  }
}

onLoad((options) => {
  reportId.value = options?.reportId || '';
  name.value = options?.name || '';
  void createOrder();
});
</script>

<style scoped>
.goods-card { background: linear-gradient(135deg, #fdf4ec, #fff); }
.pay-method .method-row {
  display: flex; align-items: center; gap: 16rpx;
  padding: 24rpx 0 0; font-size: 28rpx;
}
.method-ico { font-size: 40rpx; }
.method-row.active .method-check { color: #d98657; font-weight: 800; font-size: 36rpx; }
.agreement { margin-top: 8rpx; }
.agreement .q-tiny { line-height: 1.7; }
.bottom-bar {
  position: fixed; left: 0; right: 0; bottom: 0;
  padding: 20rpx 30rpx calc(20rpx + env(safe-area-inset-bottom));
  background: #fff; box-shadow: 0 -4rpx 20rpx rgba(90,70,50,.06);
}
.pay-summary { margin-bottom: 16rpx; }
.pay-total { font-size: 40rpx; font-weight: 800; color: #d98657; }
</style>
