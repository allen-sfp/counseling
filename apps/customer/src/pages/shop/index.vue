<template>
  <view class="page">
    <view class="hero">
      <view class="hero-main">
        <text class="hero-t">好物推荐</text>
        <text class="hero-d">心理咨询之外，也照顾你的日常练习</text>
      </view>
      <view class="hero-ico">香</view>
    </view>

    <view class="head-row">
      <text class="head-t">精选好物</text>
      <text class="head-more" @click="goOrders">我的订单 ›</text>
    </view>

    <view v-if="loading" class="tip">加载中…</view>
    <EmptyState
      v-else-if="!goods.length"
      text="好物正在准备中"
      hint="稍后再来看看吧"
    />
    <view v-for="item in goods" :key="item.skuId" class="goods-card">
      <view class="art">
        <text class="art-tag">冥想练习搭子</text>
        <text class="art-word">香</text>
      </view>
      <view class="goods-main">
        <text class="goods-t">{{ item.name }}</text>
        <text class="goods-d">{{ item.description || '为冥想练习营造安静的仪式感' }}</text>
        <view class="goods-tags">
          <text class="tag">天然香材</text>
          <text class="tag">静心助眠</text>
        </view>
        <view class="goods-foot">
          <view class="price-wrap">
            <text class="price">{{ money(item.priceCent) }}</text>
            <text v-if="item.originalPriceCent" class="price-old">{{ money(item.originalPriceCent) }}</text>
          </view>
          <button class="buy-btn" :disabled="buying" @click="buy(item)">立即购买</button>
        </view>
      </view>
    </view>

    <view class="notice">
      <text class="notice-t">购买说明</text>
      <text class="notice-d">
        好物由平台精选合作方提供，下单与支付复用平台订单体系。支付成功后可在「我的订单」查看进度，如遇质量问题可申请退款。
      </text>
      <text class="notice-link" @click="goMallAgreement">《好物购买须知》</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import EmptyState from '../../components/EmptyState.vue';
import { catalogApi, orderApi, type Sku } from '../../api/business';
import { loadTokens } from '../../api/http';
import { idempotencyKey, money } from '../../utils/format';
import { track } from '../../utils/track';

const loading = ref(false);
const buying = ref(false);
const goods = ref<Sku[]>([]);

async function loadGoods() {
  loading.value = true;
  try {
    const skus = await catalogApi.skus();
    goods.value = skus.filter((item) => item.type === 'goods');
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

function goLogin() {
  uni.navigateTo({
    url: `/pages/login/login?redirect=${encodeURIComponent('/pages/shop/index')}`,
  });
}

function goOrders() {
  if (!loadTokens()) {
    goLogin();
    return;
  }
  uni.navigateTo({ url: '/pages/order/index' });
}

function goMallAgreement() {
  uni.navigateTo({ url: '/pages/agreement/index?type=mall' });
}

async function buy(item: Sku) {
  if (!loadTokens()) {
    goLogin();
    return;
  }
  if (buying.value) return;
  buying.value = true;
  try {
    const order = await orderApi.create({
      skuId: item.skuId,
      idempotencyKey: idempotencyKey('goods'),
    });
    track('goods_order_click', { skuId: item.skuId }, 'shop');
    uni.navigateTo({ url: `/pages/order/detail?orderId=${order.orderId}` });
  } catch {
    // 请求层已提示
  } finally {
    buying.value = false;
  }
}

onShow(() => {
  void loadGoods();
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 28rpx 28rpx 60rpx;
}

.hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 36rpx 32rpx;
  border-radius: 24rpx;
  background: linear-gradient(135deg, #3ec7a6, #2aa88c);
  color: #fff;
  box-shadow: 0 16rpx 36rpx rgba(52, 195, 162, 0.28);
}

.hero-main {
  flex: 1;
  min-width: 0;
}

.hero-t {
  display: block;
  font-size: 38rpx;
  font-weight: 700;
}

.hero-d {
  display: block;
  margin-top: 10rpx;
  font-size: 23rpx;
  color: rgba(255, 255, 255, 0.9);
}

.hero-ico {
  width: 96rpx;
  height: 96rpx;
  flex: 0 0 96rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.22);
  font-size: 42rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 36rpx 4rpx 20rpx;
}

.head-t {
  font-size: 30rpx;
  font-weight: 700;
  color: #22302c;
}

.head-more {
  font-size: 22rpx;
  color: #98a19d;
}

.tip {
  padding: 80rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #9aa5a1;
}

.goods-card {
  display: flex;
  gap: 24rpx;
  padding: 24rpx;
  background: #fff;
  border-radius: 20rpx;
  margin-bottom: 20rpx;
}

.art {
  position: relative;
  width: 210rpx;
  height: 230rpx;
  flex: 0 0 210rpx;
  border-radius: 16rpx;
  background: linear-gradient(160deg, #c9f4e6, #9fe6d3 60%, #7fd9c2);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.art-tag {
  font-size: 17rpx;
  color: #2f8f74;
  background: rgba(255, 255, 255, 0.7);
  padding: 3rpx 12rpx;
  border-radius: 14rpx;
}

.art-word {
  margin-top: 8rpx;
  font-size: 86rpx;
  font-weight: 700;
  color: #fff;
  text-shadow: 0 4rpx 10rpx rgba(26, 120, 92, 0.3);
  line-height: 1.2;
}

.goods-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.goods-t {
  font-size: 32rpx;
  font-weight: 700;
  color: #22302c;
}

.goods-d {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: #8a9490;
  line-height: 1.6;
}

.goods-tags {
  display: flex;
  gap: 12rpx;
  margin-top: 12rpx;
}

.tag {
  font-size: 20rpx;
  color: #2aa88c;
  background: #e5f8f1;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
}

.goods-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 18rpx;
}

.price-wrap {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
}

.price {
  font-size: 36rpx;
  font-weight: 700;
  color: #e8703a;
}

.price-old {
  font-size: 21rpx;
  color: #b0b8b4;
  text-decoration: line-through;
}

.buy-btn {
  margin: 0;
  height: 64rpx;
  line-height: 64rpx;
  padding: 0 30rpx;
  border-radius: 32rpx;
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
}

.buy-btn::after {
  border: none;
}

.buy-btn[disabled] {
  opacity: 0.6;
}

.notice {
  margin-top: 24rpx;
  padding: 28rpx;
  border-radius: 18rpx;
  background: #fff;
}

.notice-t {
  display: block;
  font-size: 26rpx;
  font-weight: 700;
  color: #22302c;
}

.notice-d {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: #8a9490;
  line-height: 1.8;
}

.notice-link {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  color: #2aa88c;
}
</style>
