<template>
  <view class="quiz-page square">
    <!-- 顶部品牌 + 搜索 -->
    <view class="sq-top">
      <view class="brand">
        <view class="brand-mark">拾</view>
        <view>
          <text class="brand-name">拾光心理测试</text>
          <text class="brand-en">SEEKSOUL QUIZ</text>
        </view>
      </view>
      <view class="quota-pill" @click="goQuota">🎁 本周剩余 {{ quota?.remain ?? 3 }} 次</view>
    </view>

    <view class="searchbar" @click="goSearch">🔍 找一款适合今天的测试</view>

    <!-- 双轨 Tab -->
    <view class="dual-tabs">
      <view class="dual-tab" :class="{ active: tab === 'fun' }" @click="tab = 'fun'">轻松测</view>
      <view class="dual-tab" :class="{ active: tab === 'pro' }" @click="tab = 'pro'">专业测</view>
    </view>

    <view v-if="loading" class="q-card q-center q-muted">加载中…</view>

    <template v-else>
      <!-- 轻松测 -->
      <block v-if="tab === 'fun'">
        <!-- 今日一签 -->
        <view class="daily-card" v-if="home?.dailySign" @click="startQuiz(home.dailySign)">
          <view class="daily-tag">今日一签</view>
          <text class="daily-title">{{ home.dailySign.name }}</text>
          <text class="q-tiny">{{ home.dailySign.questionCount }} 题 · 约 {{ home.dailySign.estimatedMinutes || 3 }} 分钟 · 免费</text>
          <text class="daily-cta">去测一测 ›</text>
        </view>

        <!-- 吸睛测试流 -->
        <view class="q-sec-title"><view class="bar" />吸睛测试</view>
        <scroll-view class="hscroll" scroll-x :show-scrollbar="false">
          <view v-for="(item, i) in home?.highlightCards" :key="item.quizId" class="tcard" @click="startQuiz(item)">
            <view class="tcover" :class="'cover-' + (i % 4)">
              <text class="temoji">{{ coverEmoji(item) }}</text>
              <text class="ttag">免费</text>
            </view>
            <view class="tbody">
              <text class="tname">{{ item.name }}</text>
              <text class="tmeta">{{ item.testedCount || 0 }} 人测过</text>
            </view>
          </view>
        </scroll-view>

        <!-- 图片脑力测 -->
        <view class="q-sec-title"><view class="bar" />图片脑力测</view>
        <scroll-view class="hscroll" scroll-x :show-scrollbar="false">
          <view v-for="(item, i) in imagePacks" :key="item.quizId" class="tcard" @click="startQuiz(item)">
            <view class="tcover img-cover" :class="'cover-' + (i % 4)">
              <text class="temoji">🧩</text>
              <text class="ttag">图片</text>
            </view>
            <view class="tbody">
              <text class="tname">{{ item.name }}</text>
              <text class="tmeta">{{ item.questionCount }} 题 · 免费</text>
            </view>
          </view>
        </scroll-view>

        <!-- 热门榜 -->
        <view class="q-sec-title"><view class="bar" />热门榜</view>
        <view class="q-card rank-card" v-for="(item, i) in home?.hot" :key="item.quizId" @click="startQuiz(item)">
          <text class="rank-no" :class="'rank-' + i">{{ i + 1 }}</text>
          <view style="flex:1">
            <text class="q-bold">{{ item.name }}</text>
            <text class="q-tiny" style="display:block;margin-top:6rpx">{{ item.testedCount || 0 }} 人测过</text>
          </view>
          <text class="q-pill">免费</text>
        </view>
      </block>

      <!-- 专业测 -->
      <block v-else>
        <view class="pro-hero">
          <text class="pro-h1">专业心理测评</text>
          <text class="q-muted">标准量表 · 作答免费 · 完整报告可用额度或买断</text>
        </view>
        <view class="q-card pro-card" v-for="item in home?.professional" :key="item.quizId" @click="goGuide(item)">
          <view class="q-between">
            <text class="q-bold">{{ item.name }}</text>
            <text class="q-pill">作答免费</text>
          </view>
          <text class="q-muted" style="display:block;margin-top:10rpx">{{ item.questionCount }} 题 · 约 {{ item.durationMin }} 分钟</text>
          <text class="q-tiny" style="display:block;margin-top:8rpx">查看测评介绍 / 理论 / 须知 ›</text>
        </view>
      </block>
    </template>

    <view class="q-card q-center footer-note">
      <text class="q-tiny">本平台测评为自我觉察工具，不作医学诊断 · 高风险结果不收费、不消耗额度</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import { quizApi, type HomeData, type QuizItem, type QuotaData } from '../../api/quiz';

const tab = ref<'fun' | 'pro'>('fun');
const home = ref<HomeData | null>(null);
const quota = ref<QuotaData | null>(null);
const loading = ref(true);
const imagePacks = computed(() => home.value?.imagePacks || []);

function coverEmoji(item: QuizItem): string {
  const map: Record<string, string> = {
    fun_image: '🖼️', scale: '📋',
  };
  const emojis = ['🌈', '🔮', '🎭', '🧠', '💫', '🌻'];
  return map[item.kind] || emojis[(item.name?.length || 0) % emojis.length];
}

function startQuiz(item: QuizItem) {
  const n = encodeURIComponent(item.name);
  // 专业量表走引导页；趣味/图片题直接进答题页
  if (item.kind === 'scale') {
    uni.navigateTo({ url: `/pages/quiz/guide?scaleId=${encodeURIComponent(item.quizId)}` });
  } else {
    uni.navigateTo({
      url: `/pages/quiz/play?quizId=${encodeURIComponent(item.quizId)}&name=${n}&kind=${item.kind}`,
    });
  }
}

