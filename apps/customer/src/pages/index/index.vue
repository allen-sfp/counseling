<template>
  <view class="home">
    <!-- 顶部搜索（C4-01） -->
    <view class="topbar">
      <view class="search-bar" @click="goSearch">
        <text class="search-ph">{{ SEARCH_PLACEHOLDER }}</text>
        <view class="search-btn">搜索</view>
      </view>
    </view>

    <!-- 🎉 测试广场入口（v1.4 测试小程序 · mock 流程） -->
    <view class="quiz-square-entry" @click="goQuizSquare">
      <view class="qse-icon">✨</view>
      <view class="qse-main">
        <text class="qse-title">拾光心理测试</text>
        <text class="qse-desc">趣味心理测试 · 专业量表 · 每周 3 次免费额度</text>
      </view>
      <text class="qse-arrow">›</text>
    </view>

    <!-- 心理测评（C4-02） -->
    <view class="section">
      <view class="section-head">
        <view class="title-wrap">
          <text class="section-t">心理测评</text>
          <view class="title-mark" />
        </view>
        <text class="more" @click="goAssessmentCenter">更多测评 ›</text>
      </view>

      <view v-if="scalesLoading" class="tip">测评加载中…</view>
      <view v-else-if="!scales.length" class="tip">测评正在准备中，敬请期待</view>
      <template v-else>
        <view
          v-for="(scale, index) in scales"
          :key="scale.scaleId"
          class="assess-card"
          @click="goScale(scale)"
        >
          <view class="assess-art" :class="`art-${index % 3}`">
            <text class="art-text">{{ artText(scale) }}</text>
            <view class="art-dot" />
          </view>
          <view class="assess-main">
            <text class="assess-t">{{ scale.name }}</text>
            <text class="assess-d">{{ scale.description || '专业量表，快速了解当下的自己' }}</text>
          </view>
          <view class="assess-btn">去测试</view>
        </view>
      </template>
    </view>

    <!-- 分类 + 排序（C4-03） -->
    <view class="cat-bar">
      <scroll-view class="cat-scroll" scroll-x :show-scrollbar="false">
        <view class="cat-inner">
          <view
            v-for="item in CATEGORIES"
            :key="item"
            class="cat"
            :class="{ active: cat === item }"
            @click="switchCat(item)"
          >
            <view class="cat-head">
              <text v-if="item === '精选'" class="cat-heart">♥</text>
              <text class="cat-t">{{ item }}</text>
            </view>
            <view v-if="cat === item" class="cat-line" />
          </view>
        </view>
      </scroll-view>
      <view class="cat-filter" @click="openSort">
        <view class="bar b1" />
        <view class="bar b2" />
        <view class="bar b3" />
      </view>
    </view>

    <!-- 咨询师卡片流（C4-04） -->
    <view class="list">
      <view v-if="counselorsLoading && !visibleCounselors.length" class="tip">咨询师加载中…</view>
      <EmptyState
        v-else-if="!visibleCounselors.length"
        text="该分类下暂无咨询师"
        hint="换个分类或稍后再来看看"
      />
      <view
        v-for="item in visibleCounselors"
        :key="item.counselorId"
        class="cc"
        @click="goCounselor(item)"
      >
        <image
          v-if="counselorAvatar(item.counselorId, item.avatarUrl)"
          class="cc-avatar"
          :src="counselorAvatar(item.counselorId, item.avatarUrl)"
          mode="aspectFill"
        />
        <view v-else class="cc-avatar fallback">{{ (item.realName || '咨')[0] }}</view>
        <view class="cc-main">
          <view class="cc-head">
            <text class="cc-name">{{ item.realName }}</text>
          </view>
          <text class="cc-slogan">{{ item.intro || '每一颗心，都值得被认真倾听' }}</text>
          <view v-if="item.tags?.length" class="cc-tags">
            <text v-for="tag in item.tags.slice(0, 3)" :key="tag" class="cc-tag">{{ tag }}</text>
          </view>
          <view class="cc-meta">
            <text>服务{{ item.orderCount }}+人</text>
            <text class="cc-rate">好评率:{{ ratingText(item.rating) }}</text>
          </view>
          <view class="cc-price">
            <text class="price">{{ money(priceOf(item)) }}</text>
            <text v-if="originalOf(item)" class="price-old">原价 {{ money(originalOf(item)) }}</text>
          </view>
        </view>
        <view class="call" @click.stop="goCounselor(item)" />
      </view>
      <view v-if="visibleCounselors.length" class="shuffle" @click="shuffle">换一换</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import EmptyState from '../../components/EmptyState.vue';
import {
  assessmentApi,
  catalogApi,
  growthApi,
  type CounselorCard,
  type Offering,
  type Scale,
} from '../../api/business';
import { money } from '../../utils/format';
import { track } from '../../utils/track';
import { counselorAvatar } from '../../utils/counselor-avatar';

