<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd">
          <view class="hd-back" @tap="onBack">‹</view>
          <view class="hd-title">我的图鉴</view>
        </view>

        <!-- 收集进度 -->
        <view class="progress-hero">
          <view class="ph-tag">🏅 参与纪念</view>
          <view class="ph-title">一路走来的小脚印</view>
          <view class="ph-sub">每一枚都来自你真实做过的事，没有排名，也不分高低。</view>
          <view class="ph-count">
            <text class="ph-num">{{ data?.unlocked ?? 0 }}</text>
            <text class="ph-total"> / {{ data?.total ?? 0 }} 枚已解锁</text>
          </view>
          <view class="ph-track"><view class="ph-fill" :style="{ width: percent + '%' }" /></view>
        </view>

        <!-- 分类筛选 -->
        <view class="filter-row">
          <view
            v-for="c in categories"
            :key="c"
            class="filter"
            :class="{ sel: activeCat === c }"
            @tap="activeCat = c"
          >{{ c }}</view>
        </view>

        <view v-if="loading" class="card center tiny">正在整理图鉴…</view>

        <view v-else class="grid">
          <view v-for="b in filtered" :key="b.badgeKey" class="badge" :class="{ locked: !b.unlocked }">
            <view class="bd-emoji">{{ b.unlocked ? (b.emoji || '🏅') : '🔒' }}</view>
            <view class="bd-name">{{ b.unlocked ? b.name : '未解锁' }}</view>
            <view class="bd-desc">{{ b.unlocked ? b.description : hiddenHint(b) }}</view>
            <view v-if="b.unlocked" class="bd-date">{{ shortDate(b.unlockedAt) }}</view>
          </view>
        </view>

        <view class="footer-note">
          图鉴只记录你参与过的时刻，不做能力评价，也不展示排行榜。
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { quizApi, type BadgeData, type BadgeItem } from '../../api/quiz';
import { go } from '../../utils/quiz-nav';
import { ensureQuizLogin } from '../../utils/quiz-auth';

const loading = ref(true);
const data = ref<BadgeData | null>(null);
const activeCat = ref('全部');
const categories = ['全部', '探索', '社交', '习惯', '收集'];

const percent = computed(() =>
  data.value?.total ? Math.round((data.value.unlocked / data.value.total) * 100) : 0,
);
const filtered = computed(() =>
  activeCat.value === '全部'
    ? (data.value?.items ?? [])
    : (data.value?.items ?? []).filter((b) => b.category === activeCat.value),
);

onMounted(async () => {
  await ensureQuizLogin();
  try {
    data.value = await quizApi.badges();
  } catch (e) {
    uni.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' });
  } finally {
    loading.value = false;
  }
});

function hiddenHint(b: BadgeItem): string {
  if (!b.category) return '继续探索，慢慢解锁';
  const map: Record<string, string> = {
    探索: '多测几个趣味小测试',
    社交: '试试好友互测或换位思考',
    习惯: '坚持记录情绪或每日打卡',
    收集: '把同一系列的测试都测一遍',
  };
  return map[b.category] ?? '继续探索，慢慢解锁';
}

function shortDate(v: string | null): string {
  if (!v) return '';
  return v.slice(5, 10).replace('-', '/');
}

function onBack() {
  go('T11');
}
</script>

<style scoped>
.proto-page { min-height: 100vh; background: #F6F2EC; }
.statusbar { height: 48rpx; display: flex; justify-content: space-between; align-items: center; padding: 0 32rpx; font-size: 22rpx; color: #8B8177; }
.sb-r { letter-spacing: 2rpx; }
.screen-scroll { height: calc(100vh - 48rpx); }
.pg { padding: 0 28rpx 80rpx; }
.hd { height: 88rpx; display: flex; align-items: center; gap: 20rpx; }
.hd-back { width: 56rpx; height: 56rpx; border-radius: 50%; background: #fff; color: #6E6258; font-size: 44rpx; line-height: 52rpx; text-align: center; box-shadow: 0 4rpx 16rpx rgba(90,70,50,.06); }
.hd-title { font-size: 32rpx; font-weight: 700; color: #4A3F36; }
.progress-hero { padding: 34rpx 30rpx; border-radius: 26rpx; background: linear-gradient(135deg,#E8C9A6,#C77A4E); color: #fff; margin-bottom: 24rpx; }
.ph-tag { font-size: 22rpx; opacity: .9; }
.ph-title { font-size: 40rpx; font-weight: 800; margin-top: 10rpx; }
.ph-sub { font-size: 23rpx; opacity: .88; line-height: 1.6; margin-top: 10rpx; }
.ph-count { margin-top: 26rpx; }
.ph-num { font-size: 52rpx; font-weight: 800; }
.ph-total { font-size: 24rpx; opacity: .9; }
.ph-track { height: 12rpx; border-radius: 12rpx; background: rgba(255,255,255,.3); margin-top: 16rpx; overflow: hidden; }
.ph-fill { height: 100%; background: #fff; border-radius: 12rpx; transition: width .3s; }
.filter-row { display: flex; gap: 14rpx; margin-bottom: 24rpx; flex-wrap: wrap; }
.filter { padding: 12rpx 24rpx; border-radius: 30rpx; background: #fff; color: #8B7F73; font-size: 24rpx; box-shadow: 0 4rpx 12rpx rgba(90,70,50,.04); }
.filter.sel { background: #C77A4E; color: #fff; }
.card { background: #fff; border-radius: 24rpx; padding: 28rpx; }
.center { text-align: center; }
.tiny { font-size: 26rpx; color: #8B8177; }
.grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20rpx; }
.badge { background: #fff; border-radius: 22rpx; padding: 30rpx 20rpx; text-align: center; box-shadow: 0 8rpx 20rpx rgba(90,70,50,.05); min-height: 250rpx; }
.badge.locked { background: #F0EBE4; box-shadow: none; }
.bd-emoji { font-size: 76rpx; line-height: 1.2; }
.badge.locked .bd-emoji { filter: grayscale(1); opacity: .5; }
.bd-name { font-size: 28rpx; font-weight: 700; color: #4A3F36; margin-top: 14rpx; }
.badge.locked .bd-name { color: #A79C91; }
.bd-desc { font-size: 22rpx; color: #9A8F84; line-height: 1.6; margin-top: 10rpx; }
.bd-date { font-size: 20rpx; color: #C4B9AD; margin-top: 12rpx; }
.footer-note { font-size: 22rpx; color: #A79C91; text-align: center; line-height: 1.8; padding: 32rpx 40rpx; }
</style>
