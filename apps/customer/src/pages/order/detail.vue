<template>
  <view class="od-page">
    <view v-if="loading && !order" class="od-tip">加载中…</view>

    <template v-else-if="order">
      <view class="od-card od-head" :class="order.status">
        <view class="od-head-top">
          <text class="od-status">{{ statusText(order.status) }}</text>
          <text class="od-type">{{ typeText(order.skuType) }}</text>
        </view>
        <view class="od-title">{{ order.title }}</view>
        <view class="od-amount">{{ money(order.payAmountCent) }}</view>
        <view v-if="order.status === 'pending_payment' && order.expireAt" class="od-head-tip">
          请于 {{ formatTime(order.expireAt) }} 前完成支付，超时订单自动关闭
        </view>
      </view>

      <view class="od-card od-section">
        <view class="od-sec-hd"><view class="od-sec-bar" />订单信息</view>
        <view class="od-row">
          <text class="od-row-k">订单号</text>
          <text class="od-row-v">{{ order.orderNo }}</text>
        </view>
        <view class="od-row">
          <text class="od-row-k">商品类型</text>
          <text class="od-row-v">{{ typeText(order.skuType) }}</text>
        </view>
        <view class="od-row">
          <text class="od-row-k">下单时间</text>
          <text class="od-row-v">{{ formatTime(order.createdAt) }}</text>
        </view>
        <view v-if="order.paidAt" class="od-row">
          <text class="od-row-k">支付时间</text>
          <text class="od-row-v">{{ formatTime(order.paidAt) }}</text>
        </view>
        <view v-if="order.fulfilledAt" class="od-row">
          <text class="od-row-k">完成时间</text>
          <text class="od-row-v">{{ formatTime(order.fulfilledAt) }}</text>
        </view>
        <view class="od-row">
          <text class="od-row-k">商品金额</text>
          <text class="od-row-v">{{ money(order.amountCent) }}</text>
        </view>
        <view v-if="order.discountCent > 0" class="od-row">
          <text class="od-row-k">优惠</text>
          <text class="od-row-v discount">-{{ money(order.discountCent) }}</text>
        </view>
        <view class="od-row total">
          <text class="od-row-k">应付金额</text>
          <text class="od-row-v amount">{{ money(order.payAmountCent) }}</text>
        </view>
      </view>

      <view v-if="order.payments?.length" class="od-card od-section">
        <view class="od-sec-hd"><view class="od-sec-bar" />支付记录</view>
        <view v-for="payment in order.payments" :key="payment.paymentId" class="od-flow">
          <view class="od-flow-main">
            <view class="od-flow-t"><text class="od-flow-ic">💳</text>{{ paymentStatusText(payment.status) }}</view>
            <text class="od-flow-d">{{ payment.provider }} · {{ payment.outTradeNo }}</text>
          </view>
          <view class="od-flow-side">
            <text class="od-flow-amount">{{ money(payment.amountCent) }}</text>
            <text class="od-flow-time">{{ formatTime(payment.createdAt) }}</text>
          </view>
        </view>
      </view>

      <view v-if="order.refunds?.length" class="od-card od-section">
        <view class="od-sec-hd"><view class="od-sec-bar" />退款记录</view>
        <view v-for="refund in order.refunds" :key="refund.refundId" class="od-flow">
          <view class="od-flow-main">
            <view class="od-flow-t"><text class="od-flow-ic">↩️</text>{{ refundStatusText(refund.status) }}</view>
            <text class="od-flow-d">原因：{{ refund.reason }}</text>
            <text v-if="refund.reviewRemark" class="od-flow-d">审核备注：{{ refund.reviewRemark }}</text>
          </view>
          <view class="od-flow-side">
            <text class="od-flow-amount">{{ money(refund.amountCent) }}</text>
            <text class="od-flow-time">{{ formatTime(refund.createdAt) }}</text>
          </view>
        </view>
      </view>

      <view class="od-actions">
        <template v-if="order.status === 'pending_payment'">
          <button class="od-ghost" :disabled="paying" @click="cancelOrder">取消订单</button>
          <button class="od-primary" :loading="paying" @click="payOrder">立即支付</button>
        </template>
        <template v-else-if="order.status === 'paid' || order.status === 'fulfilled'">
          <button v-if="canContact" class="od-ghost" @click="contactCounselor">联系咨询师</button>
          <button class="od-ghost" :disabled="refunding" @click="applyRefund">申请退款</button>
          <button v-if="targetReportId" class="od-primary" @click="goReport">查看报告</button>
        </template>
        <template v-else>
          <button v-if="targetReportId" class="od-primary" @click="goReport">查看报告</button>
        </template>
      </view>

      <text class="od-foot">如对订单有疑问，可在消息中联系咨询师或平台客服</text>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { imApi, orderApi, type OrderDetail } from '../../api/business';
