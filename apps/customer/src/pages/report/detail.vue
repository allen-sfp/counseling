<template>
  <view class="page">
    <view v-if="loading && !report" class="tip">加载中…</view>
    <template v-else-if="report">
      <view class="card head" :class="report.riskLevel">
        <text class="head-name">{{ report.scaleName || '心理测评报告' }}</text>
        <view class="head-meta">
          <text class="risk" :class="report.riskLevel">{{ riskText(report.riskLevel) }}</text>
          <text class="head-time">{{ formatTime(report.createdAt) }}</text>
        </view>
        <text class="head-summary">{{ report.summary }}</text>
      </view>

      <view v-if="report.riskLevel === 'high'" class="crisis">
        <text class="crisis-t">需要优先关注你的安全</text>
        <text class="crisis-d">
          如果你正经历强烈痛苦或有伤害自己的想法，请立即联系专业援助：全国心理援助热线 12356，或拨打 110 / 120。
        </text>
      </view>

      <view v-if="report.bands?.length" class="card">
        <text class="card-t">分档说明</text>
        <view v-for="band in report.bands" :key="band.label" class="band">
          <text class="band-label">{{ band.label }}</text>
          <text class="band-score">{{ band.score }}</text>
        </view>
      </view>

      <view class="card">
        <view class="card-head">
          <text class="card-t">建议</text>
          <text v-if="!report.unlocked" class="lock-tag">未解锁</text>
        </view>
        <text v-if="report.suggestions" class="paragraph">{{ report.suggestions }}</text>
        <text v-else-if="report.suggestionsPreview" class="paragraph preview">{{ report.suggestionsPreview }}</text>
        <text v-else class="muted">暂无建议内容</text>

        <button v-if="!report.unlocked" class="btn-primary unlock-btn" @click="unlockReport">解锁完整报告</button>
      </view>

      <view class="card">
        <view class="card-head">
          <text class="card-t">咨询师解读</text>
          <text v-if="report.interpretedAt" class="muted">{{ formatTime(report.interpretedAt) }}</text>
        </view>
        <text v-if="report.interpretation" class="paragraph">{{ report.interpretation }}</text>
        <text v-else-if="!report.unlocked" class="muted">解锁后可查看咨询师解读</text>
        <text v-else class="muted">咨询师暂未解读，解读后会通知你</text>
      </view>

      <view class="actions">
        <!-- #ifdef H5 -->
        <button class="ghost-btn" :loading="sharing" @click="shareReport">分享脱敏摘要</button>
        <!-- #endif -->
        <!-- #ifndef H5 -->
        <button class="ghost-btn" open-type="share">分享脱敏摘要</button>
        <!-- #endif -->
        <button v-if="report.unlocked" class="ghost-btn" @click="goChat">联系咨询师</button>
      </view>

      <text class="foot">心理咨询不替代医疗诊断 · 如遇紧急情况请拨打 12356</text>
    </template>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onShow, onShareAppMessage } from '@dcloudio/uni-app';
import { assessmentApi, catalogApi, imApi, orderApi, type Report } from '../../api/business';
import { loadTokens } from '../../api/http';
import { formatTime, idempotencyKey, money } from '../../utils/format';

const reportId = ref('');
const report = ref<Report | null>(null);
const loading = ref(false);
const sharing = ref(false);
const unlocking = ref(false);

const riskText = (level: string) => ({ none: '状态平稳', low: '需关注', high: '高风险' })[level] ?? level;

