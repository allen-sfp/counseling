<template>
  <view class="page">
    <view class="search-row">
      <input
        v-model="keyword"
        class="input"
        type="text"
        confirm-type="search"
        placeholder="搜索咨询师 / 测评"
        :focus="autoFocus"
        @confirm="doSearch"
      />
      <view class="btn" @click="doSearch">搜索</view>
    </view>

    <view class="hot">
      <text class="hot-t">热门搜索</text>
      <view class="chips">
        <text v-for="word in HOT_WORDS" :key="word" class="chip" @click="useWord(word)">
          {{ word }}
        </text>
      </view>
    </view>

    <view v-if="loading" class="tip">搜索中…</view>

    <template v-else-if="searched">
      <EmptyState
        v-if="!matchedScales.length && !matchedCounselors.length"
        text="没有找到相关内容"
        hint="换个关键词试试，比如「情绪压力」"
      />
      <template v-else>
        <view v-if="matchedScales.length" class="block">
          <text class="block-t">相关测评</text>
          <view
            v-for="(scale, index) in matchedScales"
            :key="scale.scaleId"
            class="scale-row"
            @click="goScale(scale)"
          >
            <view class="scale-art" :class="`art-${index % 3}`">
              <text class="scale-art-t">{{ artText(scale) }}</text>
            </view>
            <view class="scale-main">
              <text class="scale-t">{{ scale.name }}</text>
              <text class="scale-d">{{ scale.description || '专业量表，快速了解当下的自己' }}</text>
            </view>
            <text class="scale-go">去测试</text>
          </view>
        </view>

        <view v-if="matchedCounselors.length" class="block">
          <text class="block-t">相关咨询师</text>
          <view
            v-for="item in matchedCounselors"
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
              <text class="cc-name">{{ item.realName }}</text>
              <text class="cc-slogan">{{ item.intro || '每一颗心，都值得被认真倾听' }}</text>
              <view v-if="item.tags?.length" class="cc-tags">
                <text v-for="tag in item.tags.slice(0, 3)" :key="tag" class="cc-tag">{{ tag }}</text>
              </view>
              <view class="cc-meta">
                <text>服务{{ item.orderCount }}+人</text>
                <text class="cc-rate">好评率:{{ ratingText(item.rating) }}</text>
                <text class="cc-price">{{ money(priceOf(item)) }}</text>
              </view>
            </view>
          </view>
        </view>
      </template>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import EmptyState from '../../components/EmptyState.vue';
import {
  assessmentApi,
  catalogApi,
  type CounselorCard,
  type Offering,
  type Scale,
} from '../../api/business';
import { money } from '../../utils/format';
import { track } from '../../utils/track';
import { counselorAvatar } from '../../utils/counselor-avatar';

const HOT_WORDS = ['情绪压力', '亲子教育', '婚姻情感', '睡眠改善', '焦虑', '失眠'];

const keyword = ref('');
const searchedKeyword = ref('');
const searched = ref(false);
const loading = ref(false);
const autoFocus = ref(false);

const counselors = ref<CounselorCard[]>([]);
const offerings = ref<Offering[]>([]);
const scales = ref<Scale[]>([]);

const offeringMap = computed(() => {
  const map: Record<string, Offering> = {};
  for (const item of offerings.value) {
    const existed = map[item.counselorId];
    if (!existed || item.priceCent < existed.priceCent) map[item.counselorId] = item;
  }
  return map;
});

function match(text: string | null | undefined, word: string): boolean {
  return (text ?? '').toLowerCase().includes(word.toLowerCase());
}

const matchedScales = computed(() => {
  const word = searchedKeyword.value.trim();
  if (!word) return [];
  return scales.value.filter(
    (scale) =>
      match(scale.name, word) ||
      match(scale.description, word) ||
      match(scale.category, word),
  );
});

