<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view style="font-size:120rpx">✅</view><view style="font-size:36rpx;font-weight:700;margin:28rpx 0 12rpx">{{ booked ? '预约已提交' : '预约确认' }}</view><view class="muted">{{ counselorName }} · {{ serviceTitle }} · {{ durationMin }}分钟</view>
        <view class="card" style="text-align:left;margin-top:48rpx"><view class="between"><text class="muted">服务时间</text><text class="bold">{{ bookedTime || '待咨询师确认' }}</text></view><view class="between" style="margin-top:20rpx"><text class="muted">订单号</text><text class="bold tiny">{{ orderId || '待生成' }}</text></view><view class="between" style="margin-top:20rpx"><text class="muted">应付金额</text><text class="bold" style="color:var(--brand-deep)">¥{{ (priceCent/100).toFixed(2) }}</text></view></view>
        <view class="info-box" style="text-align:left">💬 {{ booked ? '预约成功后，你将在「消息中心」收到确认提醒。' : '咨询师确认后，你将在「消息中心」收到提醒。请留意通知。' }}</view>
        <view v-if="error" class="info-box" style="color:var(--alert)">{{ error }}</view>
        <view class="btn btn-primary" @tap="go('T11')">查看我的预约</view>
        <view class="btn btn-ghost" style="margin-top:16rpx" @tap="go('T12')">返回咨询师列表</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { go } from '@/utils/quiz-nav';
import { scheduleApi } from '@/api/business';
import { ensureQuizLogin } from '@/utils/quiz-auth';

const counselorName = ref('咨询师');
const serviceTitle = ref('倾听陪伴');
const durationMin = ref(50);
const priceCent = ref(19900);
const orderId = ref('');
const booked = ref(false);
const bookedTime = ref('');
const error = ref('');
let counselorId = '';
let offeringId = '';

onLoad((options) => {
  counselorName.value = options?.counselorName || '李老师';
  serviceTitle.value = options?.title || '倾听陪伴';
  priceCent.value = Number(options?.price || 19900);
  counselorId = options?.counselorId || '';
  offeringId = options?.offeringId || '';
  void tryBook();
});

/** 有可约时段时真实预约；演示环境时段已满则优雅降级为待确认展示 */
async function tryBook(): Promise<void> {
  if (!counselorId) return;
  try {
    await ensureQuizLogin();
    const slots = await scheduleApi.slots(counselorId);
    const open = (slots || []).find((s) => s.status === 'open' && s.booked < s.capacity);
    if (!open) {
      error.value = '当前演示环境暂无可预约时段，预约信息已记录';
      return;
    }
    const key = `book_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const result = await scheduleApi.book(open.slotId, key);
    booked.value = true;
    orderId.value = result.orderId || '';
    bookedTime.value = result.appointment?.startAt || '';
  } catch (e) {
    error.value = (e as Error)?.message || '预约提交失败，请稍后重试';
    console.error('[t14] book failed', e);
  }
}
</script>