const CHANNEL_KEY = 'seeksoul.channelCode';
const SEARCH_PLACEHOLDER = '情绪压力';

const CATEGORIES = ['精选', '亲子教育', '婚姻情感', '情绪压力', '睡眠改善'];
const SORTS = ['综合排序', '服务人数最多', '好评率最高'];

const counselors = ref<CounselorCard[]>([]);
const offerings = ref<Offering[]>([]);
const scales = ref<Scale[]>([]);
const counselorsLoading = ref(false);
const scalesLoading = ref(false);
const cat = ref('精选');
const sortMode = ref(0);
const shuffleSeed = ref(0);
const tracked = ref(false);

const offeringMap = computed(() => {
  const map: Record<string, Offering> = {};
  for (const item of offerings.value) {
    const existed = map[item.counselorId];
    if (!existed || item.priceCent < existed.priceCent) map[item.counselorId] = item;
  }
  return map;
});

const filteredCounselors = computed(() => {
  const list = counselors.value.filter(
    (item) => cat.value === '精选' || (item.tags ?? []).includes(cat.value),
  );
  const sorted = [...list];
  if (sortMode.value === 1) {
    sorted.sort((a, b) => b.orderCount - a.orderCount);
  } else if (sortMode.value === 2) {
    sorted.sort((a, b) => b.rating - a.rating || b.orderCount - a.orderCount);
  } else {
    sorted.sort((a, b) => b.orderCount * b.rating - a.orderCount * a.rating);
  }
  return sorted;
});

const visibleCounselors = computed(() => {
  const list = filteredCounselors.value;
  if (!list.length) return [];
  const take = Math.min(6, list.length);
  const start = (shuffleSeed.value * 3) % list.length;
  return Array.from({ length: take }, (_, index) => list[(start + index) % list.length]);
});

function ratingText(rating: number): string {
  return `${Math.round(rating / 5)}%`;
}

function artText(scale: Scale): string {
  const code = (scale.code || '').replace(/[^A-Za-z0-9]/g, '');
  return code ? code.slice(0, 4).toUpperCase() : (scale.name || '测').slice(0, 2);
}

function priceOf(item: CounselorCard): number {
  return offeringMap.value[item.counselorId]?.priceCent ?? 29900;
}

function originalOf(item: CounselorCard): number | null {
  const offering = offeringMap.value[item.counselorId];
  return offering?.originalPriceCent && offering.originalPriceCent > offering.priceCent
    ? offering.originalPriceCent
    : null;
}

/**
 * 首页数据缓存（v0.7.19）。
 * 四个 Tab 用 uni.reLaunch 切换会重建页面实例，onShow 每次都触发；
 * 用模块级变量（小程序运行期内单例）+ TTL，避免每次切回都全量重拉 3 个接口。
 * - TTL 内：直接回填缓存，页面秒开、零请求
 * - TTL 外：静默刷新（有旧数据时不闪 loading），请求失败保留旧数据下次重试
 */
const HOME_TTL_MS = 60_000;
interface HomeCache {
  at: number;
  scaleItems: Scale[];
  cards: CounselorCard[];
  services: Offering[];
}
let homeCache: HomeCache | null = null;
let loadingHome = false;

function applyHomeCache(): boolean {
  if (!homeCache) return false;
  scales.value = homeCache.scaleItems;
  counselors.value = homeCache.cards;
  offerings.value = homeCache.services;
  return true;
}

async function loadHomeData(force = false): Promise<void> {
  const fresh = homeCache !== null && Date.now() - homeCache.at < HOME_TTL_MS;
  if (!force && fresh) {
    applyHomeCache();
    return;
  }
  if (loadingHome) return;
  loadingHome = true;
  // 已有旧数据时静默刷新，避免骨架闪动；首次加载才显示 loading
  if (!homeCache) {
    scalesLoading.value = true;
    counselorsLoading.value = true;
  }
  try {
    const [scaleResult, cards, services] = await Promise.all([
      assessmentApi.scales({ page: 1, pageSize: 3 }),
      catalogApi.counselors(),
      catalogApi.services({ page: 1, pageSize: 100 }).catch(() => ({ items: [] as Offering[] })),
    ]);
    scales.value = scaleResult.items;
    counselors.value = cards;
    offerings.value = services.items ?? [];
    homeCache = {
      at: Date.now(),
      scaleItems: scaleResult.items,
      cards,
      services: services.items ?? [],
    };
  } catch {
    // 请求层已提示；保留旧缓存，下次 onShow 可重试
  } finally {
    loadingHome = false;
    scalesLoading.value = false;
    counselorsLoading.value = false;
  }
}

function switchCat(value: string) {
  if (cat.value === value) return;
  cat.value = value;
  shuffleSeed.value = 0;
}

