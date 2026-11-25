<template>
  <view class="mine">
    <!-- 绿色资料卡（C7-01） -->
    <view class="hero">
      <view class="hero-top">
        <view class="gear" @click="goSettings" />
      </view>
      <view class="profile" @click="onProfileClick">
        <image v-if="user?.avatarUrl" class="avatar" :src="user.avatarUrl" mode="aspectFill" />
        <view v-else class="avatar">
          <view class="silhouette-head" />
          <view class="silhouette-body" />
        </view>
        <view class="p-main">
          <text class="p-name">{{ displayName }}</text>
          <text class="p-sub">{{ meetText }}</text>
        </view>
      </view>
    </view>

    <!-- 四快捷入口（C7-02） -->
    <view class="quick-card">
      <view v-for="item in QUICK" :key="item.key" class="quick" @click="handleQuick(item.key)">
        <view class="quick-ico" :class="item.key">
          <text class="quick-glyph">{{ item.glyph }}</text>
        </view>
        <text class="quick-label">{{ item.label }}</text>
      </view>
    </view>

    <!-- 我的订单（C7-03） -->
    <view class="panel">
      <view class="panel-head">
        <text class="panel-t">我的订单</text>
        <text class="panel-more" @click="goOrders">全部 ›</text>
      </view>
      <view class="order-grid">
        <view v-for="item in ORDERS" :key="item.key" class="order-item" @click="handleOrder(item.key)">
          <view class="order-ico">{{ item.glyph }}</view>
          <text class="order-label">{{ item.label }}</text>
        </view>
      </view>
    </view>

    <!-- 好物推荐（C8） -->
    <view class="panel">
      <view class="panel-head">
        <text class="panel-t">好物推荐</text>
      </view>
      <view class="goods-row">
        <view class="goods-tile teal" @click="goShop">
          <view class="goods-ico">
            <text class="goods-glyph">香</text>
          </view>
          <view class="goods-main">
            <text class="goods-t">冥想专用香</text>
            <text class="goods-d">告别焦虑内耗</text>
          </view>
        </view>
        <view class="goods-tile orange" @click="goOrders">
          <view class="goods-ico">
            <text class="goods-glyph">单</text>
          </view>
          <view class="goods-main">
            <text class="goods-t">我的订单</text>
            <text class="goods-d">查看全部</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 其他工具（C7-04） -->
    <view class="panel">
      <text class="panel-t tools-t">其他工具</text>
      <view v-for="item in TOOLS" :key="item.key" class="tool-row" @click="handleTool(item.key)">
        <text class="tool-label">{{ item.label }}</text>
        <text class="tool-arrow">›</text>
      </view>
    </view>

    <view class="foot">
      <text class="tiny">拾光心理 v0.1.0 · 心理咨询不替代医疗诊断</text>
      <text class="tiny">如遇紧急危机，请拨打 24 小时心理援助热线 12356</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { customerAuthApi, type MeView } from '../../api/auth';
import { loadTokens } from '../../api/http';

const QUICK = [
  { key: 'live', label: '直播日历', glyph: '播' },
  { key: 'offline', label: '离线学习', glyph: '离' },
  { key: 'records', label: '学习记录', glyph: '记' },
  { key: 'circle', label: '我的学习圈', glyph: '圈' },
];

const ORDERS = [
  { key: 'order', label: '订单', glyph: '单' },
  { key: 'express', label: '快递', glyph: '递' },
  { key: 'invoice', label: '发票', glyph: '票' },
  { key: 'agreement', label: '协议', glyph: '协' },
];

const TOOLS = [
  { key: 'exam', label: '报考入口' },
  { key: 'contact', label: '联系我们' },
  { key: 'balance', label: '我的余额' },
  { key: 'realname', label: '实名认证' },
];

const user = ref<MeView | null>(null);

const displayName = computed(() =>
  user.value ? user.value.nickname || '拾光来访者' : '登录 / 注册',
);