async function loadReport() {
  if (!reportId.value) return;
  if (!loadTokens()) {
    uni.navigateTo({
      url: `/pages/login/login?redirect=${encodeURIComponent(`/pages/report/detail?reportId=${reportId.value}`)}`,
    });
    return;
  }
  loading.value = true;
  try {
    report.value = await assessmentApi.reportDetail(reportId.value);
    // 预生成分享 token：小程序「转发给好友」无法等待异步内容
    if (report.value && !report.value.shareToken) {
      void ensureShareToken().catch(() => undefined);
    }
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

async function unlockReport() {
  if (unlocking.value || !report.value) return;
  unlocking.value = true;
  try {
    const skus = await catalogApi.skus();
    const options = skus.filter((sku) => sku.type === 'assessment' && sku.priceCent > 0);
    if (!options.length) {
      uni.showToast({ title: '暂无可购买的解锁商品', icon: 'none' });
      return;
    }
    let chosen = options[0];
    if (options.length > 1) {
      const result = await new Promise<number>((resolve) => {
        uni.showActionSheet({
          itemList: options.map((sku) => `${sku.name} ${money(sku.priceCent)}`),
          success: (res) => resolve(res.tapIndex),
          fail: () => resolve(-1),
        });
      });
      if (result < 0) return;
      chosen = options[result];
    }
    const order = await orderApi.create({
      skuId: chosen.skuId,
      reportId: report.value.reportId,
      idempotencyKey: idempotencyKey('unlock'),
    });
    uni.navigateTo({ url: `/pages/order/detail?orderId=${order.orderId}` });
  } catch {
    // 请求层已提示
  } finally {
    unlocking.value = false;
  }
}

async function ensureShareToken(): Promise<string> {
  if (!report.value) return '';
  if (report.value.shareToken) return report.value.shareToken;
  const { token } = await assessmentApi.share(report.value.reportId);
  report.value.shareToken = token;
  return token;
}

async function shareReport() {
  if (!report.value || sharing.value) return;
  sharing.value = true;
  try {
    const token = await ensureShareToken();
    const origin = typeof window !== 'undefined' && window.location ? window.location.origin : '';
    const link = `${origin}/#/pages/report/share?token=${token}`;
    uni.setClipboardData({
      data: link,
      success: () => uni.showToast({ title: '分享链接已复制', icon: 'none' }),
    });
  } catch {
    // 请求层已提示
  } finally {
    sharing.value = false;
  }
}

// 微信小程序：右上角菜单 / 分享按钮转发到公开分享页
onShareAppMessage(() => ({
  title: report.value?.scaleName ? `${report.value.scaleName} · 脱敏报告摘要` : '拾光心理 · 测评报告摘要',
  path: `/pages/report/share?token=${report.value?.shareToken ?? ''}`,
}));

async function goChat() {
  if (!report.value) return;
  try {
    const records = await assessmentApi.mine();
    const current = records.find((item) => item.assessmentId === report.value?.assessmentId);
    if (!current?.counselorId) {
      uni.showToast({ title: '该报告暂未关联咨询师，请从咨询师主页发起沟通', icon: 'none' });
      return;
    }
    const session = await imApi.open(current.counselorId);
    uni.navigateTo({ url: `/pages/message/chat?sessionId=${session.sessionId}` });
  } catch {
    // 请求层已提示
  }
}

onLoad((options) => {
  reportId.value = options?.reportId ?? '';
  void loadReport();
});

onShow(() => {
  if (reportId.value && report.value) {
    void loadReport();
  }
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 40rpx 40rpx 80rpx;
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

.head.low {
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
}

.head.high {
  background: linear-gradient(135deg, #b0574c, #e8703a);
}

.head-name {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
}

.head-meta {
  margin-top: 12rpx;
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.risk {
  font-size: 22rpx;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  background: rgba(255, 255, 255, 0.22);
}

.head-time {
  font-size: 22rpx;
  opacity: 0.85;
}

.head-summary {
  display: block;
  margin-top: 20rpx;
  font-size: 26rpx;
  line-height: 1.7;
  opacity: 0.95;
}

.crisis {
  margin-top: 24rpx;
  padding: 26rpx 28rpx;
  border-radius: 24rpx;
  background: #fbeae7;
  border: 1rpx solid #f0c9c2;
}

.crisis-t {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: #b0574c;
}

.crisis-d {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #8d5149;
  line-height: 1.7;
}

.card {
  margin-top: 24rpx;
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.card-t {
  display: block;
  font-size: 30rpx;
  font-weight: 700;
  margin-bottom: 12rpx;
}

.card-head .card-t {
  margin-bottom: 0;
}

.lock-tag {
  font-size: 20rpx;
  color: #2fb99b;
  background: #e8f8f3;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

.band {
  display: flex;
  justify-content: space-between;
  padding: 16rpx 0;
  border-bottom: 1rpx solid #f1f4f3;
}

.band:last-child {
  border-bottom: none;
}

.band-label {
  font-size: 26rpx;
  color: #22302c;
}

.band-score {
  font-size: 26rpx;
  font-weight: 700;
  color: #2f9e85;
}

.paragraph {
  display: block;
  font-size: 26rpx;
  color: #22302c;
  line-height: 1.8;
  white-space: pre-wrap;
}

.paragraph.preview {
  color: #7c8783;
}

.muted {
  display: block;
  font-size: 24rpx;
  color: #98a19d;
  line-height: 1.7;
}

.unlock-btn {
  margin-top: 24rpx;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
}

.actions {
  margin-top: 32rpx;
  display: flex;
  gap: 20rpx;
}

.ghost-btn {
  flex: 1;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 22rpx;
  background: #fff;
  color: #7c8783;
  font-size: 26rpx;
}

.ghost-btn::after {
  border: none;
}

.foot {
  display: block;
  margin-top: 32rpx;
  text-align: center;
  font-size: 20rpx;
  color: #98a19d;
}
</style>
