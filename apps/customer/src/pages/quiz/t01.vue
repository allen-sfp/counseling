<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="greeting"><image class="head-logo" :src="BRAND_LOGO" mode="aspectFit" /><view class="greeting-tx"><view class="g1">你好，今天想认识自己多一点吗？🌿</view><view class="g2">测一测、笑一笑，3 分钟给自己一点新发现</view></view></view>
        <view class="searchbar" @tap="go('T18')">🔍 搜索测评 / 量表 / 主题</view>

        <!-- 想测什么 四宫格 -->
        <view class="want-card">
          <view class="want-hd"><text class="want-t">想测什么</text><text class="want-s">从一个小问题开始，了解此刻的自己</text></view>
          <view class="want-grid">
            <view class="want-cell" v-for="w in wantToTest" :key="w.name" @tap="onWant(w)">
              <view class="want-ic" :style="{ backgroundColor: w.color, color: w.ink }">
                <image v-if="quizIcon(w.quizId)" class="want-ic-img" :src="quizIcon(w.quizId)" mode="aspectFit" />
                <text v-else>{{ w.icon }}</text>
              </view>
              <view class="want-lb">{{ w.name }}</view>
              <view class="want-sub">{{ w.quiz?.name || '题库补充中' }}</view>
            </view>
          </view>
        </view>

        <!-- 情绪日记入口（v0.8.0）：首页主视觉 -->
        <view class="journal-entry" @tap="go('T34')">
          <view class="je-ic">🌿</view>
          <view class="je-body">
            <view class="je-hd"><text class="je-title">情绪日记</text><text class="je-pill">每天 1 分钟</text></view>
            <view class="je-desc">记下此刻的心情，慢慢认识自己 · 不打分，不贴标签</view>
            <view class="je-status" v-if="journalDone">今天已记录 · 已坚持 {{ journalStreak }} 天 ›</view>
            <view class="je-status je-todo" v-else>今天还没记录，点这里写下第一笔 ›</view>
          </view>
        </view>

        <!-- 趣味图鉴入口（v1.0）：直达三套新测评 + 好友互测 + 图鉴勋章 -->
        <view class="fun-entry" @tap="go('T38')">
          <view class="fe-ic">🎈</view>
          <view class="fe-body">
            <view class="fe-hd"><text class="fe-title">趣味图鉴</text><text class="fe-pill">NEW</text></view>
            <view class="fe-desc">考前体质 · 职场动物 · 好友互测，解锁你的专属勋章</view>
          </view>
          <view class="fe-go">去玩 ›</view>
        </view>

        <!-- 找咨询师 -->
        <view class="sec-title"><text class="bar"></text>找咨询师 <text class="sec-more" @tap="go('T12')">更多 ›</text></view>
        <view class="counselor" v-for="c in counselors" :key="c.counselorId" @tap="onCounselor(c)">
          <image
            v-if="counselorAvatar(c.counselorId, c.avatarUrl)"
            class="avatar avatar-img"
            :src="counselorAvatar(c.counselorId, c.avatarUrl)"
            mode="aspectFill"
          />
          <view v-else class="avatar">{{ c.realName[0] }}</view>
          <view style="flex:1">
            <view class="c-name">{{ c.realName }}</view>
            <view class="c-title">{{ c.title || '心理咨询师' }} · {{ c.years }} 年经验</view>
            <view class="c-tags"><text class="c-tag" v-for="t in (c.tags || []).slice(0, 3)" :key="t">{{ t }}</text></view>
            <view class="tiny" style="margin-top:8rpx">{{ canBook ? '已服务 ' + c.orderCount + ' 单 · 评分 ' + (c.rating / 100).toFixed(1) : '专注倾听与陪伴 · 了解咨询师介绍' }}</view>
          </view>
          <view class="c-go" style="align-self:center;white-space:nowrap">查看 ›</view>
        </view>
        <view v-if="!counselors.length" class="tiny center" style="margin:20rpx 0">咨询师加载中…</view>

        <view class="disclaimer">情绪日记为自我觉察工具 · 测评仅供娱乐参考 · 均不作医学诊断</view>
      </view>
    </scroll-view>
    <TabBar current="home" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import TabBar from '@/components/TabBar.vue';