function goGuide(item: QuizItem) {
  uni.navigateTo({ url: `/pages/quiz/guide?scaleId=${encodeURIComponent(item.quizId)}` });
}
function goQuota() {
  uni.showModal({
    title: '每周免费额度',
    content: '每周提供 3 次免费额度，可解锁完整报告；看视频/分享可额外获得额度；用完可微信支付 ¥9.9 买断单份报告。',
    showCancel: false,
  });
}
function goSearch() {
  uni.navigateTo({ url: '/pages/search/index' });
}

async function load() {
  loading.value = true;
  try { home.value = await quizApi.home(); } catch { home.value = null; }
  try { quota.value = await quizApi.quota(); } catch { /* 未登录无额度 */ }
  loading.value = false;
}

onLoad(() => { void load(); });
onShow(() => { void quizApi.quota().then((q) => (quota.value = q)).catch(() => undefined); });
</script>

<style scoped>
.square { padding: 0 24rpx 40rpx; }
.sq-top { display: flex; align-items: center; justify-content: space-between; padding: calc(var(--status-bar-height) + 24rpx) 0 16rpx; }
/* #ifdef MP-WEIXIN */
.sq-top { padding-top: calc(var(--status-bar-height) + 100rpx); }
/* #endif */
.brand { display: flex; align-items: center; gap: 16rpx; }
.brand-mark { width: 72rpx; height: 72rpx; border-radius: 20rpx; background: linear-gradient(135deg, #d98657, #e4b46a); color: #fff; font-size: 36rpx; font-weight: 800; display: flex; align-items: center; justify-content: center; }
.brand-name { display: block; font-size: 32rpx; font-weight: 800; }
.brand-en { display: block; font-size: 18rpx; letter-spacing: 3rpx; color: #a9a19a; }
.quota-pill { font-size: 22rpx; font-weight: 700; color: #c26f42; background: #f8ede3; padding: 10rpx 18rpx; border-radius: 40rpx; }
.searchbar { background: #fff; border-radius: 20rpx; padding: 20rpx 26rpx; color: #a9a19a; font-size: 26rpx; margin-bottom: 20rpx; box-shadow: 0 2rpx 10rpx rgba(90,70,50,.05); }
.dual-tabs { display: flex; background: #fff; border-radius: 24rpx; padding: 8rpx; margin-bottom: 20rpx; box-shadow: 0 2rpx 10rpx rgba(90,70,50,.05); }
.dual-tab { flex: 1; text-align: center; padding: 18rpx; border-radius: 18rpx; font-size: 28rpx; font-weight: 700; color: #807870; }
.dual-tab.active { background: linear-gradient(135deg, #d98657, #c26f42); color: #fff; box-shadow: 0 4rpx 12rpx rgba(217,134,87,.28); }
.daily-card { background: linear-gradient(135deg, #d98657, #e4b46a); border-radius: 24rpx; padding: 30rpx; color: #fff; margin-bottom: 8rpx; box-shadow: 0 10rpx 30rpx rgba(217,134,87,.3); }
.daily-tag { display: inline-block; font-size: 20rpx; background: rgba(255,255,255,.25); padding: 6rpx 16rpx; border-radius: 30rpx; margin-bottom: 14rpx; }
.daily-title { display: block; font-size: 36rpx; font-weight: 800; margin-bottom: 10rpx; }
.daily-card .q-tiny { color: rgba(255,255,255,.85); }
.daily-cta { display: block; margin-top: 18rpx; font-size: 26rpx; font-weight: 700; }
.hscroll { display: flex; gap: 18rpx; overflow-x: auto; padding-bottom: 8rpx; }
.tcard { flex: 0 0 240rpx; background: #fff; border-radius: 22rpx; overflow: hidden; box-shadow: 0 2rpx 10rpx rgba(90,70,50,.06); }
.tcover { height: 180rpx; display: flex; align-items: center; justify-content: center; position: relative; }
.cover-0 { background: linear-gradient(135deg,#e8a87c,#d98657); }
.cover-1 { background: linear-gradient(135deg,#8fb3a5,#6e9083); }
.cover-2 { background: linear-gradient(135deg,#c9a0dc,#8e86b8); }
.cover-3 { background: linear-gradient(135deg,#e8c37a,#d9a441); }
.temoji { font-size: 72rpx; }
.ttag { position: absolute; top: 12rpx; left: 12rpx; font-size: 18rpx; font-weight: 700; background: rgba(255,255,255,.9); color: #c26f42; padding: 4rpx 12rpx; border-radius: 20rpx; }
.tbody { padding: 16rpx 18rpx; }
.tname { display: block; font-size: 25rpx; font-weight: 700; line-height: 1.4; height: 70rpx; overflow: hidden; }
.tmeta { display: block; font-size: 20rpx; color: #a9a19a; margin-top: 8rpx; }
.rank-card { display: flex; align-items: center; gap: 20rpx; padding: 24rpx 28rpx; }
.rank-no { width: 48rpx; height: 48rpx; flex: 0 0 48rpx; border-radius: 14rpx; background: #f8ede3; color: #c26f42; font-weight: 800; display: flex; align-items: center; justify-content: center; }
.rank-0 { background: #d98657; color: #fff; }
.rank-1 { background: #e4b46a; color: #fff; }
.rank-2 { background: #e8c9a0; color: #fff; }
.pro-hero { padding: 24rpx 8rpx 12rpx; }
.pro-h1 { display: block; font-size: 34rpx; font-weight: 800; margin-bottom: 8rpx; }
.pro-card { padding: 28rpx; }
.footer-note { margin-top: 24rpx; }
.footer-note .q-tiny { line-height: 1.7; }
</style>
