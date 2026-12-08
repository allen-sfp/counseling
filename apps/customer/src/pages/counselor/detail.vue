<template>
  <view class="page">
    <view v-if="loading && !counselor" class="tip">加载中…</view>
    <template v-else-if="counselor">
      <view class="card hero">
        <view class="hero-main">
          <image
            v-if="counselorAvatar(counselor.counselorId, counselor.avatarUrl)"
            class="avatar"
            :src="counselorAvatar(counselor.counselorId, counselor.avatarUrl)"
            mode="aspectFill"
          />
          <view v-else class="avatar fallback">{{ (counselor.realName || '咨')[0] }}</view>
          <view class="hero-info">
            <text class="name">{{ counselor.realName }}</text>
            <text class="title">{{ counselor.title || '心理咨询师' }}</text>
            <text v-if="isDemoAvatar(counselor.counselorId, counselor.avatarUrl)" class="avatar-note">形象示意</text>
            <view class="stats">
              <text class="stat">{{ counselor.years }} 年经验</text>
              <text class="stat">评分 {{ counselor.rating.toFixed(1) }}</text>
              <text class="stat">{{ counselor.orderCount }} 单</text>
            </view>
          </view>
        </view>
        <view v-if="counselor.tags?.length" class="tags">
          <text v-for="tag in counselor.tags" :key="tag" class="tag">{{ tag }}</text>
        </view>
        <text v-if="counselor.intro" class="intro">{{ counselor.intro }}</text>
      </view>

      <view class="section">
        <text class="section-t">可约时段</text>
        <text class="section-d">选择时段后生成待支付订单，支付成功即预约成功</text>

        <view v-if="slotsLoading" class="tip small">加载时段中…</view>
        <view v-else-if="!slotGroups.length" class="empty-inline">
          <text>咨询师暂未开放可约时段，可先发起沟通咨询</text>
        </view>
        <view v-for="group in slotGroups" :key="group.day" class="slot-group card">
          <text class="slot-day">{{ group.dayLabel }}</text>
          <view class="slot-list">
            <view
              v-for="slot in group.slots"
              :key="slot.slotId"
              class="slot"
              :class="{ busy: booking }"
              @click="bookSlot(slot)"
            >
              <text class="slot-time">{{ formatClock(slot.startAt) }}</text>
              <text class="slot-mode">{{ modeText(slot.mode) }} · {{ slot.durationMin }}分钟</text>
            </view>
          </view>
        </view>
      </view>

      <view class="section">
        <text class="section-t">咨询服务</text>
        <text class="section-d">可直接购买咨询师上架的服务包</text>

        <view v-if="!services.length" class="empty-inline">
          <text>咨询师暂未上架独立服务，可直接预约时段</text>
        </view>
        <view v-for="service in services" :key="service.offeringId" class="card service">
          <view class="service-head">
            <text class="service-t">{{ service.title }}</text>
            <text class="service-price">{{ money(service.priceCent) }}</text>
          </view>
          <text class="service-meta">{{ typeText(service.type) }} · {{ service.durationMin }} 分钟 · 已售 {{ service.salesCount }}</text>
          <text v-if="service.description" class="service-d">{{ service.description }}</text>
          <view class="service-foot">
            <view class="tags">
              <text v-for="tag in service.tags ?? []" :key="tag" class="tag">{{ tag }}</text>
            </view>
            <text class="buy" @click.stop="buyService(service)">购买</text>
          </view>
        </view>
      </view>

      <view class="bottom-bar">
        <button class="ghost-btn" @click="openChat">发起沟通</button>
        <button class="btn-primary book-btn" @click="scrollToSlots">立即预约</button>
      </view>

      <view class="foot-space" />
      <text class="foot">心理咨询不替代医疗诊断 · 如遇紧急情况请拨打 12356</text>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import {
  catalogApi,
  imApi,
  orderApi,
  scheduleApi,
  type CounselorCard,
  type Offering,
  type Slot,
} from '../../api/business';
import { loadTokens } from '../../api/http';
import { formatClock, formatDay, idempotencyKey, money } from '../../utils/format';
import { counselorAvatar, isDemoAvatar } from '../../utils/counselor-avatar';