import { loadTokens } from '../../api/http';
import { formatTime, money } from '../../utils/format';

const orderId = ref('');
const order = ref<OrderDetail | null>(null);
const loading = ref(false);
const paying = ref(false);
const refunding = ref(false);

const STATUS_TEXT: Record<string, string> = {
  pending_payment: '待支付',
  paid: '已支付',
  fulfilled: '已完成',
  refunding: '退款中',
  refunded: '已退款',
  cancelled: '已取消',
  closed: '已关闭',
};

const TYPE_TEXT: Record<string, string> = {
  assessment: '测评报告',
  service: '咨询服务',
  membership: '会员权益',
  goods: '好物',
};

const PAYMENT_STATUS: Record<string, string> = {
  pending: '支付处理中',
  success: '支付成功',
  failed: '支付失败',
  refunded: '已退款',
};

const REFUND_STATUS: Record<string, string> = {
  pending: '退款审核中',
  approved: '退款已通过',
  rejected: '退款被驳回',
  processing: '退款处理中',
  success: '退款成功',
  failed: '退款失败',
  manual: '转人工处理',
};

const statusText = (value: string) => STATUS_TEXT[value] ?? value;
const typeText = (value: string) => TYPE_TEXT[value] ?? value;
const paymentStatusText = (value: string) => PAYMENT_STATUS[value] ?? value;
const refundStatusText = (value: string) => REFUND_STATUS[value] ?? value;

const targetReportId = computed(() =>
  order.value && order.value.refType === 'report' && order.value.status !== 'pending_payment'
    ? order.value.refId
    : null,
);
const canContact = computed(() => Boolean(order.value?.counselorId));

