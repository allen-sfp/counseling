<template>
  <view class="quiz-page payresult">
    <!-- 处理中 / 成功 / 失败 三态 -->
    <block v-if="state === 'processing'">
      <view class="state-icon processing">⏳</view>
      <text class="state-title">支付处理中</text>
      <text class="state-desc">正在向支付平台确认结果，请勿关闭页面…</text>
    </block>

    <block v-else-if="state === 'success'">
      <view class="state-icon success">✓</view>
      <text class="state-title">支付成功</text>
      <text class="state-desc">完整报告已解锁，可永久查看</text>
      <view class="q-card order-info">
        <view class="q-between"><text class="q-muted">商品</text><text class="q-bold">{{ name }}完整报告</text></view>
        <view class="q-between" style="margin-top:12rpx"><text class="q-muted">支付方式</text><text>微信支付</text></view>
        <view class="q-between" style="margin-top:12rpx"><text class="q-muted">订单号</text><text class="q-tiny">{{ outTradeNo }}</text></view>
      </view>
      <button class="q-btn-primary" @click="goReport">查看完整报告</button>
      <button class="q-btn-ghost back-home" @click="goHome">返回首页</button>
    </block>

    <block v-else-if="state === 'failed'">
      <view class="state-icon failed">!</view>
      <text class="state-title">支付未完成</text>
      <text class="state-desc">{{ failReason }}</text>
      <text class="q-tiny" style="margin-top:12rpx">未扣款、未解锁，可重新支付或返回</text>
      <button class="q-btn-primary" @click="retryPay">重新支付</button>
      <button class="q-btn-ghost back-home" @click="goHome">返回首页</button>
    </block>

    <!-- mock 阶段：模拟支付结果按钮（真实对接后隐藏） -->
    <view v-if="state !== 'success'" class="q-card mock-panel">
      <text class="q-bold">🧪 mock 演示控制</text>
      <text class="q-tiny" style="display:block;margin:8rpx 0 20rpx">真实环境由微信服务端回调解锁，此处仅用于流程演示</text>
      <view class="mock-btns">
        <button class="mock-btn ok" @click="mockPay(true)">模拟支付成功</button>
        <button class="mock-btn no" @click="mockPay(false)">模拟支付失败</button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { payApi } from '../../api/pay';

const outTradeNo = ref('');
const name = ref('心理测评');
const reportId = ref('');
const state = ref<'processing' | 'success' | 'failed'>('processing');
const failReason = ref('支付已取消或未完成');
let pollTimer: ReturnType<typeof setInterval> | null = null;

function stopPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

async function mockPay(success: boolean) {
  stopPolling();
  state.value = 'processing';
  try {
    const r = await payApi.mockConfirm(outTradeNo.value, success);
    if (r.paid || r.unlocked) {
      state.value = 'success';
      if (r.reportId) reportId.value = r.reportId;
    } else {
      state.value = 'failed';
      failReason.value = success ? '支付确认失败，请重试' : '你已取消支付，未产生扣款';
    }
  } catch (e) {
    state.value = 'failed';
    failReason.value = '支付确认异常，请稍后重试';
  }
}

async function pollOrder() {
  try {
    const r = await payApi.queryOrder(outTradeNo.value);
    reportId.value = r.reportId || reportId.value;
    if (r.paid || r.unlocked) {
      stopPolling();
      state.value = 'success';
    }
  } catch { /* 轮询失败继续 */ }
}

function goReport() {
  uni.redirectTo({
    url: `/pages/quiz/report-full?reportId=${reportId.value}&name=${encodeURIComponent(name.value)}`,
  });
}
function goHome() { uni.switchTab({ url: '/pages/index/index' }); }
function retryPay() { uni.navigateBack(); }

onLoad((options) => {
  outTradeNo.value = options?.outTradeNo || '';
  name.value = options?.name || '心理测评';
  if (options?.polling === '1') {
    // 真实支付拉起成功后的轮询路径
    void pollOrder();
    pollTimer = setInterval(() => void pollOrder(), 1500);
    setTimeout(stopPolling, 15000);
  } else {
    state.value = 'processing';
  }
});
</script>

<style scoped>
.payresult { padding: 80rpx 30rpx; text-align: center; }
.state-icon {
  width: 140rpx; height: 140rpx; border-radius: 50%; margin: 20rpx auto 28rpx;
  display: flex; align-items: center; justify-content: center;
  font-size: 72rpx; font-weight: 800; color: #fff;
}
.state-icon.processing { background: linear-gradient(135deg, #e4b46a, #d98657); }
.state-icon.success { background: linear-gradient(135deg, #6e9083, #4f7367); }
.state-icon.failed { background: linear-gradient(135deg, #d98657, #c15749); }
.state-title { display: block; font-size: 40rpx; font-weight: 800; }
.state-desc { display: block; font-size: 26rpx; color: #807870; margin-top: 12rpx; line-height: 1.6; }
.order-info { text-align: left; margin: 40rpx 0; }
.back-home { margin-top: 18rpx; }
.mock-panel { margin-top: 48rpx; text-align: left; background: #fdfaf6; border: 2rpx dashed #e4d5c6; }
.mock-btns { display: flex; gap: 16rpx; }
.mock-btn { flex: 1; height: 76rpx; line-height: 76rpx; border-radius: 16rpx; font-size: 26rpx; font-weight: 700; }
.mock-btn.ok { background: #eaf2ee; color: #4f7367; }
.mock-btn.no { background: #fbeae7; color: #c15749; }
.mock-btn::after { border: none; }
</style>
