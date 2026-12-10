<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><text class="hd-back" @tap="go('T01')">‹</text><view class="hd-title">找咨询师</view><view class="hd-sub">持证 · 专业 · 保密</view></view>
        <view class="entry-note">📍 入口：首页「找咨询师」卡片 · 专业报告底部 · 我的页「我的预约」· 高风险提示页（中性引导）。</view>
        <view class="counselor" v-for="c in counselors" :key="c.counselorId" @tap="onDetail(c)">
          <image
            v-if="counselorAvatar(c.counselorId, c.avatarUrl)"
            class="avatar avatar-img"
            :src="counselorAvatar(c.counselorId, c.avatarUrl)"
            mode="aspectFill"
          />
          <view v-else class="avatar">{{ c.avatarUrl ? '👤' : '👩‍⚕️' }}</view>
          <view><view class="c-name">{{ c.realName }}</view><view class="c-title">{{ c.title || '心理咨询师' }} · {{ c.years }}年经验</view><view class="tiny">擅长：{{ (c.tags || ['情绪管理','自我成长']).join('、') }}</view><view class="c-tags"><text class="c-tag" v-for="t in (c.tags || ['倾听']).slice(0,3)" :key="t">{{ t }}</text></view></view>
        </view>
        <view v-if="!counselors.length" class="tiny center" style="margin-top:40rpx">暂无咨询师数据</view>
        <view class="info-box">🛡️ 所有咨询师资质已核验 · 遵循心理咨询伦理规范 · 你的对话内容加密存储</view>
        <!-- v0.9 广告占位：仅在开关开启且配置广告位时由原生 Banner 覆盖，平时不占高度 -->
        <view v-if="showBannerSpace" class="ad-banner-space"></view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { go, goWith } from '@/utils/quiz-nav';
import { catalogApi, type CounselorCard } from '@/api/business';
import { quizStore } from '@/utils/quiz-store';
import { counselorAvatar } from '@/utils/counselor-avatar';
import { showBannerAd } from '@/utils/ads';
import { runtime } from '@/utils/compliance';

const counselors = ref<CounselorCard[]>([]);
const showBannerSpace = ref(false);
let destroyBanner: (() => void) | null = null;

function onDetail(c: CounselorCard): void {
  quizStore.state.current = {
    quizId: c.counselorId,
    name: c.realName,
    kind: 'fun_text',
    questionCount: 0,
  };
  goWith('T13', { counselorId: c.counselorId });
}

async function load(): Promise<void> {
  try {
    counselors.value = await catalogApi.counselors();
  } catch (e) {
    console.error('[t12] counselors load failed', e);
  }
}
onMounted(() => {
  load();
  // v0.9 Banner：仅开启且配置了广告位时创建；失败静默降级
  if (runtime.value.adsEnabled && runtime.value.adBannerId) {
    showBannerSpace.value = true;
    destroyBanner = showBannerAd('bottom');
  }
});
onUnmounted(() => {
  destroyBanner?.();
  destroyBanner = null;
});
</script>

<style scoped>
.avatar-img { display: block; overflow: hidden; background: linear-gradient(135deg,#F8EDE3,#EAF2EE); }
.ad-banner-space { height: 220rpx; }
</style>