async function load() {
  if (!orderId.value) return;
  if (!loadTokens()) {
    uni.navigateTo({
      url: `/pages/login/login?redirect=${encodeURIComponent(`/pages/order/detail?orderId=${orderId.value}`)}`,
    });
    return;
  }
  loading.value = true;
  try {
    order.value = await orderApi.detail(orderId.value);
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

async function payOrder() {
  if (!order.value || paying.value) return;
  paying.value = true;
  try {
    const payment = await orderApi.pay(order.value.orderId);
    // 演示环境：pay() 生成 mock 收银台参数后，直接回调网关模拟微信支付成功
    await orderApi.mockPay({
      outTradeNo: payment.outTradeNo,
      amountCent: payment.amountCent,
      transactionId: `mock_${payment.paymentId}`,
    });
    uni.showToast({ title: '支付成功', icon: 'success' });
    await load();
  } catch {
    // 请求层已提示
  } finally {
    paying.value = false;
  }
}

function cancelOrder() {
  if (!order.value || paying.value) return;
  uni.showModal({
    title: '取消订单',
    content: '确定取消该订单吗？取消后需重新下单。',
    success: async (res) => {
      if (!res.confirm || !order.value) return;
      try {
        await orderApi.cancel(order.value.orderId);
        uni.showToast({ title: '订单已取消', icon: 'none' });
        await load();
      } catch {
        // 请求层已提示
      }
    },
  });
}

function applyRefund() {
  if (!order.value || refunding.value) return;
  uni.showModal({
    title: '申请退款',
    editable: true,
    placeholderText: '请填写退款原因（至少 4 个字）',
    success: async (res) => {
      if (!res.confirm || !order.value) return;
      const reason = (res.content ?? '').trim();
      if (reason.length < 4) {
        uni.showToast({ title: '退款原因至少 4 个字', icon: 'none' });
        return;
      }
      refunding.value = true;
      try {
        await orderApi.refund(order.value.orderId, reason);
        uni.showToast({ title: '退款申请已提交', icon: 'none' });
        await load();
      } catch {
        // 请求层已提示
      } finally {
        refunding.value = false;
      }
    },
  });
}

async function contactCounselor() {
  if (!order.value?.counselorId) return;
  try {
    const session = await imApi.open(order.value.counselorId, order.value.orderId);
    uni.navigateTo({ url: `/pages/message/chat?sessionId=${session.sessionId}` });
  } catch {
    // 请求层已提示
  }
}

function goReport() {
  if (!targetReportId.value) return;
  uni.navigateTo({ url: `/pages/report/detail?reportId=${targetReportId.value}` });
}

onLoad((options) => {
  orderId.value = options?.orderId ?? '';
  void load();
});
</script>

<style scoped>
/* 与通知页 / 咨询会话页同一套：暖米底 + 白卡 + 品牌橙 */
.od-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 24rpx 28rpx 80rpx;
  background: #f6f2ec;
  color: #3a3531;
  font-size: 26rpx;
  line-height: 1.5;
}

.od-tip {
  padding: 120rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #a9a19a;
}

.od-card {
  background: #fff;
  border-radius: 28rpx;
  box-shadow: 0 6rpx 24rpx rgba(90, 70, 50, 0.06);
}

/* 订单头：暖棕渐变 + 右上角柔光，待支付用品牌橙，关闭类用灰棕 */
.od-head {
  position: relative;
  overflow: hidden;
  margin-bottom: 24rpx;
  padding: 36rpx 32rpx;
  background: linear-gradient(135deg, #4b3529, #6d4b37);
  color: #fff;
}

.od-head::after {
  content: '';
  position: absolute;
  top: -120rpx;
  right: -80rpx;
  width: 300rpx;
  height: 300rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
}

.od-head.pending_payment {
  background: linear-gradient(135deg, #d98657, #c26f42);
}

.od-head.cancelled,
.od-head.closed,
.od-head.refunding,
.od-head.refunded {
  background: linear-gradient(135deg, #8d857f, #a79d95);
}

.od-head-top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.od-status {
  padding: 8rpx 20rpx;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.2);
  font-size: 20rpx;
  font-weight: 700;
}

.od-type {
  font-size: 20rpx;
  opacity: 0.86;
}

.od-title {
  position: relative;
  z-index: 1;
  margin-top: 26rpx;
  font-size: 34rpx;
  font-weight: 800;
  line-height: 1.45;
  word-break: break-all;
}

.od-amount {
  position: relative;
  z-index: 1;
  margin-top: 14rpx;
  font-size: 56rpx;
  font-weight: 800;
  letter-spacing: -1rpx;
}

.od-head-tip {
  position: relative;
  z-index: 1;
  margin-top: 16rpx;
  font-size: 20rpx;
  opacity: 0.88;
}

.od-section {
  margin-bottom: 24rpx;
  padding: 28rpx 30rpx;
}

.od-sec-hd {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 10rpx;
  font-size: 28rpx;
  font-weight: 800;
  color: #3a3531;
}

.od-sec-bar {
  width: 6rpx;
  height: 28rpx;
  border-radius: 6rpx;
  background: linear-gradient(180deg, #d98657, #c26f42);
}

.od-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
  padding: 16rpx 0;
  border-bottom: 1rpx solid #f4ede5;
}

.od-row:last-child {
  border-bottom: none;
}

.od-row-k {
  flex: 0 0 auto;
  font-size: 24rpx;
  color: #9a9188;
}

.od-row-v {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  color: #3a3531;
  text-align: right;
  word-break: break-all;
  overflow-wrap: anywhere;
}

.od-row-v.discount {
  color: var(--brand);
}

.od-row.total {
  margin-top: 8rpx;
  padding-top: 22rpx;
  border-top: 2rpx solid #f0e6dc;
}

.od-row-v.amount {
  font-size: 34rpx;
  font-weight: 800;
  color: var(--brand-deep);
}

.od-flow {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20rpx;
  padding: 20rpx 0;
  border-bottom: 1rpx solid #f4ede5;
}

.od-flow:last-child {
  border-bottom: none;
}

.od-flow-main {
  flex: 1;
  min-width: 0;
}

.od-flow-t {
  display: flex;
  align-items: center;
  gap: 10rpx;
  font-size: 26rpx;
  font-weight: 700;
  color: #3a3531;
}

.od-flow-ic {
  font-size: 26rpx;
}

.od-flow-d {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
  color: #9a9188;
  word-break: break-all;
  overflow-wrap: anywhere;
}

.od-flow-side {
  flex: 0 0 auto;
  text-align: right;
}

.od-flow-amount {
  display: block;
  font-size: 26rpx;
  font-weight: 700;
  color: #3a3531;
}

.od-flow-time {
  display: block;
  margin-top: 8rpx;
  font-size: 19rpx;
  color: #b2aaa2;
}

.od-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-top: 8rpx;
  padding: 0 2rpx;
}

.od-ghost,
.od-primary {
  flex: 1 1 200rpx;
  height: 88rpx;
  padding: 0 20rpx;
  margin: 0;
  border-radius: 24rpx;
  font-size: 26rpx;
  line-height: 86rpx;
}

.od-ghost {
  background: #fff;
  border: 1rpx solid #e6d8ca;
  color: #8a7060;
}

.od-primary {
  border: none;
  background: linear-gradient(135deg, #d98657, #c26f42);
  color: #fff;
  font-weight: 700;
  box-shadow: 0 8rpx 24rpx rgba(217, 134, 87, 0.24);
}

.od-ghost::after,
.od-primary::after {
  border: none;
}

.od-ghost[disabled],
.od-primary[disabled] {
  opacity: 0.55;
}

.od-foot {
  display: block;
  margin-top: 32rpx;
  text-align: center;
  font-size: 20rpx;
  color: #b2aaa2;
}
</style>
