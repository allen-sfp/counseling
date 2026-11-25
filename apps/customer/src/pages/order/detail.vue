<template>
  <view class="page">
    <view v-if="loading && !order" class="tip">加载中…</view>
    <template v-else-if="order">
      <view class="card head" :class="order.status">
        <text class="head-status">{{ statusText(order.status) }}</text>
        <text class="head-title">{{ order.title }}</text>
        <text class="head-amount">{{ money(order.payAmountCent) }}</text>
        <text v-if="order.status === 'pending_payment' && order.expireAt" class="head-tip">
          请于 {{ formatTime(order.expireAt) }} 前完成支付，超时订单自动关闭
        </text>
      </view>

      <view class="card">
        <text class="card-t">订单信息</text>
        <view class="row">
          <text class="row-k">订单号</text>
          <text class="row-v">{{ order.orderNo }}</text>
        </view>
        <view class="row">
          <text class="row-k">商品类型</text>
          <text class="row-v">{{ typeText(order.skuType) }}</text>
        </view>
        <view class="row">
          <text class="row-k">下单时间</text>
          <text class="row-v">{{ formatTime(order.createdAt) }}</text>
        </view>
        <view v-if="order.paidAt" class="row">
          <text class="row-k">支付时间</text>
          <text class="row-v">{{ formatTime(order.paidAt) }}</text>
        </view>
        <view v-if="order.fulfilledAt" class="row">
          <text class="row-k">完成时间</text>
          <text class="row-v">{{ formatTime(order.fulfilledAt) }}</text>
        </view>
        <view class="row">
          <text class="row-k">商品金额</text>
          <text class="row-v">{{ money(order.amountCent) }}</text>
        </view>
        <view v-if="order.discountCent > 0" class="row">
          <text class="row-k">优惠</text>
          <text class="row-v discount">-{{ money(order.discountCent) }}</text>
        </view>
        <view class="row total">
          <text class="row-k">应付金额</text>
          <text class="row-v amount">{{ money(order.payAmountCent) }}</text>
        </view>
      </view>

      <view v-if="order.payments?.length" class="card">
        <text class="card-t">支付记录</text>
        <view v-for="payment in order.payments" :key="payment.paymentId" class="flow">
          <view class="flow-main">
            <text class="flow-t">{{ paymentStatusText(payment.status) }}</text>
            <text class="flow-d">{{ payment.provider }} · {{ payment.outTradeNo }}</text>
          </view>
          <view class="flow-side">
            <text class="flow-amount">{{ money(payment.amountCent) }}</text>
            <text class="flow-time">{{ formatTime(payment.createdAt) }}</text>
          </view>
        </view>
      </view>

      <view v-if="order.refunds?.length" class="card">
        <text class="card-t">退款记录</text>
        <view v-for="refund in order.refunds" :key="refund.refundId" class="flow">
          <view class="flow-main">
            <text class="flow-t">{{ refundStatusText(refund.status) }}</text>
            <text class="flow-d">原因：{{ refund.reason }}</text>
            <text v-if="refund.reviewRemark" class="flow-d">审核备注：{{ refund.reviewRemark }}</text>
          </view>
          <view class="flow-side">
            <text class="flow-amount">{{ money(refund.amountCent) }}</text>
            <text class="flow-time">{{ formatTime(refund.createdAt) }}</text>
          </view>
        </view>
      </view>

      <view class="actions">
        <template v-if="order.status === 'pending_payment'">
          <button class="ghost-btn" :disabled="paying" @click="cancelOrder">取消订单</button>
          <button class="btn-primary pay-btn" :loading="paying" @click="payOrder">立即支付</button>
        </template>
        <template v-else-if="order.status === 'paid' || order.status === 'fulfilled'">
          <button v-if="canContact" class="ghost-btn" @click="contactCounselor">联系咨询师</button>
          <button class="ghost-btn" :disabled="refunding" @click="applyRefund">申请退款</button>
          <button v-if="targetReportId" class="btn-primary pay-btn" @click="goReport">查看报告</button>
        </template>
        <template v-else>
          <button v-if="targetReportId" class="btn-primary pay-btn" @click="goReport">查看报告</button>
        </template>
      </view>

      <text class="foot">如对订单有疑问，可在消息中联系咨询师或平台客服</text>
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
.page {
  min-height: 100vh;
  padding: 24rpx 40rpx 80rpx;
}

.tip {
  padding: 100rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #98a19d;
}

.head {
  background: linear-gradient(135deg, #2f9e85, #6fdcc2);
  color: #fff;
}

.head.pending_payment {
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
}

.head.cancelled,
.head.closed {
  background: linear-gradient(135deg, #8a9490, #98a19d);
}

.head-status {
  display: block;
  font-size: 24rpx;
  opacity: 0.9;
}

.head-title {
  display: block;
  margin-top: 12rpx;
  font-size: 34rpx;
  font-weight: 700;
}

.head-amount {
  display: block;
  margin-top: 16rpx;
  font-size: 52rpx;
  font-weight: 700;
}

.head-tip {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  opacity: 0.9;
}

.card-t {
  display: block;
  font-size: 30rpx;
  font-weight: 700;
  margin-bottom: 16rpx;
}

.row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12rpx 0;
}

.row-k {
  font-size: 26rpx;
  color: #7c8783;
}

.row-v {
  font-size: 26rpx;
  color: #22302c;
  max-width: 440rpx;
  text-align: right;
  word-break: break-all;
}

.row-v.discount {
  color: #2fb99b;
}

.row.total {
  margin-top: 8rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid #f1f4f3;
}

.row-v.amount {
  font-size: 32rpx;
  font-weight: 700;
  color: #2fb99b;
}

.flow {
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
  padding: 18rpx 0;
  border-bottom: 1rpx solid #f1f4f3;
}

.flow:last-child {
  border-bottom: none;
}

.flow-main {
  flex: 1;
  min-width: 0;
}

.flow-t {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
}

.flow-d {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: #98a19d;
  word-break: break-all;
}

.flow-side {
  flex: 0 0 auto;
  text-align: right;
}

.flow-amount {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: #22302c;
}

.flow-time {
  display: block;
  margin-top: 6rpx;
  font-size: 20rpx;
  color: #98a19d;
}

.actions {
  margin-top: 32rpx;
  display: flex;
  gap: 20rpx;
}

.ghost-btn {
  flex: 1;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 22rpx;
  background: #fff;
  color: #7c8783;
  font-size: 26rpx;
}

.ghost-btn::after {
  border: none;
}

.pay-btn {
  flex: 1.4;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 28rpx;
}

.foot {
  display: block;
  margin-top: 32rpx;
  text-align: center;
  font-size: 20rpx;
  color: #98a19d;
}
</style>