function openSort() {
  uni.showActionSheet({
    itemList: SORTS,
    success: (res) => {
      sortMode.value = res.tapIndex ?? 0;
    },
  });
}

function shuffle() {
  shuffleSeed.value += 1;
  track('card_shuffle', { category: cat.value }, 'home');
}

function goSearch() {
  uni.navigateTo({ url: '/pages/search/index' });
}

function goQuizSquare() {
  track('quiz_square_view', { from: 'home' }, 'home');
  uni.navigateTo({ url: '/pages/quiz/square' });
}

function goAssessmentCenter() {
  track('scale_center_view', { from: 'home' }, 'home');
  uni.navigateTo({ url: '/pages/assessment/index' });
}

function goScale(scale: Scale) {
  track('scale_center_view', { from: 'home_card', scaleId: scale.scaleId }, 'home');
  uni.navigateTo({ url: `/pages/assessment/index?scaleId=${scale.scaleId}` });
}

function goCounselor(item: CounselorCard) {
  track('card_click', { category: cat.value, counselorId: item.counselorId }, 'home');
  uni.navigateTo({ url: `/pages/counselor/detail?counselorId=${item.counselorId}` });
}

onLoad((options) => {
  const code = options?.channelCode ?? options?.code ?? '';
  if (code) uni.setStorageSync(CHANNEL_KEY, decodeURIComponent(code));
  void loadHomeData();
});

onShow(() => {
  // reLaunch 切回首页会重走 onLoad + onShow，由 loadHomeData 的 TTL 去重
  void loadHomeData();
  const code = (uni.getStorageSync(CHANNEL_KEY) as string) || '';
  if (code) {
    void growthApi
      .resolve(code)
      .then(() => uni.removeStorageSync(CHANNEL_KEY))
      .catch(() => undefined);
  }
  if (!tracked.value) {
    tracked.value = true;
    track('page_view', {}, 'home');
  }
});
</script>

<style scoped>
.home {
  min-height: 100vh;
  padding-bottom: 40rpx;
}

