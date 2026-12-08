<template>
  <view class="quiz-page unlock">
    <view class="q-hd">
      <text class="q-hd-back" @click="uni.navigateBack()">‹</text>
      <text class="q-hd-title">解锁完整报告</text>
    </view>

    <view class="q-card preview-card">
      <text class="q-bold">{{ name || '心理测评' }} · 完整报告</text>
      <text class="q-muted" style="display:block;margin-top:12rpx;line-height:1.7">
        解锁后可查看：维度深度解读、成因分析、可操作建议、PDF 报告，并可获得专业咨询引导。
      </text>
    </view>

    <!-- 每周免费额度 -->
    <view class="q-card option-card" @click="unlockWithQuota">
      <view class="q-between">
        <view class="q-row">
          <view class="opt-ico quota">🎁</view>
          <view>
            <text class="q-bold">用每周免费额度</text>
            <text class="q-muted" style="display:block;margin-top:4rpx">本周剩余 {{ quota?.remain ?? '--' }} 次</text>
          </view>
        </view>
        <text class="q-pill">免费</text>
      </view>
    </view>

    <!-- 看视频补额度（趣味层激励，专业层谨慎使用） -->
    <view class="q-card option-card" @click="watchVideo">
      <view class="q-between">
        <view class="q-row">
          <view class="opt-ico video">▶️</view>
          <view>
            <text class="q-bold">看视频得额度</text>
            <text class="q-muted" style="display:block;margin-top:4rpx">观看激励视频 +1 次额度</text>
          </view>
        </view>
        <text class="q-pill">免费</text>
      </view>
    </view>

    <!-- 微信支付买断 -->
    <view class="q-card option-card pay-option" @click="goPayOrder">
      <view class="q-between">
        <view class="q-row">
          <view class="opt-ico pay">💳</view>
          <view>
            <text class="q-bold">微信支付买断</text>
            <text class="q-muted" style="display:block;margin-top:4rpx">一次付费 · 永久保存 · 不限次查看</text>
          </view>
        </view>
        <text class="price">¥9.9</text>
      </view>
    </view>

    <view class="q-card q-center safety">
      <text class="q-tiny">作答与分数始终免费 · 虚拟报告一经解锁不支持无理由退款 · 高风险结果全程不进入支付链路</text>
    </view>

    <button class="q-btn-ghost rule-btn" @click="goRules">解锁规则说明</button>

    <!-- 看视频模拟（mock 阶段用确认弹窗替代真实激励视频） -->
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import { quizApi, mockRewardReceipt, type QuotaData } from '../../api/quiz';

const reportId = ref('');
const name = ref('');
const quota = ref<QuotaData | null>(null);

async function loadQuota() {
  try {
    quota.value = await quizApi.quota();
  } catch { quota.value = null; }
}

async function unlockWithQuota() {
  try {
    const r = await quizApi.unlockByQuota(reportId.value);
    if (r.unlocked) {
      uni.showToast({ title: '解锁成功', icon: 'success' });
      setTimeout(() => {
        uni.navigateTo({ url: `/pages/quiz/report-full?reportId=${reportId.value}&name=${encodeURIComponent(name.value)}` });
      }, 500);
    }
  } catch (e) {
    // 额度用完 → 引导支付
    uni.showModal({
      title: '本周免费额度已用完',
      content: '你可以看视频获得额度，或用微信支付 ¥9.9 买断这份报告。',
      confirmText: '去支付',
      cancelText: '看视频',
      success: (r) => {
        if (r.confirm) goPayOrder();
        else watchVideo();
      },
    });
  }
}

function watchVideo() {
  uni.showModal({
    title: '看视频得额度',
    content: 'mock 演示：点击下方「模拟看完」获得 1 次额度（真实环境接入激励视频回调）。',
    confirmText: '模拟看完',
    cancelText: '取消',
    success: async (r) => {
      if (!r.confirm) return;
      try {
        await quizApi.rewardQuota(mockRewardReceipt('video'), 'video');
        await loadQuota();
        uni.showToast({ title: '额度 +1', icon: 'success' });
      } catch { /* 请求层已提示 */ }
    },
  });
}

function goPayOrder() {
  uni.navigateTo({
    url: `/pages/quiz/pay-order?reportId=${reportId.value}&name=${encodeURIComponent(name.value)}`,
  });
}

function goRules() {
  uni.showModal({
    title: '完整报告解锁规则',
    content: '每周提供 3 次免费额度解锁完整报告；看视频/分享可额外获得额度；额度用完后可微信支付 ¥9.9 买断单份报告，一次付费永久保存。高风险结果不消耗额度、不进入支付链路。',
    showCancel: false,
  });
}

onLoad((options) => {
  reportId.value = options?.reportId || '';
  name.value = options?.name || '';
});
onShow(() => { void loadQuota(); });
</script>

<style scoped>
.preview-card { background: linear-gradient(135deg, #fdf4ec, #fff); }
.option-card { padding: 28rpx 30rpx; }
.opt-ico {
  width: 80rpx; height: 80rpx; border-radius: 20rpx; flex: 0 0 80rpx;
  display: flex; align-items: center; justify-content: center; font-size: 40rpx;
}
.opt-ico.quota { background: #f8ede3; }
.opt-ico.video { background: #eaf2ee; }
.opt-ico.pay { background: #fdf4ec; }
.price { font-size: 36rpx; font-weight: 800; color: #d98657; }
.pay-option { border: 2rpx solid #f0d9c6; }
.safety { margin-top: 12rpx; }
.safety .q-tiny { line-height: 1.7; }
.rule-btn { width: 100%; margin-top: 8rpx; }
</style>