import { go, goWith, openQuiz, openScale } from '@/utils/quiz-nav';
import { quizApi, type HomeData, type WantToTestItem } from '@/api/quiz';
import { catalogApi, type CounselorCard } from '@/api/business';
import { ensureQuizLogin } from '@/utils/quiz-auth';
import { quizIcon } from '@/utils/quiz-icon';
import { BRAND_LOGO } from '@/utils/brand-logo';
import { canBook } from '@/utils/compliance';
import { counselorAvatar } from '@/utils/counselor-avatar';

const home = ref<HomeData | null>(null);
const wantToTest = computed(() => home.value?.wantToTest ?? []);
// v0.6.5：与「更多」T12 完全同源（/api/c/counselors），不再用 home 里的硬编码演示数据
const counselors = ref<CounselorCard[]>([]);
// v0.8.0：情绪日记今日状态（轻量展示，失败静默不影响首页）
const journalDone = ref(false);
const journalStreak = ref(0);
/** v0.6.5：四宫格直达对应测评，不再统一跳分类页 */
function onWant(w: WantToTestItem): void {
  if (!w.quiz) {
    uni.showToast({ icon: 'none', title: `${w.name}：题库补充中` });
    return;
  }
  if (w.kind === 'scale') openScale(w.quizId, w.quiz);
  else openQuiz(w.quiz);
}
function onCounselor(c: CounselorCard): void {
  goWith('T13', { counselorId: c.counselorId });
}

async function load(): Promise<void> {
  try {
    home.value = await quizApi.home();
  } catch (e) {
    console.error('[t01] home load failed', e);
  }
  try {
    counselors.value = await catalogApi.counselors();
  } catch (e) {
    console.error('[t01] counselors load failed', e);
  }
  try {
    await ensureQuizLogin();
    // v0.8.0：日记今日状态（登录后才能查；失败静默，首页其余内容不受影响）
    try {
      const j = await quizApi.journalToday();
      journalDone.value = !!j.journal;
      journalStreak.value = j.streak || 0;
    } catch { /* 日记状态获取失败不影响首页 */ }
  } catch (e) {
    console.error('[t01] login failed', e);
  }
}
load();
</script>

<style scoped>
.avatar-img {
  display: block;
  overflow: hidden;
  background: linear-gradient(135deg, #f8ede3, #eaf2ee);
}

/* 情绪日记入口（首页主视觉） */
.journal-entry {display:flex;align-items:center;gap:18rpx;background:#EAF2EE;border:2rpx solid #CFE3D8;border-radius:26rpx;padding:24rpx;margin:24rpx 0 28rpx;cursor:pointer}
.je-ic {width:76rpx;height:76rpx;border-radius:22rpx;background:#fff;display:flex;align-items:center;justify-content:center;font-size:40rpx;flex:0 0 76rpx}
.je-body {flex:1;min-width:0}
.je-hd {display:flex;align-items:center;gap:12rpx;margin-bottom:8rpx}
.je-title {font-size:28rpx;font-weight:800;color:#2F6B52}
.je-pill {font-size:17rpx;color:#3E8565;background:#fff;border-radius:20rpx;padding:3rpx 12rpx}
.je-desc {font-size:22rpx;color:#5A6B61;line-height:1.5}
.je-status {font-size:21rpx;color:#2F6B52;margin-top:10rpx;font-weight:600}
.je-todo {color:#8A9A90;font-weight:400}

/* 趣味图鉴入口（v1.0 社交增长） */
.fun-entry {display:flex;align-items:center;gap:18rpx;background:#FBF0E6;border:2rpx solid #F0DCC4;border-radius:26rpx;padding:24rpx;margin:0 0 28rpx;cursor:pointer}
.fe-ic {width:76rpx;height:76rpx;border-radius:22rpx;background:#fff;display:flex;align-items:center;justify-content:center;font-size:40rpx;flex:0 0 76rpx}
.fe-body {flex:1;min-width:0}
.fe-hd {display:flex;align-items:center;gap:12rpx;margin-bottom:8rpx}
.fe-title {font-size:28rpx;font-weight:800;color:#9A5B2E}
.fe-pill {font-size:17rpx;color:#B26A38;background:#fff;border-radius:20rpx;padding:3rpx 12rpx;font-weight:700}
.fe-desc {font-size:22rpx;color:#8A6B52;line-height:1.5}
.fe-go {font-size:22rpx;color:#B26A38;white-space:nowrap;font-weight:600}
</style>