const meetText = computed(() => {
  if (!user.value) return '登录后记录你的每一次成长';
  const date = new Date(user.value.createdAt);
  if (Number.isNaN(date.getTime())) return '拾光心理与你相识';
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日拾光心理与你相识`;
});

onShow(async () => {
  if (!loadTokens()) {
    user.value = null;
    return;
  }
  try {
    user.value = await customerAuthApi.me();
  } catch {
    user.value = null;
  }
});

function onProfileClick() {
  if (user.value) {
    uni.navigateTo({ url: '/pages/settings/index' });
    return;
  }
  goLogin();
}

function goLogin() {
  uni.navigateTo({
    url: `/pages/login/login?redirect=${encodeURIComponent('/pages/mine/mine')}`,
  });
}

function goSettings() {
  uni.navigateTo({ url: '/pages/settings/index' });
}

function goOrders() {
  go('/pages/order/index');
}

function goShop() {
  uni.navigateTo({ url: '/pages/shop/index' });
}

function go(url: string) {
  if (!loadTokens()) {
    goLogin();
    return;
  }
  uni.navigateTo({ url });
}

function goEmpty(title: string, hint: string) {
  uni.navigateTo({
    url: `/pages/generic/empty?title=${encodeURIComponent(title)}&hint=${encodeURIComponent(hint)}`,
  });
}

function handleQuick(key: string) {
  if (key === 'live') {
    goEmpty('直播日历', '还没有安排的直播课，敬请期待');
  } else if (key === 'offline') {
    goEmpty('离线学习', '小程序端可直接在线学习，离线包即将上线');
  } else if (key === 'records') {
    go('/pages/learning/records');
  } else {
    goEmpty('我的学习圈', '学习圈正在筹备中，敬请期待');
  }
}

function handleOrder(key: string) {
  if (key === 'order') {
    goOrders();
  } else if (key === 'express') {
    goEmpty('快递信息', '购买实物商品并发货后，可在这里查看物流');
  } else if (key === 'invoice') {
    goEmpty('发票', '开票功能即将上线，可联系客服协助处理');
  } else {
    uni.navigateTo({ url: '/pages/agreement/index?type=user' });
  }
}

function handleTool(key: string) {
  if (key === 'contact') {
    uni.showModal({
      title: '联系我们',
      content:
        '全国心理援助热线：12356（24 小时）\n平台客服：400-800-12356（9:00-21:00）\n如遇紧急情况，请立即拨打 110 / 120。',
      showCancel: false,
      confirmText: '我知道了',
    });
  } else if (key === 'exam') {
    goEmpty('报考入口', '心理咨询师考试报考通道即将开放');
  } else if (key === 'balance') {
    go('/pages/generic/empty?title=' + encodeURIComponent('我的余额') + '&hint=' + encodeURIComponent('当前余额 ¥0.00，充值功能即将上线'));
  } else {
    go('/pages/generic/empty?title=' + encodeURIComponent('实名认证') + '&hint=' + encodeURIComponent('实名认证功能即将上线'));
  }
}
</script>

<style scoped>
.mine {
  min-height: 100vh;
  padding-bottom: 50rpx;
}

/* ---- 绿色资料卡 ---- */
.hero {
  padding: calc(var(--status-bar-height) + 16rpx) 32rpx 112rpx;
  background: linear-gradient(170deg, #3ec7a6 0%, #2fbfa2 55%, #2aa88c 100%);
}

/* #ifdef MP-WEIXIN */
/* 微信小程序右上角胶囊避让：齿轮下移到胶囊下方 */
.hero {
  padding-top: calc(var(--status-bar-height) + 100rpx);
}
/* #endif */

.hero-top {
  display: flex;
  justify-content: flex-end;
  height: 64rpx;
}

.gear {
  position: relative;
  width: 52rpx;
  height: 52rpx;
  border-radius: 50%;
  border: 4rpx solid rgba(255, 255, 255, 0.92);
}

.gear::before {
  content: '';
  position: absolute;
  left: 12rpx;
  top: 12rpx;
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  border: 4rpx solid rgba(255, 255, 255, 0.92);
}

.gear::after {
  content: '';
  position: absolute;
  left: 20rpx;
  top: -9rpx;
  width: 8rpx;
  height: 8rpx;
  border-radius: 50%;
  background: #fff;
  box-shadow:
    0 58rpx 0 #fff,
    -22rpx 32rpx 0 #fff,
    30rpx 32rpx 0 #fff;
}

.profile {
  display: flex;
  align-items: center;
  gap: 30rpx;
  margin-top: 24rpx;
}

.avatar {
  position: relative;
  width: 132rpx;
  height: 132rpx;
  flex: 0 0 132rpx;
  border-radius: 50%;
  background: #fff;
  overflow: hidden;
  border: 4rpx solid rgba(255, 255, 255, 0.55);
}

.silhouette-head {
  position: absolute;
  left: 50%;
  top: 24rpx;
  transform: translateX(-50%);
  width: 46rpx;
  height: 46rpx;
  border-radius: 50%;
  background: #c9d3d0;
}

.silhouette-body {
  position: absolute;
  left: 50%;
  bottom: 12rpx;
  transform: translateX(-50%);
  width: 84rpx;
  height: 54rpx;
  border-radius: 42rpx 42rpx 8rpx 8rpx;
  background: #c9d3d0;
}

.p-main {
  flex: 1;
  min-width: 0;
}

.p-name {
  display: block;
  font-size: 44rpx;
  font-weight: 700;
  color: #fff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.p-sub {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.85);
}

/* ---- 快捷入口 ---- */
.quick-card {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  margin: -88rpx 24rpx 24rpx;
  padding: 32rpx 12rpx;
  background: #fff;
  border-radius: 20rpx;
  box-shadow: 0 10rpx 30rpx rgba(31, 76, 66, 0.08);
}

.quick {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 25%;
}

.quick-ico {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.quick-ico.live {
  background: linear-gradient(140deg, #b79bf2, #8f6bed);
}

.quick-ico.offline {
  background: linear-gradient(140deg, #f79b96, #ef6f6a);
}

.quick-ico.records {
  background: linear-gradient(140deg, #8cb8f7, #5f93e8);
}

.quick-ico.circle {
  background: linear-gradient(140deg, #7fdcc8, #3ec3a8);
}

.quick-glyph {
  font-size: 36rpx;
  font-weight: 700;
  color: #fff;
}

.quick-label {
  margin-top: 14rpx;
  font-size: 22rpx;
  color: #5f6b66;
}

/* ---- 通用面板 ---- */
.panel {
  margin: 0 24rpx 24rpx;
  padding: 30rpx;
  background: #fff;
  border-radius: 20rpx;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-t {
  font-size: 30rpx;
  font-weight: 700;
  color: #22302c;
}

.panel-more {
  font-size: 22rpx;
  color: #98a19d;
}

/* ---- 订单 ---- */
.order-grid {
  display: flex;
  justify-content: space-between;
  margin-top: 28rpx;
}

.order-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 25%;
}

.order-ico {
  width: 76rpx;
  height: 76rpx;
  border: 2rpx solid #33414f;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  color: #33414f;
  background: #fbfcfc;
}

.order-label {
  margin-top: 14rpx;
  font-size: 22rpx;
  color: #5f6b66;
}

/* ---- 好物推荐 ---- */
.goods-row {
  display: flex;
  gap: 18rpx;
  margin-top: 24rpx;
}

.goods-tile {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 22rpx 20rpx;
  border-radius: 16rpx;
}

.goods-tile.teal {
  background: #e8f8f3;
}

.goods-tile.orange {
  background: #fdf3e7;
}

.goods-ico {
  width: 72rpx;
  height: 72rpx;
  flex: 0 0 72rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #5ed0b3;
}

.goods-tile.orange .goods-ico {
  background: #f0a04b;
}

.goods-glyph {
  font-size: 30rpx;
  font-weight: 700;
  color: #fff;
}

.goods-main {
  flex: 1;
  min-width: 0;
}

.goods-t {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: #22302c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.goods-d {
  display: block;
  margin-top: 6rpx;
  font-size: 21rpx;
  color: #8a9490;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---- 其他工具 ---- */
.tools-t {
  display: block;
  margin-bottom: 8rpx;
}

.tool-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 0;
  border-bottom: 1rpx solid #f3f5f4;
}

.tool-row:last-child {
  border-bottom: none;
  padding-bottom: 8rpx;
}

.tool-label {
  font-size: 28rpx;
  color: #22302c;
}

.tool-arrow {
  font-size: 34rpx;
  color: #c3cbc7;
}

/* ---- 页脚 ---- */
.foot {
  margin-top: 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.tiny {
  font-size: 20rpx;
  color: #a3aca8;
}
</style>