/* ---- 测试广场入口（v1.4） ---- */
.quiz-square-entry {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin: 4rpx 24rpx 20rpx;
  padding: 24rpx 26rpx;
  border-radius: 24rpx;
  background: linear-gradient(135deg, #d98657, #c26f42);
  box-shadow: 0 8rpx 24rpx rgba(217, 134, 87, 0.28);
}
.qse-icon {
  width: 80rpx;
  height: 80rpx;
  flex: 0 0 80rpx;
  border-radius: 22rpx;
  background: rgba(255, 255, 255, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 44rpx;
}
.qse-main { flex: 1; min-width: 0; }
.qse-title { display: block; color: #fff; font-size: 32rpx; font-weight: 800; }
.qse-desc { display: block; color: rgba(255, 255, 255, 0.85); font-size: 22rpx; margin-top: 6rpx; }
.qse-arrow { color: #fff; font-size: 44rpx; font-weight: 700; }

/* ---- 搜索 ---- */
.topbar {
  padding: calc(var(--status-bar-height) + 20rpx) 24rpx 8rpx;
}

/* #ifdef MP-WEIXIN */
/* 微信小程序右上角胶囊避让：搜索框下移到胶囊下方 */
.topbar {
  padding-top: calc(var(--status-bar-height) + 100rpx);
}
/* #endif */

.search-bar {
  display: flex;
  align-items: center;
  height: 84rpx;
  padding: 0 8rpx 0 26rpx;
  background: #fff;
  border: 3rpx solid #35c5a4;
  border-radius: 12rpx;
}

.search-ph {
  flex: 1;
  min-width: 0;
  font-size: 28rpx;
  color: #33403c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-btn {
  flex: 0 0 auto;
  width: 118rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #3ec7a6;
  color: #fff;
  font-size: 26rpx;
  border-radius: 8rpx;
}

/* ---- 心理测评 ---- */
.section {
  padding: 24rpx 24rpx 0;
}

.section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 22rpx;
}

.title-wrap {
  position: relative;
  padding-bottom: 6rpx;
}

.title-mark {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 14rpx;
  border-radius: 8rpx;
  background: #c8f2e7;
}

.section-t {
  position: relative;
  z-index: 1;
  font-size: 36rpx;
  font-weight: 700;
  color: #1d2b27;
}

.more {
  font-size: 24rpx;
  color: #8c9793;
}

.assess-card {
  display: flex;
  align-items: center;
  gap: 22rpx;
  background: #fff;
  border-radius: 20rpx;
  padding: 22rpx 24rpx;
  margin-bottom: 18rpx;
}

.assess-art {
  position: relative;
  overflow: hidden;
  width: 132rpx;
  height: 132rpx;
  flex: 0 0 132rpx;
  border-radius: 14rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.art-0 {
  background: linear-gradient(140deg, #bfe6ff 0%, #8fd0f2 55%, #5cb4e4 100%);
}

.art-1 {
  background: linear-gradient(140deg, #ffe3cf 0%, #f7c8a4 55%, #e8a878 100%);
}

.art-2 {
  background: linear-gradient(140deg, #d4dcff 0%, #aab8f2 55%, #7f92e0 100%);
}

.art-text {
  position: relative;
  z-index: 1;
  font-size: 32rpx;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.95);
  letter-spacing: 2rpx;
  text-shadow: 0 2rpx 8rpx rgba(23, 60, 90, 0.18);
}

.art-dot {
  position: absolute;
  right: -20rpx;
  bottom: -20rpx;
  width: 76rpx;
  height: 76rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.28);
}

.assess-main {
  flex: 1;
  min-width: 0;
}

.assess-t {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: #22302c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.assess-d {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: #9aa5a1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.assess-btn {
  flex: 0 0 auto;
  padding: 10rpx 22rpx;
  background: #3ec7a6;
  color: #fff;
  font-size: 24rpx;
  border-radius: 8rpx;
}

/* ---- 分类 ---- */
.cat-bar {
  display: flex;
  align-items: center;
  padding: 10rpx 24rpx 0;
  margin-top: 16rpx;
}

.cat-scroll {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
}

.cat-inner {
  display: flex;
  align-items: flex-end;
}

.cat {
  position: relative;
  padding: 0 0 14rpx;
  margin-right: 36rpx;
}

.cat-head {
  display: flex;
  align-items: center;
  gap: 4rpx;
}

.cat-heart {
  font-size: 22rpx;
  color: #34c3a2;
}

.cat-t {
  font-size: 28rpx;
  color: #6d7873;
}

.cat.active .cat-t {
  font-size: 30rpx;
  font-weight: 700;
  color: #1f9e83;
}

.cat-line {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 34rpx;
  height: 6rpx;
  border-radius: 3rpx;
  background: #34c3a2;
}

.cat-filter {
  flex: 0 0 auto;
  width: 58rpx;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 7rpx;
  padding: 0 0 16rpx 12rpx;
}

.bar {
  height: 4rpx;
  border-radius: 2rpx;
  background: #4a5450;
}

.b1 {
  width: 34rpx;
}

.b2 {
  width: 26rpx;
}

.b3 {
  width: 18rpx;
}

/* ---- 咨询师卡片 ---- */
.list {
  padding: 20rpx 24rpx 0;
}

.tip {
  padding: 40rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #9aa5a1;
}

.cc {
  position: relative;
  display: flex;
  gap: 24rpx;
  background: #fff;
  border-radius: 20rpx;
  padding: 28rpx 24rpx;
  margin-bottom: 20rpx;
}

.cc-avatar {
  width: 132rpx;
  height: 132rpx;
  flex: 0 0 132rpx;
  border-radius: 16rpx;
}

.cc-avatar.fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #d9f5ec, #b9ecdd);
  color: #2aa88c;
  font-size: 48rpx;
  font-weight: 700;
}

.cc-main {
  flex: 1;
  min-width: 0;
}

.cc-head {
  display: flex;
  align-items: center;
  padding-right: 72rpx;
}

.cc-name {
  font-size: 32rpx;
  font-weight: 700;
  color: #22302c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cc-slogan {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: #7c8783;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 12rpx;
}

.cc-tag {
  font-size: 21rpx;
  color: #2aa88c;
  background: #e5f8f1;
  padding: 4rpx 14rpx;
  border-radius: 6rpx;
}

.cc-meta {
  display: flex;
  gap: 24rpx;
  margin-top: 14rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.cc-rate {
  color: #e8703a;
}

.cc-price {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
  margin-top: 10rpx;
}

.price {
  font-size: 34rpx;
  font-weight: 700;
  color: #e8703a;
}

.price-old {
  font-size: 21rpx;
  color: #b0b8b4;
  text-decoration: line-through;
}

.call {
  position: absolute;
  right: 24rpx;
  top: 26rpx;
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #4ad6b8, #2fbfa2);
  box-shadow: 0 6rpx 14rpx rgba(52, 195, 162, 0.35);
}

.call::before {
  content: '';
  position: absolute;
  left: 20rpx;
  top: 17rpx;
  width: 24rpx;
  height: 28rpx;
  border: 5rpx solid #fff;
  border-radius: 12rpx 2rpx 12rpx 2rpx;
  border-top-color: transparent;
  border-right-color: transparent;
  transform: rotate(-45deg);
}

.shuffle {
  width: 220rpx;
  margin: 10rpx auto 24rpx;
  padding: 14rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #5f6b66;
  background: #fff;
  border-radius: 40rpx;
  box-shadow: 0 4rpx 12rpx rgba(31, 76, 66, 0.05);
}
</style>