const matchedCounselors = computed(() => {
  const word = searchedKeyword.value.trim();
  if (!word) return [];
  return counselors.value.filter(
    (item) =>
      match(item.realName, word) ||
      match(item.intro, word) ||
      match(item.title, word) ||
      match(item.style, word) ||
      (item.tags ?? []).some((tag) => match(tag, word)),
  );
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

async function loadData() {
  loading.value = true;
  try {
    const [cards, services, scaleResult] = await Promise.all([
      catalogApi.counselors(),
      catalogApi.services({ page: 1, pageSize: 100 }).catch(() => ({ items: [] as Offering[] })),
      assessmentApi.scales({ page: 1, pageSize: 50 }).catch(() => ({ items: [] as Scale[] })),
    ]);
    counselors.value = cards;
    offerings.value = services.items ?? [];
    scales.value = scaleResult.items ?? [];
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

function doSearch() {
  const word = keyword.value.trim();
  if (!word) {
    uni.showToast({ title: '请输入搜索内容', icon: 'none' });
    return;
  }
  searchedKeyword.value = word;
  searched.value = true;
  track('search_used', { keyword: word }, 'search');
}

function useWord(word: string) {
  keyword.value = word;
  doSearch();
}

function goScale(scale: Scale) {
  track('scale_center_view', { from: 'search', scaleId: scale.scaleId }, 'search');
  uni.navigateTo({ url: `/pages/assessment/index?scaleId=${scale.scaleId}` });
}

function goCounselor(item: CounselorCard) {
  track('card_click', { from: 'search', counselorId: item.counselorId }, 'search');
  uni.navigateTo({ url: `/pages/counselor/detail?counselorId=${item.counselorId}` });
}

onLoad((options) => {
  const word = (options?.keyword as string) ?? '';
  if (word) {
    keyword.value = decodeURIComponent(word);
    searchedKeyword.value = keyword.value;
    searched.value = true;
    track('search_used', { keyword: keyword.value }, 'search');
  } else {
    autoFocus.value = true;
  }
  void loadData();
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 24rpx 24rpx 40rpx;
}

.search-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.input {
  flex: 1;
  min-width: 0;
  height: 80rpx;
  padding: 0 26rpx;
  background: #fff;
  border: 3rpx solid #35c5a4;
  border-radius: 12rpx;
  font-size: 28rpx;
}

.btn {
  flex: 0 0 auto;
  width: 118rpx;
  height: 80rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #3ec7a6;
  color: #fff;
  font-size: 28rpx;
  border-radius: 12rpx;
}

.hot {
  margin-top: 32rpx;
}

.hot-t {
  font-size: 26rpx;
  font-weight: 600;
  color: #5f6b66;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 18rpx;
  margin-top: 18rpx;
}

.chip {
  font-size: 24rpx;
  color: #4b5752;
  background: #fff;
  padding: 12rpx 26rpx;
  border-radius: 30rpx;
}

.tip {
  padding: 80rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #9aa5a1;
}

.block {
  margin-top: 32rpx;
}

.block-t {
  display: block;
  margin-bottom: 18rpx;
  font-size: 30rpx;
  font-weight: 700;
  color: #22302c;
}

.scale-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  background: #fff;
  border-radius: 18rpx;
  padding: 20rpx 22rpx;
  margin-bottom: 16rpx;
}

.scale-art {
  width: 104rpx;
  height: 104rpx;
  flex: 0 0 104rpx;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.art-0 {
  background: linear-gradient(140deg, #bfe6ff, #5cb4e4);
}

.art-1 {
  background: linear-gradient(140deg, #ffe3cf, #e8a878);
}

.art-2 {
  background: linear-gradient(140deg, #d4dcff, #7f92e0);
}

.scale-art-t {
  font-size: 26rpx;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.95);
}

.scale-main {
  flex: 1;
  min-width: 0;
}

.scale-t {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: #22302c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scale-d {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #9aa5a1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scale-go {
  flex: 0 0 auto;
  font-size: 24rpx;
  color: #2aa88c;
}

.cc {
  display: flex;
  gap: 22rpx;
  background: #fff;
  border-radius: 18rpx;
  padding: 24rpx 22rpx;
  margin-bottom: 16rpx;
}

.cc-avatar {
  width: 112rpx;
  height: 112rpx;
  flex: 0 0 112rpx;
  border-radius: 14rpx;
}

.cc-avatar.fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #d9f5ec, #b9ecdd);
  color: #2aa88c;
  font-size: 42rpx;
  font-weight: 700;
}

.cc-main {
  flex: 1;
  min-width: 0;
}

.cc-name {
  display: block;
  font-size: 30rpx;
  font-weight: 700;
  color: #22302c;
}

.cc-slogan {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: #7c8783;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 10rpx;
}

.cc-tag {
  font-size: 20rpx;
  color: #2aa88c;
  background: #e5f8f1;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
}

.cc-meta {
  display: flex;
  align-items: baseline;
  gap: 20rpx;
  margin-top: 10rpx;
  font-size: 21rpx;
  color: #98a19d;
}

.cc-rate {
  color: #e8703a;
}

.cc-price {
  margin-left: auto;
  font-size: 28rpx;
  font-weight: 700;
  color: #e8703a;
}
</style>
