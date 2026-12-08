<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-back" @tap="go('T07')">‹</text><view class="hd-title">解锁完整报告</view><view class="hd-sub">{{ quizName }}</view></view>
        <view class="info-box">✨ 分数你已经免费看到了。完整报告含维度分析、成因说明与个性化建议，帮你真正读懂这个分数。</view>
        <view class="quota-big"><view class="qbn">{{ quota.remain }} / {{ quota.total }}</view><view class="qbl">本周剩余免费解锁额度</view><view class="qbr">每周一 00:00 重置 · 同一报告重复查看不扣次数</view></view>

        <view class="card" style="border:4rpx solid var(--gold);background:var(--brand-tint)">
          <view class="between"><view class="bold" style="font-size:26rpx">🎁 用 1 次免费额度解锁</view><text class="pill pill-gold">推荐</text></view>
          <view class="tiny" style="margin:12rpx 0 20rpx;line-height:1.5">优先消耗每周额度，本周还能免费解锁 {{ quota.remain }} 份报告</view>
          <view class="btn btn-primary" @tap="onUnlockQuota" :class="{'btn-disabled': quota.remain <= 0}">免费解锁本份报告</view>
        </view>
        <view class="card"><view class="bold" style="font-size:24rpx;margin-bottom:8rpx">📺 看视频 +1 次额度</view><view class="tiny" style="line-height:1.5;margin-bottom:16rpx">免费额度不够时，看一段激励视频可当日 +1 次（每日上限 {{ quota.dailyRewardCap }} 次）</view>
          <view class="btn btn-ghost" @tap="onReward">看视频领额度</view></view>
        <view class="card"><view class="between"><view><view class="bold" style="font-size:24rpx">💳 微信支付买断</view><view class="tiny" style="margin-top:6rpx">不限次数 · 永久保存 · 含 PDF 报告</view></view><view style="font-size:36rpx;font-weight:700;color:var(--brand-deep)">¥9.9</view></view>
          <view class="btn btn-ghost" style="margin-top:18rpx" @tap="go('T24')">微信支付买断</view></view>
        <view class="hook" @tap="go('T20')"><view class="ht">🎁 免费额度规则</view><view class="hd">每周几次？怎么重置？分享能加次数吗？</view><view class="pill pill-sage">查看规则 →</view></view>
        <view class="btn btn-ghost" @tap="go('T22')">微信支付安全吗？了解支付与退款</view>
        <view class="disclaimer">高风险用户不受额度限制 · 直接提供危机求助资源（合规优先）</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { go } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { quizApi, mockRewardReceipt, type QuotaData } from '@/api/quiz';

const quizName = computed(() => quizStore.state.current?.name || '专业测评');
const quota = ref<QuotaData>({ total: 3, used: 1, remain: 2, weekKey: '', rewardUsed: 0, dailyRewardCap: 2 });

async function load(): Promise<void> {
  try { quota.value = await quizApi.quota(); } catch (e) { console.error('[t09]', e); }
}
onMounted(load);

async function onUnlockQuota(): Promise<void> {
  const reportId = quizStore.state.reportId;
  if (!reportId) { uni.showToast({ title: '报告数据缺失，请重新测评', icon: 'none' }); return; }
  if (quota.value.remain <= 0) { uni.showToast({ title: '本周额度已用完', icon: 'none' }); return; }
  try {
    uni.showLoading({ title: '解锁中' });
    const r = await quizApi.unlockByQuota(reportId);
    uni.hideLoading();
    quota.value.remain = r.remain;
    // 刷新报告详情后跳转完整报告
    const report = await quizApi.report(reportId);
    quizStore.setReport(report);
    uni.showToast({ title: r.idempotent ? '已解锁过，为你打开报告' : '解锁成功', icon: 'success' });
    setTimeout(() => uni.navigateTo({ url: '/pages/quiz/t28' }), 500);
  } catch (e) {
    uni.hideLoading();
    console.error('[t09] unlock failed', e);
  }
}

function onReward(): void {
  // mock：模拟看完视频后领取额度（凭证须符合后端 ad_/share_ 前缀校验）
  const receipt = mockRewardReceipt('video');
  quizApi.rewardQuota(receipt, 'video').then((r) => {
    quota.value.remain = r.remain;
    quota.value.rewardUsed = r.rewardUsed;
    uni.showToast({ title: `+1 次额度，本周剩 ${r.remain} 次`, icon: 'success' });
  }).catch((e) => {
    console.error('[t09] reward failed', e);
    uni.showToast({ title: e?.message || '领取失败，请重试', icon: 'none' });
  });
}
</script>
