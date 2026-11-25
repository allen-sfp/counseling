<template>
  <view class="page">
    <view class="head">
      <text class="head-t">我的预约</text>
      <text class="head-d">咨询开始前 24 小时内如需调整，请联系咨询师协商</text>
    </view>

    <view v-if="loading && !appointments.length" class="tip">加载中…</view>
    <template v-else>
      <view v-if="!appointments.length" class="empty">
        <text class="empty-t">还没有预约记录</text>
        <text class="empty-d">在咨询师主页选择可约时段即可预约</text>
        <button class="btn-primary empty-btn" @click="goHome">去找咨询师</button>
      </view>

      <view v-for="item in appointments" :key="item.appointmentId" class="card appointment">
        <view class="a-head">
          <view class="a-counselor">
            <image v-if="item.counselorAvatarUrl" class="a-avatar" :src="item.counselorAvatarUrl" mode="aspectFill" />
            <view v-else class="a-avatar fallback">{{ (item.counselorName || '咨')[0] }}</view>
            <view class="a-info">
              <text class="a-name">{{ item.counselorName || '咨询师' }}</text>
              <text class="a-title">{{ item.counselorTitle || '心理咨询师' }}</text>
            </view>
          </view>
          <text class="a-status" :class="item.status">{{ statusText(item.status) }}</text>
        </view>

        <view class="a-detail">
          <view class="a-row">
            <text class="a-k">时间</text>
            <text class="a-v">{{ formatTime(item.startAt) }} - {{ formatClock(item.endAt) }}</text>
          </view>
          <view class="a-row">
            <text class="a-k">形式</text>
            <text class="a-v">{{ modeText(item.mode) }}咨询</text>
          </view>
          <view v-if="item.cancelReason" class="a-row">
            <text class="a-k">取消原因</text>
            <text class="a-v">{{ item.cancelReason }}</text>
          </view>
        </view>

        <view class="a-ops">
          <button v-if="item.orderId && item.status === 'pending'" class="op primary" @click="goPay(item)">
            去支付
          </button>
          <button v-if="canChat(item)" class="op" @click="openChat(item)">进入会话</button>
          <button v-if="canCancel(item)" class="op danger" @click="cancel(item)">取消预约</button>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { imApi, scheduleApi, type Appointment } from '../../api/business';
import { loadTokens } from '../../api/http';
import { formatClock, formatTime } from '../../utils/format';

const appointments = ref<Appointment[]>([]);
const loading = ref(false);
const cancelling = ref('');

const STATUS_TEXT: Record<string, string> = {
  pending: '待支付/待确认',
  confirmed: '已确认',
  completed: '已完成',
  cancelled: '已取消',
  canceled: '已取消',
  no_show: '未到场',
  expired: '已过期',
};

const MODE_TEXT: Record<string, string> = { video: '视频', voice: '语音', text: '文字' };

const statusText = (value: string) => STATUS_TEXT[value] ?? value;
const modeText = (value: string) => MODE_TEXT[value] ?? value;

function canChat(item: Appointment) {
  return ['pending', 'confirmed', 'completed'].includes(item.status);
}

function canCancel(item: Appointment) {
  if (!['pending', 'confirmed'].includes(item.status)) return false;
  const hours = (new Date(item.startAt).getTime() - Date.now()) / 3_600_000;
  return hours >= 24;
}

async function load() {
  loading.value = true;
  try {
    appointments.value = await scheduleApi.myAppointments();
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

function goPay(item: Appointment) {
  if (!item.orderId) return;
  uni.navigateTo({ url: `/pages/order/detail?orderId=${item.orderId}` });
}

async function openChat(item: Appointment) {
  try {
    const session = await imApi.open(item.counselorId, item.orderId ?? undefined);
    uni.navigateTo({ url: `/pages/message/chat?sessionId=${session.sessionId}` });
  } catch {
    // 请求层已提示
  }
}

function cancel(item: Appointment) {
  if (cancelling.value) return;
  uni.showModal({
    title: '取消预约',
    editable: true,
    placeholderText: '请填写取消原因（至少 2 个字）',
    success: async (res) => {
      if (!res.confirm) return;
      const reason = (res.content ?? '').trim();
      if (reason.length < 2) {
        uni.showToast({ title: '请填写取消原因', icon: 'none' });
        return;
      }
      cancelling.value = item.appointmentId;
      try {
        await scheduleApi.cancel(item.appointmentId, reason);
        uni.showToast({ title: '预约已取消', icon: 'none' });
        await load();
      } catch {
        // 请求层已提示
      } finally {
        cancelling.value = '';
      }
    },
  });
}

function goHome() {
  uni.switchTab({ url: '/pages/index/index' });
}

onShow(() => {
  if (!loadTokens()) {
    uni.navigateTo({ url: `/pages/login/login?redirect=${encodeURIComponent('/pages/appointment/index')}` });
    return;
  }
  void load();
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 40rpx 40rpx 80rpx;
}

.head-t {
  display: block;
  font-size: 38rpx;
  font-weight: 700;
}

.head-d {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #98a19d;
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

.appointment {
  margin-top: 24rpx;
}

.a-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
}

.a-counselor {
  display: flex;
  align-items: center;
  gap: 18rpx;
  min-width: 0;
}

.a-avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  flex: 0 0 80rpx;
}

.a-avatar.fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #e8f8f3, #f0fbf7);
  color: #2f9e85;
  font-weight: 700;
}

.a-info {
  min-width: 0;
}

.a-name {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
}

.a-title {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.a-status {
  font-size: 22rpx;
  color: #2f9e85;
  background: #e8f8f3;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  flex: 0 0 auto;
}

.a-status.pending {
  color: #2fb99b;
  background: #e8f8f3;
}

.a-status.cancelled,
.a-status.canceled,
.a-status.expired,
.a-status.no_show {
  color: #98a19d;
  background: #f1f4f3;
}

.a-detail {
  margin-top: 20rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid #f1f4f3;
}

.a-row {
  display: flex;
  justify-content: space-between;
  padding: 8rpx 0;
}

.a-k {
  font-size: 24rpx;
  color: #98a19d;
}

.a-v {
  font-size: 24rpx;
  color: #22302c;
  max-width: 440rpx;
  text-align: right;
}

.a-ops {
  margin-top: 20rpx;
  display: flex;
  justify-content: flex-end;
  gap: 16rpx;
}

.op {
  font-size: 24rpx;
  color: #7c8783;
  background: #f2f4f3;
  padding: 12rpx 30rpx;
  line-height: 1.4;
  border-radius: 32rpx;
  margin: 0;
}

.op::after {
  border: none;
}

.op.primary {
  color: #fff;
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
  font-weight: 600;
}

.op.danger {
  color: #c15749;
  background: #fbeae7;
}
</style>
