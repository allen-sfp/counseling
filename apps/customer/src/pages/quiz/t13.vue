<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-back" @tap="go('T12')">‹</text><view class="hd-title">咨询师详情</view></view>
        <view class="card" style="text-align:center"><view class="avatar" style="margin:0 auto 16rpx;width:128rpx;height:128rpx;font-size:60rpx">👩‍⚕️</view><view class="bold" style="font-size:30rpx">{{ counselor?.realName || '心理咨询师' }}</view><view class="c-title">{{ counselor?.title || '心理咨询师' }} · {{ counselor?.years || 0 }}年经验</view><view class="tiny" style="margin-top:16rpx;line-height:1.7">{{ counselor?.intro || '专注情绪与成长议题，善于倾听与陪伴。' }}</view></view>
        <view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:16rpx">选择服务</view>
          <view class="opt" v-for="(s, i) in services" :key="s.offeringId" @tap="onPick(s)" :class="selectedOffering?.offeringId === s.offeringId ? 'sel' : ''">
            <text class="k">{{ i+1 }}</text>{{ s.title }} · {{ s.durationMin }}分钟 · ¥{{ (s.priceCent/100).toFixed(0) }}
          </view>
          <view v-if="!services.length" class="tiny" style="margin-top:16rpx">暂无可预约服务</view>
        </view>
        <view class="btn btn-primary" @tap="onBook">立即预约</view>
        <view class="disclaimer">咨询预约遵循平台服务协议与隐私政策</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { go, goWith } from '@/utils/quiz-nav';
import { catalogApi, type CounselorCard, type Offering } from '@/api/business';
import { quizStore } from '@/utils/quiz-store';

const counselor = ref<CounselorCard | null>(null);
const services = ref<Offering[]>([]);
const selectedOffering = ref<Offering | null>(null);
const counselorId = ref('');

function onPick(s: Offering): void {
  selectedOffering.value = s;
}
function onBook(): void {
  if (!selectedOffering.value) {
    uni.showToast({ title: '请先选择服务', icon: 'none' });
    return;
  }
  goWith('T14', {
    counselorId: counselorId.value,
    offeringId: selectedOffering.value.offeringId,
    price: String(selectedOffering.value.priceCent),
    title: selectedOffering.value.title,
    counselorName: counselor.value?.realName || '李老师',
  });
}

async function load(): Promise<void> {
  try {
    const id = counselorId.value || quizStore.state.current?.quizId || '';
    const list = await catalogApi.counselors();
    counselor.value = list.find((c) => c.counselorId === id) ?? list[0] ?? null;
    counselorId.value = counselor.value?.counselorId ?? id;
    if (counselorId.value) {
      const res = await catalogApi.services({ counselorId: counselorId.value });
      services.value = res.items ?? [];
    }
  } catch (e) {
    console.error('[t13]', e);
  }
}
onMounted(load);
</script>
