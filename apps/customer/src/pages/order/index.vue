<template>
  <view class="page">
    <scroll-view class="tabs" scroll-x :show-scrollbar="false">
      <view
        v-for="tab in tabs"
        :key="tab.value"
        class="tab"
        :class="{ active: status === tab.value }"
        @click="switchTab(tab.value)"
      >
        {{ tab.label }}
      </view>
    </scroll-view>

    <view v-if="loading && !orders.length" class="tip">加载中…</view>
    <template v-else>
      <view v-if="!orders.length" class="empty">
        <text class="empty-t">暂无相关订单</text>
        <text class="empty-d">预约咨询或解锁测评报告后，可在这里查看订单</text>
        <button class="btn-primary empty-btn" @click="goHome">去逛逛</button>
      </view>

      <view v-for="order in orders" :key="order.orderId" class="card order" @click="open(order)">
        <view class="order-head">
          <text class="order-title">{{ order.title }}</text>
          <text class="order-status" :class="order.status">{{ statusText(order.status) }}</text>
        </view>
        <text class="order-no">订单号 {{ order.orderNo }}</text>
        <view class="order-meta">
          <text class="order-time">{{ formatTime(order.createdAt) }}</text>
          <text class="order-amount">{{ money(order.payAmountCent) }}</text>
        </view>
        <view class="order-foot">
          <text class="type-tag">{{ typeText(order.skuType) }}</text>
          <view class="ops">
            <text v-if="order.status === 'pending_payment'" class="op primary">去支付</text>
            <text v-else class="op">查看详情 ›</text>
          </view>
        </view>
      </view>

      <view v-if="orders.length && hasMore" class="more" @click="loadMore">
        {{ loading ? '加载中…' : '加载更多' }}
      </view>
      <view v-else-if="orders.length" class="more dim">没有更多了</view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { orderApi, type Order } from '../../api/business';
import { loadTokens } from '../../api/http';
import { formatTime, money } from '../../utils/format';

const tabs = [
  { label: '全部', value: '' },
  { label: '待支付', value: 'pending_payment' },
  { label: '已支付', value: 'paid' },
  { label: '已完成', value: 'fulfilled' },
  { label: '退款中', value: 'refunding' },
  { label: '已退款', value: 'refunded' },
  { label: '已取消', value: 'cancelled' },
];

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

const status = ref('');
const orders = ref<Order[]>([]);
const page = ref(1);
const pageSize = 10;
const total = ref(0);
const loading = ref(false);

const hasMore = () => orders.value.length < total.value;

const statusText = (value: string) => STATUS_TEXT[value] ?? value;
const typeText = (value: string) => TYPE_TEXT[value] ?? value;

async function load(reset = false) {
  if (loading.value) return;
  loading.value = true;
  try {
    const result = await orderApi.list({
      status: status.value || undefined,
      page: reset ? 1 : page.value,
      pageSize,
    });
    if (reset) {
      page.value = 1;
      orders.value = result.items;
    } else {
      orders.value = [...orders.value, ...result.items];
    }
    total.value = result.total;
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

function switchTab(value: string) {
  if (status.value === value) return;
  status.value = value;
  orders.value = [];
  total.value = 0;
  page.value = 1;
  void load(true);
}

function loadMore() {
  if (loading.value || !hasMore()) return;
  page.value += 1;
  void load(false);
}

function open(order: Order) {
  uni.navigateTo({ url: `/pages/order/detail?orderId=${order.orderId}` });
}

function goHome() {
  uni.switchTab({ url: '/pages/index/index' });
}

onShow(() => {
  if (!loadTokens()) {
    uni.navigateTo({ url: `/pages/login/login?redirect=${encodeURIComponent('/pages/order/index')}` });
    return;
  }
  void load(true);
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 24rpx 40rpx 80rpx;
}

.tabs {
  display: flex;
  white-space: nowrap;
  margin-bottom: 8rpx;
}

.tab {
  display: inline-flex;
  padding: 12rpx 28rpx;
  margin-right: 16rpx;
  border-radius: 40rpx;
  background: #fff;
  color: #7c8783;
  font-size: 24rpx;
}

.tab.active {
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
  color: #fff;
  font-weight: 600;
}

.tip {
  padding: 100rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #98a19d;
}

.empty {
  margin-top: 120rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-t {
  font-size: 30rpx;
  font-weight: 600;
}

.empty-d {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #98a19d;
}

.empty-btn {
  margin-top: 36rpx;
  width: 320rpx;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
}

.order {
  margin-top: 24rpx;
}

.order-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
}

.order-title {
  flex: 1;
  font-size: 30rpx;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-status {
  flex: 0 0 auto;
  font-size: 22rpx;
  color: #2f9e85;
  background: #e8f8f3;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
}

.order-status.pending_payment {
  color: #2fb99b;
  background: #e8f8f3;
}

.order-status.refunding,
.order-status.refunded {
  color: #c15749;
  background: #fbeae7;
}

.order-status.cancelled,
.order-status.closed {
  color: #98a19d;
  background: #f1f4f3;
}

.order-no {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.order-meta {
  margin-top: 16rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.order-time {
  font-size: 22rpx;
  color: #98a19d;
}

.order-amount {
  font-size: 32rpx;
  font-weight: 700;
  color: #2fb99b;
}

.order-foot {
  margin-top: 18rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid #f1f4f3;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.type-tag {
  font-size: 20rpx;
  color: #7c8783;
  background: #f1f4f3;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

.ops {
  display: flex;
  gap: 16rpx;
}

.op {
  font-size: 24rpx;
  color: #98a19d;
}

.op.primary {
  color: #fff;
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
  padding: 10rpx 28rpx;
  border-radius: 32rpx;
  font-weight: 600;
}

.more {
  margin-top: 28rpx;
  text-align: center;
  font-size: 24rpx;
  color: #7c8783;
}

.more.dim {
  color: #98a19d;
}
</style>