const counselorId = ref('');
const counselor = ref<CounselorCard | null>(null);
const services = ref<Offering[]>([]);
const slots = ref<Slot[]>([]);
const loading = ref(false);
const slotsLoading = ref(false);
const booking = ref(false);

const MODE_TEXT: Record<string, string> = { video: '视频', voice: '语音', text: '文字' };
const TYPE_TEXT: Record<string, string> = { single: '单次咨询', package: '套餐', text: '文字咨询' };

const modeText = (mode: string) => MODE_TEXT[mode] ?? mode;
const typeText = (type: string) => TYPE_TEXT[type] ?? type;

const slotGroups = computed(() => {
  const groups: Array<{ day: string; dayLabel: string; slots: Slot[] }> = [];
  const index = new Map<string, number>();
  for (const slot of slots.value) {
    const day = formatDay(slot.startAt);
    if (!index.has(day)) {
      index.set(day, groups.length);
      groups.push({ day, dayLabel: weekdayLabel(day), slots: [] });
    }
    groups[index.get(day)!].slots.push(slot);
  }
  return groups;
});

function weekdayLabel(day: string) {
  const date = new Date(`${day}T00:00:00`);
  const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()];
  const today = formatDay(new Date());
  const tomorrow = formatDay(new Date(Date.now() + 86_400_000));
  if (day === today) return `今天 · ${week}`;
  if (day === tomorrow) return `明天 · ${week}`;
  return `${day.slice(5)} · ${week}`;
}

function requireLogin(redirect: string) {
  if (loadTokens()) return true;
  uni.navigateTo({ url: `/pages/login/login?redirect=${encodeURIComponent(redirect)}` });
  return false;
}

async function load() {
  if (!counselorId.value) return;
  loading.value = true;
  slotsLoading.value = true;
  try {
    const [cards, offeringPage] = await Promise.all([
      catalogApi.counselors(),
      catalogApi.services({ counselorId: counselorId.value }),
    ]);
    counselor.value = cards.find((item) => item.counselorId === counselorId.value) ?? null;
    services.value = offeringPage.items;
    if (!counselor.value) {
      uni.showToast({ title: '咨询师信息不存在或已下架', icon: 'none' });
    }
    try {
      slots.value = await scheduleApi.slots(counselorId.value);
    } catch {
      slots.value = [];
    }
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
    slotsLoading.value = false;
  }
}

async function bookSlot(slot: Slot) {
  if (booking.value) return;
  if (!requireLogin(`/pages/counselor/detail?counselorId=${counselorId.value}`)) return;
  const confirmed = await new Promise<boolean>((resolve) => {
    uni.showModal({
      title: '确认预约',
      content: `${weekdayLabel(formatDay(slot.startAt))} ${formatClock(slot.startAt)} · ${modeText(slot.mode)} ${slot.durationMin} 分钟`,
      confirmText: '去支付',
      success: (res) => resolve(res.confirm),
      fail: () => resolve(false),
    });
  });
  if (!confirmed) return;
  booking.value = true;
  try {
    const result = await scheduleApi.book(slot.slotId, idempotencyKey('book'));
    if (!result.orderId) {
      uni.showToast({ title: '预约成功，请等待确认', icon: 'none' });
      uni.navigateTo({ url: '/pages/appointment/index' });
      return;
    }
    uni.navigateTo({ url: `/pages/order/detail?orderId=${result.orderId}` });
  } catch {
    // 请求层已提示
  } finally {
    booking.value = false;
  }
}

async function buyService(service: Offering) {
  if (!requireLogin(`/pages/counselor/detail?counselorId=${counselorId.value}`)) return;
  try {
    const order = await orderApi.create({ offeringId: service.offeringId, idempotencyKey: idempotencyKey('service') });
    uni.navigateTo({ url: `/pages/order/detail?orderId=${order.orderId}` });
  } catch {
    // 请求层已提示
  }
}

async function openChat() {
  if (!requireLogin(`/pages/counselor/detail?counselorId=${counselorId.value}`)) return;
  try {
    const session = await imApi.open(counselorId.value);
    uni.navigateTo({ url: `/pages/message/chat?sessionId=${session.sessionId}` });
  } catch {
    // 请求层已提示
  }
}

function scrollToSlots() {
  uni.pageScrollTo({ scrollTop: 0, duration: 200 });
  uni.showToast({ title: '请在可约时段中选择', icon: 'none' });
}

onLoad((options) => {
  counselorId.value = options?.counselorId ?? '';
  void load();
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 24rpx 40rpx 40rpx;
}

.tip {
  padding: 100rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #98a19d;
}

.tip.small {
  padding: 30rpx 0;
}

.hero {
  background: linear-gradient(160deg, #fff, #fbfcfc);
}

.hero-main {
  display: flex;
  gap: 24rpx;
  align-items: center;
}

.avatar {
  width: 128rpx;
  height: 128rpx;
  border-radius: 50%;
  flex: 0 0 128rpx;
}

.avatar.fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #e8f8f3, #f0fbf7);
  color: #2f9e85;
  font-size: 48rpx;
  font-weight: 700;
}

/* v0.7.20：示意头像合规标注——明示非真人本人 */
.avatar-note {
  align-self: flex-start;
  display: inline-block;
  margin-top: 6rpx;
  padding: 2rpx 12rpx;
  font-size: 20rpx;
  color: #a9855e;
  background: #f7eee2;
  border-radius: 20rpx;
}

.hero-info {
  flex: 1;
  min-width: 0;
}

.name {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
}

.title {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: #7c8783;
}

.stats {
  margin-top: 14rpx;
  display: flex;
  gap: 18rpx;
  flex-wrap: wrap;
}

.stat {
  font-size: 22rpx;
  color: #2f9e85;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 20rpx;
}

.tag {
  font-size: 20rpx;
  color: #2f9e85;
  background: #e8f8f3;
  padding: 6rpx 16rpx;
  border-radius: 24rpx;
}

.intro {
  display: block;
  margin-top: 20rpx;
  font-size: 26rpx;
  color: #22302c;
  line-height: 1.8;
  white-space: pre-wrap;
}

.section {
  margin-top: 40rpx;
}

.section-t {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
}

.section-d {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.empty-inline {
  margin-top: 20rpx;
  padding: 36rpx;
  border-radius: 24rpx;
  background: #fff;
  font-size: 24rpx;
  color: #98a19d;
  text-align: center;
}

.slot-group {
  margin-top: 20rpx;
}

.slot-day {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  margin-bottom: 16rpx;
}

.slot-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.slot {
  padding: 16rpx 22rpx;
  border-radius: 18rpx;
  background: #f2f4f3;
  border: 1rpx solid #eef1f0;
}

.slot.busy {
  opacity: 0.5;
}

.slot-time {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: #2fb99b;
}

.slot-mode {
  display: block;
  margin-top: 4rpx;
  font-size: 20rpx;
  color: #7c8783;
}

.service {
  margin-top: 20rpx;
}

.service-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
}

.service-t {
  flex: 1;
  font-size: 30rpx;
  font-weight: 700;
}

.service-price {
  font-size: 32rpx;
  font-weight: 700;
  color: #2fb99b;
}

.service-meta {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.service-d {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #7c8783;
  line-height: 1.7;
}

.service-foot {
  margin-top: 18rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.service-foot .tags {
  margin-top: 0;
}

.buy {
  font-size: 24rpx;
  color: #fff;
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
  padding: 10rpx 30rpx;
  border-radius: 32rpx;
  font-weight: 600;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 20rpx 40rpx calc(20rpx + env(safe-area-inset-bottom));
  background: rgba(255, 255, 255, 0.96);
    box-shadow: 0 -6rpx 20rpx rgba(34, 48, 44, 0.08);
  display: flex;
  gap: 20rpx;
}

.ghost-btn {
  flex: 1;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 22rpx;
  background: #f2f4f3;
  color: #7c8783;
  font-size: 28rpx;
}

.ghost-btn::after {
  border: none;
}

.book-btn {
  flex: 1.4;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 28rpx;
}

.foot-space {
  height: 140rpx;
}

.foot {
  display: block;
  margin-top: 20rpx;
  text-align: center;
  font-size: 20rpx;
  color: #98a19d;
}
</style>
